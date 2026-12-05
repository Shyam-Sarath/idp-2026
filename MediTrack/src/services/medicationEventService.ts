import {supabase} from './supabase';
import {
  AIActionStatus,
  Medication,
  MedicationEvent,
  MedicationEventEvidence,
  MedicationEventStatus,
  SensorEvent,
  SensorEventType,
} from '../types/events';

export const DEFAULT_MINIMUM_WEIGHT_CHANGE_GRAMS = 0.2;
export const DEFAULT_MISSED_WINDOW_MINUTES = 120;
export const DEFAULT_SCHEDULE_WINDOW_MINUTES = 120;

export interface EvaluateMedicationEventParams {
  existingEvent?: Partial<MedicationEvent> | null;
  sensorEvents: SensorEvent[];
  hasScheduledMedication: boolean;
  scheduledFor: string | null;
  minimumWeightChangeGrams?: number;
  missedWindowMinutes?: number;
  now?: Date;
}

export interface EvaluatedMedicationEventState {
  skippedDuplicate: boolean;
  compartment_opened: boolean;
  weight_changed: boolean;
  camera_action_status: AIActionStatus | null;
  camera_confidence: number | null;
  final_status: MedicationEventStatus;
  evidence: MedicationEventEvidence;
}

export function evaluateMedicationEventStatus(
  params: EvaluateMedicationEventParams,
): EvaluatedMedicationEventState {
  const minWeight =
    params.minimumWeightChangeGrams ?? DEFAULT_MINIMUM_WEIGHT_CHANGE_GRAMS;
  const missedMinutes =
    params.missedWindowMinutes ?? DEFAULT_MISSED_WINDOW_MINUTES;
  const now = params.now ?? new Date();

  const existing = params.existingEvent;
  const existingEvidence = existing?.evidence ?? {};
  const processedIds = new Set<string>(
    existingEvidence.processed_sensor_event_ids ?? [],
  );

  const unseenEvents = params.sensorEvents.filter(
    ev => !processedIds.has(ev.id),
  );

  if (params.sensorEvents.length > 0 && unseenEvents.length === 0 && existing) {
    return {
      skippedDuplicate: true,
      compartment_opened: existing.compartment_opened ?? false,
      weight_changed: existing.weight_changed ?? false,
      camera_action_status: existing.camera_action_status ?? null,
      camera_confidence: existing.camera_confidence ?? null,
      final_status: existing.final_status ?? 'pending',
      evidence: existingEvidence,
    };
  }

  let compartmentOpened = existing?.compartment_opened ?? false;
  let weightChanged = existing?.weight_changed ?? false;
  let compartmentClosed = Boolean(existingEvidence.compartment_closed);
  let latestWeightDiff: number | null =
    typeof existingEvidence.weight_difference_grams === 'number'
      ? existingEvidence.weight_difference_grams
      : null;
  let hasConflictingWeight =
    Boolean(existingEvidence.conflicting_weight) ||
    (typeof latestWeightDiff === 'number' && latestWeightDiff < 0);
  let hasInsufficientWeight = false;

  const eventTypes = new Set<SensorEventType>(
    existingEvidence.sensor_event_types ?? [],
  );

  for (const ev of unseenEvents) {
    processedIds.add(ev.id);
    eventTypes.add(ev.event_type);

    if (ev.event_type === 'compartment_opened') {
      compartmentOpened = true;
    } else if (ev.event_type === 'compartment_closed') {
      compartmentClosed = true;
    } else if (ev.event_type === 'weight_changed') {
      const diff = ev.weight_difference ?? 0;
      latestWeightDiff = diff;
      if (diff < 0) {
        // Weight increased instead of decreasing -> conflicting signal
        hasConflictingWeight = true;
      } else if (diff >= minWeight) {
        weightChanged = true;
      } else {
        hasInsufficientWeight = true;
      }
    }
  }

  const cameraStatus = existing?.camera_action_status ?? null;
  const cameraConfidence = existing?.camera_confidence ?? null;

  let finalStatus: MedicationEventStatus = 'pending';
  let reason = 'Awaiting sensor or visual evidence.';

  if (!params.hasScheduledMedication) {
    finalStatus = 'unexpected';
    reason =
      'Compartment activity detected without a matching active scheduled medication.';
  } else if (hasConflictingWeight || (weightChanged && !compartmentOpened)) {
    finalStatus = 'uncertain';
    reason = hasConflictingWeight
      ? 'Conflicting weight measurement (weight increased rather than decreased).'
      : 'Weight change recorded without compartment opening evidence.';
  } else if (
    cameraStatus === 'detected' &&
    compartmentOpened &&
    weightChanged
  ) {
    // Only mark verified when independent physical + visual evidence align.
    // Never claims medical confirmation of swallowing.
    finalStatus = 'verified';
    reason =
      'Compartment opening, weight decrease, and visual medication-taking action recorded.';
  } else if (cameraStatus === 'detected') {
    finalStatus = 'visually_detected';
    reason = 'Visual medication-taking action detected.';
  } else if (weightChanged && compartmentOpened) {
    finalStatus = 'weight_detected';
    reason = `Compartment opened and weight decreased by ${latestWeightDiff ?? minWeight}g (threshold ${minWeight}g).`;
  } else if (compartmentOpened) {
    finalStatus = 'opened';
    reason = hasInsufficientWeight
      ? `Compartment opened; weight change (${latestWeightDiff ?? 0}g) below ${minWeight}g threshold.`
      : 'Compartment opened without sufficient weight-change evidence.';
  } else if (params.scheduledFor) {
    const scheduledMs = Date.parse(params.scheduledFor);
    if (
      !Number.isNaN(scheduledMs) &&
      now.getTime() - scheduledMs > missedMinutes * 60 * 1000
    ) {
      finalStatus = 'missed';
      reason = 'Scheduled dose window passed without detected sensor or visual evidence.';
    }
  }

  return {
    skippedDuplicate: false,
    compartment_opened: compartmentOpened,
    weight_changed: weightChanged,
    camera_action_status: cameraStatus,
    camera_confidence: cameraConfidence,
    final_status: finalStatus,
    evidence: {
      ...existingEvidence,
      processed_sensor_event_ids: Array.from(processedIds),
      sensor_event_types: Array.from(eventTypes),
      weight_difference_grams: latestWeightDiff,
      minimum_weight_change_grams: minWeight,
      compartment_closed: compartmentClosed,
      conflicting_weight: hasConflictingWeight,
      reason,
    },
  };
}

