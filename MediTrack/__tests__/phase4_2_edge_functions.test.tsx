/* eslint-env jest */
declare const __dirname: string;
const fs = require('fs');
const path = require('path');

import {
  handleIngestSensorEvent,
  INGEST_CORS_HEADERS,
  type IngestAdminClient,
} from '../../supabase/functions/ingest-sensor-event/handler';
import {
  handleSweepMissedDoses,
  SWEEP_CORS_HEADERS,
  type SweepAdminClient,
} from '../../supabase/functions/sweep-missed-doses/handler';

const TEST_ENV: Record<string, string | undefined> = {
  SUPABASE_URL: 'https://example-project.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-secret-value',
  ESP32_INGEST_SECRET: 'test-device-secret-value',
  CRON_SWEEP_SECRET: 'test-cron-secret-value',
};

function makeRequest(
  url: string,
  options: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
  } = {},
): Request {
  const headerMap = new Map<string, string>();
  for (const [k, v] of Object.entries(options.headers ?? {})) {
    headerMap.set(k.toLowerCase(), v);
  }
  const rawBody = options.body ?? '';
  return {
    method: options.method ?? 'POST',
    url,
    headers: {
      get: (name: string) => headerMap.get(name.toLowerCase()) ?? null,
    },
    json: async () => JSON.parse(rawBody),
    text: async () => rawBody,
  } as unknown as Request;
}

function createMockIngestClient(overrides?: {
  userId?: string | null;
  box?: Record<string, unknown> | null;
  boxError?: {message: string} | null;
  compartment?: Record<string, unknown> | null;
  sensorInsert?: Record<string, unknown> | null;
  sensorInsertError?: {message: string} | null;
  rpcData?: Record<string, unknown> | null;
  rpcError?: {message: string} | null;
}) {
  const insertMock = jest.fn((values: Record<string, unknown>) => ({
    select: jest.fn(() => ({
      single: jest.fn().mockResolvedValue({
        data: overrides?.sensorInsertError
          ? null
          : overrides?.sensorInsert ?? {
              id: 'se-1',
              ...values,
            },
        error: overrides?.sensorInsertError ?? null,
      }),
    })),
  }));

  const rpcMock = jest.fn().mockResolvedValue({
    data: overrides?.rpcError
      ? null
      : overrides?.rpcData ?? {
          status: 'processed',
          skipped_duplicate: false,
          medication_event: {
            id: 'me-1',
            final_status: 'weight_detected',
          },
        },
    error: overrides?.rpcError ?? null,
  });

  const client: IngestAdminClient = {
    auth: {
      getUser: jest.fn().mockResolvedValue({
        data: {
          user: overrides?.userId === null
            ? null
            : {id: overrides?.userId ?? 'user-1'},
        },
        error: overrides?.userId === null ? {message: 'Invalid token'} : null,
      }),
    },
    from: jest.fn((table: string) => {
      if (table === 'medicine_boxes') {
        const builder: any = {
          eq: jest.fn(() => builder),
          maybeSingle: jest.fn().mockResolvedValue({
            data:
              overrides && 'box' in overrides
                ? overrides.box
                : {
                    id: 'box-1',
                    owner_id: 'user-1',
                    device_code: 'MEDBOX_001',
                    timezone: 'Asia/Kolkata',
                  },
            error: overrides?.boxError ?? null,
          }),
        };
        return {
          select: jest.fn(() => builder),
          insert: insertMock,
        };
      }
      if (table === 'compartments') {
        const builder: any = {
          eq: jest.fn(() => builder),
          maybeSingle: jest.fn().mockResolvedValue({
            data:
              overrides && 'compartment' in overrides
                ? overrides.compartment
                : {id: 'comp-1'},
            error: null,
          }),
        };
        return {
          select: jest.fn(() => builder),
          insert: insertMock,
        };
      }
      return {
        select: jest.fn(() => {
          const b: any = {
            eq: jest.fn(() => b),
            maybeSingle: jest.fn().mockResolvedValue({data: null, error: null}),
          };
          return b;
        }),
        insert: insertMock,
      };
    }),
    rpc: rpcMock,
  };

  return {client, insertMock, rpcMock};
}

