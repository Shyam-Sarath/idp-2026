describe('Phase 3 — Medication Event Fusion Rules', () => {
  const {
    evaluateMedicationEventStatus,
  } = require('../src/services/medicationEventService');

  const baseSensor = (
    id: string,
    event_type: string,
    weight_difference: number | null = null,
  ) => ({
    id,
    box_id: 'box-1',
    compartment_id: 'comp-breakfast',
    event_type,
    weight_before: weight_difference !== null ? 12.0 : null,
    weight_after: weight_difference !== null ? 12.0 - weight_difference : null,
    weight_difference,
    source: 'simulator' as const,
    raw_payload: null,
    occurred_at: '2026-12-05T08:05:00.000Z',
  });

  test('1-2. simulated compartment_opened -> opened; compartment_closed preserved', () => {
    const res1 = evaluateMedicationEventStatus({
      sensorEvents: [baseSensor('se-1', 'compartment_opened')],
      hasScheduledMedication: true,
      scheduledFor: '2026-12-05T08:00:00.000Z',
      now: new Date('2026-12-05T08:05:00.000Z'),
    });
    expect(res1.final_status).toBe('opened');
    expect(res1.compartment_opened).toBe(true);
    expect(res1.weight_changed).toBe(false);

    const res2 = evaluateMedicationEventStatus({
      existingEvent: {
        compartment_opened: res1.compartment_opened,
        weight_changed: res1.weight_changed,
        final_status: res1.final_status,
        evidence: res1.evidence,
      },
      sensorEvents: [baseSensor('se-2', 'compartment_closed')],
      hasScheduledMedication: true,
      scheduledFor: '2026-12-05T08:00:00.000Z',
      now: new Date('2026-12-05T08:06:00.000Z'),
    });
    expect(res2.final_status).toBe('opened');
    expect(res2.evidence.compartment_closed).toBe(true);
  });

  test('3-4. combined sequence (open -> weight_changed -> close) yields weight_detected, not auto-verified', () => {
    const res = evaluateMedicationEventStatus({
      sensorEvents: [
        baseSensor('se-1', 'compartment_opened'),
        baseSensor('se-2', 'weight_changed', 0.6),
        baseSensor('se-3', 'compartment_closed'),
      ],
      hasScheduledMedication: true,
      scheduledFor: '2026-12-05T08:00:00.000Z',
      minimumWeightChangeGrams: 0.2,
      now: new Date('2026-12-05T08:05:00.000Z'),
    });
    expect(res.final_status).toBe('weight_detected');
    expect(res.compartment_opened).toBe(true);
    expect(res.weight_changed).toBe(true);
    expect(res.evidence.compartment_closed).toBe(true);
  });

  test('5. weight change below configurable threshold stays opened', () => {
    const res = evaluateMedicationEventStatus({
      sensorEvents: [
        baseSensor('se-1', 'compartment_opened'),
        baseSensor('se-2', 'weight_changed', 0.1),
      ],
      hasScheduledMedication: true,
      scheduledFor: '2026-12-05T08:00:00.000Z',
      minimumWeightChangeGrams: 0.5,
      now: new Date('2026-12-05T08:05:00.000Z'),
    });
    expect(res.final_status).toBe('opened');
    expect(res.weight_changed).toBe(false);
  });

  test('7. conflicting or incomplete sensor evidence yields uncertain', () => {
    // Weight change without compartment opening
    const noOpen = evaluateMedicationEventStatus({
      sensorEvents: [baseSensor('se-1', 'weight_changed', 0.5)],
      hasScheduledMedication: true,
      scheduledFor: '2026-12-05T08:00:00.000Z',
      now: new Date('2026-12-05T08:05:00.000Z'),
    });
    expect(noOpen.final_status).toBe('uncertain');

    // Weight increased instead of decreased
    const weightGain = evaluateMedicationEventStatus({
      sensorEvents: [
        baseSensor('se-1', 'compartment_opened'),
        baseSensor('se-2', 'weight_changed', -0.4),
      ],
      hasScheduledMedication: true,
      scheduledFor: '2026-12-05T08:00:00.000Z',
      now: new Date('2026-12-05T08:05:00.000Z'),
    });
    expect(weightGain.final_status).toBe('uncertain');
  });

  test('8. duplicate sensor event processing is skipped idempotently', () => {
    const ev = baseSensor('se-dup-1', 'compartment_opened');
    const first = evaluateMedicationEventStatus({
      sensorEvents: [ev],
      hasScheduledMedication: true,
      scheduledFor: '2026-12-05T08:00:00.000Z',
    });
    const second = evaluateMedicationEventStatus({
      existingEvent: {
        compartment_opened: first.compartment_opened,
        weight_changed: first.weight_changed,
        final_status: first.final_status,
        evidence: first.evidence,
      },
      sensorEvents: [ev],
      hasScheduledMedication: true,
      scheduledFor: '2026-12-05T08:00:00.000Z',
    });
    expect(second.skippedDuplicate).toBe(true);
    expect(second.evidence.processed_sensor_event_ids).toEqual(['se-dup-1']);
  });

  test('9. unexpected activity without scheduled medication yields unexpected', () => {
    const res = evaluateMedicationEventStatus({
      sensorEvents: [baseSensor('se-1', 'compartment_opened')],
      hasScheduledMedication: false,
      scheduledFor: null,
    });
    expect(res.final_status).toBe('unexpected');
  });

  test('10. scheduled dose window passed without evidence yields missed', () => {
    const res = evaluateMedicationEventStatus({
      sensorEvents: [],
      hasScheduledMedication: true,
      scheduledFor: '2026-12-05T08:00:00.000Z',
      missedWindowMinutes: 60,
      now: new Date('2026-12-05T10:00:00.000Z'),
    });
    expect(res.final_status).toBe('missed');
  });

  test('I. sensor evidence + valid AI detected result yields verified; negative weights rejected', () => {
    const {validateSensorEventInput} = require('../src/services/sensorEventService');
    const negWeight = validateSensorEventInput({
      userId: 'u1',
      boxId: 'b1',
      compartmentId: 'c1',
      eventType: 'weight_changed',
      weightBefore: -1,
      weightAfter: 0.5,
    });
    expect(negWeight.valid).toBe(false);

    const verifiedRes = evaluateMedicationEventStatus({
      existingEvent: {
        camera_action_status: 'detected',
        camera_confidence: 0.92,
      },
      sensorEvents: [
        baseSensor('se-1', 'compartment_opened'),
        baseSensor('se-2', 'weight_changed', 0.6),
      ],
      hasScheduledMedication: true,
      scheduledFor: '2026-12-05T08:00:00.000Z',
    });
    expect(verifiedRes.final_status).toBe('verified');
  });
});