export function computeScheduledIsoInTimezone(
  scheduleTime: string,
  referenceDate: Date,
  timezone: string = 'Asia/Kolkata',
): string {
  const [hStr, mStr] = scheduleTime.split(':');
  const targetH = parseInt(hStr, 10) || 0;
  const targetM = parseInt(mStr, 10) || 0;

  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(referenceDate);

    const year = Number(parts.find(p => p.type === 'year')?.value);
    const month = Number(parts.find(p => p.type === 'month')?.value);
    const day = Number(parts.find(p => p.type === 'day')?.value);

    // Iteratively solve UTC timestamp whose wall-clock time in `timezone` equals targetH:targetM
    let guessMs = Date.UTC(year, month - 1, day, targetH, targetM, 0, 0);
    for (let i = 0; i < 3; i += 1) {
      const localParts = new Intl.DateTimeFormat('en-CA', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).formatToParts(new Date(guessMs));

      const ly = Number(localParts.find(p => p.type === 'year')?.value);
      const lm = Number(localParts.find(p => p.type === 'month')?.value);
      const ld = Number(localParts.find(p => p.type === 'day')?.value);
      const lh = Number(localParts.find(p => p.type === 'hour')?.value) % 24;
      const lmin = Number(localParts.find(p => p.type === 'minute')?.value);

      const wantedAsUtc = Date.UTC(year, month - 1, day, targetH, targetM, 0, 0);
      const actualAsUtc = Date.UTC(ly, lm - 1, ld, lh, lmin, 0, 0);
      const delta = wantedAsUtc - actualAsUtc;
      if (delta === 0) {
        break;
      }
      guessMs += delta;
    }
    return new Date(guessMs).toISOString();
  } catch {
    const fallback = new Date(referenceDate);
    fallback.setHours(targetH, targetM, 0, 0);
    return fallback.toISOString();
  }
}

function buildScheduledIsoForDate(
  scheduleTime: string,
  referenceDate: Date,
): string {
  const [hStr, mStr] = scheduleTime.split(':');
  const d = new Date(referenceDate);
  d.setHours(parseInt(hStr, 10) || 0, parseInt(mStr, 10) || 0, 0, 0);
  return d.toISOString();
}

function findMatchingMedication(
  meds: Medication[],
  compartmentId: string | null,
  occurredAt: Date,
  scheduleWindowMinutes: number = DEFAULT_SCHEDULE_WINDOW_MINUTES,
): Medication | null {
  if (!compartmentId) {
    return null;
  }
  const candidates = meds.filter(
    m => m.active && m.compartment_id === compartmentId,
  );
  if (candidates.length === 0) {
    return null;
  }

  const occurredMinutes = occurredAt.getHours() * 60 + occurredAt.getMinutes();
  const withDiff = candidates
    .map(m => {
      const [h, min] = m.schedule_time.split(':').map(Number);
      const diffMinutes = Math.abs(h * 60 + min - occurredMinutes);
      return {med: m, diffMinutes};
    })
    .filter(item => item.diffMinutes <= scheduleWindowMinutes)
    .sort((a, b) => a.diffMinutes - b.diffMinutes);

  return withDiff[0]?.med ?? null;
}

