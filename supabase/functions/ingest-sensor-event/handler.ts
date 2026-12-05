export const VALID_EVENT_TYPES = new Set([
  'compartment_opened',
  'compartment_closed',
  'weight_changed',
  'device_online',
  'device_offline',
  'manual_test',
]);

export const TELEMETRY_EVENT_TYPES = new Set([
  'device_online',
  'device_offline',
]);

export const VALID_SOURCES = new Set(['simulator', 'esp32', 'manual', 'ai']);
export const VALID_SLOTS = new Set(['breakfast', 'lunch', 'dinner']);

export const INGEST_CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-device-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export interface AdminQueryResult<T = unknown> {
  data: T | null;
  error: {message: string} | null;
}

export interface SelectQueryBuilder {
  eq: (col: string, val: unknown) => SelectQueryBuilder;
  maybeSingle: () => Promise<AdminQueryResult<Record<string, unknown>>>;
}

export interface IngestAdminClient {
  auth: {
    getUser: (
      token: string,
    ) => Promise<AdminQueryResult<{user: {id: string} | null}>>;
  };
  from: (table: string) => {
    select: (columns: string) => SelectQueryBuilder;
    insert: (values: Record<string, unknown>) => {
      select: (columns: string) => {
        single: () => Promise<AdminQueryResult<Record<string, unknown>>>;
      };
    };
  };
  rpc: (
    fn: string,
    args: Record<string, unknown>,
  ) => Promise<AdminQueryResult<Record<string, unknown>>>;
}

export interface EdgeEnvDeps {
  getEnv: (name: string) => string | undefined;
  createAdminClient: (url: string, serviceRoleKey: string) => IngestAdminClient;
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
    headers: {...INGEST_CORS_HEADERS, 'Content-Type': 'application/json'},
  });
}

function parseNonNegativeNumber(value: unknown): number | null {
  if (
    value === null ||
    value === undefined ||
    typeof value === 'boolean' ||
    typeof value === 'object'
  ) {
    return null;
  }
  if (typeof value === 'string' && value.trim() === '') {
    return null;
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }
  return parsed;
}

function parsePositiveNumber(
  value: unknown,
  max: number,
): number | null {
  const parsed = parseNonNegativeNumber(value);
  if (parsed === null || parsed <= 0 || parsed > max) {
    return null;
  }
  return parsed;
}

