export const SWEEP_CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface SweepAdminClient {
  auth: {
    getUser: (token: string) => Promise<{
      data: {user: {id: string} | null} | null;
      error: {message: string} | null;
    }>;
  };
  rpc: (
    fn: string,
    args: Record<string, unknown>,
  ) => Promise<{
    data: Record<string, unknown> | null;
    error: {message: string} | null;
  }>;
}

export interface SweepEnvDeps {
  getEnv: (name: string) => string | undefined;
  createAdminClient: (url: string, serviceRoleKey: string) => SweepAdminClient;
}

export function timingSafeEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {...SWEEP_CORS_HEADERS, 'Content-Type': 'application/json'},
  });
}

export async function handleSweepMissedDoses(
  req: Request,
  deps: SweepEnvDeps,
): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response('ok', {headers: SWEEP_CORS_HEADERS});
  }
  if (req.method !== 'POST') {
    return jsonResponse({error: 'Method not allowed.'}, 405);
  }

  try {
    const supabaseUrl = deps.getEnv('SUPABASE_URL');
    const serviceRoleKey = deps.getEnv('SUPABASE_SERVICE_ROLE_KEY');
    const cronSecret = deps.getEnv('CRON_SWEEP_SECRET');

    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse({error: 'Server configuration incomplete.'}, 500);
    }

    const adminClient = deps.createAdminClient(supabaseUrl, serviceRoleKey);

    const providedCronSecret = req.headers.get('x-cron-secret') ?? '';
    const authHeader = req.headers.get('authorization') ?? '';

    let targetOwnerId: string | null = null;
    let isTrustedCronCaller = false;
    let authorized = false;

    if (providedCronSecret) {
      if (cronSecret && timingSafeEqual(providedCronSecret, cronSecret)) {
        authorized = true;
        isTrustedCronCaller = true;
      } else {
        return jsonResponse({error: 'Unauthorized.'}, 401);
      }
    } else {
      const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
      const token = bearerMatch ? bearerMatch[1].trim() : '';
      if (token) {
        if (timingSafeEqual(token, serviceRoleKey)) {
          authorized = true;
          isTrustedCronCaller = true;
        } else {
          const {data, error} = await adminClient.auth.getUser(token);
          if (!error && data?.user) {
            authorized = true;
            targetOwnerId = data.user.id;
          }
        }
      }
    }

    if (!authorized) {
      return jsonResponse({error: 'Unauthorized.'}, 401);
    }

    let body: Record<string, unknown> = {};
    const rawText = await req.text();
    if (rawText.trim() !== '') {
      let parsed: unknown;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        return jsonResponse({error: 'Invalid JSON payload.'}, 400);
      }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return jsonResponse({error: 'JSON payload must be an object.'}, 400);
      }
      body = parsed as Record<string, unknown>;
    }

    if (!isTrustedCronCaller) {
      if (
        body.owner_id !== undefined &&
        body.owner_id !== null &&
        String(body.owner_id) !== targetOwnerId
      ) {
        return jsonResponse(
          {error: 'Forbidden: cannot sweep missed doses for another user.'},
          403,
        );
      }
    } else if (body.owner_id !== undefined && body.owner_id !== null) {
      if (
        typeof body.owner_id !== 'string' ||
        !UUID_REGEX.test(body.owner_id.trim())
      ) {
        return jsonResponse({error: 'Invalid owner_id UUID.'}, 400);
      }
      targetOwnerId = body.owner_id.trim();
    }

    let missedWindowMinutes = 120;
    if (
      body.missed_window_minutes !== undefined &&
      body.missed_window_minutes !== null
    ) {
      if (
        typeof body.missed_window_minutes === 'boolean' ||
        typeof body.missed_window_minutes === 'object' ||
        (typeof body.missed_window_minutes === 'string' &&
          body.missed_window_minutes.trim() === '')
      ) {
        return jsonResponse(
          {error: 'missed_window_minutes must be a positive integer up to 1440.'},
          400,
        );
      }
      const parsedWindow = Number(body.missed_window_minutes);
      if (
        !Number.isFinite(parsedWindow) ||
        !Number.isInteger(parsedWindow) ||
        parsedWindow < 1 ||
        parsedWindow > 1440
      ) {
        return jsonResponse(
          {error: 'missed_window_minutes must be a positive integer up to 1440.'},
          400,
        );
      }
      missedWindowMinutes = parsedWindow;
    }

    // Never trust client-supplied timestamps from user JWT callers; only server/cron callers may supply a valid ISO override.
    let nowIso = new Date().toISOString();
    if (isTrustedCronCaller && body.now !== undefined && body.now !== null) {
      if (typeof body.now !== 'string') {
        return jsonResponse({error: 'Invalid now ISO timestamp.'}, 400);
      }
      const trimmedNow = body.now.trim();
      const parsedMs = Date.parse(trimmedNow);
      if (!trimmedNow || Number.isNaN(parsedMs)) {
        return jsonResponse({error: 'Invalid now ISO timestamp.'}, 400);
      }
      nowIso = new Date(parsedMs).toISOString();
    }

    const {data, error} = await adminClient.rpc(
      'sweep_missed_medication_events',
      {
        p_now: nowIso,
        p_missed_window_minutes: missedWindowMinutes,
        p_owner_id: targetOwnerId,
      },
    );

    if (error) {
      console.error('Missed-dose sweep RPC error:', error.message);
      return jsonResponse({error: 'Failed to run missed-dose sweep.'}, 500);
    }

    return jsonResponse(data, 200);
  } catch (err) {
    console.error(
      'Unexpected sweep-missed-doses error:',
      err instanceof Error ? err.message : 'unknown',
    );
    return jsonResponse({error: 'Internal server error.'}, 500);
  }
}
