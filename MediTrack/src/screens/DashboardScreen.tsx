import React, {useState, useCallback, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  SafeAreaView,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {Colors} from '../theme/colors';
import {useAuth} from '../context/AuthContext';
import {
  useMockMode,
  DEMO_MOCK_BOX,
  DEMO_MOCK_PROFILE,
} from '../context/MockModeContext';
import {
  fetchUserMedicineBox,
  getHonestBoxStatus,
} from '../services/medicineBoxService';
import {fetchMedications} from '../services/medicationService';
import {
  fetchMedicationEvents,
  sweepMissedDoses,
} from '../services/medicationEventService';
import {
  Medication,
  MedicationEvent,
  MedicationEventStatus,
  MedicineBoxSummary,
} from '../types/events';
import {formatTimeDisplay} from '../utils/validation';
import DemoModeBanner from '../components/DemoModeBanner';
import MedicineBoxOnboardingCard from '../components/MedicineBoxOnboardingCard';

const SLOTS = ['Breakfast', 'Lunch', 'Dinner'] as const;

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatDate(d: Date) {
  return d.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getNextScheduledMedication(activeMeds: Medication[]): Medication | null {
  if (activeMeds.length === 0) {
    return null;
  }
  const now = new Date();
  const nowHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes(),
  ).padStart(2, '0')}`;

  const sorted = [...activeMeds].sort((a, b) =>
    a.schedule_time.localeCompare(b.schedule_time),
  );
  const upcoming = sorted.find(m => m.schedule_time.slice(0, 5) >= nowHHMM);
  return upcoming ?? sorted[0];
}

interface DashboardScreenProps {
  navigation: {
    navigate: (screen: string, params?: Record<string, unknown>) => void;
  };
}

export default function DashboardScreen({navigation}: DashboardScreenProps) {
  const {user, profile} = useAuth();
  const {isMockMode, timezone, demoMedications, demoMedicationEvents} =
    useMockMode();

  const [box, setBox] = useState<MedicineBoxSummary | null>(null);
  const [medications, setMedications] = useState<Medication[]>([]);
  const [todayEvents, setTodayEvents] = useState<MedicationEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const loadDashboard = useCallback(async () => {
    setErrorMsg('');
    if (isMockMode) {
      setBox(DEMO_MOCK_BOX);
      setMedications(demoMedications);
      setTodayEvents(demoMedicationEvents);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    if (!user) {
      setBox(null);
      setMedications([]);
      setTodayEvents([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    await sweepMissedDoses(user.id);

    const [boxRes, medRes, evtRes] = await Promise.all([
      fetchUserMedicineBox(user.id),
      fetchMedications(user.id),
      fetchMedicationEvents(user.id, {sinceIso: todayStart.toISOString()}),
    ]);

    if (boxRes.error) {
      setErrorMsg(boxRes.error);
    } else if (medRes.error) {
      setErrorMsg(medRes.error);
    } else if (evtRes.error) {
      setErrorMsg(evtRes.error);
    }

    setBox(boxRes.box);
    setMedications(medRes.medications);
    setTodayEvents(evtRes.events);
    setLoading(false);
    setRefreshing(false);
  }, [isMockMode, user, demoMedications, demoMedicationEvents]);

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [loadDashboard]),
  );

  useEffect(() => {
    if (isMockMode) {
      setMedications(demoMedications);
      setTodayEvents(demoMedicationEvents);
    }
  }, [isMockMode, demoMedications, demoMedicationEvents]);

  const activeProfile = isMockMode ? DEMO_MOCK_PROFILE : profile;
  const firstName = activeProfile?.full_name?.split(' ')[0] || 'there';
  const activeMeds = medications.filter(m => m.active);
  const nextMed = getNextScheduledMedication(activeMeds);
  const connectionStatus = getHonestBoxStatus(box, isMockMode);

  const statusColor =
    connectionStatus === 'Online'
      ? Colors.verified
      : connectionStatus === 'Demo mode'
        ? Colors.uncertain
        : Colors.outline;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadDashboard();
            }}
            tintColor={Colors.primary}
          />
        }>
        {isMockMode && <DemoModeBanner />}

        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>
              {getGreeting()}, {firstName} 👋
            </Text>
            <Text style={styles.dateText}>{formatDate(new Date())}</Text>
          </View>
          <TouchableOpacity
            style={styles.avatarButton}
            onPress={() => navigation.navigate('Settings')}>
            <Text style={styles.avatarText}>
              {firstName[0]?.toUpperCase() || 'M'}
            </Text>
          </TouchableOpacity>
        </View>

        {errorMsg ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>⚠️ {errorMsg}</Text>
          </View>
        ) : null}

        {loading ? (
          <ActivityIndicator color={Colors.primary} style={styles.loader} />
        ) : !isMockMode && !box && user ? (
          <MedicineBoxOnboardingCard
            userId={user.id}
            timezone={timezone}
            onCreated={createdBox => setBox(createdBox)}
          />
        ) : (
          <>
            {/* Medicine Box Status Card */}
            {box && (
              <View style={styles.card}>
                <View style={styles.boxRow}>
                  <View style={styles.boxLeft}>
                    <Text style={styles.boxTitle}>📦 {box.name}</Text>
                    <Text style={styles.boxCode}>
                      Code: {box.device_code} · {box.timezone}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.connPill,
                      {borderColor: statusColor},
                    ]}>
                    <Text style={[styles.connText, {color: statusColor}]}>
                      {connectionStatus}
                    </Text>
                  </View>
                </View>
              </View>
            )}

            {/* Next Scheduled Medication */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Next Scheduled Dose</Text>
              {nextMed ? (
                <TouchableOpacity
                  style={styles.nextMedRow}
                  onPress={() =>
                    navigation.navigate('MedicationDetail', {
                      medication: nextMed,
                    })
                  }>
                  <View style={styles.nextTimeBadge}>
                    <Text style={styles.nextTimeText}>
                      {formatTimeDisplay(nextMed.schedule_time)}
                    </Text>
                  </View>
                  <View style={styles.nextMedInfo}>
                    <Text style={styles.nextMedName}>
                      {nextMed.medicine_name}
                    </Text>
                    <Text style={styles.nextMedMeta}>
                      {nextMed.dosage_text || 'Scheduled dose'} ·{' '}
                      {nextMed.compartments?.display_name ||
                        nextMed.schedule_label}
                    </Text>
                  </View>
                </TouchableOpacity>
              ) : (
                <Text style={styles.emptySlotText}>
                  No active medications scheduled yet.
                </Text>
              )}
            </View>

            {/* Quick Actions */}
            <View style={styles.quickActions}>
              <TouchableOpacity
                style={styles.qaBtn}
                onPress={() => navigation.navigate('AddMedication')}>
                <Text style={styles.qaIcon}>➕</Text>
                <Text style={styles.qaLabel}>Add Med</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.qaBtn}
                onPress={() => navigation.navigate('SensorSimulator')}>
                <Text style={styles.qaIcon}>🧪</Text>
                <Text style={styles.qaLabel}>Simulate</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.qaBtn}
                onPress={() =>
                  Alert.alert(
                    'Coming in Phase 5–6',
                    'AI Video/Image Verification will be enabled in Phases 5–6.',
                  )
                }>
                <Text style={styles.qaIcon}>📷</Text>
                <Text style={styles.qaLabel}>AI Verify</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.qaBtn}
                onPress={() => navigation.navigate('History')}>
                <Text style={styles.qaIcon}>📋</Text>
                <Text style={styles.qaLabel}>History</Text>
              </TouchableOpacity>
            </View>

            {/* Today's Breakfast / Lunch / Dinner Cards */}
            {SLOTS.map(slot => {
              const slotMeds = activeMeds.filter(
                m =>
                  m.compartments?.display_name?.toLowerCase() ===
                    slot.toLowerCase() ||
                  m.schedule_label.toLowerCase() === slot.toLowerCase(),
              );
              return (
                <View key={slot} style={styles.card}>
                  <View style={styles.slotHeader}>
                    <Text style={styles.cardTitle}>{slot}</Text>
                    <Text style={styles.slotCount}>
                      {slotMeds.length}{' '}
                      {slotMeds.length === 1 ? 'med' : 'meds'}
                    </Text>
                  </View>
                  {slotMeds.length === 0 ? (
                    <Text style={styles.emptySlotText}>
                      No {slot.toLowerCase()} medications scheduled.
                    </Text>
                  ) : (
                    slotMeds.map((med, idx) => {
                      const matchedEvent = todayEvents.find(
                        ev => ev.medication_id === med.id,
                      );
                      const eventStatus: MedicationEventStatus | null =
                        matchedEvent?.final_status ?? null;
                      return (
                        <TouchableOpacity
                          key={med.id}
                          style={[
                            styles.scheduleRow,
                            idx < slotMeds.length - 1 &&
                              styles.scheduleRowBorder,
                          ]}
                          onPress={() =>
                            navigation.navigate('MedicationDetail', {
                              medication: med,
                            })
                          }
                          activeOpacity={0.75}>
                          <View style={styles.timeBlock}>
                            <Text style={styles.timeText}>
                              {formatTimeDisplay(med.schedule_time)}
                            </Text>
                          </View>
                          <View style={styles.scheduleInfo}>
                            <Text style={styles.scheduleName}>
                              {med.medicine_name}
                            </Text>
                            <Text style={styles.scheduleMeta}>
                              {med.dosage_text || 'Scheduled'}
                            </Text>
                          </View>
                          {eventStatus ? (
                            <View style={styles.eventPill}>
                              <Text style={styles.eventPillText}>
                                {eventStatus.replace(/_/g, ' ')}
                              </Text>
                            </View>
                          ) : null}
                        </TouchableOpacity>
                      );
                    })
                  )}
                </View>
              );
            })}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: Colors.background},
  scrollContent: {padding: 20, paddingBottom: 100, gap: 14},
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 4,
  },
  greeting: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.onSurface,
    marginBottom: 2,
  },
  dateText: {fontSize: 13, color: Colors.onSurfaceVariant},
  avatarButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {fontSize: 16, fontWeight: '700', color: Colors.primary},
  loader: {marginVertical: 32},
  errorBox: {
    backgroundColor: 'rgba(147,0,10,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,180,171,0.35)',
    borderRadius: 10,
    padding: 12,
  },
  errorText: {color: Colors.error, fontSize: 13},
  card: {
    backgroundColor: '#131929',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 16,
    padding: 16,
    gap: 8,
  },
  cardTitle: {fontSize: 16, fontWeight: '600', color: Colors.onSurface},
  boxRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  boxLeft: {flex: 1, gap: 2},
  boxTitle: {fontSize: 16, fontWeight: '700', color: Colors.onSurface},
  boxCode: {fontSize: 12, color: Colors.onSurfaceVariant},
  connPill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  connText: {fontSize: 11, fontWeight: '600'},
  nextMedRow: {flexDirection: 'row', alignItems: 'center', gap: 12},
  nextTimeBadge: {
    backgroundColor: 'rgba(79,142,247,0.16)',
    borderWidth: 1,
    borderColor: Colors.accent,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  nextTimeText: {fontSize: 13, fontWeight: '700', color: Colors.primary},
  nextMedInfo: {flex: 1, gap: 2},
  nextMedName: {fontSize: 15, fontWeight: '600', color: Colors.onSurface},
  nextMedMeta: {fontSize: 12, color: Colors.onSurfaceVariant},
  quickActions: {flexDirection: 'row', gap: 8},
  qaBtn: {
    flex: 1,
    backgroundColor: '#131929',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 4,
  },
  qaIcon: {fontSize: 20},
  qaLabel: {fontSize: 11, fontWeight: '600', color: Colors.onSurfaceVariant},
  slotHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  slotCount: {fontSize: 12, color: Colors.onSurfaceVariant},
  emptySlotText: {fontSize: 13, color: Colors.outline},
  scheduleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 12,
  },
  scheduleRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
  },
  timeBlock: {
    width: 78,
    borderRightWidth: 1,
    borderRightColor: Colors.cardBorder,
    paddingRight: 8,
  },
  timeText: {fontSize: 13, fontWeight: '600', color: Colors.primary},
  scheduleInfo: {flex: 1, gap: 2},
  scheduleName: {fontSize: 15, fontWeight: '600', color: Colors.onSurface},
  scheduleMeta: {fontSize: 12, color: Colors.onSurfaceVariant},
  eventPill: {
    borderWidth: 1,
    borderColor: Colors.accent,
    backgroundColor: 'rgba(79,142,247,0.14)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  eventPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.primary,
    textTransform: 'capitalize',
  },
});
