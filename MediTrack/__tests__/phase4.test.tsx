describe('Phase 4 — Atomic Fusion RPC, Concurrency, Duplicates & Authorization', () => {
  beforeEach(() => {
    jest.resetModules();
  });

  const sampleSensorEvent = {
    id: 'se-atomic-1',
    box_id: 'box-1',
    compartment_id: 'comp-1',
    event_type: 'weight_changed' as const,
    weight_before: 12.4,
    weight_after: 11.8,
    weight_difference: 0.6,
    source: 'simulator' as const,
    raw_payload: null,
    occurred_at: '2026-12-05T02:35:00.000Z',
  };

  test('1 & 5. atomic RPC processes valid sensor evidence to weight_detected (never verified) and marks duplicate on repeat', async () => {
    const rpcResultEvent = {
      id: 'me-atomic-1',
      owner_id: 'user-1',
      box_id: 'box-1',
      medication_id: 'med-1',
      compartment_id: 'comp-1',
      final_status: 'weight_detected',
      compartment_opened: true,
      weight_changed: true,
      camera_action_status: null,
      source: 'simulator',
    };

    const rpcMock = jest
      .fn()
      .mockResolvedValueOnce({
        data: {
          status: 'processed',
          skipped_duplicate: false,
          medication_event: rpcResultEvent,
        },
        error: null,
      })
      .mockResolvedValueOnce({
        data: {
          status: 'duplicate',
          skipped_duplicate: true,
          medication_event: rpcResultEvent,
        },
        error: null,
      });

    const maybeSingleMock = jest.fn().mockResolvedValue({
      data: rpcResultEvent,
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

    const {processSensorEvent} = require('../src/services/medicationEventService');

    const first = await processSensorEvent('user-1', sampleSensorEvent);
    expect(first.error).toBeNull();
    expect(first.skippedDuplicate).toBe(false);
    expect(first.event?.final_status).toBe('weight_detected');
    expect(first.event?.final_status).not.toBe('verified');

    const second = await processSensorEvent('user-1', sampleSensorEvent);
    expect(second.error).toBeNull();
    expect(second.skippedDuplicate).toBe(true);
    expect(second.event?.id).toBe('me-atomic-1');
  });

  test('2. concurrent requests processing the same sensor event result in one processed and one skipped duplicate', async () => {
    let callCount = 0;
    const rpcResultEvent = {
      id: 'me-concurrent-1',
      owner_id: 'user-1',
      final_status: 'opened',
      compartment_opened: true,
      weight_changed: false,
    };

    const rpcMock = jest.fn().mockImplementation(async () => {
      callCount += 1;
      if (callCount === 1) {
        return {
          data: {
            status: 'processed',
            skipped_duplicate: false,
            medication_event: rpcResultEvent,
          },
          error: null,
        };
      }
      return {
        data: {
          status: 'duplicate',
          skipped_duplicate: true,
          medication_event: rpcResultEvent,
        },
        error: null,
      };
    });

    const maybeSingleMock = jest.fn().mockResolvedValue({
      data: rpcResultEvent,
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

    const {processSensorEvent} = require('../src/services/medicationEventService');
    const [r1, r2] = await Promise.all([
      processSensorEvent('user-1', sampleSensorEvent),
      processSensorEvent('user-1', sampleSensorEvent),
    ]);

    expect(rpcMock).toHaveBeenCalledTimes(2);
    const duplicates = [r1, r2].filter(r => r.skippedDuplicate);
    const processed = [r1, r2].filter(r => !r.skippedDuplicate);
    expect(processed).toHaveLength(1);
    expect(duplicates).toHaveLength(1);
  });

  test('3 & 4. handles invalid_event and cross-user authorization errors cleanly', async () => {
    const rpcMock = jest
      .fn()
      .mockResolvedValueOnce({
        data: {
          status: 'invalid_event',
          skipped_duplicate: false,
          error: 'Invalid weight measurement on weight_changed sensor event.',
        },
        error: null,
      })
      .mockResolvedValueOnce({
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

    const invalidRes = await processSensorEvent('user-1', sampleSensorEvent);
    expect(invalidRes.event).toBeNull();
    expect(invalidRes.error).toContain('Invalid weight measurement');

    const crossUserRes = await processSensorEvent('attacker-user', sampleSensorEvent);
    expect(crossUserRes.event).toBeNull();
    expect(crossUserRes.error).toContain('Not authorized');
  });

  test('6. combined sensor and AI detected evidence evaluates to verified', () => {
    const {
      evaluateMedicationEventStatus,
    } = require('../src/services/medicationEventService');

    const sensorOnly = evaluateMedicationEventStatus({
      sensorEvents: [
        {...sampleSensorEvent, id: 's1', event_type: 'compartment_opened'},
        {...sampleSensorEvent, id: 's2', event_type: 'weight_changed', weight_difference: 0.6},
      ],
      hasScheduledMedication: true,
      scheduledFor: '2026-12-05T02:30:00.000Z',
    });
    expect(sensorOnly.final_status).toBe('weight_detected');

    const combined = evaluateMedicationEventStatus({
      existingEvent: {
        camera_action_status: 'detected',
        camera_confidence: 0.94,
      },
      sensorEvents: [
        {...sampleSensorEvent, id: 's1', event_type: 'compartment_opened'},
        {...sampleSensorEvent, id: 's2', event_type: 'weight_changed', weight_difference: 0.6},
      ],
      hasScheduledMedication: true,
      scheduledFor: '2026-12-05T02:30:00.000Z',
    });
    expect(combined.final_status).toBe('verified');
  });

  test('conflicting negative weight persists uncertain even after subsequent compartment_closed', () => {
    const {
      evaluateMedicationEventStatus,
    } = require('../src/services/medicationEventService');

    const step1 = evaluateMedicationEventStatus({
      sensorEvents: [
        {...sampleSensorEvent, id: 's-open', event_type: 'compartment_opened'},
        {
          ...sampleSensorEvent,
          id: 's-gain',
          event_type: 'weight_changed',
          weight_difference: -0.5,
        },
      ],
      hasScheduledMedication: true,
      scheduledFor: '2026-12-05T02:30:00.000Z',
    });
    expect(step1.final_status).toBe('uncertain');
    expect(step1.evidence.conflicting_weight).toBe(true);

    const step2 = evaluateMedicationEventStatus({
      existingEvent: {
        compartment_opened: step1.compartment_opened,
        weight_changed: step1.weight_changed,
        final_status: step1.final_status,
        evidence: step1.evidence,
      },
      sensorEvents: [
        {...sampleSensorEvent, id: 's-close', event_type: 'compartment_closed'},
      ],
      hasScheduledMedication: true,
      scheduledFor: '2026-12-05T02:30:00.000Z',
    });
    expect(step2.final_status).toBe('uncertain');
    expect(step2.evidence.compartment_closed).toBe(true);
  });
});

describe('Phase 4 — Missed-Dose Sweep, Timezone/DST & Edge Ingestion', () => {
  beforeEach(() => {
    jest.resetModules();
  });

  test('7 & 8. sweepMissedDoses invokes server RPC scoped to owner and prevents duplicates on repeat', async () => {
    const rpcMock = jest
      .fn()
      .mockResolvedValueOnce({
        data: {status: 'completed', created_count: 2, updated_count: 1},
        error: null,
      })
      .mockResolvedValueOnce({
        data: {status: 'completed', created_count: 0, updated_count: 0},
        error: null,
      });

    jest.doMock('../src/services/supabase', () => ({
      isSupabaseConfigured: true,
      supabase: {rpc: rpcMock},
    }));

    const {sweepMissedDoses} = require('../src/services/medicationEventService');
    const now = new Date('2026-12-05T15:00:00.000Z');

    const first = await sweepMissedDoses('user-1', {now, missedWindowMinutes: 120});
    expect(first).toEqual({createdCount: 2, updatedCount: 1, error: null});
    expect(rpcMock).toHaveBeenCalledWith('sweep_missed_medication_events', {
      p_now: '2026-12-05T15:00:00.000Z',
      p_missed_window_minutes: 120,
      p_owner_id: 'user-1',
    });

    const repeat = await sweepMissedDoses('user-1', {now, missedWindowMinutes: 120});
    expect(repeat).toEqual({createdCount: 0, updatedCount: 0, error: null});
  });

  test('9. computeScheduledIsoInTimezone handles Asia/Kolkata and DST transitions accurately', () => {
    const {
      computeScheduledIsoInTimezone,
    } = require('../src/services/medicationEventService');

    // 08:00 Asia/Kolkata (+05:30) == 02:30 UTC
    const kolkataIso = computeScheduledIsoInTimezone(
      '08:00:00',
      new Date('2026-12-05T06:00:00.000Z'),
      'Asia/Kolkata',
    );
    expect(kolkataIso).toBe('2026-12-05T02:30:00.000Z');

    // America/New_York winter (EST, UTC-5): 08:00 -> 13:00 UTC
    const nyWinterIso = computeScheduledIsoInTimezone(
      '08:00:00',
      new Date('2026-01-15T15:00:00.000Z'),
      'America/New_York',
    );
    expect(nyWinterIso).toBe('2026-01-15T13:00:00.000Z');

    // America/New_York summer (EDT, UTC-4): 08:00 -> 12:00 UTC
    const nySummerIso = computeScheduledIsoInTimezone(
      '08:00:00',
      new Date('2026-07-15T15:00:00.000Z'),
      'America/New_York',
    );
    expect(nySummerIso).toBe('2026-07-15T12:00:00.000Z');
  });

  test('10. ingestSensorEventViaEdgeFunction validates inputs and preserves ESP32/simulator contract', async () => {
    const invokeMock = jest.fn().mockResolvedValue({
      data: {
        status: 'processed',
        skipped_duplicate: false,
        sensor_event: {id: 'se-edge-1', source: 'esp32'},
        medication_event: {id: 'me-edge-1', final_status: 'weight_detected'},
      },
      error: null,
    });

    jest.doMock('../src/services/supabase', () => ({
      isSupabaseConfigured: true,
      supabase: {functions: {invoke: invokeMock}},
    }));

    const {
      ingestSensorEventViaEdgeFunction,
    } = require('../src/services/sensorEventService');

    const bad = await ingestSensorEventViaEdgeFunction({
      deviceCode: 'MEDBOX_001',
      compartmentSlot: 'breakfast',
      eventType: 'weight_changed',
      weightBefore: -5,
      weightAfter: 10,
      source: 'esp32',
    });
    expect(bad.error).toContain('non-negative');
    expect(invokeMock).not.toHaveBeenCalled();

    const good = await ingestSensorEventViaEdgeFunction({
      deviceCode: 'MEDBOX_001',
      compartmentSlot: 'breakfast',
      eventType: 'weight_changed',
      weightBefore: 12.4,
      weightAfter: 10.8,
      occurredAt: '2026-09-17T08:02:24Z',
      source: 'esp32',
    });
    expect(good.error).toBeNull();
    expect(good.medicationEvent?.final_status).toBe('weight_detected');
    expect(invokeMock).toHaveBeenCalledWith('ingest-sensor-event', {
      body: expect.objectContaining({
        device_code: 'MEDBOX_001',
        compartment: 'breakfast',
        event_type: 'weight_changed',
        weight_difference: 1.6,
        source: 'esp32',
      }),
    });
  });
});
