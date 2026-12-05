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
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {Colors} from '../theme/colors';
import {useAuth} from '../context/AuthContext';
import {useMockMode} from '../context/MockModeContext';
import {
  fetchMedicationById,
  setMedicationActive,
} from '../services/medicationService';
import {Medication} from '../types/events';
import {formatTimeDisplay} from '../utils/validation';
import DemoModeBanner from '../components/DemoModeBanner';

interface MedicationDetailScreenProps {
  navigation: {
    goBack: () => void;
    navigate: (screen: string, params?: Record<string, unknown>) => void;
  };
  route?: {
    params?: {
      medication?: Medication;
    };
  };
}

export default function MedicationDetailScreen({
  navigation,
  route,
}: MedicationDetailScreenProps) {
  const initialMed = route?.params?.medication;
  const {user} = useAuth();
  const {isMockMode, demoMedications, setDemoMedications} = useMockMode();

  const [medication, setMedication] = useState<Medication | undefined>(
    initialMed,
  );
  const [updating, setUpdating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const refreshMedication = useCallback(async () => {
    const targetId = medication?.id ?? initialMed?.id;
    if (!targetId) {
      return;
    }
    if (isMockMode) {
      const updated = demoMedications.find(m => m.id === targetId);
      if (updated) {
        setMedication(updated);
      }
      return;
    }
    if (!user) {
      return;
    }
    const res = await fetchMedicationById(targetId, user.id);
    if (res.medication) {
      setMedication(res.medication);
    }
  }, [medication?.id, initialMed?.id, isMockMode, demoMedications, user]);

  useFocusEffect(
    useCallback(() => {
      refreshMedication();
    }, [refreshMedication]),
  );

  if (!medication) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" />
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Text style={styles.backText}>← Back</Text>
          </TouchableOpacity>
          <Text style={styles.topTitle}>Medication</Text>
          <View style={styles.spacer} />
        </View>
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>No medication selected.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const compartmentName =
    medication.compartments?.display_name ||
    medication.schedule_label ||
    'Unassigned';

  async function handleToggleActive() {
    if (!medication) {
      return;
    }
    const nextActive = !medication.active;
    setErrorMsg('');

    if (isMockMode) {
      const updated = {...medication, active: nextActive};
      setMedication(updated);
      setDemoMedications(prev =>
        prev.map(m => (m.id === medication.id ? updated : m)),
      );
      return;
    }

    if (!user) {
      setErrorMsg('Sign in required.');
      return;
    }

    setUpdating(true);
    const res = await setMedicationActive(medication.id, user.id, nextActive);
    setUpdating(false);

    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    if (res.medication) {
      setMedication(res.medication);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />

      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.topTitle} numberOfLines={1}>
          {medication.medicine_name}
        </Text>
        <View style={styles.spacer} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        {isMockMode && <DemoModeBanner />}

        {/* Status Banner */}
        <View
          style={[
            styles.statusBanner,
            medication.active ? styles.activeBanner : styles.inactiveBanner,
          ]}>
          <Text style={styles.statusBannerIcon}>💊</Text>
          <View style={styles.statusBannerText}>
            <Text
              style={[
                styles.statusLabel,
                {color: medication.active ? Colors.primary : Colors.outline},
              ]}>
              {medication.active ? 'Active Schedule' : 'Inactive'}
            </Text>
            <Text style={styles.statusDesc}>
              {medication.active
                ? 'Included in your daily medication schedule.'
                : 'Deactivated — will not appear as an active daily dose.'}
            </Text>
          </View>
        </View>

        {/* Schedule & Compartment Info */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Medication Details</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Medicine Name</Text>
            <Text style={styles.infoVal}>{medication.medicine_name}</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Dosage</Text>
            <Text style={styles.infoVal}>
              {medication.dosage_text || 'Not specified'}
            </Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Quantity per Dose</Text>
            <Text style={styles.infoVal}>
              {medication.quantity_per_dose != null
                ? String(medication.quantity_per_dose)
                : 'Not specified'}
            </Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Scheduled Time</Text>
            <Text style={styles.infoVal}>
              {formatTimeDisplay(medication.schedule_time)}
            </Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Compartment</Text>
            <Text style={styles.infoVal}>📦 {compartmentName}</Text>
          </View>
          {medication.notes ? (
            <>
              <View style={styles.divider} />
              <View style={styles.notesBlock}>
                <Text style={styles.infoKey}>Notes</Text>
                <Text style={styles.notesVal}>{medication.notes}</Text>
              </View>
            </>
          ) : null}
        </View>

        {errorMsg ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>⚠️ {errorMsg}</Text>
          </View>
        ) : null}

        {/* Action Buttons */}
        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() =>
              navigation.navigate('AddMedication', {medication})
            }>
            <Text style={styles.primaryBtnText}>Edit Medication</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.outlineBtn}
            onPress={handleToggleActive}
            disabled={updating}>
            {updating ? (
              <ActivityIndicator color={Colors.primary} />
            ) : (
              <Text style={styles.outlineBtnText}>
                {medication.active
                  ? 'Deactivate Medication'
                  : 'Reactivate Medication'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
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
  topTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: Colors.onSurface,
    flex: 1,
    textAlign: 'center',
  },
  spacer: {width: 60},
  emptyBox: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  emptyText: {color: Colors.onSurfaceVariant, fontSize: 15},
  content: {padding: 20, paddingBottom: 100, gap: 16},
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
  },
  activeBanner: {
    backgroundColor: 'rgba(79,142,247,0.12)',
    borderColor: Colors.accent,
  },
  inactiveBanner: {
    backgroundColor: 'rgba(140,144,158,0.12)',
    borderColor: Colors.outline,
  },
  statusBannerIcon: {fontSize: 36},
  statusBannerText: {flex: 1, gap: 4},
  statusLabel: {fontSize: 18, fontWeight: '700'},
  statusDesc: {fontSize: 13, color: Colors.onSurfaceVariant, lineHeight: 18},
  card: {
    backgroundColor: '#131929',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 16,
    padding: 16,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.onSurface,
    marginBottom: 10,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  infoKey: {fontSize: 13, color: Colors.onSurfaceVariant},
  infoVal: {fontSize: 14, fontWeight: '500', color: Colors.onSurface},
  divider: {height: 1, backgroundColor: Colors.cardBorder},
  notesBlock: {paddingTop: 10, gap: 4},
  notesVal: {fontSize: 14, color: Colors.onSurface, lineHeight: 20},
  errorBox: {
    backgroundColor: 'rgba(147,0,10,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,180,171,0.35)',
    borderRadius: 10,
    padding: 12,
  },
  errorText: {color: Colors.error, fontSize: 13},
  actions: {gap: 12},
  primaryBtn: {
    backgroundColor: Colors.accent,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryBtnText: {fontSize: 15, fontWeight: '600', color: '#fff'},
  outlineBtn: {
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    backgroundColor: Colors.surfaceContainer,
  },
  outlineBtnText: {fontSize: 15, fontWeight: '500', color: Colors.onSurface},
});
