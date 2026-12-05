import React, {createContext, useContext, useEffect, useState, useCallback} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Compartment,
  EventSource,
  Medication,
  MedicationEvent,
  MedicineBoxSummary,
  MockMedicationEvent,
  SensorEvent,
  UserProfile,
} from '../types/events';

const MOCK_MODE_STORAGE_KEY = '@meditrack/demo_mock_mode';
const TIMEZONE_STORAGE_KEY = '@meditrack/timezone';
export const DEFAULT_TIMEZONE = 'Asia/Kolkata';

export const ALLOWED_EVENT_SOURCES: readonly EventSource[] = [
  'simulator',
  'esp32',
  'manual',
  'ai',
] as const;

export const DEMO_MOCK_PROFILE: UserProfile = {
  id: 'demo-mock-user',
  full_name: 'Demo Patient',
  role: 'patient',
};

export const DEMO_MOCK_BOX: MedicineBoxSummary = {
  id: 'demo-mock-box',
  owner_id: 'demo-mock-user',
  device_code: 'DEMO-SIM-001',
  name: 'Demo Simulator Box',
  timezone: DEFAULT_TIMEZONE,
  is_online: false,
  last_seen_at: null,
};

export const DEMO_MOCK_COMPARTMENTS: Compartment[] = [
  {
    id: 'demo-comp-breakfast',
    box_id: 'demo-mock-box',
    slot_key: 'breakfast',
    display_name: 'Breakfast',
    sort_order: 1,
  },
  {
    id: 'demo-comp-lunch',
    box_id: 'demo-mock-box',
    slot_key: 'lunch',
    display_name: 'Lunch',
    sort_order: 2,
  },
  {
    id: 'demo-comp-dinner',
    box_id: 'demo-mock-box',
    slot_key: 'dinner',
    display_name: 'Dinner',
    sort_order: 3,
  },
];

export const INITIAL_DEMO_MEDICATIONS: Medication[] = [
  {
    id: 'demo-med-1',
    owner_id: 'demo-mock-user',
    compartment_id: 'demo-comp-breakfast',
    medicine_name: 'Medicine A (Demo)',
    dosage_text: '1 tablet',
    quantity_per_dose: 1,
    schedule_time: '08:00:00',
    schedule_label: 'Breakfast',
    active: true,
    notes: 'Demo/Mock Mode sample medication',
    compartments: {
      id: 'demo-comp-breakfast',
      slot_key: 'breakfast',
      display_name: 'Breakfast',
      sort_order: 1,
    },
  },
  {
    id: 'demo-med-2',
    owner_id: 'demo-mock-user',
    compartment_id: 'demo-comp-lunch',
    medicine_name: 'Medicine B (Demo)',
    dosage_text: '1 tablet',
    quantity_per_dose: 1,
    schedule_time: '13:00:00',
    schedule_label: 'Lunch',
    active: true,
    notes: 'Demo/Mock Mode sample medication',
    compartments: {
      id: 'demo-comp-lunch',
      slot_key: 'lunch',
      display_name: 'Lunch',
      sort_order: 2,
    },
  },
  {
    id: 'demo-med-3',
    owner_id: 'demo-mock-user',
    compartment_id: 'demo-comp-dinner',
    medicine_name: 'Medicine C (Demo)',
    dosage_text: '1 tablet',
    quantity_per_dose: 1,
    schedule_time: '20:00:00',
    schedule_label: 'Dinner',
    active: true,
    notes: 'Demo/Mock Mode sample medication',
    compartments: {
      id: 'demo-comp-dinner',
      slot_key: 'dinner',
      display_name: 'Dinner',
      sort_order: 3,
    },
  },
];

