import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  StatusBar,
  SafeAreaView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import {Colors} from '../theme/colors';
import {useAuth} from '../context/AuthContext';

type SelectableRole = 'patient' | 'caregiver';

export default function ProfileSetupScreen() {
  const {user, profile, upsertProfile, signOut} = useAuth();
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [role, setRole] = useState<SelectableRole>(
    profile?.role === 'caregiver' ? 'caregiver' : 'patient',
  );
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSaveProfile() {
    const trimmed = fullName.trim();
    if (trimmed.length < 2) {
      setErrorMsg('Please enter your full name (at least 2 characters).');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    const {error} = await upsertProfile({full_name: trimmed, role});
    setLoading(false);
    if (error) {
      setErrorMsg(error);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <Text style={styles.title}>Complete Your Profile</Text>
            <Text style={styles.subtitle}>
              Signed in as {user?.email ?? 'your account'}. Confirm your name and
              role to continue.
            </Text>

            <Text style={styles.label}>Full Name</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Aarav Sharma"
              placeholderTextColor={Colors.outlineVariant}
              value={fullName}
              onChangeText={setFullName}
              autoCapitalize="words"
            />

            <Text style={styles.label}>Role</Text>
            <View style={styles.roleRow}>
              <TouchableOpacity
                style={[
                  styles.roleOption,
                  role === 'patient' && styles.roleOptionActive,
                ]}
                onPress={() => setRole('patient')}>
                <Text
                  style={[
                    styles.roleTitle,
                    role === 'patient' && styles.roleTitleActive,
                  ]}>
                  Patient
                </Text>
                <Text style={styles.roleDesc}>
                  Manage schedules & medication events
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.roleOption,
                  role === 'caregiver' && styles.roleOptionActive,
                ]}
                onPress={() => setRole('caregiver')}>
                <Text
                  style={[
                    styles.roleTitle,
                    role === 'caregiver' && styles.roleTitleActive,
                  ]}>
                  Caregiver
                </Text>
                <Text style={styles.roleDesc}>
                  Monitor linked patient status
                </Text>
              </TouchableOpacity>
            </View>

            {errorMsg ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>⚠️ {errorMsg}</Text>
              </View>
            ) : null}

            <TouchableOpacity
              style={[styles.primaryButton, loading && styles.buttonDisabled]}
              onPress={handleSaveProfile}
              disabled={loading}
              activeOpacity={0.85}>
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryButtonText}>Save & Continue</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity style={styles.signOutLink} onPress={signOut}>
              <Text style={styles.signOutText}>Sign out instead</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  container: {flex: 1, backgroundColor: Colors.background},
  scroll: {flexGrow: 1, padding: 20, justifyContent: 'center'},
  card: {
    backgroundColor: Colors.surfaceContainer,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    padding: 20,
    gap: 12,
  },
  title: {fontSize: 24, fontWeight: '700', color: Colors.onSurface},
  subtitle: {fontSize: 14, color: Colors.onSurfaceVariant, lineHeight: 20},
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.onSurfaceVariant,
    marginTop: 4,
  },
  input: {
    height: 50,
    backgroundColor: Colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 12,
    paddingHorizontal: 14,
    color: Colors.onSurface,
    fontSize: 15,
  },
  roleRow: {flexDirection: 'row', gap: 10},
  roleOption: {
    flex: 1,
    backgroundColor: Colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  roleOptionActive: {
    borderColor: Colors.accent,
    backgroundColor: 'rgba(79, 142, 247, 0.14)',
  },
  roleTitle: {fontSize: 15, fontWeight: '600', color: Colors.onSurfaceVariant},
  roleTitleActive: {color: Colors.primary},
  roleDesc: {fontSize: 12, color: Colors.outline, lineHeight: 16},
  errorBox: {
    backgroundColor: 'rgba(147,0,10,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,180,171,0.35)',
    borderRadius: 10,
    padding: 12,
  },
  errorText: {color: Colors.error, fontSize: 13},
  primaryButton: {
    backgroundColor: Colors.accent,
    borderRadius: 12,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  buttonDisabled: {opacity: 0.6},
  primaryButtonText: {color: '#fff', fontSize: 15, fontWeight: '600'},
  signOutLink: {alignItems: 'center', paddingVertical: 8},
  signOutText: {color: Colors.onSurfaceVariant, fontSize: 13},
});
