import {supabase} from './supabase';
import {
  EventSource,
  MedicationEvent,
  SensorEvent,
  SensorEventType,
  SlotKey,
} from '../types/events';

const VALID_EVENT_TYPES: readonly SensorEventType[] = [
  'compartment_opened',
  'compartment_closed',
  'weight_changed',
  'device_online',
  'device_offline',
  'manual_test',
];

const VALID_SOURCES: readonly EventSource[] = [
  'simulator',
  'esp32',
  'manual',
  'ai',
];

export interface CreateSimulatedSensorEventInput {
  userId: string;
  boxId: string;
  compartmentId: string | null;
  compartmentSlot?: SlotKey | null;
  deviceCode?: string;
  eventType: SensorEventType;
  weightBefore?: number | null;
  weightAfter?: number | null;
  occurredAt?: string;
  source?: EventSource;
}

export function validateSensorEventInput(
  input: CreateSimulatedSensorEventInput,
): {
  valid: boolean;
  error?: string;
  weightBefore: number | null;
  weightAfter: number | null;
  weightDifference: number | null;
  occurredAt: string;
  source: EventSource;
} {
  const source: EventSource = input.source ?? 'simulator';
  if (!VALID_SOURCES.includes(source)) {
    return {
      valid: false,
      error: `Invalid event source: ${source}`,
      weightBefore: null,
      weightAfter: null,
      weightDifference: null,
      occurredAt: '',
      source,
    };
  }

  if (!VALID_EVENT_TYPES.includes(input.eventType)) {
    return {
      valid: false,
      error: `Invalid sensor event type: ${input.eventType}`,
      weightBefore: null,
      weightAfter: null,
      weightDifference: null,
      occurredAt: '',
      source,
    };
  }

  const occurredAt = input.occurredAt ?? new Date().toISOString();
  if (Number.isNaN(Date.parse(occurredAt))) {
    return {
      valid: false,
      error: 'Invalid occurred_at timestamp.',
      weightBefore: null,
      weightAfter: null,
      weightDifference: null,
      occurredAt: '',
      source,
    };
  }

  let weightBefore: number | null =
    input.weightBefore !== undefined && input.weightBefore !== null
      ? Number(input.weightBefore)
      : null;
  let weightAfter: number | null =
    input.weightAfter !== undefined && input.weightAfter !== null
      ? Number(input.weightAfter)
      : null;
  let weightDifference: number | null = null;

  if (input.eventType === 'weight_changed') {
    if (
      weightBefore === null ||
      weightAfter === null ||
      !Number.isFinite(weightBefore) ||
      !Number.isFinite(weightAfter) ||
      weightBefore < 0 ||
      weightAfter < 0
    ) {
      return {
        valid: false,
        error:
          'Weight before and weight after must be valid non-negative numbers.',
        weightBefore: null,
        weightAfter: null,
        weightDifference: null,
        occurredAt,
        source,
      };
    }
    weightDifference = Number((weightBefore - weightAfter).toFixed(3));
  } else {
    weightBefore = null;
    weightAfter = null;
  }

  return {
    valid: true,
    weightBefore,
    weightAfter,
    weightDifference,
    occurredAt,
    source,
  };
}

async function verifyBoxAndCompartmentOwnership(
  userId: string,
  boxId: string,
  compartmentId: string | null,
): Promise<string | null> {
  if (!supabase) {
    return 'Supabase is not configured.';
  }

  const {data: boxData, error: boxError} = await supabase
    .from('medicine_boxes')
    .select('id')
    .eq('id', boxId)
    .eq('owner_id', userId)
    .maybeSingle();

  if (boxError) {
    return boxError.message;
  }
  if (!boxData) {
    return 'Selected medicine box does not belong to your account.';
  }

  if (compartmentId) {
    const {data: compData, error: compError} = await supabase
      .from('compartments')
      .select('id')
      .eq('id', compartmentId)
      .eq('box_id', boxId)
      .maybeSingle();

    if (compError) {
      return compError.message;
    }
    if (!compData) {
      return 'Selected compartment does not belong to the selected medicine box.';
    }
  }

  return null;
}

export async function fetchSensorEvents(
  userId: string,
  boxId?: string,
  limit = 50,
): Promise<{events: SensorEvent[]; error: string | null}> {
  if (!supabase) {
    return {events: [], error: 'Supabase is not configured.'};
  }

  let targetBoxId = boxId;
  if (!targetBoxId) {
    const {data: boxRow, error: boxErr} = await supabase
      .from('medicine_boxes')
      .select('id')
      .eq('owner_id', userId)
      .order('created_at', {ascending: true})
      .limit(1)
      .maybeSingle();

    if (boxErr) {
      return {events: [], error: boxErr.message};
    }
    if (!boxRow) {
      return {events: [], error: null};
    }
    targetBoxId = boxRow.id as string;
  } else {
    const ownershipErr = await verifyBoxAndCompartmentOwnership(
      userId,
      targetBoxId,
      null,
    );
    if (ownershipErr) {
      return {events: [], error: ownershipErr};
    }
  }

  const {data, error} = await supabase
    .from('sensor_events')
    .select(
      `
      id, box_id, compartment_id, event_type, weight_before, weight_after,
      weight_difference, source, raw_payload, occurred_at, created_at,
      compartments(id, slot_key, display_name)
    `,
    )
    .eq('box_id', targetBoxId)
    .order('occurred_at', {ascending: false})
    .limit(limit);

  if (error) {
    return {events: [], error: error.message};
  }

  return {
    events: (data ?? []) as unknown as SensorEvent[],
    error: null,
  };
}