describe('Phase 3 — Sensor Service Ownership & Medication Association', () => {
  beforeEach(() => {
    jest.resetModules();
  });

  test('6 & 11. createSimulatedSensorEvent enforces ownership and processSensorEvent associates compartment medication', async () => {
    const boxMaybeSingle = jest.fn().mockResolvedValue({data: null, error: null});
    const boxEq2 = jest.fn(() => ({maybeSingle: boxMaybeSingle}));
    const boxEq1 = jest.fn(() => ({eq: boxEq2}));

    const medsEq2 = jest.fn().mockResolvedValue({
      data: [
        {
          id: 'med-1',
          owner_id: 'user-1',
          compartment_id: 'comp-1',
          medicine_name: 'Medicine A',
          dosage_text: '1 tablet',
          quantity_per_dose: 1,
          schedule_time: '08:00:00',
          schedule_label: 'Breakfast',
          active: true,
          notes: null,
        },
      ],
      error: null,
    });
    const medsEq1 = jest.fn(() => ({eq: medsEq2}));

    const existingMaybeSingle = jest.fn().mockResolvedValue({data: null, error: null});
    const existingLimit = jest.fn(() => ({maybeSingle: existingMaybeSingle}));
    const existingOrder = jest.fn(() => ({limit: existingLimit}));
    const existingIs = jest.fn(() => ({order: existingOrder}));
    const existingMedEq = jest.fn(() => ({order: existingOrder, is: existingIs}));
    const existingLte = jest.fn(() => ({
      eq: existingMedEq,
      order: existingOrder,
    }));
    const existingGte = jest.fn(() => ({lte: existingLte}));
    const existingEq1 = jest.fn(() => ({gte: existingGte}));

    const insertSingle = jest.fn().mockResolvedValue({
      data: {
        id: 'me-1',
        owner_id: 'user-1',
        box_id: 'box-1',
        medication_id: 'med-1',
        compartment_id: 'comp-1',
        final_status: 'opened',
        source: 'simulator',
        compartment_opened: true,
        weight_changed: false,
        evidence: {processed_sensor_event_ids: ['se-1']},
        recorded_at: '2026-12-05T08:02:00.000Z',
      },
      error: null,
    });
    const insertSelect = jest.fn(() => ({single: insertSingle}));
    const insertFn = jest.fn(() => ({select: insertSelect}));

    jest.doMock('../src/services/supabase', () => ({
      isSupabaseConfigured: true,
      supabase: {
        from: jest.fn((table: string) => {
          if (table === 'medicine_boxes') {
            return {select: jest.fn(() => ({eq: boxEq1}))};
          }
          if (table === 'medications') {
            return {select: jest.fn(() => ({eq: medsEq1}))};
          }
          return {
            select: jest.fn(() => ({eq: existingEq1})),
            insert: insertFn,
          };
        }),
      },
    }));

    const {createSimulatedSensorEvent} = require('../src/services/sensorEventService');
    const {processSensorEvent} = require('../src/services/medicationEventService');

    const denied = await createSimulatedSensorEvent({
      userId: 'user-1',
      boxId: 'foreign-box',
      compartmentId: 'comp-1',
      eventType: 'compartment_opened',
    });
    expect(denied.event).toBeNull();
    expect(denied.error).toContain('does not belong to your account');

    const processed = await processSensorEvent('user-1', {
      id: 'se-1',
      box_id: 'box-1',
      compartment_id: 'comp-1',
      event_type: 'compartment_opened',
      weight_before: null,
      weight_after: null,
      weight_difference: null,
      source: 'simulator',
      raw_payload: null,
      occurred_at: new Date(2026, 11, 5, 8, 5, 0).toISOString(),
    });
    expect(processed.error).toBeNull();
    expect(processed.event?.medication_id).toBe('med-1');
    expect(processed.event?.final_status).toBe('opened');

    // Sequence G: activity outside schedule window (e.g. 23:00 vs 08:00) -> unexpected
    insertSingle.mockResolvedValueOnce({
      data: {
        id: 'me-2',
        owner_id: 'user-1',
        box_id: 'box-1',
        medication_id: null,
        compartment_id: 'comp-1',
        final_status: 'unexpected',
        source: 'simulator',
        compartment_opened: true,
        weight_changed: false,
        evidence: {processed_sensor_event_ids: ['se-out-1']},
        recorded_at: new Date(2026, 11, 5, 23, 0, 0).toISOString(),
      },
      error: null,
    });
    const outOfWindow = await processSensorEvent('user-1', {
      id: 'se-out-1',
      box_id: 'box-1',
      compartment_id: 'comp-1',
      event_type: 'compartment_opened',
      weight_before: null,
      weight_after: null,
      weight_difference: null,
      source: 'simulator',
      raw_payload: null,
      occurred_at: new Date(2026, 11, 5, 23, 0, 0).toISOString(),
    });
    expect(outOfWindow.event?.final_status).toBe('unexpected');
    expect(outOfWindow.event?.medication_id).toBeNull();
  });
});

