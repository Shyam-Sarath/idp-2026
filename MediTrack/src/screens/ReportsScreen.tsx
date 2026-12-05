import React, {useState, useCallback} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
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
import {fetchSensorEvents} from '../services/sensorEventService';
import {computeReportMetrics, ReportMetrics} from '../utils/reportMetrics';
import DemoModeBanner from '../components/DemoModeBanner';

export default function ReportsScreen() {
  const {user} = useAuth();
  const {isMockMode, demoMedicationEvents, demoSensorEvents} = useMockMode();

  const [metrics, setMetrics] = useState<ReportMetrics>(() =>
    computeReportMetrics([], []),
  );
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const loadReports = useCallback(async () => {
    setErrorMsg('');
    if (isMockMode) {
      setMetrics(
        computeReportMetrics(demoMedicationEvents, demoSensorEvents),
      );
      setLoading(false);
      setRefreshing(false);
      return;
    }

    if (!user) {
      setMetrics(computeReportMetrics([], []));
      setLoading(false);
      setRefreshing(false);
      return;
    }

    const since = new Date();
    since.setDate(since.getDate() - 30);
    since.setHours(0, 0, 0, 0);

    const [evtRes, sensorRes] = await Promise.all([
      fetchMedicationEvents(user.id, {sinceIso: since.toISOString(), limit: 200}),
      fetchSensorEvents(user.id, undefined, 200),
    ]);

    if (evtRes.error) {
      setErrorMsg(evtRes.error);
    } else if (sensorRes.error) {
      setErrorMsg(sensorRes.error);
    }

    setMetrics(computeReportMetrics(evtRes.events, sensorRes.events));
    setLoading(false);
    setRefreshing(false);
  }, [isMockMode, user, demoMedicationEvents, demoSensorEvents]);

  useFocusEffect(
    useCallback(() => {
      loadReports();
    }, [loadReports]),
  );

  const maxDaily = Math.max(
    1,
    ...metrics.dailyTrends.map(d => d.total),
  );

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
              loadReports();
            }}
            tintColor={Colors.primary}
          />
        }>
        {isMockMode && <DemoModeBanner />}

        <View style={styles.header}>
          <Text style={styles.title}>Prototype Event Statistics</Text>
          <Text style={styles.subtitle}>Last 30 days</Text>
        </View>

        <View style={styles.disclaimerBox}>
          <Text style={styles.disclaimerText}>
            Prototype event statistics reflect recorded sensor and medication
            events only — not medically confirmed swallowing or clinical
            adherence.
          </Text>
        </View>

        {errorMsg ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>⚠️ {errorMsg}</Text>
          </View>
        ) : null}

        {loading ? (
          <ActivityIndicator
            color={Colors.primary}
            size="large"
            style={styles.loader}
          />
        ) : (
          <>
            {/* Recorded Medication-Event Completion */}
            <View style={[styles.card, styles.completionCard]}>
              <Text style={styles.cardTitle}>
                Recorded Medication-Event Completion
              </Text>
              <View style={styles.ringOuter}>
                <Text style={styles.ringPct}>
                  {metrics.completionRatePct}%
                </Text>
                <Text style={styles.ringLabel}>
                  {metrics.totalEvents === 0
                    ? 'No events'
                    : `${metrics.totalEvents} recorded`}
                </Text>
              </View>
            </View>

            {/* Events by Status */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Events by Status</Text>
              <View style={styles.statsGrid}>
                {(
                  [
                    ['verified', Colors.verified],
                    ['weight_detected', Colors.primary],
                    ['visually_detected', Colors.primary],
                    ['opened', Colors.accent],
                    ['uncertain', Colors.uncertain],
                    ['missed', Colors.missed],
                    ['unexpected', Colors.outline],
                    ['pending', Colors.onSurfaceVariant],
                  ] as const
                ).map(([statusKey, color]) => (
                  <View key={statusKey} style={styles.statCell}>
                    <Text style={styles.statCellLabel}>
                      {statusKey.replace(/_/g, ' ')}
                    </Text>
                    <Text style={[styles.statCellValue, {color}]}>
                      {metrics.statusCounts[statusKey]}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Events by Compartment */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Events by Compartment</Text>
              <View style={styles.compRow}>
                {(['Breakfast', 'Lunch', 'Dinner', 'Other'] as const).map(
                  slot => (
                    <View key={slot} style={styles.compCell}>
                      <Text style={styles.compLabel}>{slot}</Text>
                      <Text style={styles.compValue}>
                        {metrics.compartmentCounts[slot]}
                      </Text>
                    </View>
                  ),
                )}
              </View>
            </View>

            {/* Sensor Event Counts */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>
                Sensor Event Counts ({metrics.sensorEventTotal})
              </Text>
              {metrics.sensorEventTotal === 0 ? (
                <Text style={styles.emptyText}>
                  No sensor events recorded yet.
                </Text>
              ) : (
                Object.entries(metrics.sensorCountsByType).map(
                  ([type, count]) => (
                    <View key={type} style={styles.sensorCountRow}>
                      <Text style={styles.sensorTypeLabel}>{type}</Text>
                      <Text style={styles.sensorTypeVal}>{count}</Text>
                    </View>
                  ),
                )
              )}
            </View>

            {/* Daily Event Trends */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Daily Event Trends (7 Days)</Text>
              <View style={styles.barChart}>
                {metrics.dailyTrends.map(day => {
                  const pct =
                    metrics.totalEvents === 0
                      ? 0
                      : Math.round((day.total / maxDaily) * 100);
                  return (
                    <View key={day.dateKey} style={styles.barCol}>
                      <Text style={styles.barCount}>{day.total}</Text>
                      <View style={styles.barWrapper}>
                        <View
                          style={[
                            styles.barFill,
                            {
                              height: `${pct}%`,
                              backgroundColor:
                                day.missedOrUncertain > day.recordedPositive
                                  ? Colors.uncertain
                                  : Colors.accent,
                            },
                          ]}
                        />
                      </View>
                      <Text style={styles.barDay}>{day.dayLabel}</Text>
                    </View>
                  );
                })}
              </View>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: Colors.background},
  content: {padding: 20, paddingBottom: 100, gap: 14},
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  title: {fontSize: 22, fontWeight: '700', color: Colors.onSurface, flex: 1},
  subtitle: {fontSize: 12, color: Colors.onSurfaceVariant},
  disclaimerBox: {
    backgroundColor: 'rgba(79,142,247,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(172,199,255,0.3)',
    borderRadius: 12,
    padding: 12,
  },
  disclaimerText: {fontSize: 12, color: Colors.onSurfaceVariant, lineHeight: 18},
  errorBox: {
    backgroundColor: 'rgba(147,0,10,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,180,171,0.35)',
    borderRadius: 10,
    padding: 12,
  },
  errorText: {color: Colors.error, fontSize: 13},
  loader: {marginVertical: 40},
  card: {
    backgroundColor: '#131929',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  cardTitle: {fontSize: 16, fontWeight: '600', color: Colors.onSurface},
  completionCard: {alignItems: 'center'},
  ringOuter: {
    width: 132,
    height: 132,
    borderRadius: 66,
    borderWidth: 8,
    borderColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  ringPct: {fontSize: 26, fontWeight: '700', color: Colors.primary},
  ringLabel: {fontSize: 12, color: Colors.onSurfaceVariant},
  statsGrid: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
  statCell: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    borderRadius: 10,
    padding: 12,
    gap: 4,
  },
  statCellLabel: {
    fontSize: 12,
    color: Colors.onSurfaceVariant,
    textTransform: 'capitalize',
  },
  statCellValue: {fontSize: 20, fontWeight: '700'},
  compRow: {flexDirection: 'row', gap: 8},
  compCell: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    borderRadius: 10,
    padding: 10,
    alignItems: 'center',
    gap: 4,
  },
  compLabel: {fontSize: 11, color: Colors.onSurfaceVariant},
  compValue: {fontSize: 18, fontWeight: '700', color: Colors.primary},
  emptyText: {fontSize: 13, color: Colors.outline},
  sensorCountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: Colors.cardBorder,
  },
  sensorTypeLabel: {fontSize: 13, color: Colors.onSurfaceVariant},
  sensorTypeVal: {fontSize: 14, fontWeight: '700', color: Colors.primary},
  barChart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 130,
    paddingTop: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.outlineVariant,
    paddingBottom: 6,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    height: '100%',
  },
  barCount: {fontSize: 10, color: Colors.onSurfaceVariant},
  barWrapper: {
    width: 10,
    borderRadius: 999,
    backgroundColor: Colors.cardBorder,
    flex: 1,
    flexDirection: 'column',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {width: '100%', borderRadius: 999},
  barDay: {fontSize: 11, color: Colors.onSurfaceVariant},
});
