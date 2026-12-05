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

interface ForgotPasswordScreenProps {
  navigation: {
    goBack: () => void;
  };
}

export default function ForgotPasswordScreen({
  navigation,
}: ForgotPasswordScreenProps) {
  const {resetPasswordForEmail} = useAuth();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  async function handleSendReset() {
    const trimmed = email.trim();
    if (!trimmed) {
      setErrorMsg('Please enter your account email address.');
      setSuccessMsg('');
      return;
    }
    if (!trimmed.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      setSuccessMsg('');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    const {error} = await resetPasswordForEmail(trimmed);
    setLoading(false);

    if (error) {
      setErrorMsg(error);
    } else {
      setSuccessMsg(
        `Password reset instructions have been sent to ${trimmed}. Open the link in your email to set a new password.`,
      );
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
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            accessibilityRole="button">
            <Text style={styles.backText}>← Back to Sign In</Text>
          </TouchableOpacity>

          <View style={styles.card}>
            <Text style={styles.title}>Reset Password</Text>
            <Text style={styles.subtitle}>
              Enter the email linked to your MediTrack account. We will send a
              Supabase password recovery link.
            </Text>

            <View style={styles.inputWrapper}>
              <Text style={styles.inputIcon}>✉️</Text>
              <TextInput
                style={styles.input}
                placeholder="Email address"
                placeholderTextColor={Colors.outlineVariant}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                value={email}
                onChangeText={setEmail}
              />
            </View>

            {errorMsg ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>⚠️ {errorMsg}</Text>
              </View>
            ) : null}

            {successMsg ? (
              <View style={styles.successBox}>
                <Text style={styles.successText}>✅ {successMsg}</Text>
              </View>
            ) : null}

            <TouchableOpacity
              style={[styles.primaryButton, loading && styles.buttonDisabled]}
              onPress={handleSendReset}
              disabled={loading}
              activeOpacity={0.85}>
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryButtonText}>Send Reset Email</Text>
              )}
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
  backButton: {alignSelf: 'flex-start', marginBottom: 16, paddingVertical: 6},
  backText: {color: Colors.primary, fontSize: 14, fontWeight: '600'},
  card: {
    backgroundColor: Colors.surfaceContainer,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    padding: 20,
    gap: 14,
  },
  title: {fontSize: 24, fontWeight: '700', color: Colors.onSurface},
  subtitle: {fontSize: 14, color: Colors.onSurfaceVariant, lineHeight: 20},
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 12,
    paddingHorizontal: 14,
  },
  inputIcon: {fontSize: 16, marginRight: 10},
  input: {flex: 1, height: 50, color: Colors.onSurface, fontSize: 15},
  errorBox: {
    backgroundColor: 'rgba(147,0,10,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,180,171,0.35)',
    borderRadius: 10,
    padding: 12,
  },
  errorText: {color: Colors.error, fontSize: 13, lineHeight: 18},
  successBox: {
    backgroundColor: 'rgba(74,222,128,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(74,222,128,0.35)',
    borderRadius: 10,
    padding: 12,
  },
  successText: {color: Colors.verified, fontSize: 13, lineHeight: 18},
  primaryButton: {
    backgroundColor: Colors.accent,
    borderRadius: 12,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  buttonDisabled: {opacity: 0.6},
  primaryButtonText: {color: '#fff', fontSize: 15, fontWeight: '600'},
});
