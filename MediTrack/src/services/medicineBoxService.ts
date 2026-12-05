import {supabase} from './supabase';
import {Compartment, MedicineBoxSummary, SlotKey} from '../types/events';
import {validateMedicineBoxInput} from '../utils/validation';

export const DEFAULT_COMPARTMENT_SLOTS: ReadonlyArray<{
  slot_key: SlotKey;
  display_name: string;
  sort_order: number;
}> = [
  {slot_key: 'breakfast', display_name: 'Breakfast', sort_order: 1},
  {slot_key: 'lunch', display_name: 'Lunch', sort_order: 2},
  {slot_key: 'dinner', display_name: 'Dinner', sort_order: 3},
];

export type BoxConnectionStatus = 'Demo mode' | 'Online' | 'Not connected';

export function getHonestBoxStatus(
  box: MedicineBoxSummary | null,
  isMockMode: boolean,
): BoxConnectionStatus {
  if (isMockMode) {
    return 'Demo mode';
  }
  if (box?.is_online) {
    return 'Online';
  }
  return 'Not connected';
}

export function generateDeviceCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `MEDBOX-${suffix}`;
}

export async function fetchCompartments(
  boxId: string,
): Promise<{compartments: Compartment[]; error: string | null}> {
  if (!supabase) {
    return {compartments: [], error: 'Supabase is not configured.'};
  }

  const {data, error} = await supabase
    .from('compartments')
    .select('id, box_id, slot_key, display_name, sort_order, created_at')
    .eq('box_id', boxId)
    .order('sort_order', {ascending: true});

  if (error) {
    return {compartments: [], error: error.message};
  }

  return {compartments: (data ?? []) as Compartment[], error: null};
}

export async function fetchUserMedicineBox(userId: string): Promise<{
  box: MedicineBoxSummary | null;
  compartments: Compartment[];
  error: string | null;
}> {
  if (!supabase) {
    return {
      box: null,
      compartments: [],
      error: 'Supabase is not configured.',
    };
  }

  const {data, error} = await supabase
    .from('medicine_boxes')
    .select(
      'id, owner_id, device_code, name, timezone, is_online, last_seen_at, created_at',
    )
    .eq('owner_id', userId)
    .order('created_at', {ascending: true})
    .limit(1)
    .maybeSingle();

  if (error) {
    return {box: null, compartments: [], error: error.message};
  }

  if (!data) {
    return {box: null, compartments: [], error: null};
  }

  const box = data as MedicineBoxSummary;
  const compResult = await fetchCompartments(box.id);

  return {
    box,
    compartments: compResult.compartments,
    error: compResult.error,
  };
}

export async function createMedicineBox(params: {
  userId: string;
  name: string;
  deviceCode?: string;
  timezone?: string;
}): Promise<{
  box: MedicineBoxSummary | null;
  compartments: Compartment[];
  error: string | null;
}> {
  if (!supabase) {
    return {
      box: null,
      compartments: [],
      error: 'Supabase is not configured.',
    };
  }

  const validation = validateMedicineBoxInput({
    name: params.name,
    device_code: params.deviceCode,
  });
  if (!validation.valid || !validation.data) {
    const firstErr = Object.values(validation.errors)[0] ?? 'Invalid box details.';
    return {box: null, compartments: [], error: firstErr};
  }

  const deviceCode = validation.data.device_code || generateDeviceCode();
  const timezone = params.timezone?.trim() || 'Asia/Kolkata';

  // Prevent repeated requests from creating duplicate boxes for the same user
  const existing = await fetchUserMedicineBox(params.userId);
  if (existing.box) {
    return {
      box: existing.box,
      compartments: existing.compartments,
      error: existing.error,
    };
  }

  // Prefer atomic RPC transaction when migration is applied
  const rpcResult = await supabase.rpc('create_medicine_box_with_compartments', {
    p_name: validation.data.name,
    p_device_code: deviceCode,
    p_timezone: timezone,
  });

  if (!rpcResult.error && rpcResult.data) {
    const createdBox = rpcResult.data as MedicineBoxSummary;
    const compResult = await fetchCompartments(createdBox.id);
    return {
      box: createdBox,
      compartments: compResult.compartments,
      error: compResult.error,
    };
  }

  // If RPC is not yet deployed (PGRST202), fall back to safe insert + upsert + rollback on failure
  if (rpcResult.error && rpcResult.error.code !== 'PGRST202') {
    const msg =
      rpcResult.error.code === '23505'
        ? 'That device code is already registered. Please generate a new code.'
        : rpcResult.error.message;
    return {box: null, compartments: [], error: msg};
  }

  const {data: insertedBox, error: boxError} = await supabase
    .from('medicine_boxes')
    .insert({
      owner_id: params.userId,
      name: validation.data.name,
      device_code: deviceCode,
      timezone,
      is_online: false,
    })
    .select(
      'id, owner_id, device_code, name, timezone, is_online, last_seen_at, created_at',
    )
    .single();

  if (boxError || !insertedBox) {
    const msg =
      boxError?.code === '23505'
        ? 'That device code is already registered. Please generate a new code.'
        : boxError?.message ?? 'Failed to create medicine box.';
    return {
      box: null,
      compartments: [],
      error: msg,
    };
  }

  const box = insertedBox as MedicineBoxSummary;
  const {data: insertedComps, error: compError} = await supabase
    .from('compartments')
    .upsert(
      DEFAULT_COMPARTMENT_SLOTS.map(slot => ({
        box_id: box.id,
        slot_key: slot.slot_key,
        display_name: slot.display_name,
        sort_order: slot.sort_order,
      })),
      {onConflict: 'box_id,slot_key', ignoreDuplicates: true},
    )
    .select('id, box_id, slot_key, display_name, sort_order, created_at')
    .order('sort_order', {ascending: true});

  if (
    compError ||
    !insertedComps ||
    insertedComps.length !== DEFAULT_COMPARTMENT_SLOTS.length
  ) {
    // Prevent partially created box if compartment provisioning failed
    await supabase.from('medicine_boxes').delete().eq('id', box.id);
    return {
      box: null,
      compartments: [],
      error: compError
        ? `Failed to provision compartments: ${compError.message}`
        : 'Failed to provision all 3 compartments. Please try again.',
    };
  }

  return {
    box,
    compartments: (insertedComps ?? []) as Compartment[],
    error: null,
  };
}

export async function updateMedicineBoxName(
  boxId: string,
  userId: string,
  name: string,
): Promise<{box: MedicineBoxSummary | null; error: string | null}> {
  if (!supabase) {
    return {box: null, error: 'Supabase is not configured.'};
  }

  const validation = validateMedicineBoxInput({name});
  if (!validation.valid || !validation.data) {
    return {
      box: null,
      error: validation.errors.name ?? 'Invalid medicine box name.',
    };
  }

  const {data, error} = await supabase
    .from('medicine_boxes')
    .update({name: validation.data.name})
    .eq('id', boxId)
    .eq('owner_id', userId)
    .select(
      'id, owner_id, device_code, name, timezone, is_online, last_seen_at, created_at',
    )
    .single();

  if (error) {
    return {box: null, error: error.message};
  }

  return {box: data as MedicineBoxSummary, error: null};
}
