describe('Phase 2 — Validation & Helpers', () => {
  test('normalizes 12h and 24h schedule times and rejects invalid values', () => {
    const {
      normalizeScheduleTime,
      formatTimeDisplay,
      validateMedicationInput,
      validateMedicineBoxInput,
    } = require('../src/utils/validation');

    expect(normalizeScheduleTime('08:00 AM')).toBe('08:00:00');
    expect(normalizeScheduleTime('01:30 PM')).toBe('13:30:00');
    expect(normalizeScheduleTime('20:15')).toBe('20:15:00');
    expect(normalizeScheduleTime('99:99')).toBeNull();

    expect(formatTimeDisplay('08:00:00')).toBe('08:00 AM');
    expect(formatTimeDisplay('20:00:00')).toBe('08:00 PM');

    const badMed = validateMedicationInput({
      medicine_name: '',
      schedule_time: 'invalid',
      schedule_label: '',
      quantity_per_dose: '-2',
    });
    expect(badMed.valid).toBe(false);
    expect(badMed.errors.medicine_name).toBeDefined();
    expect(badMed.errors.schedule_time).toBeDefined();
    expect(badMed.errors.schedule_label).toBeDefined();
    expect(badMed.errors.quantity_per_dose).toBeDefined();

    const goodMed = validateMedicationInput({
      medicine_name: 'Metformin 500mg',
      dosage_text: '1 tablet',
      quantity_per_dose: 1,
      schedule_time: '08:00 AM',
      schedule_label: 'Breakfast',
      compartment_id: 'comp-1',
    });
    expect(goodMed.valid).toBe(true);
    expect(goodMed.data?.schedule_time).toBe('08:00:00');

    expect(validateMedicineBoxInput({name: 'A'}).valid).toBe(false);
    expect(
      validateMedicineBoxInput({name: 'Home Box', device_code: 'MEDBOX_01'})
        .valid,
    ).toBe(true);
  });
});