const MEDICATION_EVENT_SELECT = `
  id, owner_id, box_id, medication_id, compartment_id, scheduled_for,
  compartment_opened, weight_changed, camera_action_status, camera_confidence,
  final_status, source, evidence, recorded_at, updated_at,
  medications(id, medicine_name, schedule_label, schedule_time, dosage_text),
  compartments(id, slot_key, display_name)
`;

export async function fetchMedicationEvents(
  userId: string,
  options?: {
    sinceIso?: string;
    status?: MedicationEventStatus | 'all';
    medicationId?: string;
    limit?: number;
  },
): Promise<{events: MedicationEvent[]; error: string | null}> {
  if (!supabase) {
    return {events: [], error: 'Supabase is not configured.'};
  }

  let query = supabase
    .from('medication_events')
    .select(MEDICATION_EVENT_SELECT)
    .eq('owner_id', userId)
    .order('recorded_at', {ascending: false})
    .limit(options?.limit ?? 100);

  if (options?.sinceIso) {
    query = query.gte('recorded_at', options.sinceIso);
  }
  if (options?.status && options.status !== 'all') {
    query = query.eq('final_status', options.status);
  }
  if (options?.medicationId && options.medicationId !== 'all') {
    query = query.eq('medication_id', options.medicationId);
  }

  const {data, error} = await query;
  if (error) {
    return {events: [], error: error.message};
  }

  return {
    events: (data ?? []) as unknown as MedicationEvent[],
    error: null,
  };
}

interface AtomicFusionRpcResponse {
  status?: 'processed' | 'duplicate' | 'invalid_event' | 'ignored_telemetry';
  skipped_duplicate?: boolean;
  medication_event?: MedicationEvent | null;
  error?: string;
}