describe('Phase 4.2 — Edge Functions Entrypoints & Env Readiness', () => {
  test('entrypoints exist and reference expected secrets without hardcoding values', () => {
    const ingestPath = path.resolve(
      __dirname,
      '..',
      '..',
      'supabase',
      'functions',
      'ingest-sensor-event',
      'index.ts',
    );
    const sweepPath = path.resolve(
      __dirname,
      '..',
      '..',
      'supabase',
      'functions',
      'sweep-missed-doses',
      'index.ts',
    );

    const ingestIndex = fs.readFileSync(ingestPath, 'utf8');
    const sweepIndex = fs.readFileSync(sweepPath, 'utf8');

    expect(ingestIndex).toContain("import {handleIngestSensorEvent");
    expect(ingestIndex).toContain("from './handler.ts'");
    expect(sweepIndex).toContain("import {handleSweepMissedDoses");
    expect(sweepIndex).toContain("from './handler.ts'");

    const ingestHandler = fs.readFileSync(
      path.resolve(path.dirname(ingestPath), 'handler.ts'),
      'utf8',
    );
    const sweepHandler = fs.readFileSync(
      path.resolve(path.dirname(sweepPath), 'handler.ts'),
      'utf8',
    );

    expect(ingestHandler).toContain("getEnv('SUPABASE_URL')");
    expect(ingestHandler).toContain("getEnv('SUPABASE_SERVICE_ROLE_KEY')");
    expect(ingestHandler).toContain("getEnv('ESP32_INGEST_SECRET')");
    expect(sweepHandler).toContain("getEnv('SUPABASE_URL')");
    expect(sweepHandler).toContain("getEnv('SUPABASE_SERVICE_ROLE_KEY')");
    expect(sweepHandler).toContain("getEnv('CRON_SWEEP_SECRET')");
  });
});