export async function handleIngestSensorEvent(
  req: Request,
  deps: EdgeEnvDeps,
): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response('ok', {headers: INGEST_CORS_HEADERS});
  }
  if (req.method !== 'POST') {
    return jsonResponse({error: 'Method not allowed.'}, 405);
  }

  try {
    const supabaseUrl = deps.getEnv('SUPABASE_URL');
    const serviceRoleKey = deps.getEnv('SUPABASE_SERVICE_ROLE_KEY');
    const deviceSecret = deps.getEnv('ESP32_INGEST_SECRET');

    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse({error: 'Server configuration incomplete.'}, 500);
    }

    const adminClient = deps.createAdminClient(supabaseUrl, serviceRoleKey);

    const authHeader = req.headers.get('authorization') ?? '';
    const providedDeviceSecret = req.headers.get('x-device-secret') ?? '';

    let callerUserId: string | null = null;
    let isTrustedDevice = false;

    if (providedDeviceSecret) {
      if (!deviceSecret || !timingSafeEqual(providedDeviceSecret, deviceSecret)) {
        return jsonResponse({error: 'Invalid device credentials.'}, 401);
      }
      isTrustedDevice = true;
    } else {
      const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
      const token = bearerMatch ? bearerMatch[1].trim() : '';
      if (!token) {
        return jsonResponse({error: 'Authentication required.'}, 401);
      }
      const {data, error} = await adminClient.auth.getUser(token);
      if (error || !data?.user) {
        return jsonResponse(
          {error: 'Invalid or expired authorization token.'},
          401,
        );
      }
      callerUserId = data.user.id;
    }

    let rawPayload: unknown;
    try {
      rawPayload = await req.json();
    } catch {
      return jsonResponse({error: 'Invalid JSON payload.'}, 400);
    }

    if (
      !rawPayload ||
      typeof rawPayload !== 'object' ||
      Array.isArray(rawPayload)
    ) {
      return jsonResponse({error: 'JSON payload must be an object.'}, 400);
    }

    const payload = rawPayload as Record<string, unknown>;

    if (typeof payload.device_code !== 'string') {
      return jsonResponse({error: 'device_code is required.'}, 400);
    }
    const deviceCode = payload.device_code.trim();
    if (!deviceCode || deviceCode.length > 128) {
      return jsonResponse({error: 'device_code is invalid.'}, 400);
    }

    if (typeof payload.event_type !== 'string') {
      return jsonResponse({error: 'Invalid event_type.'}, 400);
    }
    const eventType = payload.event_type.trim();
    if (!VALID_EVENT_TYPES.has(eventType)) {
      return jsonResponse({error: 'Invalid event_type.'}, 400);
    }

    let source: string;
    if (payload.source === undefined || payload.source === null) {
      source = isTrustedDevice ? 'esp32' : 'simulator';
    } else if (typeof payload.source === 'string') {
      source = payload.source.trim();
    } else {
      return jsonResponse({error: 'Invalid source.'}, 400);
    }

    if (!VALID_SOURCES.has(source)) {
      return jsonResponse({error: 'Invalid source.'}, 400);
    }
    if (!isTrustedDevice && source === 'esp32') {
      return jsonResponse(
        {error: 'Forbidden: esp32 source requires device authentication.'},
        403,
      );
    }

    let occurredAt: string;
    if (payload.occurred_at === undefined || payload.occurred_at === null) {
      occurredAt = new Date().toISOString();
    } else if (typeof payload.occurred_at === 'string') {
      const trimmedDate = payload.occurred_at.trim();
      const parsedMs = Date.parse(trimmedDate);
      if (!trimmedDate || Number.isNaN(parsedMs)) {
        return jsonResponse({error: 'Invalid occurred_at ISO timestamp.'}, 400);
      }
      occurredAt = new Date(parsedMs).toISOString();
    } else {
      return jsonResponse({error: 'Invalid occurred_at ISO timestamp.'}, 400);
    }

    let compartmentSlot = '';
    if (
      payload.compartment !== undefined &&
      payload.compartment !== null &&
      payload.compartment !== ''
    ) {
      if (typeof payload.compartment !== 'string') {
        return jsonResponse({error: 'Invalid compartment slot.'}, 400);
      }
      compartmentSlot = payload.compartment.trim().toLowerCase();
      if (!VALID_SLOTS.has(compartmentSlot)) {
        return jsonResponse({error: 'Invalid compartment slot.'}, 400);
      }
    }
    if (!TELEMETRY_EVENT_TYPES.has(eventType) && !compartmentSlot) {
      return jsonResponse(
        {error: 'compartment is required for non-telemetry sensor events.'},
        400,
      );
    }

    let weightBefore: number | null = null;
    let weightAfter: number | null = null;
    let weightDifference: number | null = null;

    if (eventType === 'weight_changed') {
      weightBefore = parseNonNegativeNumber(payload.weight_before);
      weightAfter = parseNonNegativeNumber(payload.weight_after);
      if (weightBefore === null || weightAfter === null) {
        return jsonResponse(
          {
            error:
              'weight_before and weight_after must be non-negative numbers.',
          },
          400,
        );
      }
      weightDifference = Number((weightBefore - weightAfter).toFixed(3));
    }

    let minWeight = 0.2;
    if (
      payload.minimum_weight_change_grams !== undefined &&
      payload.minimum_weight_change_grams !== null
    ) {
      const parsedMin = parsePositiveNumber(
        payload.minimum_weight_change_grams,
        1000,
      );
      if (parsedMin === null) {
        return jsonResponse(
          {error: 'minimum_weight_change_grams must be a positive number.'},
          400,
        );
      }
      minWeight = parsedMin;
    }

    let windowMins = 120;
    if (
      payload.schedule_window_minutes !== undefined &&
      payload.schedule_window_minutes !== null
    ) {
      const parsedWindow = parsePositiveNumber(
        payload.schedule_window_minutes,
        1440,
      );
      if (parsedWindow === null || !Number.isInteger(parsedWindow)) {
        return jsonResponse(
          {
            error:
              'schedule_window_minutes must be a positive integer up to 1440.',
          },
          400,
        );
      }
      windowMins = parsedWindow;
    }

    // Resolve box and validate ownership
    const {data: box, error: boxErr} = await adminClient
      .from('medicine_boxes')
      .select('id, owner_id, device_code, timezone')
      .eq('device_code', deviceCode)
      .maybeSingle();

    if (boxErr) {
      console.error('Box lookup error:', boxErr.message);
      return jsonResponse({error: 'Failed to look up medicine box.'}, 500);
    }
    if (!box) {
      return jsonResponse(
        {error: 'Medicine box not found for device_code.'},
        404,
      );
    }
    if (callerUserId && box.owner_id !== callerUserId) {
      return jsonResponse(
        {error: 'Forbidden: you do not own this medicine box.'},
        403,
      );
    }

    let compartmentId: string | null = null;
    if (compartmentSlot) {
      const {data: comp, error: compErr} = await adminClient
        .from('compartments')
        .select('id')
        .eq('box_id', box.id)
        .eq('slot_key', compartmentSlot)
        .maybeSingle();

      if (compErr) {
        console.error('Compartment lookup error:', compErr.message);
        return jsonResponse({error: 'Failed to look up compartment.'}, 500);
      }
      if (!comp) {
        return jsonResponse(
          {error: 'Compartment not found for this box.'},
          404,
        );
      }
      compartmentId = String(comp.id);
    }

    const {data: sensorEvent, error: insertErr} = await adminClient
      .from('sensor_events')
      .insert({
        box_id: box.id,
        compartment_id: compartmentId,
        event_type: eventType,
        weight_before: weightBefore,
        weight_after: weightAfter,
        weight_difference: weightDifference,
        source,
        raw_payload: payload,
        occurred_at: occurredAt,
      })
      .select('*')
      .single();

    if (insertErr || !sensorEvent) {
      console.error('Sensor insert error:', insertErr?.message);
      return jsonResponse({error: 'Failed to record sensor event.'}, 500);
    }

    const {data: fusionResult, error: fusionErr} = await adminClient.rpc(
      'process_sensor_event_atomic',
      {
        p_sensor_event_id: sensorEvent.id,
        p_minimum_weight_change_grams: minWeight,
        p_schedule_window_minutes: windowMins,
      },
    );

    if (fusionErr) {
      console.error('Fusion RPC error:', fusionErr.message);
      return jsonResponse(
        {error: 'Failed to process sensor event.', sensor_event: sensorEvent},
        500,
      );
    }

    return jsonResponse(
      {
        status: fusionResult?.status ?? 'processed',
        skipped_duplicate: Boolean(fusionResult?.skipped_duplicate),
        sensor_event: sensorEvent,
        medication_event: fusionResult?.medication_event ?? null,
      },
      201,
    );
  } catch (err) {
    console.error(
      'Unexpected ingest-sensor-event error:',
      err instanceof Error ? err.message : 'unknown',
    );
    return jsonResponse({error: 'Internal server error.'}, 500);
  }
}