export function getDemoMockEvents(): MockMedicationEvent[] {
  const now = new Date();
  const todayIso = (hour: number, minute: number) => {
    const d = new Date(now);
    d.setHours(hour, minute, 0, 0);
    return d.toISOString();
  };

  return [
    {
      id: 'demo-evt-1',
      final_status: 'verified',
      scheduled_for: todayIso(8, 0),
      source: 'simulator',
      medications: {
        medicine_name: 'Medicine A (Demo)',
        schedule_label: 'Breakfast',
        schedule_time: '08:00:00',
      },
      compartments: {display_name: 'Breakfast'},
    },
    {
      id: 'demo-evt-2',
      final_status: 'pending',
      scheduled_for: todayIso(13, 0),
      source: 'manual',
      medications: {
        medicine_name: 'Medicine B (Demo)',
        schedule_label: 'Lunch',
        schedule_time: '13:00:00',
      },
      compartments: {display_name: 'Lunch'},
    },
    {
      id: 'demo-evt-3',
      final_status: 'uncertain',
      scheduled_for: todayIso(20, 0),
      source: 'ai',
      medications: {
        medicine_name: 'Medicine C (Demo)',
        schedule_label: 'Dinner',
        schedule_time: '20:00:00',
      },
      compartments: {display_name: 'Dinner'},
    },
  ];
}

export function getInitialDemoMedicationEvents(): MedicationEvent[] {
  const now = new Date();
  const todayIso = (hour: number, minute: number) => {
    const d = new Date(now);
    d.setHours(hour, minute, 0, 0);
    return d.toISOString();
  };

  return [
    {
      id: 'demo-evt-1',
      owner_id: 'demo-mock-user',
      box_id: 'demo-mock-box',
      medication_id: 'demo-med-1',
      compartment_id: 'demo-comp-breakfast',
      scheduled_for: todayIso(8, 0),
      compartment_opened: true,
      weight_changed: true,
      camera_action_status: 'detected',
      camera_confidence: 0.91,
      final_status: 'verified',
      source: 'simulator',
      evidence: {
        processed_sensor_event_ids: ['demo-se-1', 'demo-se-2'],
        weight_difference_grams: 0.5,
        minimum_weight_change_grams: 0.2,
        compartment_closed: true,
        reason: 'Demo/Mock Mode sample verified event.',
      },
      recorded_at: todayIso(8, 2),
      medications: {
        id: 'demo-med-1',
        medicine_name: 'Medicine A (Demo)',
        schedule_label: 'Breakfast',
        schedule_time: '08:00:00',
        dosage_text: '1 tablet',
      },
      compartments: {
        id: 'demo-comp-breakfast',
        slot_key: 'breakfast',
        display_name: 'Breakfast',
      },
    },
    {
      id: 'demo-evt-2',
      owner_id: 'demo-mock-user',
      box_id: 'demo-mock-box',
      medication_id: 'demo-med-2',
      compartment_id: 'demo-comp-lunch',
      scheduled_for: todayIso(13, 0),
      compartment_opened: true,
      weight_changed: false,
      camera_action_status: null,
      camera_confidence: null,
      final_status: 'opened',
      source: 'simulator',
      evidence: {
        processed_sensor_event_ids: ['demo-se-3'],
        compartment_closed: false,
        reason: 'Demo/Mock Mode sample opened event.',
      },
      recorded_at: todayIso(13, 1),
      medications: {
        id: 'demo-med-2',
        medicine_name: 'Medicine B (Demo)',
        schedule_label: 'Lunch',
        schedule_time: '13:00:00',
        dosage_text: '1 tablet',
      },
      compartments: {
        id: 'demo-comp-lunch',
        slot_key: 'lunch',
        display_name: 'Lunch',
      },
    },
  ];
}

export function getInitialDemoSensorEvents(): SensorEvent[] {
  const now = new Date();
  const todayIso = (hour: number, minute: number) => {
    const d = new Date(now);
    d.setHours(hour, minute, 0, 0);
    return d.toISOString();
  };

  return [
    {
      id: 'demo-se-2',
      box_id: 'demo-mock-box',
      compartment_id: 'demo-comp-breakfast',
      event_type: 'weight_changed',
      weight_before: 12.5,
      weight_after: 12.0,
      weight_difference: 0.5,
      source: 'simulator',
      raw_payload: {
        device_code: 'DEMO-SIM-001',
        compartment: 'breakfast',
        event_type: 'weight_changed',
        source: 'simulator',
      },
      occurred_at: todayIso(8, 2),
      compartments: {
        id: 'demo-comp-breakfast',
        slot_key: 'breakfast',
        display_name: 'Breakfast',
      },
    },
    {
      id: 'demo-se-1',
      box_id: 'demo-mock-box',
      compartment_id: 'demo-comp-breakfast',
      event_type: 'compartment_opened',
      weight_before: null,
      weight_after: null,
      weight_difference: null,
      source: 'simulator',
      raw_payload: {
        device_code: 'DEMO-SIM-001',
        compartment: 'breakfast',
        event_type: 'compartment_opened',
        source: 'simulator',
      },
      occurred_at: todayIso(8, 1),
      compartments: {
        id: 'demo-comp-breakfast',
        slot_key: 'breakfast',
        display_name: 'Breakfast',
      },
    },
  ];
}

