import React, {useState, useCallback, useEffect} from 'react';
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
  fetchMedications,
  setMedicationActive,
} from '../services/medicationService';
import {Compartment, Medication, MedicineBoxSummary} from '../types/events';
import {formatTimeDisplay} from '../utils/validation';
import DemoModeBanner from '../components/DemoModeBanner';
import MedicineBoxOnboardingCard from '../components/MedicineBoxOnboardingCard';

const SLOT_ORDER = ['Breakfast', 'Lunch', 'Dinner'] as const;

interface MedicationsScreenProps {
  navigation: {
    navigate: (screen: string, params?: Record<string, unknown>) => void;
  };
}

export default function MedicationsScreen({navigation}: MedicationsScreenProps) {
  const {user} = useAuth();
  const {isMockMode, timezone, demoMedications, setDemoMedications} =
    useMockMode();

  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [box, setBox] = useState<MedicineBoxSummary | null>(null);
  const [compartments, setCompartments] = useState<Compartment[]>([]);
  const [medications, setMedications] = useState<Medication[]>([]);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setErrorMsg('');
    if (isMockMode) {
      setBox(DEMO_MOCK_BOX);
      setCompartments(DEMO_MOCK_COMPARTMENTS);
      setMedications(demoMedications);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    if (!user) {
      setBox(null);
      setCompartments([]);
      setMedications([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    const [boxRes, medRes] = await Promise.all([
      fetchUserMedicineBox(user.id),
      fetchMedications(user.id),
    ]);

    if (boxRes.error) {
      setErrorMsg(boxRes.error);
    }
    if (medRes.error) {
      setErrorMsg(medRes.error);
    }

    setBox(boxRes.box);
    setCompartments(boxRes.compartments);
    setMedications(medRes.medications);
    setLoading(false);
    setRefreshing(false);
  }, [isMockMode, user, demoMedications]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  useEffect(() => {
    if (isMockMode) {
      setMedications(demoMedications);
    }
  }, [isMockMode, demoMedications]);

  async function handleToggleActive(med: Medication) {
    const nextActive = !med.active;
    if (isMockMode) {
      setDemoMedications(prev =>
        prev.map(m => (m.id === med.id ? {...m, active: nextActive} : m)),
      );
      return;
    }
    if (!user) {
      return;
    }

    setTogglingId(med.id);
    const {medication, error} = await setMedicationActive(
      med.id,
      user.id,
      nextActive,
    );
    setTogglingId(null);

    if (error) {
      setErrorMsg(error);
      return;
    }
    if (medication) {
      setMedications(prev =>
        prev.map(m => (m.id === med.id ? medication : m)),
      );
    }
  }

  const filtered = medications.filter(m =>
    m.medicine_name.toLowerCase().includes(search.toLowerCase()),
  );

  const grouped = SLOT_ORDER.map(slotLabel => ({
    slotLabel,
    items: filtered.filter(
      m =>
        m.compartments?.display_name?.toLowerCase() ===
          slotLabel.toLowerCase() ||
        m.schedule_label.toLowerCase() === slotLabel.toLowerCase(),
    ),
  }));

  const otherItems = filtered.filter(
    m =>
      !SLOT_ORDER.some(
        s =>
          m.compartments?.display_name?.toLowerCase() === s.toLowerCase() ||
          m.schedule_label.toLowerCase() === s.toLowerCase(),
      ),
  );

  function renderMedicationCard(med: Medication) {
    const compLabel =
      med.compartments?.display_name || med.schedule_label || 'Unassigned';
    const isBusy = togglingId === med.id;

    return (
      <TouchableOpacity
        key={med.id}
        style={[styles.medCard, !med.active && styles.medCardInactive]}
        onPress={() =>
          navigation.navigate('MedicationDetail', {medication: med})
        }
        activeOpacity={0.75}>
        <View
          style={[
            styles.medIconCircle,
            !med.active && styles.medIconCircleInactive,
          ]}>
          <Text style={styles.medIconText}>💊</Text>
        </View>
        <View style={styles.medInfo}>
          <Text style={[styles.medName, !med.active && styles.medNameInactive]}>
            {med.medicine_name}
          </Text>
          <Text style={styles.medMeta}>
            {med.dosage_text || 'No dosage'} ·{' '}
            {formatTimeDisplay(med.schedule_time)}
          </Text>
          <Text style={styles.boxLabel}>📦 {compLabel}</Text>
        </View>
        <View style={styles.medRight}>
          <View
            style={[
              styles.statusBadge,
              med.active ? styles.badgeActive : styles.badgeInactive,
            ]}>
            <Text
              style={[
                styles.badgeText,
                med.active ? styles.badgeTextActive : styles.badgeTextInactive,
              ]}>
              {med.active ? 'ACTIVE' : 'INACTIVE'}
            </Text>
          </View>
          <View style={styles.cardActions}>
            <TouchableOpacity
              style={styles.smallBtn}
              onPress={() =>
                navigation.navigate('AddMedication', {medication: med})
              }>
              <Text style={styles.smallBtnText}>Edit</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.smallBtn}
              disabled={isBusy}
              onPress={() => handleToggleActive(med)}>
              <Text style={styles.smallBtnText}>
                {isBusy ? '...' : med.active ? 'Deactivate' : 'Activate'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    );
  }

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
              loadData();
            }}
            tintColor={Colors.primary}
          />
        }>
        {isMockMode && <DemoModeBanner />}

        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>My Medications</Text>
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => navigation.navigate('AddMedication')}
            activeOpacity={0.8}>
            <Text style={styles.addButtonText}>＋</Text>
          </TouchableOpacity>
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
            {box && (
              <View style={styles.boxSummaryBar}>
                <Text style={styles.boxSummaryName}>📦 {box.name}</Text>
                <Text style={styles.boxSummaryMeta}>
                  {compartments.length} compartments
                </Text>
              </View>
            )}

            {/* Search */}
            <View style={styles.searchWrapper}>
              <Text style={styles.searchIcon}>🔍</Text>
              <TextInput
                style={styles.searchInput}
                placeholder="Search medications..."
                placeholderTextColor={Colors.outlineVariant}
                value={search}
                onChangeText={setSearch}
              />
            </View>

            {/* Grouped Medication Cards */}
            {filtered.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>💊</Text>
                <Text style={styles.emptyText}>
                  {medications.length === 0
                    ? 'No medications added yet'
                    : 'No matching medications'}
                </Text>
                <TouchableOpacity
                  style={styles.addEmptyBtn}
                  onPress={() => navigation.navigate('AddMedication')}>
                  <Text style={styles.addEmptyBtnText}>+ Add Medication</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.groupsContainer}>
                {grouped.map(group =>
                  group.items.length > 0 ? (
                    <View key={group.slotLabel} style={styles.groupBlock}>
                      <Text style={styles.groupTitle}>{group.slotLabel}</Text>
                      <View style={styles.list}>
                        {group.items.map(renderMedicationCard)}
                      </View>
                    </View>
                  ) : null,
                )}
                {otherItems.length > 0 && (
                  <View style={styles.groupBlock}>
                    <Text style={styles.groupTitle}>Other</Text>
                    <View style={styles.list}>
                      {otherItems.map(renderMedicationCard)}
                    </View>
                  </View>
                )}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: Colors.background},
  scrollContent: {padding: 20, paddingBottom: 100, gap: 16},
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {fontSize: 26, fontWeight: '700', color: Colors.onSurface},
  addButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.accent,
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  addButtonText: {fontSize: 22, color: '#fff', lineHeight: 26},
  loader: {marginVertical: 40},
  errorBox: {
    backgroundColor: 'rgba(147,0,10,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,180,171,0.35)',
    borderRadius: 10,
    padding: 12,
  },
  errorText: {color: Colors.error, fontSize: 13},
  boxSummaryBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.surfaceContainer,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  boxSummaryName: {fontSize: 14, fontWeight: '600', color: Colors.onSurface},
  boxSummaryMeta: {fontSize: 12, color: Colors.onSurfaceVariant},
  searchWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#131929',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 12,
    paddingHorizontal: 14,
  },
  searchIcon: {fontSize: 16, marginRight: 10},
  searchInput: {flex: 1, height: 48, color: Colors.onSurface, fontSize: 14},
  groupsContainer: {gap: 18},
  groupBlock: {gap: 8},
  groupTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  list: {gap: 10},
  medCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    borderRadius: 16,
    padding: 14,
    gap: 12,
  },
  medCardInactive: {opacity: 0.7},
  medIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(172,199,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  medIconCircleInactive: {backgroundColor: Colors.surfaceVariant},
  medIconText: {fontSize: 20},
  medInfo: {flex: 1, gap: 2},
  medName: {fontSize: 16, fontWeight: '600', color: Colors.onSurface},
  medNameInactive: {opacity: 0.65},
  medMeta: {fontSize: 13, color: Colors.onSurfaceVariant},
  boxLabel: {fontSize: 12, color: Colors.outline},
  medRight: {alignItems: 'flex-end', gap: 8},
  statusBadge: {paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999},
  badgeActive: {
    backgroundColor: 'rgba(172,199,255,0.15)',
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  badgeInactive: {
    backgroundColor: 'rgba(140,144,158,0.15)',
    borderWidth: 1,
    borderColor: Colors.outline,
  },
  badgeText: {fontSize: 10, fontWeight: '600'},
  badgeTextActive: {color: Colors.primary},
  badgeTextInactive: {color: Colors.outline},
  cardActions: {flexDirection: 'row', gap: 6},
  smallBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: Colors.surfaceContainerHigh,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  smallBtnText: {fontSize: 11, fontWeight: '600', color: Colors.primary},
  emptyState: {alignItems: 'center', paddingVertical: 50, gap: 12},
  emptyIcon: {fontSize: 48},
  emptyText: {fontSize: 15, color: Colors.onSurfaceVariant},
  addEmptyBtn: {
    backgroundColor: Colors.accent,
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  addEmptyBtnText: {color: '#fff', fontWeight: '600'},
});