describe('Phase 4.2 — ingest-sensor-event Edge Function', () => {
  test('handles OPTIONS CORS preflight and rejects non-POST methods', async () => {
    const {client} = createMockIngestClient();
    const deps = {
      getEnv: (k: string) => TEST_ENV[k],
      createAdminClient: () => client,
    };

    const optRes = await handleIngestSensorEvent(
      makeRequest('https://fn.test/ingest-sensor-event', {method: 'OPTIONS'}),
      deps,
    );
    expect(optRes.status).toBe(200);
    expect(optRes.headers.get('Access-Control-Allow-Origin')).toBe(
      INGEST_CORS_HEADERS['Access-Control-Allow-Origin'],
    );
    expect(optRes.headers.get('Access-Control-Allow-Methods')).toBe(
      'POST, OPTIONS',
    );

    const getRes = await handleIngestSensorEvent(
      makeRequest('https://fn.test/ingest-sensor-event', {method: 'GET'}),
      deps,
    );
    expect(getRes.status).toBe(405);
  });

  test('rejects unauthenticated requests and wrong x-device-secret with 401', async () => {
    const {client} = createMockIngestClient();
    const deps = {
      getEnv: (k: string) => TEST_ENV[k],
      createAdminClient: () => client,
    };

    const unauth = await handleIngestSensorEvent(
      makeRequest('https://fn.test/ingest-sensor-event', {
        body: JSON.stringify({device_code: 'MEDBOX_001', event_type: 'device_online'}),
      }),
      deps,
    );
    expect(unauth.status).toBe(401);

    const badSecret = await handleIngestSensorEvent(
      makeRequest('https://fn.test/ingest-sensor-event', {
        headers: {'x-device-secret': 'wrong-secret'},
        body: JSON.stringify({device_code: 'MEDBOX_001', event_type: 'device_online'}),
      }),
      deps,
    );
    expect(badSecret.status).toBe(401);
  });

  test('prevents authenticated app users from spoofing source=esp32 or accessing another user box', async () => {
    const {client} = createMockIngestClient({
      userId: 'user-1',
      box: {
        id: 'box-1',
        owner_id: 'user-1',
        device_code: 'MEDBOX_001',
        timezone: 'Asia/Kolkata',
      },
    });
    const deps = {
      getEnv: (k: string) => TEST_ENV[k],
      createAdminClient: () => client,
    };

    const spoofRes = await handleIngestSensorEvent(
      makeRequest('https://fn.test/ingest-sensor-event', {
        headers: {authorization: 'Bearer user-jwt-token'},
        body: JSON.stringify({
          device_code: 'MEDBOX_001',
          compartment: 'breakfast',
          event_type: 'compartment_opened',
          source: 'esp32',
        }),
      }),
      deps,
    );
    expect(spoofRes.status).toBe(403);
    const spoofJson = await spoofRes.json();
    expect(spoofJson.error).toContain('esp32 source requires device authentication');

    const {client: otherUserClient} = createMockIngestClient({
      userId: 'attacker-user',
      box: {
        id: 'box-1',
        owner_id: 'victim-user',
        device_code: 'MEDBOX_001',
        timezone: 'Asia/Kolkata',
      },
    });
    const crossRes = await handleIngestSensorEvent(
      makeRequest('https://fn.test/ingest-sensor-event', {
        headers: {authorization: 'Bearer attacker-jwt'},
        body: JSON.stringify({
          device_code: 'MEDBOX_001',
          compartment: 'breakfast',
          event_type: 'compartment_opened',
          source: 'simulator',
        }),
      }),
      {
        getEnv: (k: string) => TEST_ENV[k],
        createAdminClient: () => otherUserClient,
      },
    );
    expect(crossRes.status).toBe(403);
  });

  test('validates payload types, device_code, compartment, event_type, weights (including null/empty), and occurred_at', async () => {
    const {client} = createMockIngestClient();
    const deps = {
      getEnv: (k: string) => TEST_ENV[k],
      createAdminClient: () => client,
    };
    const headers = {'x-device-secret': TEST_ENV.ESP32_INGEST_SECRET!};

    const cases = [
      JSON.stringify([]),
      'null',
      JSON.stringify({event_type: 'device_online'}),
      JSON.stringify({device_code: 'MEDBOX_001', event_type: 'invalid_ev'}),
      JSON.stringify({
        device_code: 'MEDBOX_001',
        event_type: 'compartment_opened',
        compartment: 'midnight_snack',
      }),
      JSON.stringify({
        device_code: 'MEDBOX_001',
        event_type: 'compartment_opened',
        occurred_at: 'not-a-date',
      }),
      JSON.stringify({
        device_code: 'MEDBOX_001',
        event_type: 'weight_changed',
        weight_before: null,
        weight_after: 10,
      }),
      JSON.stringify({
        device_code: 'MEDBOX_001',
        event_type: 'weight_changed',
        weight_before: '',
        weight_after: 10,
      }),
      JSON.stringify({
        device_code: 'MEDBOX_001',
        event_type: 'weight_changed',
        weight_before: -1,
        weight_after: 10,
      }),
    ];

    for (const body of cases) {
      const res = await handleIngestSensorEvent(
        makeRequest('https://fn.test/ingest-sensor-event', {headers, body}),
        deps,
      );
      expect(res.status).toBe(400);
    }
  });

  test('allows ESP32 ingestion via x-device-secret, calls process_sensor_event_atomic, and hides DB error internals', async () => {
    const {client, insertMock, rpcMock} = createMockIngestClient();
    const deps = {
      getEnv: (k: string) => TEST_ENV[k],
      createAdminClient: () => client,
    };

    const okRes = await handleIngestSensorEvent(
      makeRequest('https://fn.test/ingest-sensor-event', {
        headers: {'x-device-secret': TEST_ENV.ESP32_INGEST_SECRET!},
        body: JSON.stringify({
          device_code: 'MEDBOX_001',
          compartment: 'breakfast',
          event_type: 'weight_changed',
          weight_before: 12.4,
          weight_after: 10.8,
          occurred_at: '2026-12-05T08:00:00Z',
        }),
      }),
      deps,
    );
    expect(okRes.status).toBe(201);
    const okJson = await okRes.json();
    expect(okJson.status).toBe('processed');
    expect(insertMock).toHaveBeenCalledWith(
      expect.objectContaining({
        source: 'esp32',
        weight_difference: 1.6,
      }),
    );
    expect(rpcMock).toHaveBeenCalledWith('process_sensor_event_atomic', {
      p_sensor_event_id: 'se-1',
      p_minimum_weight_change_grams: 0.2,
      p_schedule_window_minutes: 120,
    });

    // Ensure DB error message is not leaked to HTTP response
    const errSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const {client: errClient} = createMockIngestClient({
      rpcError: {message: 'secret internal postgres relation details'},
    });
    const failRes = await handleIngestSensorEvent(
      makeRequest('https://fn.test/ingest-sensor-event', {
        headers: {'x-device-secret': TEST_ENV.ESP32_INGEST_SECRET!},
        body: JSON.stringify({
          device_code: 'MEDBOX_001',
          event_type: 'device_online',
        }),
      }),
      {
        getEnv: (k: string) => TEST_ENV[k],
        createAdminClient: () => errClient,
      },
    );
    expect(failRes.status).toBe(500);
    const failJson = await failRes.json();
    expect(failJson.error).toBe('Failed to process sensor event.');
    expect(JSON.stringify(failJson)).not.toContain('postgres relation');
    expect(JSON.stringify(failJson)).not.toContain(
      TEST_ENV.SUPABASE_SERVICE_ROLE_KEY,
    );
    errSpy.mockRestore();
  });
});

