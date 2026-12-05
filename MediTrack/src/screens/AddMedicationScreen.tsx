import React, {useState, useEffect, useCallback} from 'react';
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
} from 'react-native';
import {Colors} from '../theme/colors';
import {useAuth} from '../context/AuthContext';
import {
  useMockMode,
  DEMO_MOCK_COMPARTMENTS,
} from '../context/MockModeContext';
import {fetchUserMedicineBox} from '../services/medicineBoxService';
import {addMedication, updateMedication} from '../services/medicationService';
import {Compartment, Medication, SlotKey} from '../types/events';
import {
  formatTimeDisplay,
  normalizeScheduleTime,
  validateMedicationInput,
} from '../utils/validation';
import DemoModeBanner from '../components/DemoModeBanner';
import MedicineBoxOnboardingCard from '../components/MedicineBoxOnboardingCard';

const DEFAULT_SLOT_TIMES: Record<SlotKey, string> = {
  breakfast: '08:00 AM',
  lunch: '01:00 PM',
  dinner: '08:00 PM',
};

interface AddMedicationScreenProps {
  navigation: {
    goBack: () => void;
  };
  route?: {
    params?: {
      medication?: Medication;
    };
  };
}

export default function AddMedicationScreen({
  navigation,
  route,
}: AddMedicationScreenProps) {
  const existingMed = route?.params?.medication;
  const isEditing = Boolean(existingMed);

  const {user} = useAuth();
  const {isMockMode, timezone, setDemoMedications} = useMockMode();

  const [compartments, setCompartments] = useState<Compartment[]>([]);
  const [boxLoaded, setBoxLoaded] = useState(false);
  const [hasBox, setHasBox] = useState(false);

  const [name, setName] = useState(existingMed?.medicine_name ?? '');
  const [dosageText, setDosageText] = useState(existingMed?.dosage_text ?? '');
  const [quantityPerDose, setQuantityPerDose] = useState(
    existingMed?.quantity_per_dose != null
      ? String(existingMed.quantity_per_dose)
      : '1',
  );
  const [selectedSlot, setSelectedSlot] = useState<SlotKey>(
    existingMed?.compartments?.slot_key ??
      ((existingMed?.schedule_label?.toLowerCase() as SlotKey) || 'breakfast'),
  );
  const [selectedCompartmentId, setSelectedCompartmentId] = useState<
    string | null
  >(existingMed?.compartment_id ?? null);
  const [time, setTime] = useState(
    existingMed?.schedule_time
      ? formatTimeDisplay(existingMed.schedule_time)
      : '08:00 AM',
  );
  const [notes, setNotes] = useState(existingMed?.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const loadCompartments = useCallback(async () => {
    if (isMockMode) {
      setCompartments(DEMO_MOCK_COMPARTMENTS);
      setHasBox(true);
      if (!existingMed?.compartment_id) {
        const match = DEMO_MOCK_COMPARTMENTS.find(
          c => c.slot_key === selectedSlot,
        );
        setSelectedCompartmentId(match?.id ?? DEMO_MOCK_COMPARTMENTS[0].id);
      }
      setBoxLoaded(true);
      return;
    }

    if (!user) {
      setBoxLoaded(true);
      return;
    }

    const res = await fetchUserMedicineBox(user.id);
    setHasBox(Boolean(res.box));
    setCompartments(res.compartments);
    if (!existingMed?.compartment_id && res.compartments.length > 0) {
      const match = res.compartments.find(c => c.slot_key === selectedSlot);
      setSelectedCompartmentId(match?.id ?? res.compartments[0].id);
    }
    setBoxLoaded(true);
  }, [isMockMode, user, existingMed?.compartment_id, selectedSlot]);

  useEffect(() => {
    loadCompartments();
  }, [loadCompartments]);

  function handleSelectSlot(slot: SlotKey) {
    setSelectedSlot(slot);
    const match = compartments.find(c => c.slot_key === slot);
    if (match) {
      setSelectedCompartmentId(match.id);
    }
    if (!isEditing) {
      setTime(DEFAULT_SLOT_TIMES[slot]);
    }
  }

  async function handleSave() {
    setErrorMsg('');
    const scheduleLabel =
      selectedSlot.charAt(0).toUpperCase() + selectedSlot.slice(1);

    const input = {
      medicine_name: name,
      dosage_text: dosageText,
      quantity_per_dose: quantityPerDose,
      schedule_time: time,
      schedule_label: scheduleLabel,
      compartment_id: selectedCompartmentId,
      notes,
      active: existingMed?.active ?? true,
    };

    if (isMockMode) {
      const validation = validateMedicationInput(input);
      if (!validation.valid || !validation.data) {
        setErrorMsg(
          Object.values(validation.errors)[0] ?? 'Check medication fields.',
        );
        return;
      }
      const matchedComp = compartments.find(
        c => c.id === validation.data!.compartment_id,
      );
      const mockRecord: Medication = {
        id: existingMed?.id ?? `demo-med-${Date.now()}`,
        owner_id: 'demo-mock-user',
        ...validation.data,
        schedule_time:
          normalizeScheduleTime(time) ?? validation.data.schedule_time,
        compartments: matchedComp
          ? {
              id: matchedComp.id,
              slot_key: matchedComp.slot_key,
              display_name: matchedComp.display_name,
              sort_order: matchedComp.sort_order,
            }
          : null,
      };
      setDemoMedications(prev =>
        isEditing
          ? prev.map(m => (m.id === mockRecord.id ? mockRecord : m))
          : [...prev, mockRecord],
      );
      navigation.goBack();
      return;
    }

    if (!user) {
      setErrorMsg('You must be signed in to save medications.');
      return;
    }

    setSaving(true);
    const result =
      isEditing && existingMed
        ? await updateMedication(existingMed.id, user.id, input)
        : await addMedication(user.id, input);
    setSaving(false);

    if (result.error) {
      setErrorMsg(result.error);
      return;
    }

    navigation.goBack();
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      {/* Top Header */}
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.topTitle}>
          {isEditing ? 'Edit Medication' : 'Add Medication'}
        </Text>
        <TouchableOpacity onPress={handleSave} disabled={saving || !hasBox}>
          <Text style={[styles.saveTopBtn, (!hasBox || saving) && styles.disabledText]}>
            {saving ? 'Saving' : 'Save'}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        {isMockMode && <DemoModeBanner />}

        {!boxLoaded ? (
          <ActivityIndicator color={Colors.primary} style={styles.loader} />
        ) : !isMockMode && !hasBox && user ? (
          <MedicineBoxOnboardingCard
            userId={user.id}
            timezone={timezone}
            onCreated={(_box, createdComps) => {
              setHasBox(true);
              setCompartments(createdComps);
              const match = createdComps.find(c => c.slot_key === selectedSlot);
              setSelectedCompartmentId(
                match?.id ?? createdComps[0]?.id ?? null,
              );
            }}
          />
        ) : (
          <>
            {/* Medicine Name */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Medicine Name *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Metformin 500mg"
                placeholderTextColor={Colors.outlineVariant}
                value={name}
                onChangeText={setName}
              />
            </View>

            {/* Dosage & Quantity */}
            <View style={styles.twoCol}>
              <View style={[styles.fieldGroup, styles.flex1]}>
                <Text style={styles.label}>Dosage</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. 1 tablet"
                  placeholderTextColor={Colors.outlineVariant}
                  value={dosageText}
                  onChangeText={setDosageText}
                />
              </View>
              <View style={[styles.fieldGroup, styles.qtyCol]}>
                <Text style={styles.label}>Qty / Dose</Text>
                <TextInput
                  style={styles.input}
                  placeholder="1"
                  placeholderTextColor={Colors.outlineVariant}
                  keyboardType="numeric"
                  value={quantityPerDose}
                  onChangeText={setQuantityPerDose}
                />
              </View>
            </View>

            {/* Compartment Selector */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Compartment (Breakfast / Lunch / Dinner)</Text>
              <View style={styles.slotRow}>
                {(['breakfast', 'lunch', 'dinner'] as SlotKey[]).map(slot => {
                  const active = selectedSlot === slot;
                  const label = slot.charAt(0).toUpperCase() + slot.slice(1);
                  return (
                    <TouchableOpacity
                      key={slot}
                      style={[styles.slotChip, active && styles.slotChipActive]}
                      onPress={() => handleSelectSlot(slot)}>
                      <Text
                        style={[
                          styles.slotChipText,
                          active && styles.slotChipTextActive,
                        ]}>
                        {label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Scheduled Time */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Scheduled Time *</Text>
              <View style={styles.timeRow}>
                <Text style={styles.timeIconText}>🕐</Text>
                <TextInput
                  style={[styles.input, styles.timeInput]}
                  value={time}
                  onChangeText={setTime}
                  placeholder="08:00 AM"
                  placeholderTextColor={Colors.outlineVariant}
                />
              </View>
              <View style={styles.presetRow}>
                {(['08:00 AM', '01:00 PM', '08:00 PM'] as const).map(preset => (
                  <TouchableOpacity
                    key={preset}
                    style={styles.presetBtn}
                    onPress={() => setTime(preset)}>
                    <Text style={styles.presetText}>{preset}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Notes */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Notes (optional)</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="e.g. Take after meal"
                placeholderTextColor={Colors.outlineVariant}
                value={notes}
                onChangeText={setNotes}
                multiline
                numberOfLines={4}
              />
            </View>

            {errorMsg ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>⚠️ {errorMsg}</Text>
              </View>
            ) : null}

            {/* Save Button */}
            <TouchableOpacity
              style={[styles.saveButton, saving && styles.btnDisabled]}
              onPress={handleSave}
              disabled={saving}
              activeOpacity={0.85}>
              {saving ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.saveButtonText}>
                  {isEditing ? 'Update Medication' : 'Save Medication'}
                </Text>
              )}
            </TouchableOpacity>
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
  backBtn: {padding: 4},
  backText: {color: Colors.primary, fontSize: 15},
  topTitle: {fontSize: 17, fontWeight: '600', color: Colors.onSurface},
  saveTopBtn: {color: Colors.primary, fontSize: 15, fontWeight: '600'},
  disabledText: {opacity: 0.4},
  content: {padding: 20, paddingBottom: 100, gap: 18},
  loader: {marginVertical: 40},
  fieldGroup: {gap: 8},
  twoCol: {flexDirection: 'row', gap: 12},
  flex1: {flex: 1},
  qtyCol: {width: 100},
  label: {
    fontSize: 13,
    fontWeight: '500',
    color: Colors.onSurfaceVariant,
    letterSpacing: 0.3,
  },
  input: {
    backgroundColor: '#131929',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: Colors.onSurface,
    fontSize: 14,
  },
  textArea: {height: 92, textAlignVertical: 'top'},
  slotRow: {flexDirection: 'row', gap: 10},
  slotChip: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    backgroundColor: Colors.surfaceContainer,
    alignItems: 'center',
  },
  slotChipActive: {
    borderColor: Colors.accent,
    backgroundColor: 'rgba(79,142,247,0.18)',
  },
  slotChipText: {fontSize: 14, fontWeight: '600', color: Colors.onSurfaceVariant},
  slotChipTextActive: {color: Colors.primary},
  timeRow: {flexDirection: 'row', alignItems: 'center', gap: 10},
  timeIconText: {fontSize: 20},
  timeInput: {flex: 1},
  presetRow: {flexDirection: 'row', gap: 8},
  presetBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: Colors.surfaceContainer,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  presetText: {fontSize: 12, color: Colors.primary, fontWeight: '500'},
  errorBox: {
    backgroundColor: 'rgba(147,0,10,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,180,171,0.35)',
    borderRadius: 10,
    padding: 12,
  },
  errorText: {color: Colors.error, fontSize: 13},
  saveButton: {
    backgroundColor: Colors.accent,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: Colors.accent,
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  btnDisabled: {opacity: 0.6},
  saveButtonText: {color: '#fff', fontSize: 16, fontWeight: '600'},
});