export async function processSensorEvent(
  userId: string,
  sensorEvent: SensorEvent,
  options?: {
    minimumWeightChangeGrams?: number;
    scheduleWindowMinutes?: number;
  },
): Promise<{
  event: MedicationEvent | null;
  skippedDuplicate: boolean;
  error: string | null;
}> {
  if (!supabase) {
    return {
      event: null,
      skippedDuplicate: false,
      error: 'Supabase is not configured.',
    };
  }

  // Prefer server-side atomic RPC when deployed (Phase 4)
  if (typeof supabase.rpc === 'function') {
    const rpcResult = await supabase.rpc('process_sensor_event_atomic', {
      p_sensor_event_id: sensorEvent.id,
      p_minimum_weight_change_grams:
        options?.minimumWeightChangeGrams ??
        DEFAULT_MINIMUM_WEIGHT_CHANGE_GRAMS,
      p_schedule_window_minutes:
        options?.scheduleWindowMinutes ?? DEFAULT_SCHEDULE_WINDOW_MINUTES,
    });

    if (!rpcResult.error && rpcResult.data) {
      const payload = rpcResult.data as AtomicFusionRpcResponse;
      if (payload.status === 'invalid_event') {
        return {
          event: null,
          skippedDuplicate: false,
          error: payload.error ?? 'Invalid sensor event.',
        };
      }
      if (payload.status === 'ignored_telemetry') {
        return {
          event: null,
          skippedDuplicate: false,
          error: null,
        };
      }
      if (payload.status === 'duplicate' || payload.skipped_duplicate) {
        return {
          event: payload.medication_event ?? null,
          skippedDuplicate: true,
          error: null,
        };
      }
      if (payload.medication_event?.id) {
        const {data: enriched} = await supabase
          .from('medication_events')
          .select(MEDICATION_EVENT_SELECT)
          .eq('id', payload.medication_event.id)
          .eq('owner_id', userId)
          .maybeSingle();

        return {
          event:
            (enriched as unknown as MedicationEvent | null) ??
            payload.medication_event,
          skippedDuplicate: false,
          error: null,
        };
      }
    }

    // Only fall back to client-side processing if RPC function is not deployed yet
    if (rpcResult.error && rpcResult.error.code !== 'PGRST202') {
      return {
        event: null,
        skippedDuplicate: false,
        error: rpcResult.error.message,
      };
    }
  }

  const occurredDate = new Date(sensorEvent.occurred_at);
  const dayStart = new Date(occurredDate);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(occurredDate);
  dayEnd.setHours(23, 59, 59, 999);

  const {data: medsData, error: medsError} = await supabase
    .from('medications')
    .select(
      'id, owner_id, compartment_id, medicine_name, dosage_text, quantity_per_dose, schedule_time, schedule_label, active, notes',
    )
    .eq('owner_id', userId)
    .eq('active', true);

  if (medsError) {
    return {event: null, skippedDuplicate: false, error: medsError.message};
  }

  const matchedMed = findMatchingMedication(
    (medsData ?? []) as Medication[],
    sensorEvent.compartment_id,
    occurredDate,
    options?.scheduleWindowMinutes,
  );

  const scheduledFor = matchedMed
    ? buildScheduledIsoForDate(matchedMed.schedule_time, occurredDate)
    : null;

  let existingQuery = supabase
    .from('medication_events')
    .select(MEDICATION_EVENT_SELECT)
    .eq('owner_id', userId)
    .gte('recorded_at', dayStart.toISOString())
    .lte('recorded_at', dayEnd.toISOString());

  if (matchedMed) {
    existingQuery = existingQuery.eq('medication_id', matchedMed.id);
  } else if (sensorEvent.compartment_id) {
    existingQuery = existingQuery
      .eq('compartment_id', sensorEvent.compartment_id)
      .is('medication_id', null);
  }

  const {data: existingRow, error: existingErr} = await existingQuery
    .order('recorded_at', {ascending: false})
    .limit(1)
    .maybeSingle();

  if (existingErr) {
    return {event: null, skippedDuplicate: false, error: existingErr.message};
  }

  const existingEvent =
    (existingRow as unknown as MedicationEvent | null) ?? null;

  const evaluated = evaluateMedicationEventStatus({
    existingEvent,
    sensorEvents: [sensorEvent],
    hasScheduledMedication: Boolean(matchedMed),
    scheduledFor,
    minimumWeightChangeGrams: options?.minimumWeightChangeGrams,
    now: occurredDate,
  });

  if (evaluated.skippedDuplicate && existingEvent) {
    return {
      event: existingEvent,
      skippedDuplicate: true,
      error: null,
    };
  }

  if (existingEvent) {
    const {data: updated, error: updateErr} = await supabase
      .from('medication_events')
      .update({
        compartment_opened: evaluated.compartment_opened,
        weight_changed: evaluated.weight_changed,
        final_status: evaluated.final_status,
        source: sensorEvent.source,
        evidence: evaluated.evidence,
        updated_at: new Date().toISOString(),
      })
      .eq('id', existingEvent.id)
      .eq('owner_id', userId)
      .select(MEDICATION_EVENT_SELECT)
      .single();

    if (updateErr) {
      return {event: null, skippedDuplicate: false, error: updateErr.message};
    }

    return {
      event: updated as unknown as MedicationEvent,
      skippedDuplicate: false,
      error: null,
    };
  }

  const {data: inserted, error: insertErr} = await supabase
    .from('medication_events')
    .insert({
      owner_id: userId,
      box_id: sensorEvent.box_id,
      medication_id: matchedMed?.id ?? null,
      compartment_id: sensorEvent.compartment_id,
      scheduled_for: scheduledFor,
      compartment_opened: evaluated.compartment_opened,
      weight_changed: evaluated.weight_changed,
      camera_action_status: null,
      camera_confidence: null,
      final_status: evaluated.final_status,
      source: sensorEvent.source,
      evidence: evaluated.evidence,
      recorded_at: sensorEvent.occurred_at,
    })
    .select(MEDICATION_EVENT_SELECT)
    .single();

  if (insertErr) {
    return {event: null, skippedDuplicate: false, error: insertErr.message};
  }

  return {
    event: inserted as unknown as MedicationEvent,
    skippedDuplicate: false,
    error: null,
  };
}

export async function sweepMissedDoses(
  userId: string,
  options?: {
    missedWindowMinutes?: number;
    now?: Date;
  },
): Promise<{
  createdCount: number;
  updatedCount: number;
  error: string | null;
}> {
  if (!supabase || typeof supabase.rpc !== 'function') {
    return {createdCount: 0, updatedCount: 0, error: null};
  }

  const {data, error} = await supabase.rpc('sweep_missed_medication_events', {
    p_now: (options?.now ?? new Date()).toISOString(),
    p_missed_window_minutes:
      options?.missedWindowMinutes ?? DEFAULT_MISSED_WINDOW_MINUTES,
    p_owner_id: userId,
  });

  if (error) {
    if (error.code === 'PGRST202') {
      return {createdCount: 0, updatedCount: 0, error: null};
    }
    return {createdCount: 0, updatedCount: 0, error: error.message};
  }

  const res = (data ?? {}) as {
    created_count?: number;
    updated_count?: number;
  };
  return {
    createdCount: res.created_count ?? 0,
    updatedCount: res.updated_count ?? 0,
    error: null,
  };
}

export async function clearSimulatorMedicationEvents(
  userId: string,
): Promise<{error: string | null}> {
  if (!supabase) {
    return {error: 'Supabase is not configured.'};
  }

  const {error} = await supabase
    .from('medication_events')
    .delete()
    .eq('owner_id', userId)
    .eq('source', 'simulator');

  if (error) {
    return {error: error.message};
  }

  return {error: null};
}