describe('Phase 3 — History Filters, Reports & Demo/Mock Mode Isolation', () => {
  test('13. filterHistoryEvents filters by date range, status, and medication', () => {
    const {filterHistoryEvents} = require('../src/screens/HistoryScreen');
    const now = new Date('2026-12-05T12:00:00.000Z');
    const events = [
      {
        id: '1',
        medication_id: 'm1',
        final_status: 'verified',
        recorded_at: '2026-12-05T08:00:00.000Z',
      },
      {
        id: '2',
        medication_id: 'm2',
        final_status: 'missed',
        recorded_at: '2026-12-01T08:00:00.000Z',
      },
      {
        id: '3',
        medication_id: 'm1',
        final_status: 'opened',
        recorded_at: '2026-11-15T08:00:00.000Z',
      },
    ];

    expect(
      filterHistoryEvents(events, {
        range: 'today',
        status: 'all',
        medicationId: 'all',
        now,
      }).map((e: {id: string}) => e.id),
    ).toEqual(['1']);

    expect(
      filterHistoryEvents(events, {
        range: '7d',
        status: 'missed',
        medicationId: 'all',
        now,
      }).map((e: {id: string}) => e.id),
    ).toEqual(['2']);

    expect(
      filterHistoryEvents(events, {
        range: '30d',
        status: 'all',
        medicationId: 'm1',
        now,
      }).map((e: {id: string}) => e.id),
    ).toEqual(['1', '3']);
  });

  test('14. computeReportMetrics handles empty and populated datasets without fabricating data', () => {
    const {computeReportMetrics} = require('../src/utils/reportMetrics');
    const ref = new Date('2026-12-05T12:00:00.000Z');

    const empty = computeReportMetrics([], [], ref);
    expect(empty.totalEvents).toBe(0);
    expect(empty.completionRatePct).toBe(0);
    expect(empty.sensorEventTotal).toBe(0);
    expect(empty.dailyTrends).toHaveLength(7);
    expect(empty.dailyTrends.every((d: {total: number}) => d.total === 0)).toBe(
      true,
    );

    const populated = computeReportMetrics(
      [
        {
          id: 'e1',
          final_status: 'verified',
          recorded_at: '2026-12-05T08:00:00.000Z',
          compartments: {display_name: 'Breakfast'},
        },
        {
          id: 'e2',
          final_status: 'missed',
          recorded_at: '2026-12-05T13:00:00.000Z',
          compartments: {display_name: 'Lunch'},
        },
      ],
      [
        {id: 's1', event_type: 'compartment_opened'},
        {id: 's2', event_type: 'weight_changed'},
      ],
      ref,
    );
    expect(populated.totalEvents).toBe(2);
    expect(populated.completionRatePct).toBe(50);
    expect(populated.statusCounts.verified).toBe(1);
    expect(populated.statusCounts.missed).toBe(1);
    expect(populated.compartmentCounts.Breakfast).toBe(1);
    expect(populated.compartmentCounts.Lunch).toBe(1);
    expect(populated.sensorEventTotal).toBe(2);
  });

  test('12. Demo/Mock Mode SensorSimulatorScreen never calls Supabase', async () => {
    jest.resetModules();
    const fromSpy = jest.fn();

    jest.doMock('../src/services/supabase', () => ({
      isSupabaseConfigured: false,
      supabase: {from: fromSpy},
    }));

    const React = require('react');
    const ReactTestRenderer = require('react-test-renderer');
    jest.doMock('@react-navigation/native', () => ({
      useFocusEffect: (cb: () => void) => {
        React.useEffect(() => cb(), [cb]);
      },
    }));

    const AsyncStorage = require('@react-native-async-storage/async-storage');
    await AsyncStorage.setItem('@meditrack/demo_mock_mode', 'true');

    const {MockModeProvider} = require('../src/context/MockModeContext');
    const {AuthProvider} = require('../src/context/AuthContext');
    const SensorSimulatorScreen =
      require('../src/screens/SensorSimulatorScreen').default;

    let tree: any;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        React.createElement(
          MockModeProvider,
          null,
          React.createElement(
            AuthProvider,
            null,
            React.createElement(SensorSimulatorScreen, {
              navigation: {goBack: jest.fn()},
            }),
          ),
        ),
      );
    });

    const {Text} = require('react-native');
    const text = tree.root
      .findAllByType(Text)
      .map((n: {props: {children: unknown}}) => String(n.props.children ?? ''))
      .join(' ');
    expect(text).toContain('DEMO/MOCK MODE');
    expect(text).toContain('Run Combined Sequence');
    expect(fromSpy).not.toHaveBeenCalled();
  });
});
