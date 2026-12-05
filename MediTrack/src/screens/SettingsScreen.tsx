import React, {useEffect, useState, useCallback} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Switch,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
} from 'react-native';
import {Colors} from '../theme/colors';
import {useAuth} from '../context/AuthContext';
import {
  useMockMode,
  DEMO_MOCK_BOX,
  DEMO_MOCK_PROFILE,
} from '../context/MockModeContext';
import {supabase, isSupabaseConfigured} from '../services/supabase';
import {
  fetchUserMedicineBox,
  getHonestBoxStatus,
  updateMedicineBoxName,
} from '../services/medicineBoxService';
import {MedicineBoxSummary} from '../types/events';
import DemoModeBanner from '../components/DemoModeBanner';

const TIMEZONE_OPTIONS = [
  'Asia/Kolkata',
  'UTC',
  'America/New_York',
  'Europe/London',
  'Asia/Singapore',
];

export default function SettingsScreen() {
  const {user, profile, upsertProfile, signOut} = useAuth();
  const {isMockMode, setMockMode, timezone, setTimezone} = useMockMode();

  const activeProfile = isMockMode ? DEMO_MOCK_PROFILE : profile;

  const [fullName, setFullName] = useState(activeProfile?.full_name ?? '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [box, setBox] = useState<MedicineBoxSummary | null>(null);
  const [boxLoading, setBoxLoading] = useState(false);
  const [boxNameInput, setBoxNameInput] = useState('');
  const [savingBox, setSavingBox] = useState(false);
  const [boxMsg, setBoxMsg] = useState<string | null>(null);

  useEffect(() => {
    setFullName(isMockMode ? DEMO_MOCK_PROFILE.full_name ?? '' : profile?.full_name ?? '');
    setProfileMsg(null);
  }, [isMockMode, profile?.full_name]);

  const fetchMedicineBox = useCallback(async () => {
    if (isMockMode || !isSupabaseConfigured || !supabase || !user) {
      setBox(isMockMode ? DEMO_MOCK_BOX : null);
      setBoxNameInput(isMockMode ? DEMO_MOCK_BOX.name : '');
      return;
    }
    setBoxLoading(true);
    try {
      const res = await fetchUserMedicineBox(user.id);
      if (res.box) {
        setBox(res.box);
        setBoxNameInput(res.box.name);
        if (res.box.timezone) {
          setTimezone(res.box.timezone);
        }
      } else {
        setBox(null);
        setBoxNameInput('');
      }
    } finally {
      setBoxLoading(false);
    }
  }, [isMockMode, user, setTimezone]);

  async function handleSaveBoxName() {
    if (!box || !user || isMockMode) {
      return;
    }
    setSavingBox(true);
    setBoxMsg(null);
    const res = await updateMedicineBoxName(box.id, user.id, boxNameInput);
    setSavingBox(false);
    if (res.error) {
      setBoxMsg(res.error);
    } else if (res.box) {
      setBox(res.box);
      setBoxMsg('Box name updated.');
    }
  }

  useEffect(() => {
    fetchMedicineBox();
  }, [fetchMedicineBox]);

  async function handleSaveName() {
    if (isMockMode) {
      setProfileMsg({
        type: 'error',
        text: 'Profile editing is disabled in Demo/Mock Mode.',
      });
      return;
    }
    const trimmed = fullName.trim();
    if (trimmed.length < 2) {
      setProfileMsg({
        type: 'error',
        text: 'Full name must be at least 2 characters.',
      });
      return;
    }
    setSavingProfile(true);
    setProfileMsg(null);
    const {error} = await upsertProfile({full_name: trimmed});
    setSavingProfile(false);
    if (error) {
      setProfileMsg({type: 'error', text: error});
    } else {
      setProfileMsg({type: 'success', text: 'Profile updated.'});
    }
  }

  async function handleSelectTimezone(tz: string) {
    await setTimezone(tz);
    if (!isMockMode && supabase && box) {
      await supabase
        .from('medicine_boxes')
        .update({timezone: tz})
        .eq('id', box.id);
    }
  }

  async function handleSignOut() {
    if (isMockMode && !user) {
      await setMockMode(false);
      return;
    }
    if (isMockMode) {
      await setMockMode(false);
    }
    await signOut();
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        <Text style={styles.screenTitle}>Settings</Text>

        {isMockMode && <DemoModeBanner />}

        {/* Profile Section */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Profile</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Email</Text>
            <Text style={styles.infoValue}>
              {isMockMode ? 'demo@meditrack.local' : user?.email ?? 'Not signed in'}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Role</Text>
            <Text style={styles.rolePill}>
              {(activeProfile?.role ?? 'patient').toUpperCase()}
            </Text>
          </View>

          <Text style={styles.inputLabel}>Full Name</Text>
          <View style={styles.nameRow}>
            <TextInput
              style={styles.input}
              value={fullName}
              onChangeText={setFullName}
              placeholder="Your full name"
              placeholderTextColor={Colors.outlineVariant}
              editable={!isMockMode}
            />
            <TouchableOpacity
              style={[
                styles.saveBtn,
                (savingProfile || isMockMode) && styles.btnDisabled,
              ]}
              onPress={handleSaveName}
              disabled={savingProfile || isMockMode}>
              {savingProfile ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.saveBtnText}>Save</Text>
              )}
            </TouchableOpacity>
          </View>

          {profileMsg && (
            <Text
              style={
                profileMsg.type === 'success' ? styles.successText : styles.errorText
              }>
              {profileMsg.text}
            </Text>
          )}
        </View>

        {/* Timezone Section */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Timezone</Text>
          <Text style={styles.helperText}>
            Default is Asia/Kolkata. Used for medication schedule display.
          </Text>
          <View style={styles.tzWrap}>
            {TIMEZONE_OPTIONS.map(tz => {
              const active = timezone === tz;
              return (
                <TouchableOpacity
                  key={tz}
                  style={[styles.tzChip, active && styles.tzChipActive]}
                  onPress={() => handleSelectTimezone(tz)}>
                  <Text style={[styles.tzText, active && styles.tzTextActive]}>
                    {tz}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Medicine Box Section */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Medicine Box</Text>
          {boxLoading ? (
            <ActivityIndicator color={Colors.primary} style={styles.boxLoader} />
          ) : box ? (
            <View style={styles.boxDetails}>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Box Name</Text>
                <Text style={styles.infoValue}>{box.name}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Device Code</Text>
                <Text style={styles.monoValue}>{box.device_code}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Status</Text>
                <Text
                  style={[
                    styles.infoValue,
                    {
                      color:
                        getHonestBoxStatus(box, isMockMode) === 'Online'
                          ? Colors.verified
                          : Colors.outline,
                    },
                  ]}>
                  {getHonestBoxStatus(box, isMockMode)}
                </Text>
              </View>
              {!isMockMode && (
                <>
                  <Text style={styles.inputLabel}>Edit Box Name</Text>
                  <View style={styles.nameRow}>
                    <TextInput
                      style={styles.input}
                      value={boxNameInput}
                      onChangeText={setBoxNameInput}
                      placeholder="Box name"
                      placeholderTextColor={Colors.outlineVariant}
                    />
                    <TouchableOpacity
                      style={[styles.saveBtn, savingBox && styles.btnDisabled]}
                      onPress={handleSaveBoxName}
                      disabled={savingBox}>
                      <Text style={styles.saveBtnText}>
                        {savingBox ? '...' : 'Save'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                  {boxMsg ? (
                    <Text style={styles.helperText}>{boxMsg}</Text>
                  ) : null}
                </>
              )}
            </View>
          ) : (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyBoxTitle}>No medicine box connected yet</Text>
              <Text style={styles.emptyBoxSub}>
                Create your medicine box from the Home or Meds tab to provision
                Breakfast, Lunch, and Dinner compartments.
              </Text>
            </View>
          )}
        </View>

        {/* Demo/Mock Mode Toggle */}
        <View style={styles.card}>
          <View style={styles.switchRow}>
            <View style={styles.switchTextCol}>
              <Text style={styles.cardTitle}>Demo/Mock Mode</Text>
              <Text style={styles.helperText}>
                Use simulated local data without modifying real Supabase records.
              </Text>
            </View>
            <Switch
              value={isMockMode}
              onValueChange={val => setMockMode(val)}
              trackColor={{false: Colors.surfaceContainerHighest, true: Colors.accent}}
              thumbColor="#fff"
              accessibilityLabel="Toggle Demo/Mock Mode"
            />
          </View>
        </View>

        {/* Sign Out */}
        <TouchableOpacity
          style={styles.signOutBtn}
          onPress={handleSignOut}
          activeOpacity={0.85}>
          <Text style={styles.signOutText}>
            {isMockMode && !user ? 'Exit Demo/Mock Mode' : 'Sign Out'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: Colors.background},
  content: {padding: 20, paddingBottom: 100, gap: 16},
  screenTitle: {fontSize: 26, fontWeight: '700', color: Colors.onSurface},
  card: {
    backgroundColor: Colors.surfaceContainer,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  cardTitle: {fontSize: 17, fontWeight: '600', color: Colors.onSurface},
  helperText: {fontSize: 13, color: Colors.onSurfaceVariant, lineHeight: 18},
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  infoLabel: {fontSize: 13, color: Colors.onSurfaceVariant},
  infoValue: {fontSize: 14, fontWeight: '500', color: Colors.onSurface},
  monoValue: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.primary,
    fontFamily: 'monospace',
  },
  rolePill: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
    backgroundColor: 'rgba(172, 199, 255, 0.14)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  inputLabel: {fontSize: 13, fontWeight: '600', color: Colors.onSurfaceVariant, marginTop: 4},
  nameRow: {flexDirection: 'row', gap: 10, alignItems: 'center'},
  input: {
    flex: 1,
    height: 46,
    backgroundColor: Colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    color: Colors.onSurface,
    fontSize: 14,
  },
  saveBtn: {
    backgroundColor: Colors.accent,
    height: 46,
    paddingHorizontal: 18,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnDisabled: {opacity: 0.5},
  saveBtnText: {color: '#fff', fontSize: 14, fontWeight: '600'},
  successText: {color: Colors.verified, fontSize: 13},
  errorText: {color: Colors.error, fontSize: 13},
  tzWrap: {flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4},
  tzChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    backgroundColor: Colors.surfaceContainerLowest,
  },
  tzChipActive: {
    borderColor: Colors.accent,
    backgroundColor: 'rgba(79, 142, 247, 0.16)',
  },
  tzText: {fontSize: 12, color: Colors.onSurfaceVariant, fontWeight: '500'},
  tzTextActive: {color: Colors.primary, fontWeight: '600'},
  boxDetails: {gap: 6},
  boxLoader: {marginVertical: 12},
  emptyBox: {
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    padding: 14,
    gap: 4,
  },
  emptyBoxTitle: {fontSize: 14, fontWeight: '600', color: Colors.onSurface},
  emptyBoxSub: {fontSize: 13, color: Colors.onSurfaceVariant, lineHeight: 18},
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  switchTextCol: {flex: 1, gap: 4},
  signOutBtn: {
    backgroundColor: 'rgba(248, 113, 113, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.45)',
    borderRadius: 12,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  signOutText: {color: Colors.missed, fontSize: 15, fontWeight: '600'},
});
