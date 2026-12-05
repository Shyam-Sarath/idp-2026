import React, {useState, useCallback} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {Colors} from '../theme/colors';
import {useAuth} from '../context/AuthContext';
import {
  useMockMode,
  DEMO_MOCK_BOX,
  DEMO_MOCK_COMPARTMENTS,
} from '../context/MockModeContext';
import {fetchUserMedicineBox} from '../services/medicineBoxService';
import {
  clearSimulatorSensorEvents,
  createSimulatedSensorEvent,
  fetchSensorEvents,
  validateSensorEventInput,
} from '../services/sensorEventService';
import {
  clearSimulatorMedicationEvents,
  DEFAULT_MINIMUM_WEIGHT_CHANGE_GRAMS,
  evaluateMedicationEventStatus,
  processSensorEvent,
} from '../services/medicationEventService';
import {
  Compartment,
  MedicationEvent,
  MedicineBoxSummary,
  SensorEvent,
  SensorEventType,
  SlotKey,
} from '../types/events';
import DemoModeBanner from '../components/DemoModeBanner';
import MedicineBoxOnboardingCard from '../components/MedicineBoxOnboardingCard';

interface SensorSimulatorScreenProps {
  navigation: {
    goBack: () => void;
  };
}

export default function SensorSimulatorScreen({
  navigation,
}: SensorSimulatorScreenProps) {
  const {user} = useAuth();
  const {
    isMockMode,
    timezone,
    demoMedications,
    demoSensorEvents,
    demoMedicationEvents,
    setDemoSensorEvents,
    setDemoMedicationEvents,
    resetDemoEvents,
  } = useMockMode();

  const [box, setBox] = useState<MedicineBoxSummary | null>(null);
  const [compartments, setCompartments] = useState<Compartment[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<SlotKey>('breakfast');
  const [weightBefore, setWeightBefore] = useState('12.4');
  const [weightAfter, setWeightAfter] = useState('11.8');
  const [thresholdGrams, setThresholdGrams] = useState(
    String(DEFAULT_MINIMUM_WEIGHT_CHANGE_GRAMS),
  );
  const [recentEvents, setRecentEvents] = useState<SensorEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const loadSimulatorData = useCallback(async () => {
    if (isMockMode) {
      setBox(DEMO_MOCK_BOX);
      setCompartments(DEMO_MOCK_COMPARTMENTS);
      setRecentEvents(demoSensorEvents);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    if (!user) {
      setBox(null);
      setCompartments([]);
      setRecentEvents([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    const boxRes = await fetchUserMedicineBox(user.id);
    setBox(boxRes.box);
    setCompartments(boxRes.compartments);

    if (boxRes.box) {
      const evRes = await fetchSensorEvents(user.id, boxRes.box.id, 25);
      if (evRes.error) {
        setStatusBanner({type: 'error', text: evRes.error});
      } else {
        setRecentEvents(evRes.events);
      }
    } else {
      setRecentEvents([]);
    }

    setLoading(false);
    setRefreshing(false);
  }, [isMockMode, user, demoSensorEvents]);

  useFocusEffect(
    useCallback(() => {
      loadSimulatorData();
    }, [loadSimulatorData]),
  );

  const selectedCompartment =
    compartments.find(c => c.slot_key === selectedSlot) ?? compartments[0];

  function parseThreshold(): number {
    const n = Number(thresholdGrams);
    return Number.isFinite(n) && n > 0
      ? n
      : DEFAULT_MINIMUM_WEIGHT_CHANGE_GRAMS;
  }

  function applyMockSensorEvent(
    eventType: SensorEventType,
    occurredAt: string,
    wb: number | null,
    wa: number | null,
  ) {
    if (!selectedCompartment) {
      return;
    }

    const validation = validateSensorEventInput({
      userId: 'demo-mock-user',
      boxId: DEMO_MOCK_BOX.id,
      compartmentId: selectedCompartment.id,
      compartmentSlot: selectedCompartment.slot_key,
      eventType,
      weightBefore: wb,
      weightAfter: wa,
      occurredAt,
      source: 'simulator',
    });

    if (!validation.valid) {
      setStatusBanner({
        type: 'error',
        text: validation.error ?? 'Invalid simulated event.',
      });
      return;
    }

    const created: SensorEvent = {
      id: `demo-se-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      box_id: DEMO_MOCK_BOX.id,
      compartment_id: selectedCompartment.id,
      event_type: eventType,
      weight_before: validation.weightBefore,
      weight_after: validation.weightAfter,
      weight_difference: validation.weightDifference,
      source: 'simulator',
      raw_payload: {
        device_code: DEMO_MOCK_BOX.device_code,
        compartment: selectedCompartment.slot_key,
        event_type: eventType,
        weight_before: validation.weightBefore,
        weight_after: validation.weightAfter,
        weight_difference: validation.weightDifference,
        occurred_at: validation.occurredAt,
        source: 'simulator',
      },
      occurred_at: validation.occurredAt,
      compartments: {
        id: selectedCompartment.id,
        slot_key: selectedCompartment.slot_key,
        display_name: selectedCompartment.display_name,
      },
    };

    setDemoSensorEvents(prev => [created, ...prev]);

    const matchedMed = demoMedications.find(
      m => m.active && m.compartment_id === selectedCompartment.id,
    );
    const existingMedEvent = demoMedicationEvents.find(
      e =>
        (matchedMed && e.medication_id === matchedMed.id) ||
        (!matchedMed &&
          e.compartment_id === selectedCompartment.id &&
          !e.medication_id),
    );

    const evaluated = evaluateMedicationEventStatus({
      existingEvent: existingMedEvent ?? null,
      sensorEvents: [created],
      hasScheduledMedication: Boolean(matchedMed),
      scheduledFor: matchedMed ? occurredAt : null,
      minimumWeightChangeGrams: parseThreshold(),
      now: new Date(occurredAt),
    });

    const nextMedEvent: MedicationEvent = {
      id: existingMedEvent?.id ?? `demo-me-${Date.now()}`,
      owner_id: 'demo-mock-user',
      box_id: DEMO_MOCK_BOX.id,
      medication_id: matchedMed?.id ?? null,
      compartment_id: selectedCompartment.id,
      scheduled_for: matchedMed ? occurredAt : null,
      compartment_opened: evaluated.compartment_opened,
      weight_changed: evaluated.weight_changed,
      camera_action_status: evaluated.camera_action_status,
      camera_confidence: evaluated.camera_confidence,
      final_status: evaluated.final_status,
      source: 'simulator',
      evidence: evaluated.evidence,
      recorded_at: occurredAt,
      medications: matchedMed
        ? {
            id: matchedMed.id,
            medicine_name: matchedMed.medicine_name,
            schedule_label: matchedMed.schedule_label,
            schedule_time: matchedMed.schedule_time,
            dosage_text: matchedMed.dosage_text,
          }
        : null,
      compartments: {
        id: selectedCompartment.id,
        slot_key: selectedCompartment.slot_key,
        display_name: selectedCompartment.display_name,
      },
    };

    setDemoMedicationEvents(prev =>
      existingMedEvent
        ? prev.map(e => (e.id === existingMedEvent.id ? nextMedEvent : e))
        : [nextMedEvent, ...prev],
    );

    setStatusBanner({
      type: 'success',
      text: `Simulated ${eventType} (${selectedCompartment.display_name}) → ${evaluated.final_status}`,
    });
  }

  async function triggerSingleEvent(eventType: SensorEventType) {
    if (!box || !selectedCompartment) {
      setStatusBanner({
        type: 'error',
        text: 'Select a medicine box and compartment first.',
      });
      return;
    }

    const wb = eventType === 'weight_changed' ? Number(weightBefore) : null;
    const wa = eventType === 'weight_changed' ? Number(weightAfter) : null;
    const occurredAt = new Date().toISOString();

    if (isMockMode) {
      applyMockSensorEvent(eventType, occurredAt, wb, wa);
      return;
    }

    if (!user) {
      return;
    }

    setBusy(true);
    setStatusBanner(null);

    const sensorRes = await createSimulatedSensorEvent({
      userId: user.id,
      boxId: box.id,
      compartmentId: selectedCompartment.id,
      compartmentSlot: selectedCompartment.slot_key,
      deviceCode: box.device_code,
      eventType,
      weightBefore: wb,
      weightAfter: wa,
      occurredAt,
      source: 'simulator',
    });

    if (sensorRes.error || !sensorRes.event) {
      setBusy(false);
      setStatusBanner({
        type: 'error',
        text: sensorRes.error ?? 'Failed to record simulated sensor event.',
      });
      return;
    }

    const fusionRes = await processSensorEvent(user.id, sensorRes.event, {
      minimumWeightChangeGrams: parseThreshold(),
    });
    setBusy(false);

    setRecentEvents(prev => [sensorRes.event!, ...prev]);

    if (fusionRes.error) {
      setStatusBanner({type: 'error', text: fusionRes.error});
      return;
    }

    setStatusBanner({
      type: 'success',
      text: `Simulated ${eventType} (${selectedCompartment.display_name}) → ${fusionRes.event?.final_status ?? 'recorded'}`,
    });
  }

  async function triggerCombinedSequence() {
    if (!box || !selectedCompartment) {
      return;
    }
    const wb = Number(weightBefore);
    const wa = Number(weightAfter);
    if (!Number.isFinite(wb) || !Number.isFinite(wa) || wb < 0 || wa < 0) {
      setStatusBanner({
        type: 'error',
        text: 'Enter valid non-negative weights before running the combined sequence.',
      });
      return;
    }

    const baseTime = Date.now();
    const steps: Array<{type: SensorEventType; ts: string}> = [
      {type: 'compartment_opened', ts: new Date(baseTime).toISOString()},
      {type: 'weight_changed', ts: new Date(baseTime + 1000).toISOString()},
      {type: 'compartment_closed', ts: new Date(baseTime + 2000).toISOString()},
    ];

    if (isMockMode) {
      for (const s of steps) {
        applyMockSensorEvent(
          s.type,
          s.ts,
          s.type === 'weight_changed' ? wb : null,
          s.type === 'weight_changed' ? wa : null,
        );
      }
      return;
    }

    if (!user) {
      return;
    }

    setBusy(true);
    setStatusBanner(null);

    let lastStatus = 'recorded';
    const createdEvents: SensorEvent[] = [];

    for (const s of steps) {
      const sensorRes = await createSimulatedSensorEvent({
        userId: user.id,
        boxId: box.id,
        compartmentId: selectedCompartment.id,
        compartmentSlot: selectedCompartment.slot_key,
        deviceCode: box.device_code,
        eventType: s.type,
        weightBefore: s.type === 'weight_changed' ? wb : null,
        weightAfter: s.type === 'weight_changed' ? wa : null,
        occurredAt: s.ts,
        source: 'simulator',
      });

      if (sensorRes.error || !sensorRes.event) {
        setBusy(false);
        setStatusBanner({
          type: 'error',
          text: sensorRes.error ?? `Failed during ${s.type}`,
        });
        return;
      }

      createdEvents.unshift(sensorRes.event);
      const fusionRes = await processSensorEvent(user.id, sensorRes.event, {
        minimumWeightChangeGrams: parseThreshold(),
      });
      if (fusionRes.error) {
        setBusy(false);
        setStatusBanner({type: 'error', text: fusionRes.error});
        return;
      }
      if (fusionRes.event) {
        lastStatus = fusionRes.event.final_status;
      }
    }

    setBusy(false);
    setRecentEvents(prev => [...createdEvents, ...prev]);
    setStatusBanner({
      type: 'success',
      text: `Combined sequence (${selectedCompartment.display_name}) → ${lastStatus}`,
    });
  }

  function confirmResetTestData() {
    Alert.alert(
      'Reset Simulator Test Data',
      'This removes simulated sensor and medication events (source: simulator) without deleting your medications or medicine box.',
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Clear Test Data',
          style: 'destructive',
          onPress: async () => {
            if (isMockMode) {
              resetDemoEvents();
              setRecentEvents([]);
              setStatusBanner({
                type: 'success',
                text: 'Demo/Mock simulator events cleared.',
              });
              return;
            }
            if (!user || !box) {
              return;
            }
            setBusy(true);
            const [sErr, mErr] = await Promise.all([
              clearSimulatorSensorEvents(user.id, box.id),
              clearSimulatorMedicationEvents(user.id),
            ]);
            setBusy(false);
            if (sErr.error || mErr.error) {
              setStatusBanner({
                type: 'error',
                text: sErr.error || mErr.error || 'Failed to clear test data.',
              });
              return;
            }
            setRecentEvents(prev => prev.filter(e => e.source !== 'simulator'));
            setStatusBanner({
              type: 'success',
              text: 'Simulated test events cleared.',
            });
          },
        },
      ],
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />

      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.topTitle}>Sensor Simulator</Text>
        <TouchableOpacity onPress={confirmResetTestData} disabled={busy}>
          <Text style={styles.resetText}>Reset</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadSimulatorData();
            }}
            tintColor={Colors.primary}
          />
        }>
        {isMockMode && <DemoModeBanner />}

        <View style={styles.disclaimerBox}>
          <Text style={styles.disclaimerText}>
            Software-Only Simulator — events are labeled source: simulator and do
            not come from physical ESP32 hardware. Sensor events cannot prove
            swallowing.
          </Text>
        </View>

        {loading ? (
          <ActivityIndicator color={Colors.primary} style={styles.loader} />
        ) : !isMockMode && !box && user ? (
          <MedicineBoxOnboardingCard
            userId={user.id}
            timezone={timezone}
            onCreated={(createdBox, createdComps) => {
              setBox(createdBox);
              setCompartments(createdComps);
            }}
          />
        ) : (
          <>
            {/* Selected Box */}
            {box && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Selected Medicine Box</Text>
                <Text style={styles.boxName}>📦 {box.name}</Text>
                <Text style={styles.boxMeta}>
                  Device Code: {box.device_code} · Mode:{' '}
                  {isMockMode ? 'Demo/Mock' : 'Simulated (No Hardware)'}
                </Text>
              </View>
            )}

            {/* Compartment Selection */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Compartment</Text>
              <View style={styles.slotRow}>
                {(['breakfast', 'lunch', 'dinner'] as SlotKey[]).map(slot => {
                  const active = selectedSlot === slot;
                  const label = slot.charAt(0).toUpperCase() + slot.slice(1);
                  return (
                    <TouchableOpacity
                      key={slot}
                      style={[styles.slotChip, active && styles.slotChipActive]}
                      onPress={() => setSelectedSlot(slot)}>
                      <Text
                        style={[
                          styles.slotText,
                          active && styles.slotTextActive,
                        ]}>
                        {label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Weight Inputs */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Simulated Load-Cell Weights (g)</Text>
              <View style={styles.weightRow}>
                <View style={styles.weightCol}>
                  <Text style={styles.label}>Before (g)</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="numeric"
                    value={weightBefore}
                    onChangeText={setWeightBefore}
                  />
                </View>
                <View style={styles.weightCol}>
                  <Text style={styles.label}>After (g)</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="numeric"
                    value={weightAfter}
                    onChangeText={setWeightAfter}
                  />
                </View>
                <View style={styles.weightCol}>
                  <Text style={styles.label}>Min Δ (g)</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="numeric"
                    value={thresholdGrams}
                    onChangeText={setThresholdGrams}
                  />
                </View>
              </View>
            </View>

            {statusBanner ? (
              <View
                style={
                  statusBanner.type === 'success'
                    ? styles.successBox
                    : styles.errorBox
                }>
                <Text
                  style={
                    statusBanner.type === 'success'
                      ? styles.successText
                      : styles.errorText
                  }>
                  {statusBanner.text}
                </Text>
              </View>
            ) : null}

            {/* Trigger Buttons */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Trigger Simulated Events</Text>
              <View style={styles.btnGrid}>
                <TouchableOpacity
                  style={styles.actionBtn}
                  disabled={busy}
                  onPress={() => triggerSingleEvent('compartment_opened')}>
                  <Text style={styles.actionBtnText}>Open Compartment</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.actionBtn}
                  disabled={busy}
                  onPress={() => triggerSingleEvent('compartment_closed')}>
                  <Text style={styles.actionBtnText}>Close Compartment</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.actionBtn}
                  disabled={busy}
                  onPress={() => triggerSingleEvent('weight_changed')}>
                  <Text style={styles.actionBtnText}>Trigger Weight Change</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[styles.primaryBtn, busy && styles.btnDisabled]}
                disabled={busy}
                onPress={triggerCombinedSequence}>
                {busy ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.primaryBtnText}>
                    Run Combined Sequence (Open → Weight → Close)
                  </Text>
                )}
              </TouchableOpacity>
            </View>

            {/* Recent Sensor Events */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>
                Recent Sensor Events ({recentEvents.length})
              </Text>
              {recentEvents.length === 0 ? (
                <Text style={styles.emptyText}>
                  No sensor events recorded yet. Trigger an event above to test.
                </Text>
              ) : (
                recentEvents.slice(0, 15).map(ev => (
                  <View key={ev.id} style={styles.eventRow}>
                    <View style={styles.eventLeft}>
                      <Text style={styles.eventType}>{ev.event_type}</Text>
                      <Text style={styles.eventMeta}>
                        📦 {ev.compartments?.display_name ?? 'Box'} · source:{' '}
                        {ev.source}
                      </Text>
                      {ev.weight_before !== null && ev.weight_after !== null ? (
                        <Text style={styles.eventWeight}>
                          {ev.weight_before}g → {ev.weight_after}g (Δ{' '}
                          {ev.weight_difference ?? 0}g)
                        </Text>
                      ) : null}
                    </View>
                    <Text style={styles.eventTime}>
                      {new Date(ev.occurred_at).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </Text>
                  </View>
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: Colors.background},
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
  },
  backText: {color: Colors.primary, fontSize: 15},
  topTitle: {fontSize: 17, fontWeight: '600', color: Colors.onSurface},
  resetText: {color: Colors.missed, fontSize: 14, fontWeight: '600'},
  content: {padding: 20, paddingBottom: 100, gap: 14},
  loader: {marginVertical: 40},
  disclaimerBox: {
    backgroundColor: 'rgba(79,142,247,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(172,199,255,0.3)',
    borderRadius: 12,
    padding: 12,
  },
  disclaimerText: {fontSize: 12, color: Colors.onSurfaceVariant, lineHeight: 18},
  card: {
    backgroundColor: '#131929',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  cardTitle: {fontSize: 16, fontWeight: '600', color: Colors.onSurface},
  boxName: {fontSize: 15, fontWeight: '700', color: Colors.primary},
  boxMeta: {fontSize: 12, color: Colors.onSurfaceVariant},
  slotRow: {flexDirection: 'row', gap: 10},
  slotChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    backgroundColor: Colors.surfaceContainer,
    alignItems: 'center',
  },
  slotChipActive: {
    borderColor: Colors.accent,
    backgroundColor: 'rgba(79,142,247,0.18)',
  },
  slotText: {fontSize: 14, fontWeight: '600', color: Colors.onSurfaceVariant},
  slotTextActive: {color: Colors.primary},
  weightRow: {flexDirection: 'row', gap: 10},
  weightCol: {flex: 1, gap: 4},
  label: {fontSize: 12, color: Colors.onSurfaceVariant},
  input: {
    height: 44,
    backgroundColor: Colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 10,
    paddingHorizontal: 10,
    color: Colors.onSurface,
    fontSize: 14,
  },
  successBox: {
    backgroundColor: 'rgba(74,222,128,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(74,222,128,0.35)',
    borderRadius: 10,
    padding: 12,
  },
  successText: {color: Colors.verified, fontSize: 13},
  errorBox: {
    backgroundColor: 'rgba(147,0,10,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,180,171,0.35)',
    borderRadius: 10,
    padding: 12,
  },
  errorText: {color: Colors.error, fontSize: 13},
  btnGrid: {gap: 8},
  actionBtn: {
    backgroundColor: Colors.surfaceContainerHigh,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  actionBtnText: {fontSize: 14, fontWeight: '600', color: Colors.primary},
  primaryBtn: {
    backgroundColor: Colors.accent,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  btnDisabled: {opacity: 0.6},
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    textAlign: 'center',
  },
  emptyText: {fontSize: 13, color: Colors.outline},
  eventRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.cardBorder,
    gap: 8,
  },
  eventLeft: {flex: 1, gap: 2},
  eventType: {fontSize: 14, fontWeight: '600', color: Colors.onSurface},
  eventMeta: {fontSize: 12, color: Colors.onSurfaceVariant},
  eventWeight: {fontSize: 12, color: Colors.primary},
  eventTime: {fontSize: 11, color: Colors.outline},
});
