import {supabase} from './supabase';
import {Medication, MedicationInput} from '../types/events';
import {validateMedicationInput} from '../utils/validation';

const MEDICATION_SELECT = `
  id, owner_id, compartment_id, medicine_name, dosage_text,
  quantity_per_dose, schedule_time, schedule_label, active,
  notes, created_at, updated_at,
  compartments(id, slot_key, display_name, sort_order)
`;

export async function fetchMedications(
  userId: string,
): Promise<{medications: Medication[]; error: string | null}> {
  if (!supabase) {
    return {medications: [], error: 'Supabase is not configured.'};
  }

  const {data, error} = await supabase
    .from('medications')
    .select(MEDICATION_SELECT)
    .eq('owner_id', userId)
    .order('active', {ascending: false})
    .order('schedule_time', {ascending: true});

  if (error) {
    return {medications: [], error: error.message};
  }

  return {
    medications: (data ?? []) as unknown as Medication[],
    error: null,
  };
}

async function verifyCompartmentOwnership(
  userId: string,
  compartmentId: string | null | undefined,
): Promise<string | null> {
  if (!compartmentId || !supabase) {
    return null;
  }

  const {data, error} = await supabase
    .from('compartments')
    .select('id, medicine_boxes!inner(owner_id)')
    .eq('id', compartmentId)
    .eq('medicine_boxes.owner_id', userId)
    .maybeSingle();

  if (error) {
    return error.message;
  }
  if (!data) {
    return 'Selected compartment does not belong to your medicine box.';
  }
  return null;
}

export async function fetchMedicationById(
  medicationId: string,
  userId: string,
): Promise<{medication: Medication | null; error: string | null}> {
  if (!supabase) {
    return {medication: null, error: 'Supabase is not configured.'};
  }

  const {data, error} = await supabase
    .from('medications')
    .select(MEDICATION_SELECT)
    .eq('id', medicationId)
    .eq('owner_id', userId)
    .maybeSingle();

  if (error) {
    return {medication: null, error: error.message};
  }

  return {
    medication: (data as unknown as Medication | null) ?? null,
    error: null,
  };
}

export async function addMedication(
  userId: string,
  input: MedicationInput,
): Promise<{
  medication: Medication | null;
  fieldErrors?: Record<string, string>;
  error: string | null;
}> {
  if (!supabase) {
    return {medication: null, error: 'Supabase is not configured.'};
  }

  const validation = validateMedicationInput(input);
  if (!validation.valid || !validation.data) {
    const firstMsg =
      Object.values(validation.errors)[0] ?? 'Please check medication fields.';
    return {
      medication: null,
      fieldErrors: validation.errors,
      error: firstMsg,
    };
  }

  const ownershipError = await verifyCompartmentOwnership(
    userId,
    validation.data.compartment_id,
  );
  if (ownershipError) {
    return {medication: null, error: ownershipError};
  }

  const {data, error} = await supabase
    .from('medications')
    .insert({
      owner_id: userId,
      ...validation.data,
    })
    .select(MEDICATION_SELECT)
    .single();

  if (error) {
    return {medication: null, error: error.message};
  }

  return {
    medication: data as unknown as Medication,
    error: null,
  };
}

export async function updateMedication(
  medicationId: string,
  userId: string,
  input: MedicationInput,
): Promise<{
  medication: Medication | null;
  fieldErrors?: Record<string, string>;
  error: string | null;
}> {
  if (!supabase) {
    return {medication: null, error: 'Supabase is not configured.'};
  }

  const validation = validateMedicationInput(input);
  if (!validation.valid || !validation.data) {
    const firstMsg =
      Object.values(validation.errors)[0] ?? 'Please check medication fields.';
    return {
      medication: null,
      fieldErrors: validation.errors,
      error: firstMsg,
    };
  }

  const ownershipError = await verifyCompartmentOwnership(
    userId,
    validation.data.compartment_id,
  );
  if (ownershipError) {
    return {medication: null, error: ownershipError};
  }

  const {data, error} = await supabase
    .from('medications')
    .update({
      ...validation.data,
      updated_at: new Date().toISOString(),
    })
    .eq('id', medicationId)
    .eq('owner_id', userId)
    .select(MEDICATION_SELECT)
    .single();

  if (error) {
    return {medication: null, error: error.message};
  }

  return {
    medication: data as unknown as Medication,
    error: null,
  };
}

export async function setMedicationActive(
  medicationId: string,
  userId: string,
  active: boolean,
): Promise<{medication: Medication | null; error: string | null}> {
  if (!supabase) {
    return {medication: null, error: 'Supabase is not configured.'};
  }

  const {data, error} = await supabase
    .from('medications')
    .update({
      active,
      updated_at: new Date().toISOString(),
    })
    .eq('id', medicationId)
    .eq('owner_id', userId)
    .select(MEDICATION_SELECT)
    .single();

  if (error) {
    return {medication: null, error: error.message};
  }

  return {
    medication: data as unknown as Medication,
    error: null,
  };
}