interface MockModeContextType {
  isMockMode: boolean;
  mockModeLoaded: boolean;
  timezone: string;
  demoMedications: Medication[];
  demoSensorEvents: SensorEvent[];
  demoMedicationEvents: MedicationEvent[];
  setDemoMedications: React.Dispatch<React.SetStateAction<Medication[]>>;
  setDemoSensorEvents: React.Dispatch<React.SetStateAction<SensorEvent[]>>;
  setDemoMedicationEvents: React.Dispatch<
    React.SetStateAction<MedicationEvent[]>
  >;
  resetDemoEvents: () => void;
  setMockMode: (enabled: boolean) => Promise<void>;
  setTimezone: (tz: string) => Promise<void>;
}

const MockModeContext = createContext<MockModeContextType | undefined>(undefined);

export function MockModeProvider({children}: {children: React.ReactNode}) {
  const [isMockMode, setIsMockModeState] = useState(false);
  const [mockModeLoaded, setMockModeLoaded] = useState(false);
  const [timezone, setTimezoneState] = useState(DEFAULT_TIMEZONE);
  const [demoMedications, setDemoMedications] = useState<Medication[]>(
    INITIAL_DEMO_MEDICATIONS,
  );
  const [demoSensorEvents, setDemoSensorEvents] = useState<SensorEvent[]>(() =>
    getInitialDemoSensorEvents(),
  );
  const [demoMedicationEvents, setDemoMedicationEvents] = useState<
    MedicationEvent[]
  >(() => getInitialDemoMedicationEvents());

  const resetDemoEvents = useCallback(() => {
    setDemoSensorEvents([]);
    setDemoMedicationEvents([]);
  }, []);

  useEffect(() => {
    let mounted = true;
    async function loadPreferences() {
      try {
        const [storedMock, storedTz] = await Promise.all([
          AsyncStorage.getItem(MOCK_MODE_STORAGE_KEY),
          AsyncStorage.getItem(TIMEZONE_STORAGE_KEY),
        ]);
        if (!mounted) return;
        if (storedMock === 'true') {
          setIsMockModeState(true);
        }
        if (storedTz) {
          setTimezoneState(storedTz);
        }
      } catch {
        // Ignore storage read errors and fall back to defaults
      } finally {
        if (mounted) {
          setMockModeLoaded(true);
        }
      }
    }
    loadPreferences();
    return () => {
      mounted = false;
    };
  }, []);

  const setMockMode = useCallback(async (enabled: boolean) => {
    setIsMockModeState(enabled);
    try {
      await AsyncStorage.setItem(MOCK_MODE_STORAGE_KEY, enabled ? 'true' : 'false');
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const setTimezone = useCallback(async (tz: string) => {
    const trimmed = tz.trim() || DEFAULT_TIMEZONE;
    setTimezoneState(trimmed);
    try {
      await AsyncStorage.setItem(TIMEZONE_STORAGE_KEY, trimmed);
    } catch {
      // Ignore storage write errors
    }
  }, []);

  return (
    <MockModeContext.Provider
      value={{
        isMockMode,
        mockModeLoaded,
        timezone,
        demoMedications,
        demoSensorEvents,
        demoMedicationEvents,
        setDemoMedications,
        setDemoSensorEvents,
        setDemoMedicationEvents,
        resetDemoEvents,
        setMockMode,
        setTimezone,
      }}>
      {children}
    </MockModeContext.Provider>
  );
}

export function useMockMode() {
  const ctx = useContext(MockModeContext);
  if (!ctx) {
    throw new Error('useMockMode must be used within MockModeProvider');
  }
  return ctx;
}