describe('Phase 2 — Medicine Box & Medication Services', () => {
  beforeEach(() => {
    jest.resetModules();
  });

  test('createMedicineBox calls atomic RPC and returns 3 compartments', async () => {
    const mockBox = {
      id: 'box-1',
      owner_id: 'user-1',
      device_code: 'MEDBOX-ABC123',
      name: 'My Medicine Box',
      timezone: 'Asia/Kolkata',
      is_online: false,
      last_seen_at: null,
    };
    const mockComps = [
      {id: 'c1', box_id: 'box-1', slot_key: 'breakfast', display_name: 'Breakfast', sort_order: 1},
      {id: 'c2', box_id: 'box-1', slot_key: 'lunch', display_name: 'Lunch', sort_order: 2},
      {id: 'c3', box_id: 'box-1', slot_key: 'dinner', display_name: 'Dinner', sort_order: 3},
    ];

    const rpcMock = jest.fn().mockResolvedValue({data: mockBox, error: null});
    const boxMaybeSingleMock = jest.fn().mockResolvedValue({data: null, error: null});
    const boxLimitMock = jest.fn(() => ({maybeSingle: boxMaybeSingleMock}));
    const boxOrderMock = jest.fn(() => ({limit: boxLimitMock}));
    const boxEqMock = jest.fn(() => ({order: boxOrderMock}));

    const orderMock = jest.fn().mockResolvedValue({data: mockComps, error: null});
    const eqMock = jest.fn(() => ({order: orderMock}));

    const fromMock = jest.fn((table: string) => {
      if (table === 'medicine_boxes') {
        return {select: jest.fn(() => ({eq: boxEqMock}))};
      }
      return {select: jest.fn(() => ({eq: eqMock}))};
    });

    jest.doMock('../src/services/supabase', () => ({
      isSupabaseConfigured: true,
      supabase: {rpc: rpcMock, from: fromMock},
    }));

    const {createMedicineBox, getHonestBoxStatus} = require('../src/services/medicineBoxService');
    const res = await createMedicineBox({
      userId: 'user-1',
      name: 'My Medicine Box',
      deviceCode: 'MEDBOX-ABC123',
      timezone: 'Asia/Kolkata',
    });

    expect(rpcMock).toHaveBeenCalledWith('create_medicine_box_with_compartments', {
      p_name: 'My Medicine Box',
      p_device_code: 'MEDBOX-ABC123',
      p_timezone: 'Asia/Kolkata',
    });
    expect(res.error).toBeNull();
    expect(res.box?.id).toBe('box-1');
    expect(res.compartments.map((c: {slot_key: string}) => c.slot_key)).toEqual([
      'breakfast',
      'lunch',
      'dinner',
    ]);
    expect(getHonestBoxStatus(res.box, false)).toBe('Not connected');
    expect(getHonestBoxStatus(res.box, true)).toBe('Demo mode');
  });

  test('createMedicineBox fallback uses upsert onConflict box_id,slot_key to prevent duplicates', async () => {
    const mockBox = {
      id: 'box-2',
      owner_id: 'user-1',
      device_code: 'MEDBOX-XYZ999',
      name: 'Fallback Box',
      timezone: 'Asia/Kolkata',
      is_online: false,
      last_seen_at: null,
    };

    const rpcMock = jest.fn().mockResolvedValue({
      data: null,
      error: {code: 'PGRST202', message: 'Function not found'},
    });
    const boxSingleMock = jest.fn().mockResolvedValue({data: mockBox, error: null});
    const boxSelectMock = jest.fn(() => ({single: boxSingleMock}));
    const boxInsertMock = jest.fn(() => ({select: boxSelectMock}));

    const compOrderMock = jest.fn().mockResolvedValue({
      data: [
        {id: 'c1', box_id: 'box-2', slot_key: 'breakfast', display_name: 'Breakfast', sort_order: 1},
        {id: 'c2', box_id: 'box-2', slot_key: 'lunch', display_name: 'Lunch', sort_order: 2},
        {id: 'c3', box_id: 'box-2', slot_key: 'dinner', display_name: 'Dinner', sort_order: 3},
      ],
      error: null,
    });
    const compSelectMock = jest.fn(() => ({order: compOrderMock}));
    const compUpsertMock = jest.fn(() => ({select: compSelectMock}));

    const boxMaybeSingleMock = jest.fn().mockResolvedValue({data: null, error: null});
    const boxLimitMock = jest.fn(() => ({maybeSingle: boxMaybeSingleMock}));
    const boxOrderMock = jest.fn(() => ({limit: boxLimitMock}));
    const boxEqMock = jest.fn(() => ({order: boxOrderMock}));

    const fromMock = jest.fn((table: string) => {
      if (table === 'medicine_boxes') {
        return {
          select: jest.fn(() => ({eq: boxEqMock})),
          insert: boxInsertMock,
        };
      }
      return {upsert: compUpsertMock};
    });

    jest.doMock('../src/services/supabase', () => ({
      isSupabaseConfigured: true,
      supabase: {rpc: rpcMock, from: fromMock},
    }));

    const {createMedicineBox} = require('../src/services/medicineBoxService');
    const res = await createMedicineBox({
      userId: 'user-1',
      name: 'Fallback Box',
      deviceCode: 'MEDBOX-XYZ999',
    });

    expect(compUpsertMock).toHaveBeenCalledWith(
      expect.any(Array),
      expect.objectContaining({onConflict: 'box_id,slot_key', ignoreDuplicates: true}),
    );
    expect(res.compartments).toHaveLength(3);
  });

  test('addMedication, updateMedication, setMedicationActive, and fetchMedications scope by owner_id', async () => {
    const eqCalls: Array<[string, unknown]> = [];
    const sampleMed = {
      id: 'med-1',
      owner_id: 'user-1',
      compartment_id: 'c1',
      medicine_name: 'Medicine A',
      dosage_text: '1 tablet',
      quantity_per_dose: 1,
      schedule_time: '08:00:00',
      schedule_label: 'Breakfast',
      active: true,
      notes: null,
    };

    const singleMock = jest.fn().mockResolvedValue({data: sampleMed, error: null});
    const selectAfterMut = jest.fn(() => ({single: singleMock}));
    const insertMock = jest.fn(() => ({select: selectAfterMut}));

    const eqSecondMock = jest.fn((col: string, val: unknown) => {
      eqCalls.push([col, val]);
      return {select: selectAfterMut};
    });
    const eqFirstMock = jest.fn((col: string, val: unknown) => {
      eqCalls.push([col, val]);
      return {eq: eqSecondMock};
    });
    const updateMock = jest.fn(() => ({eq: eqFirstMock}));

    const orderSecondMock = jest.fn().mockResolvedValue({data: [sampleMed], error: null});
    const orderFirstMock = jest.fn(() => ({order: orderSecondMock}));
    const selectListMock = jest.fn(() => ({
      eq: jest.fn((col: string, val: unknown) => {
        eqCalls.push([col, val]);
        return {order: orderFirstMock};
      }),
    }));

    const compOwnerMaybeSingle = jest.fn().mockResolvedValue({
      data: {id: 'c1', medicine_boxes: {owner_id: 'user-1'}},
      error: null,
    });
    const compOwnerEq2 = jest.fn(() => ({maybeSingle: compOwnerMaybeSingle}));
    const compOwnerEq1 = jest.fn(() => ({eq: compOwnerEq2}));

    const fromMock = jest.fn((table: string) => {
      if (table === 'compartments') {
        return {select: jest.fn(() => ({eq: compOwnerEq1}))};
      }
      return {
        insert: insertMock,
        update: updateMock,
        select: selectListMock,
      };
    });

    jest.doMock('../src/services/supabase', () => ({
      isSupabaseConfigured: true,
      supabase: {from: fromMock},
    }));

    const {
      addMedication,
      updateMedication,
      setMedicationActive,
      fetchMedications,
    } = require('../src/services/medicationService');

    const added = await addMedication('user-1', {
      medicine_name: 'Medicine A',
      dosage_text: '1 tablet',
      quantity_per_dose: 1,
      schedule_time: '08:00 AM',
      schedule_label: 'Breakfast',
      compartment_id: 'c1',
    });
    expect(added.error).toBeNull();
    expect(added.medication?.medicine_name).toBe('Medicine A');

    const updated = await updateMedication('med-1', 'user-1', {
      medicine_name: 'Medicine A Updated',
      dosage_text: '2 tablets',
      quantity_per_dose: 2,
      schedule_time: '01:00 PM',
      schedule_label: 'Lunch',
      compartment_id: 'c2',
    });
    expect(updated.error).toBeNull();

    const toggled = await setMedicationActive('med-1', 'user-1', false);
    expect(toggled.error).toBeNull();

    const listed = await fetchMedications('user-1');
    expect(listed.medications).toHaveLength(1);
    expect(eqCalls).toContainEqual(['owner_id', 'user-1']);

    // Cross-user compartment association must be rejected
    compOwnerMaybeSingle.mockResolvedValueOnce({data: null, error: null});
    const crossUser = await addMedication('user-1', {
      medicine_name: 'Foreign Med',
      schedule_time: '08:00 AM',
      schedule_label: 'Breakfast',
      compartment_id: 'foreign-comp-999',
    });
    expect(crossUser.medication).toBeNull();
    expect(crossUser.error).toContain('does not belong to your medicine box');
  });
});