describe('Phase 4.2 — sweep-missed-doses Edge Function', () => {
  test('handles OPTIONS CORS and rejects non-POST methods', async () => {
    const client: SweepAdminClient = {
      auth: {getUser: jest.fn()},
      rpc: jest.fn(),
    };
    const deps = {
      getEnv: (k: string) => TEST_ENV[k],
      createAdminClient: () => client,
    };

    const optRes = await handleSweepMissedDoses(
      makeRequest('https://fn.test/sweep-missed-doses', {method: 'OPTIONS'}),
      deps,
    );
    expect(optRes.status).toBe(200);
    expect(optRes.headers.get('Access-Control-Allow-Methods')).toBe(
      SWEEP_CORS_HEADERS['Access-Control-Allow-Methods'],
    );

    const getRes = await handleSweepMissedDoses(
      makeRequest('https://fn.test/sweep-missed-doses', {method: 'GET'}),
      deps,
    );
    expect(getRes.status).toBe(405);
  });

  test('rejects unauthenticated requests and wrong x-cron-secret with 401', async () => {
    const rpcMock = jest.fn();
    const client: SweepAdminClient = {
      auth: {getUser: jest.fn().mockResolvedValue({data: {user: null}, error: {message: 'bad'}})},
      rpc: rpcMock,
    };
    const deps = {
      getEnv: (k: string) => TEST_ENV[k],
      createAdminClient: () => client,
    };

    const noAuth = await handleSweepMissedDoses(
      makeRequest('https://fn.test/sweep-missed-doses'),
      deps,
    );
    expect(noAuth.status).toBe(401);

    const badSecret = await handleSweepMissedDoses(
      makeRequest('https://fn.test/sweep-missed-doses', {
        headers: {'x-cron-secret': 'wrong-cron-secret'},
      }),
      deps,
    );
    expect(badSecret.status).toBe(401);
    expect(rpcMock).not.toHaveBeenCalled();
  });

  test('runs global sweep only with CRON_SWEEP_SECRET and never exposes DB errors', async () => {
    const rpcMock = jest.fn().mockResolvedValue({
      data: {status: 'completed', created_count: 2, updated_count: 1},
      error: null,
    });
    const client: SweepAdminClient = {
      auth: {getUser: jest.fn()},
      rpc: rpcMock,
    };

    const res = await handleSweepMissedDoses(
      makeRequest('https://fn.test/sweep-missed-doses', {
        headers: {'x-cron-secret': TEST_ENV.CRON_SWEEP_SECRET!},
        body: JSON.stringify({
          now: '2026-12-05T10:00:00.000Z',
          missed_window_minutes: 120,
        }),
      }),
      {
        getEnv: (k: string) => TEST_ENV[k],
        createAdminClient: () => client,
      },
    );

    expect(res.status).toBe(200);
    expect(rpcMock).toHaveBeenCalledWith('sweep_missed_medication_events', {
      p_now: '2026-12-05T10:00:00.000Z',
      p_missed_window_minutes: 120,
      p_owner_id: null,
    });

    const errSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const failRpc = jest.fn().mockResolvedValue({
      data: null,
      error: {message: 'internal postgres schema leak'},
    });
    const failRes = await handleSweepMissedDoses(
      makeRequest('https://fn.test/sweep-missed-doses', {
        headers: {'x-cron-secret': TEST_ENV.CRON_SWEEP_SECRET!},
      }),
      {
        getEnv: (k: string) => TEST_ENV[k],
        createAdminClient: () => ({auth: {getUser: jest.fn()}, rpc: failRpc}),
      },
    );
    expect(failRes.status).toBe(500);
    const failJson = await failRes.json();
    expect(failJson.error).toBe('Failed to run missed-dose sweep.');
    expect(JSON.stringify(failJson)).not.toContain('postgres schema leak');
    errSpy.mockRestore();
  });

  test('authenticated user caller cannot spoof owner_id or future/past now timestamp', async () => {
    const rpcMock = jest.fn().mockResolvedValue({
      data: {status: 'completed', created_count: 0, updated_count: 0},
      error: null,
    });
    const client: SweepAdminClient = {
      auth: {
        getUser: jest.fn().mockResolvedValue({
          data: {user: {id: 'user-self-1'}},
          error: null,
        }),
      },
      rpc: rpcMock,
    };
    const deps = {
      getEnv: (k: string) => TEST_ENV[k],
      createAdminClient: () => client,
    };

    const crossOwnerRes = await handleSweepMissedDoses(
      makeRequest('https://fn.test/sweep-missed-doses', {
        headers: {authorization: 'Bearer user-jwt'},
        body: JSON.stringify({owner_id: 'victim-user-2'}),
      }),
      deps,
    );
    expect(crossOwnerRes.status).toBe(403);
    expect(rpcMock).not.toHaveBeenCalled();

    const beforeCall = Date.now();
    const spoofNowRes = await handleSweepMissedDoses(
      makeRequest('https://fn.test/sweep-missed-doses', {
        headers: {authorization: 'Bearer user-jwt'},
        body: JSON.stringify({now: '2099-01-01T00:00:00.000Z'}),
      }),
      deps,
    );
    const afterCall = Date.now();
    expect(spoofNowRes.status).toBe(200);
    expect(rpcMock).toHaveBeenCalledTimes(1);
    const rpcArgs = rpcMock.mock.calls[0][1];
    expect(rpcArgs.p_owner_id).toBe('user-self-1');
    const passedMs = Date.parse(rpcArgs.p_now);
    expect(passedMs).toBeGreaterThanOrEqual(beforeCall - 1000);
    expect(passedMs).toBeLessThanOrEqual(afterCall + 1000);
  });

  test('allows telemetry (device_online/device_offline) without compartment, rejects medication events missing compartment, and never falls back on wrong x-device-secret', async () => {
    const {client, insertMock, rpcMock} = createMockIngestClient({
      userId: 'user-1',
      rpcData: {
        status: 'ignored_telemetry',
        skipped_duplicate: false,
        medication_event: null,
      },
    });
    const deps = {
      getEnv: (k: string) => TEST_ENV[k],
      createAdminClient: () => client,
    };

    for (const telemetryType of ['device_online', 'device_offline']) {
      const telRes = await handleIngestSensorEvent(
        makeRequest('https://fn.test/ingest-sensor-event', {
          headers: {'x-device-secret': TEST_ENV.ESP32_INGEST_SECRET!},
          body: JSON.stringify({
            device_code: 'MEDBOX_001',
            event_type: telemetryType,
            source: 'esp32',
          }),
        }),
        deps,
      );
      expect(telRes.status).toBe(201);
      const telJson = await telRes.json();
      expect(telJson.status).toBe('ignored_telemetry');
    }
    expect(insertMock).toHaveBeenCalledWith(
      expect.objectContaining({compartment_id: null, event_type: 'device_online'}),
    );
    expect(rpcMock).toHaveBeenCalledTimes(2);

    for (const medType of ['compartment_opened', 'compartment_closed', 'weight_changed', 'manual_test']) {
      const missingCompRes = await handleIngestSensorEvent(
        makeRequest('https://fn.test/ingest-sensor-event', {
          headers: {'x-device-secret': TEST_ENV.ESP32_INGEST_SECRET!},
          body: JSON.stringify({
            device_code: 'MEDBOX_001',
            event_type: medType,
            weight_before: 10,
            weight_after: 9,
          }),
        }),
        deps,
      );
      expect(missingCompRes.status).toBe(400);
    }

    // Wrong x-device-secret must NOT fall back to Bearer JWT even if Authorization is valid
    const noFallbackRes = await handleIngestSensorEvent(
      makeRequest('https://fn.test/ingest-sensor-event', {
        headers: {
          'x-device-secret': 'wrong-secret',
          authorization: 'Bearer valid-user-jwt',
        },
        body: JSON.stringify({
          device_code: 'MEDBOX_001',
          event_type: 'device_online',
        }),
      }),
      deps,
    );
    expect(noFallbackRes.status).toBe(401);
    expect(client.auth.getUser).not.toHaveBeenCalled();
  });

  test('sweep-missed-doses verifies actual service_role key, rejects forged service_role claim, and blocks fallback on wrong x-cron-secret', async () => {
    const rpcMock = jest.fn().mockResolvedValue({
      data: {status: 'completed', created_count: 1, updated_count: 0},
      error: null,
    });
    const getUserMock = jest.fn().mockResolvedValue({
      data: {user: null},
      error: {message: 'Invalid JWT'},
    });
    const deps = {
      getEnv: (k: string) => TEST_ENV[k],
      createAdminClient: (): SweepAdminClient => ({
        auth: {getUser: getUserMock},
        rpc: rpcMock,
      }),
    };

    // Actual configured SUPABASE_SERVICE_ROLE_KEY bearer succeeds
    const svcRes = await handleSweepMissedDoses(
      makeRequest('https://fn.test/sweep-missed-doses', {
        headers: {authorization: `Bearer ${TEST_ENV.SUPABASE_SERVICE_ROLE_KEY}`},
        body: JSON.stringify({missed_window_minutes: 90}),
      }),
      deps,
    );
    expect(svcRes.status).toBe(200);
    expect(rpcMock).toHaveBeenCalledWith('sweep_missed_medication_events', {
      p_now: expect.any(String),
      p_missed_window_minutes: 90,
      p_owner_id: null,
    });

    // Forged unsigned JWT with {"role":"service_role"} claim must NOT pass service-role check
    const forgedPayload = 'eyJyb2xlIjoic2VydmljZV9yb2xlIn0';
    const forgedToken = `eyJhbGciOiJIUzI1NiJ9.${forgedPayload}.fakesig`;
    const forgedRes = await handleSweepMissedDoses(
      makeRequest('https://fn.test/sweep-missed-doses', {
        headers: {authorization: `Bearer ${forgedToken}`},
      }),
      deps,
    );
    expect(forgedRes.status).toBe(401);
    expect(getUserMock).toHaveBeenCalledWith(forgedToken);

    // Wrong x-cron-secret must NOT fall back to Bearer service_role or user JWT
    const noFallbackRes = await handleSweepMissedDoses(
      makeRequest('https://fn.test/sweep-missed-doses', {
        headers: {
          'x-cron-secret': 'wrong-cron-secret',
          authorization: `Bearer ${TEST_ENV.SUPABASE_SERVICE_ROLE_KEY}`,
        },
      }),
      deps,
    );
    expect(noFallbackRes.status).toBe(401);
    expect(rpcMock).toHaveBeenCalledTimes(1);
  });
});
