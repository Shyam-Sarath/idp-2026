import React, {useState, useCallback} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {Colors} from '../theme/colors';
import {useAuth} from '../context/AuthContext';
import {useMockMode} from '../context/MockModeContext';
import {fetchMedicationEvents} from '../services/medicationEventService';
import {fetchMedications} from '../services/medicationService';
import {fetchSensorEvents} from '../services/sensorEventService';
import {
  Medication,
  MedicationEvent,
  MedicationEventStatus,
  SensorEvent,
} from '../types/events';
import DemoModeBanner from '../components/DemoModeBanner';

export type DateRangeFilter = 'today' | '7d' | '30d';

const DATE_RANGES: ReadonlyArray<{key: DateRangeFilter; label: string}> = [
  {key: 'today', label: 'Today'},
  {key: '7d', label: 'Last 7 days'},
  {key: '30d', label: 'Last 30 days'},
];

const STATUS_FILTERS: ReadonlyArray<MedicationEventStatus | 'all'> = [
  'all',
  'pending',
  'opened',
  'weight_detected',
  'visually_detected',
  'verified',
  'uncertain',
  'missed',
  'unexpected',
];

const STATUS_STYLE: Record<
  MedicationEventStatus,
  {bg: string; border: string; text: string}
> = {
  pending: {
    bg: 'rgba(172,199,255,0.12)',
    border: Colors.primary,
    text: Colors.primary,
  },
  opened: {
    bg: 'rgba(172,199,255,0.15)',
    border: Colors.accent,
    text: Colors.primary,
  },
  weight_detected: {
    bg: 'rgba(79,142,247,0.18)',
    border: Colors.accent,
    text: '#7ab3ff',
  },
  visually_detected: {
    bg: 'rgba(79,142,247,0.18)',
    border: Colors.accent,
    text: '#7ab3ff',
  },
  verified: {
    bg: 'rgba(74,222,128,0.15)',
    border: Colors.verified,
    text: Colors.verified,
  },
  uncertain: {
    bg: 'rgba(251,191,36,0.15)',
    border: Colors.uncertain,
    text: Colors.uncertain,
  },
  missed: {
    bg: 'rgba(248,113,113,0.15)',
    border: Colors.missed,
    text: Colors.missed,
  },
  unexpected: {
    bg: 'rgba(140,144,158,0.15)',
    border: Colors.outline,
    text: Colors.outline,
  },
};

