declare const __dirname: string;
const fs = require('fs');
const path = require('path');

describe('Phase 4.1 — SQL Migration Security & Revoke Verification', () => {
  const sqlPath = path.resolve(
    __dirname,
    '..',
    '..',
    'supabase',
    'migrations',
    '20260917000005_phase4_1_revoke_anon_rpc.sql',
  );
  const sql = fs.readFileSync(sqlPath, 'utf8');

  test('1. explicitly revokes EXECUTE from public and anon on exact signatures', () => {
    expect(sql).toContain(
      'revoke all on function public.process_sensor_event_atomic(uuid, numeric, integer) from public, anon;',
    );
    expect(sql).toContain(
      'grant execute on function public.process_sensor_event_atomic(uuid, numeric, integer) to authenticated, service_role;',
    );

    expect(sql).toContain(
      'revoke all on function public.sweep_missed_medication_events(timestamptz, integer, uuid) from public, anon;',
    );
    expect(sql).toContain(
      'grant execute on function public.sweep_missed_medication_events(timestamptz, integer, uuid) to authenticated, service_role;',
    );

    expect(sql).toContain(
      'revoke all on function public.prevent_caregiver_link_reassignment() from public, anon, authenticated;',
    );
  });

  test('2. rejects anon and unauthenticated null-uid callers with SQLSTATE 42501 without relying on current_user', () => {
    expect(sql).toContain("if v_jwt_role = 'anon' then");
    expect(sql).toContain("using errcode = '42501';");
    expect(sql).toContain("v_jwt_role = 'service_role'");
    expect(sql).toContain(
      "(v_jwt_role is null and session_user in ('postgres', 'supabase_admin'))",
    );
    expect(sql).not.toMatch(/\bcurrent_user\b/);
  });
});

describe('Phase 4.1 — RPC Caller Isolation & Idempotency Regression', () => {
  beforeEach(() => {
    jest.resetModules();
  });

  const sampleEvent = {
    id: 'se-41-1',
    box_id: 'box-1',
    compartment_id: 'comp-1',
    event_type: 'compartment_opened' as const,
    weight_before: null,
    weight_after: null,
    weight_difference: null,
    source: 'simulator' as const,
    raw_payload: null,
    occurred_at: '2026-12-05T08:00:00.000Z',
  };

  test('1-2. anon/unauthenticated 42501 error from RPC is propagated and never falls back to client fusion', async () => {
    const rpcMock = jest.fn().mockResolvedValue({
      data: null,
      error: {
        code: '42501',
        message: 'permission denied for function process_sensor_event_atomic',
      },
    });
    const fromSpy = jest.fn();

    jest.doMock('../src/services/supabase', () => ({
      isSupabaseConfigured: true,
      supabase: {rpc: rpcMock, from: fromSpy},
    }));

    const {processSensorEvent} = require('../src/services/medicationEventService');
    const res = await processSensorEvent('anon-caller', sampleEvent);

    expect(res.event).toBeNull();
    expect(res.skippedDuplicate).toBe(false);
    expect(res.error).toContain('permission denied');
    expect(fromSpy).not.toHaveBeenCalled();
  });

  test('3. cross-user authenticated attempt is rejected with 42501 and does not modify records', async () => {
    const rpcMock = jest.fn().mockResolvedValue({
      data: null,
      error: {
        code: '42501',
        message: 'Not authorized to process events for this medicine box.',
      },
    });

    jest.doMock('../src/services/supabase', () => ({
      isSupabaseConfigured: true,
      supabase: {rpc: rpcMock},
    }));

    const {processSensorEvent} = require('../src/services/medicationEventService');
    const res = await processSensorEvent('other-user-id', sampleEvent);

    expect(res.event).toBeNull();
    expect(res.error).toBe(
      'Not authorized to process events for this medicine box.',
    );
  });

  test('4-6. trusted invocation preserves duplicate protection and missed-dose sweep', async () => {
    const medEvent = {
      id: 'me-41-1',
      owner_id: 'user-1',
      final_status: 'opened',
      compartment_opened: true,
      weight_changed: false,
    };

    const rpcMock = jest
      .fn()
      .mockResolvedValueOnce({
        data: {
          status: 'processed',
          skipped_duplicate: false,
          medication_event: medEvent,
        },
        error: null,
      })
      .mockResolvedValueOnce({
        data: {
          status: 'duplicate',
          skipped_duplicate: true,
          medication_event: medEvent,
        },
        error: null,
      })
      .mockResolvedValueOnce({
        data: {status: 'completed', created_count: 1, updated_count: 0},
        error: null,
      });

    const maybeSingleMock = jest.fn().mockResolvedValue({
      data: medEvent,
      error: null,
    });
    const eq2 = jest.fn(() => ({maybeSingle: maybeSingleMock}));
    const eq1 = jest.fn(() => ({eq: eq2}));

    jest.doMock('../src/services/supabase', () => ({
      isSupabaseConfigured: true,
      supabase: {
        rpc: rpcMock,
        from: jest.fn(() => ({select: jest.fn(() => ({eq: eq1}))})),
      },
    }));

    const {
      processSensorEvent,
      sweepMissedDoses,
    } = require('../src/services/medicationEventService');

    const first = await processSensorEvent('user-1', sampleEvent);
    expect(first.skippedDuplicate).toBe(false);
    expect(first.event?.final_status).toBe('opened');

    const dup = await processSensorEvent('user-1', sampleEvent);
    expect(dup.skippedDuplicate).toBe(true);

    const sweep = await sweepMissedDoses('user-1');
    expect(sweep).toEqual({createdCount: 1, updatedCount: 0, error: null});
  });

  test('sweepMissedDoses rejects unauthorized 42501 error cleanly', async () => {
    const rpcMock = jest.fn().mockResolvedValue({
      data: null,
      error: {
        code: '42501',
        message: 'permission denied for function sweep_missed_medication_events',
      },
    });

    jest.doMock('../src/services/supabase', () => ({
      isSupabaseConfigured: true,
      supabase: {rpc: rpcMock},
    }));

    const {sweepMissedDoses} = require('../src/services/medicationEventService');
    const res = await sweepMissedDoses('user-1');
    expect(res.createdCount).toBe(0);
    expect(res.updatedCount).toBe(0);
    expect(res.error).toContain('permission denied');
  });
});
