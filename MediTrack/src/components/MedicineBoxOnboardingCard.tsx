import React, {useState} from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import {Colors} from '../theme/colors';
import {
  createMedicineBox,
  generateDeviceCode,
} from '../services/medicineBoxService';
import {Compartment, MedicineBoxSummary} from '../types/events';

interface MedicineBoxOnboardingCardProps {
  userId: string;
  timezone: string;
  onCreated: (box: MedicineBoxSummary, compartments: Compartment[]) => void;
}

export default function MedicineBoxOnboardingCard({
  userId,
  timezone,
  onCreated,
}: MedicineBoxOnboardingCardProps) {
  const [name, setName] = useState('My Medicine Box');
  const [deviceCode, setDeviceCode] = useState(() => generateDeviceCode());
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function handleCreate() {
    setLoading(true);
    setErrorMsg('');
    const result = await createMedicineBox({
      userId,
      name,
      deviceCode,
      timezone,
    });
    setLoading(false);

    if (result.error || !result.box) {
      setErrorMsg(result.error ?? 'Could not create medicine box.');
      return;
    }

    onCreated(result.box, result.compartments);
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Set Up Your Medicine Box</Text>
      <Text style={styles.subtitle}>
        Create your digital medicine box to provision Breakfast, Lunch, and
        Dinner compartments. No physical hardware is required.
      </Text>

      <Text style={styles.label}>Box Name</Text>
      <TextInput
        style={styles.input}
        value={name}
        onChangeText={setName}
        placeholder="e.g. Home Medicine Box"
        placeholderTextColor={Colors.outlineVariant}
      />

      <Text style={styles.label}>Device Code</Text>
      <View style={styles.codeRow}>
        <TextInput
          style={[styles.input, styles.codeInput]}
          value={deviceCode}
          onChangeText={setDeviceCode}
          autoCapitalize="characters"
          placeholder="MEDBOX-XXXXXX"
          placeholderTextColor={Colors.outlineVariant}
        />
        <TouchableOpacity
          style={styles.regenBtn}
          onPress={() => setDeviceCode(generateDeviceCode())}
          disabled={loading}>
          <Text style={styles.regenText}>New Code</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.tzNote}>Timezone: {timezone}</Text>

      {errorMsg ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>⚠️ {errorMsg}</Text>
        </View>
      ) : null}

      <TouchableOpacity
        style={[styles.createBtn, loading && styles.btnDisabled]}
        onPress={handleCreate}
        disabled={loading}
        activeOpacity={0.85}>
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.createBtnText}>
            Create Box &amp; 3 Compartments
          </Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surfaceContainer,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 16,
    padding: 18,
    gap: 10,
  },
  title: {fontSize: 18, fontWeight: '700', color: Colors.onSurface},
  subtitle: {fontSize: 13, color: Colors.onSurfaceVariant, lineHeight: 19},
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.onSurfaceVariant,
    marginTop: 4,
  },
  input: {
    height: 46,
    backgroundColor: Colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    color: Colors.onSurface,
    fontSize: 14,
  },
  codeRow: {flexDirection: 'row', gap: 8, alignItems: 'center'},
  codeInput: {flex: 1, fontFamily: 'monospace'},
  regenBtn: {
    height: 46,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    backgroundColor: Colors.surfaceContainerHigh,
    alignItems: 'center',
    justifyContent: 'center',
  },
  regenText: {fontSize: 12, fontWeight: '600', color: Colors.primary},
  tzNote: {fontSize: 12, color: Colors.outline},
  errorBox: {
    backgroundColor: 'rgba(147,0,10,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,180,171,0.35)',
    borderRadius: 10,
    padding: 10,
  },
  errorText: {color: Colors.error, fontSize: 13},
  createBtn: {
    backgroundColor: Colors.accent,
    borderRadius: 12,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  btnDisabled: {opacity: 0.6},
  createBtnText: {color: '#fff', fontSize: 15, fontWeight: '600'},
});