export function getSinceIsoForRange(
  range: DateRangeFilter,
  now: Date = new Date(),
): string {
  const d = new Date(now);
  if (range === 'today') {
    d.setHours(0, 0, 0, 0);
    return d.toISOString();
  }
  const days = range === '7d' ? 7 : 30;
  d.setDate(d.getDate() - days);
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

export function filterHistoryEvents(
  events: MedicationEvent[],
  params: {
    range: DateRangeFilter;
    status: MedicationEventStatus | 'all';
    medicationId: string;
    now?: Date;
  },
): MedicationEvent[] {
  const sinceMs = Date.parse(getSinceIsoForRange(params.range, params.now));
  return events.filter(ev => {
    const ts = Date.parse(ev.recorded_at || ev.scheduled_for || '');
    if (!Number.isNaN(sinceMs) && !Number.isNaN(ts) && ts < sinceMs) {
      return false;
    }
    if (params.status !== 'all' && ev.final_status !== params.status) {
      return false;
    }
    if (
      params.medicationId !== 'all' &&
      ev.medication_id !== params.medicationId
    ) {
      return false;
    }
    return true;
  });
}

export default function HistoryScreen() {
  const {user} = useAuth();
  const {isMockMode, demoMedications, demoMedicationEvents, demoSensorEvents} =
    useMockMode();

  const [dateRange, setDateRange] = useState<DateRangeFilter>('7d');
  const [statusFilter, setStatusFilter] = useState<
    MedicationEventStatus | 'all'
  >('all');
  const [medicationFilter, setMedicationFilter] = useState<string>('all');

  const [medications, setMedications] = useState<Medication[]>([]);
  const [events, setEvents] = useState<MedicationEvent[]>([]);
  const [sensorEvents, setSensorEvents] = useState<SensorEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const loadHistory = useCallback(async () => {
    setErrorMsg('');
    if (isMockMode) {
      setMedications(demoMedications);
      setEvents(demoMedicationEvents);
      setSensorEvents(demoSensorEvents);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    if (!user) {
      setMedications([]);
      setEvents([]);
      setSensorEvents([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    const sinceIso = getSinceIsoForRange(dateRange);
    const [medRes, evtRes, sensorRes] = await Promise.all([
      fetchMedications(user.id),
      fetchMedicationEvents(user.id, {
        sinceIso,
        status: statusFilter,
        medicationId: medicationFilter,
      }),
      fetchSensorEvents(user.id, undefined, 25),
    ]);

    if (evtRes.error) {
      setErrorMsg(evtRes.error);
    } else if (sensorRes.error) {
      setErrorMsg(sensorRes.error);
    }

    setMedications(medRes.medications);
    setEvents(evtRes.events);
    setSensorEvents(sensorRes.events);
    setLoading(false);
    setRefreshing(false);
  }, [
    isMockMode,
    user,
    dateRange,
    statusFilter,
    medicationFilter,
    demoMedications,
    demoMedicationEvents,
    demoSensorEvents,
  ]);

  useFocusEffect(
    useCallback(() => {
      loadHistory();
    }, [loadHistory]),
  );

  const visibleEvents = isMockMode
    ? filterHistoryEvents(events, {
        range: dateRange,
        status: statusFilter,
        medicationId: medicationFilter,
      })
    : events;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadHistory();
            }}
            tintColor={Colors.primary}
          />
        }>
        {isMockMode && <DemoModeBanner />}

        <Text style={styles.title}>Medication History</Text>

        {/* Date Range Filters */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterRow}>
          {DATE_RANGES.map(r => (
            <TouchableOpacity
              key={r.key}
              style={[
                styles.filterChip,
                dateRange === r.key && styles.filterChipActive,
              ]}
              onPress={() => setDateRange(r.key)}>
              <Text
                style={[
                  styles.filterChipText,
                  dateRange === r.key && styles.filterChipTextActive,
                ]}>
                {r.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Status Filters */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterRow}>
          {STATUS_FILTERS.map(st => (
            <TouchableOpacity
              key={st}
              style={[
                styles.filterChip,
                statusFilter === st && styles.filterChipActive,
              ]}
              onPress={() => setStatusFilter(st)}>
              <Text
                style={[
                  styles.filterChipText,
                  statusFilter === st && styles.filterChipTextActive,
                ]}>
                {st === 'all' ? 'All Statuses' : st.replace(/_/g, ' ')}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Medication Filter */}
        {medications.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.filterRow}>
            <TouchableOpacity
              style={[
                styles.filterChip,
                medicationFilter === 'all' && styles.filterChipActive,
              ]}
              onPress={() => setMedicationFilter('all')}>
              <Text
                style={[
                  styles.filterChipText,
                  medicationFilter === 'all' && styles.filterChipTextActive,
                ]}>
                All Meds
              </Text>
            </TouchableOpacity>
            {medications.map(m => (
              <TouchableOpacity
                key={m.id}
                style={[
                  styles.filterChip,
                  medicationFilter === m.id && styles.filterChipActive,
                ]}
                onPress={() => setMedicationFilter(m.id)}>
                <Text
                  style={[
                    styles.filterChipText,
                    medicationFilter === m.id && styles.filterChipTextActive,
                  ]}>
                  {m.medicine_name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {errorMsg ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>⚠️ {errorMsg}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={loadHistory}>
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {loading ? (
          <ActivityIndicator
            color={Colors.primary}
            size="large"
            style={styles.loader}
          />
        ) : visibleEvents.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No medication events found</Text>
            <Text style={styles.emptySub}>
              Adjust filters or use the Sensor Simulator to generate test
              medication events.
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            {visibleEvents.map(ev => {
              const st = STATUS_STYLE[ev.final_status] ?? STATUS_STYLE.pending;
              const medName =
                ev.medications?.medicine_name ??
                (ev.final_status === 'unexpected'
                  ? 'Unscheduled Activity'
                  : 'Medication');
              const compName =
                ev.compartments?.display_name ??
                ev.medications?.schedule_label ??
                'Box';
              const weightDiff = ev.evidence?.weight_difference_grams;
              const recordedDate = new Date(
                ev.recorded_at || ev.scheduled_for || '',
              );

              return (
                <View key={ev.id} style={styles.eventCard}>
                  <View style={styles.eventHeader}>
                    <View style={styles.eventInfo}>
                      <Text style={styles.eventMed}>{medName}</Text>
                      <Text style={styles.eventMeta}>
                        📦 {compName} · source: {ev.source}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.statusChip,
                        {backgroundColor: st.bg, borderColor: st.border},
                      ]}>
                      <Text style={[styles.statusChipText, {color: st.text}]}>
                        {ev.final_status.replace(/_/g, ' ')}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.evidenceRow}>
                    <Text style={styles.evidenceText}>
                      Opened: {ev.compartment_opened ? 'Yes' : 'No'} · Weight Δ:{' '}
                      {typeof weightDiff === 'number'
                        ? `${weightDiff}g`
                        : ev.weight_changed
                          ? 'Yes'
                          : 'No'}
                    </Text>
                    <Text style={styles.eventTime}>
                      {Number.isNaN(recordedDate.getTime())
                        ? '--'
                        : `${recordedDate.toLocaleDateString()} ${recordedDate.toLocaleTimeString(
                            [],
                            {hour: '2-digit', minute: '2-digit'},
                          )}`}
                    </Text>
                  </View>

                  {ev.evidence?.reason ? (
                    <Text style={styles.reasonText}>
                      {String(ev.evidence.reason)}
                    </Text>
                  ) : null}
                </View>
              );
            })}
          </View>
        )}

        {/* Raw Sensor Events Section */}
        <View style={styles.sensorSection}>
          <Text style={styles.sectionTitle}>
            Recent Raw Sensor Events ({sensorEvents.length})
          </Text>
          {sensorEvents.length === 0 ? (
            <Text style={styles.emptySub}>No raw sensor events recorded.</Text>
          ) : (
            sensorEvents.slice(0, 10).map(se => (
              <View key={se.id} style={styles.sensorRow}>
                <View style={styles.sensorLeft}>
                  <Text style={styles.sensorType}>{se.event_type}</Text>
                  <Text style={styles.sensorMeta}>
                    📦 {se.compartments?.display_name ?? 'Box'} · source:{' '}
                    {se.source}
                    {se.weight_difference !== null
                      ? ` · Δ ${se.weight_difference}g`
                      : ''}
                  </Text>
                </View>
                <Text style={styles.sensorTime}>
                  {new Date(se.occurred_at).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: Colors.background},
  content: {padding: 20, paddingBottom: 100, gap: 12},
  title: {fontSize: 26, fontWeight: '700', color: Colors.onSurface},
  filterRow: {flexDirection: 'row'},
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    marginRight: 8,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    backgroundColor: Colors.surfaceContainer,
  },
  filterChipActive: {
    backgroundColor: Colors.primaryContainer,
    borderColor: Colors.primaryContainer,
  },
  filterChipText: {fontSize: 12, fontWeight: '500', color: Colors.onSurface},
  filterChipTextActive: {color: Colors.onPrimaryContainer, fontWeight: '600'},
  loader: {marginVertical: 32},
  errorBox: {
    backgroundColor: 'rgba(147,0,10,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,180,171,0.35)',
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  errorText: {color: Colors.error, fontSize: 13, flex: 1},
  retryBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: Colors.surfaceContainerHigh,
  },
  retryText: {color: Colors.primary, fontSize: 12, fontWeight: '600'},
  emptyCard: {
    backgroundColor: '#131929',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {fontSize: 16, fontWeight: '600', color: Colors.onSurface},
  emptySub: {
    fontSize: 13,
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
  },
  list: {gap: 10},
  eventCard: {
    backgroundColor: '#131929',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 16,
    padding: 14,
    gap: 8,
  },
  eventHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  eventInfo: {flex: 1, gap: 2},
  eventMed: {fontSize: 16, fontWeight: '600', color: Colors.onSurface},
  eventMeta: {fontSize: 12, color: Colors.onSurfaceVariant},
  statusChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusChipText: {fontSize: 11, fontWeight: '600'},
  evidenceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  evidenceText: {fontSize: 12, color: Colors.primary},
  eventTime: {fontSize: 11, color: Colors.outline},
  reasonText: {fontSize: 12, color: Colors.onSurfaceVariant, lineHeight: 17},
  sensorSection: {
    backgroundColor: '#131929',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 16,
    padding: 16,
    gap: 8,
    marginTop: 4,
  },
  sectionTitle: {fontSize: 15, fontWeight: '600', color: Colors.onSurface},
  sensorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: Colors.cardBorder,
    paddingTop: 8,
  },
  sensorLeft: {flex: 1, gap: 2},
  sensorType: {fontSize: 13, fontWeight: '600', color: Colors.onSurface},
  sensorMeta: {fontSize: 11, color: Colors.onSurfaceVariant},
  sensorTime: {fontSize: 11, color: Colors.outline},
});