export async function createSimulatedSensorEvent(
  input: CreateSimulatedSensorEventInput,
): Promise<{event: SensorEvent | null; error: string | null}> {
  if (!supabase) {
    return {event: null, error: 'Supabase is not configured.'};
  }

  const validated = validateSensorEventInput(input);
  if (!validated.valid) {
    return {event: null, error: validated.error ?? 'Invalid sensor event.'};
  }

  const ownershipErr = await verifyBoxAndCompartmentOwnership(
    input.userId,
    input.boxId,
    input.compartmentId,
  );
  if (ownershipErr) {
    return {event: null, error: ownershipErr};
  }

  const rawPayload: Record<string, unknown> = {
    device_code: input.deviceCode ?? 'SIMULATOR',
    compartment: input.compartmentSlot ?? null,
    event_type: input.eventType,
    weight_before: validated.weightBefore,
    weight_after: validated.weightAfter,
    weight_difference: validated.weightDifference,
    occurred_at: validated.occurredAt,
    source: validated.source,
    simulated: validated.source === 'simulator',
  };

  const {data, error} = await supabase
    .from('sensor_events')
    .insert({
      box_id: input.boxId,
      compartment_id: input.compartmentId,
      event_type: input.eventType,
      weight_before: validated.weightBefore,
      weight_after: validated.weightAfter,
      weight_difference: validated.weightDifference,
      source: validated.source,
      raw_payload: rawPayload,
      occurred_at: validated.occurredAt,
    })
    .select(
      `
      id, box_id, compartment_id, event_type, weight_before, weight_after,
      weight_difference, source, raw_payload, occurred_at, created_at,
      compartments(id, slot_key, display_name)
    `,
    )
    .single();

  if (error) {
    return {event: null, error: error.message};
  }

  return {
    event: data as unknown as SensorEvent,
    error: null,
  };
}

export async function ingestSensorEventViaEdgeFunction(params: {
  deviceCode: string;
  compartmentSlot: SlotKey | null;
  eventType: SensorEventType;
  weightBefore?: number | null;
  weightAfter?: number | null;
  occurredAt?: string;
  source?: EventSource;
  minimumWeightChangeGrams?: number;
}): Promise<{
  status: string;
  skippedDuplicate: boolean;
  sensorEvent: SensorEvent | null;
  medicationEvent: MedicationEvent | null;
  error: string | null;
}> {
  if (!supabase) {
    return {
      status: 'error',
      skippedDuplicate: false,
      sensorEvent: null,
      medicationEvent: null,
      error: 'Supabase is not configured.',
    };
  }

  const validated = validateSensorEventInput({
    userId: '',
    boxId: '',
    compartmentId: null,
    compartmentSlot: params.compartmentSlot,
    deviceCode: params.deviceCode,
    eventType: params.eventType,
    weightBefore: params.weightBefore,
    weightAfter: params.weightAfter,
    occurredAt: params.occurredAt,
    source: params.source ?? 'simulator',
  });

  if (!validated.valid) {
    return {
      status: 'invalid_event',
      skippedDuplicate: false,
      sensorEvent: null,
      medicationEvent: null,
      error: validated.error ?? 'Invalid sensor event.',
    };
  }

  const {data, error} = await supabase.functions.invoke('ingest-sensor-event', {
    body: {
      device_code: params.deviceCode,
      compartment: params.compartmentSlot,
      event_type: params.eventType,
      weight_before: validated.weightBefore,
      weight_after: validated.weightAfter,
      weight_difference: validated.weightDifference,
      occurred_at: validated.occurredAt,
      source: validated.source,
      minimum_weight_change_grams: params.minimumWeightChangeGrams ?? 0.2,
    },
  });

  if (error) {
    return {
      status: 'error',
      skippedDuplicate: false,
      sensorEvent: null,
      medicationEvent: null,
      error: error.message,
    };
  }

  const payload = (data ?? {}) as {
    status?: string;
    skipped_duplicate?: boolean;
    sensor_event?: SensorEvent | null;
    medication_event?: MedicationEvent | null;
  };

  return {
    status: payload.status ?? 'processed',
    skippedDuplicate: Boolean(payload.skipped_duplicate),
    sensorEvent: payload.sensor_event ?? null,
    medicationEvent: payload.medication_event ?? null,
    error: null,
  };
}

export async function clearSimulatorSensorEvents(
  userId: string,
  boxId: string,
): Promise<{error: string | null}> {
  if (!supabase) {
    return {error: 'Supabase is not configured.'};
  }

  const ownershipErr = await verifyBoxAndCompartmentOwnership(
    userId,
    boxId,
    null,
  );
  if (ownershipErr) {
    return {error: ownershipErr};
  }

  const {error} = await supabase
    .from('sensor_events')
    .delete()
    .eq('box_id', boxId)
    .eq('source', 'simulator');

  if (error) {
    return {error: error.message};
  }

  return {error: null};
}