describe('Phase 2 — Dashboard & Empty States', () => {
  beforeEach(() => {
    jest.resetModules();
  });

  test('DashboardScreen shows Medicine Box onboarding when user has no box in real mode', async () => {
    const mockSession = {user: {id: 'user-1', email: 'p@example.com'}};
    const mockAuth = {
      getSession: jest.fn().mockResolvedValue({data: {session: mockSession}, error: null}),
      onAuthStateChange: jest.fn(() => ({data: {subscription: {unsubscribe: jest.fn()}}})),
    };

    jest.doMock('../src/services/supabase', () => ({
      isSupabaseConfigured: true,
      supabase: {
        auth: mockAuth,
        from: jest.fn(() => ({
          select: jest.fn(() => ({
            eq: jest.fn(() => ({
              maybeSingle: jest.fn().mockResolvedValue({
                data: {id: 'user-1', full_name: 'Aarav', role: 'patient'},
                error: null,
              }),
              order: jest.fn(() => ({
                limit: jest.fn(() => ({
                  maybeSingle: jest.fn().mockResolvedValue({data: null, error: null}),
                  gte: jest.fn().mockResolvedValue({data: [], error: null}),
                })),
                order: jest.fn().mockResolvedValue({data: [], error: null}),
              })),
            })),
          })),
        })),
      },
    }));

    const React = require('react');
    const ReactTestRenderer = require('react-test-renderer');
    jest.doMock('@react-navigation/native', () => ({
      useFocusEffect: (cb: () => void) => {
        React.useEffect(() => cb(), [cb]);
      },
    }));
    const {MockModeProvider} = require('../src/context/MockModeContext');
    const {AuthProvider} = require('../src/context/AuthContext');
    const DashboardScreen = require('../src/screens/DashboardScreen').default;

    let tree: any;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        React.createElement(
          MockModeProvider,
          null,
          React.createElement(
            AuthProvider,
            null,
            React.createElement(DashboardScreen, {navigation: {navigate: jest.fn()}}),
          ),
        ),
      );
    });

    const {Text} = require('react-native');
    const text = tree.root
      .findAllByType(Text)
      .map((node: {props: {children: unknown}}) => String(node.props.children ?? ''))
      .join(' ');
    expect(text).toContain('Set Up Your Medicine Box');
    expect(text).toContain('Create Box');
    expect(text).not.toContain('Medicine A (Demo)');
  });
});
