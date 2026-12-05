import {MedicationInput} from '../types/events';

export interface ValidationResult<T> {
  valid: boolean;
  data?: T;
  errors: Record<string, string>;
}

export function normalizeScheduleTime(raw: string): string | null {
  const trimmed = raw.trim().toUpperCase();
  if (!trimmed) {
    return null;
  }

  // 12-hour format: HH:MM AM/PM
  const ampmMatch = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
  if (ampmMatch) {
    let hours = parseInt(ampmMatch[1], 10);
    const minutes = parseInt(ampmMatch[2], 10);
    const period = ampmMatch[3];

    if (hours < 1 || hours > 12 || minutes < 0 || minutes > 59) {
      return null;
    }
    if (period === 'PM' && hours !== 12) {
      hours += 12;
    } else if (period === 'AM' && hours === 12) {
      hours = 0;
    }
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:00`;
  }

  // 24-hour format: HH:MM or HH:MM:SS
  const h24Match = trimmed.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (h24Match) {
    const hours = parseInt(h24Match[1], 10);
    const minutes = parseInt(h24Match[2], 10);
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
      return null;
    }
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:00`;
  }

  return null;
}

export function formatTimeDisplay(timeStr: string | null | undefined): string {
  if (!timeStr) {
    return '--:--';
  }
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) {
    return timeStr;
  }
  const h24 = parseInt(match[1], 10);
  const mins = match[2];
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${mins} ${period}`;
}

export function validateMedicineBoxInput(input: {
  name: string;
  device_code?: string;
}): ValidationResult<{name: string; device_code?: string}> {
  const errors: Record<string, string> = {};
  const name = input.name.trim();
  const deviceCode = input.device_code?.trim();

  if (name.length < 2) {
    errors.name = 'Medicine box name must be at least 2 characters.';
  }
  if (deviceCode !== undefined && deviceCode.length > 0) {
    if (!/^[A-Za-z0-9_-]{4,32}$/.test(deviceCode)) {
      errors.device_code =
        'Device code must be 4–32 alphanumeric, dash, or underscore characters.';
    }
  }

  if (Object.keys(errors).length > 0) {
    return {valid: false, errors};
  }

  return {
    valid: true,
    data: {
      name,
      device_code: deviceCode ? deviceCode.toUpperCase() : undefined,
    },
    errors: {},
  };
}

export interface ValidatedMedication {
  medicine_name: string;
  dosage_text: string | null;
  quantity_per_dose: number | null;
  schedule_time: string;
  schedule_label: string;
  compartment_id: string | null;
  notes: string | null;
  active: boolean;
}

export function validateMedicationInput(
  input: MedicationInput,
): ValidationResult<ValidatedMedication> {
  const errors: Record<string, string> = {};
  const medicineName = (input.medicine_name ?? '').trim();

  if (medicineName.length < 2) {
    errors.medicine_name = 'Medicine name is required (at least 2 characters).';
  }

  const normalizedTime = normalizeScheduleTime(input.schedule_time ?? '');
  if (!normalizedTime) {
    errors.schedule_time =
      'Enter a valid schedule time (e.g. 08:00 AM or 20:00).';
  }

  const label = (input.schedule_label ?? '').trim();
  if (!label) {
    errors.schedule_label = 'Please select Breakfast, Lunch, or Dinner.';
  }

  let qty: number | null = null;
  if (
    input.quantity_per_dose !== undefined &&
    input.quantity_per_dose !== null &&
    String(input.quantity_per_dose).trim() !== ''
  ) {
    const parsed = Number(input.quantity_per_dose);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      errors.quantity_per_dose = 'Quantity per dose must be a positive number.';
    } else {
      qty = parsed;
    }
  }

  if (Object.keys(errors).length > 0 || !normalizedTime) {
    return {valid: false, errors};
  }

  return {
    valid: true,
    data: {
      medicine_name: medicineName,
      dosage_text: input.dosage_text?.trim() || null,
      quantity_per_dose: qty,
      schedule_time: normalizedTime,
      schedule_label: label,
      compartment_id: input.compartment_id ?? null,
      notes: input.notes?.trim() || null,
      active: input.active ?? true,
    },
    errors: {},
  };
}
