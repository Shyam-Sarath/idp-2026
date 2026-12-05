import {
  MedicationEvent,
  MedicationEventStatus,
  SensorEvent,
} from '../types/events';

export interface DailyTrendPoint {
  dateKey: string;
  dayLabel: string;
  total: number;
  recordedPositive: number;
  missedOrUncertain: number;
}

export interface ReportMetrics {
  totalEvents: number;
  completionRatePct: number;
  statusCounts: Record<MedicationEventStatus, number>;
  compartmentCounts: {
    Breakfast: number;
    Lunch: number;
    Dinner: number;
    Other: number;
  };
  sensorEventTotal: number;
  sensorCountsByType: Record<string, number>;
  dailyTrends: DailyTrendPoint[];
}

export function computeReportMetrics(
  medicationEvents: MedicationEvent[],
  sensorEvents: SensorEvent[],
  referenceDate: Date = new Date(),
): ReportMetrics {
  const statusCounts: Record<MedicationEventStatus, number> = {
    pending: 0,
    opened: 0,
    weight_detected: 0,
    visually_detected: 0,
    verified: 0,
    uncertain: 0,
    missed: 0,
    unexpected: 0,
  };

  const compartmentCounts = {
    Breakfast: 0,
    Lunch: 0,
    Dinner: 0,
    Other: 0,
  };

  for (const ev of medicationEvents) {
    if (ev.final_status in statusCounts) {
      statusCounts[ev.final_status] += 1;
    }

    const compName = (
      ev.compartments?.display_name ??
      ev.medications?.schedule_label ??
      ''
    )
      .trim()
      .toLowerCase();

    if (compName === 'breakfast') {
      compartmentCounts.Breakfast += 1;
    } else if (compName === 'lunch') {
      compartmentCounts.Lunch += 1;
    } else if (compName === 'dinner') {
      compartmentCounts.Dinner += 1;
    } else {
      compartmentCounts.Other += 1;
    }
  }

  const totalEvents = medicationEvents.length;
  const positiveCount =
    statusCounts.verified +
    statusCounts.weight_detected +
    statusCounts.visually_detected;
  const completionRatePct =
    totalEvents > 0 ? Math.round((positiveCount / totalEvents) * 100) : 0;

  const sensorCountsByType: Record<string, number> = {};
  for (const se of sensorEvents) {
    sensorCountsByType[se.event_type] =
      (sensorCountsByType[se.event_type] ?? 0) + 1;
  }

  // Last 7 days trend (including referenceDate)
  const dailyTrends: DailyTrendPoint[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(referenceDate);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - offset);
    const dateKey = d.toISOString().slice(0, 10);
    const dayLabel = d.toLocaleDateString('en-US', {weekday: 'short'}).slice(0, 1);

    const dayEvents = medicationEvents.filter(
      ev => (ev.recorded_at || ev.scheduled_for || '').slice(0, 10) === dateKey,
    );

    const recordedPositive = dayEvents.filter(
      ev =>
        ev.final_status === 'verified' ||
        ev.final_status === 'weight_detected' ||
        ev.final_status === 'visually_detected',
    ).length;
    const missedOrUncertain = dayEvents.filter(
      ev =>
        ev.final_status === 'missed' ||
        ev.final_status === 'uncertain' ||
        ev.final_status === 'unexpected',
    ).length;

    dailyTrends.push({
      dateKey,
      dayLabel,
      total: dayEvents.length,
      recordedPositive,
      missedOrUncertain,
    });
  }

  return {
    totalEvents,
    completionRatePct,
    statusCounts,
    compartmentCounts,
    sensorEventTotal: sensorEvents.length,
    sensorCountsByType,
    dailyTrends,
  };
}
