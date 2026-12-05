export type EventSource = 'simulator' | 'esp32' | 'manual' | 'ai';

export type SensorEventType =
  | 'compartment_opened'
  | 'compartment_closed'
  | 'weight_changed'
  | 'device_online'
  | 'device_offline'
  | 'manual_test';

export type MedicationEventStatus =
  | 'pending'
  | 'opened'
  | 'weight_detected'
  | 'visually_detected'
  | 'verified'
  | 'uncertain'
  | 'missed'
  | 'unexpected';

export type AIActionStatus =
  | 'detected'
  | 'not_detected'
  | 'uncertain'
  | 'unsupported';

export type UserRole = 'patient' | 'caregiver' | 'admin';

export type SlotKey = 'breakfast' | 'lunch' | 'dinner';

export interface UserProfile {
  id: string;
  full_name: string | null;
  role: UserRole;
  created_at?: string;
}

export interface MedicineBoxSummary {
  id: string;
  owner_id: string;
  device_code: string;
  name: string;
  timezone: string;
  is_online: boolean;
  last_seen_at: string | null;
  created_at?: string;
}

export interface Compartment {
  id: string;
  box_id: string;
  slot_key: SlotKey;
  display_name: string;
  sort_order: number;
  created_at?: string;
}

export interface Medication {
  id: string;
  owner_id: string;
  compartment_id: string | null;
  medicine_name: string;
  dosage_text: string | null;
  quantity_per_dose: number | null;
  schedule_time: string;
  schedule_label: string;
  active: boolean;
  notes: string | null;
  created_at?: string;
  updated_at?: string;
  compartments?: Pick<
    Compartment,
    'id' | 'slot_key' | 'display_name' | 'sort_order'
  > | null;
}

export interface MedicationInput {
  medicine_name: string;
  dosage_text?: string | null;
  quantity_per_dose?: number | string | null;
  schedule_time: string;
  schedule_label: string;
  compartment_id?: string | null;
  notes?: string | null;
  active?: boolean;
}

export interface SensorEvent {
  id: string;
  box_id: string;
  compartment_id: string | null;
  event_type: SensorEventType;
  weight_before: number | null;
  weight_after: number | null;
  weight_difference: number | null;
  source: EventSource;
  raw_payload: Record<string, unknown> | null;
  occurred_at: string;
  created_at?: string;
  compartments?: Pick<Compartment, 'id' | 'slot_key' | 'display_name'> | null;
}

export interface MedicationEventEvidence {
  processed_sensor_event_ids?: string[];
  sensor_event_types?: SensorEventType[];
  weight_difference_grams?: number | null;
  minimum_weight_change_grams?: number;
  compartment_closed?: boolean;
  conflicting_weight?: boolean;
  reason?: string;
  [key: string]: unknown;
}

export interface MedicationEvent {
  id: string;
  owner_id: string;
  box_id: string | null;
  medication_id: string | null;
  compartment_id: string | null;
  scheduled_for: string | null;
  compartment_opened: boolean;
  weight_changed: boolean;
  camera_action_status: AIActionStatus | null;
  camera_confidence: number | null;
  final_status: MedicationEventStatus;
  source: EventSource;
  evidence: MedicationEventEvidence | null;
  recorded_at: string;
  updated_at?: string;
  medications?: {
    id?: string;
    medicine_name: string;
    schedule_label: string;
    schedule_time: string;
    dosage_text?: string | null;
  } | null;
  compartments?: {
    id?: string;
    slot_key?: SlotKey;
    display_name: string;
  } | null;
}

export interface MockMedicationEvent {
  id: string;
  final_status: MedicationEventStatus;
  scheduled_for: string;
  source: EventSource;
  medications: {
    medicine_name: string;
    schedule_label: string;
    schedule_time: string;
  } | null;
  compartments: {
    display_name: string;
  } | null;
}
