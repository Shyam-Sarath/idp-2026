import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  StatusBar,
  SafeAreaView,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import {Colors} from '../theme/colors';
import {useAuth} from '../context/AuthContext';
import {useMockMode} from '../context/MockModeContext';

interface WelcomeScreenProps {
  navigation: {
    navigate: (screen: string) => void;
  };
}

export default function WelcomeScreen({navigation}: WelcomeScreenProps) {
  const {signIn, signUp, authError} = useAuth();
  const {setMockMode} = useMockMode();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSignIn() {
    if (!email.trim() || !password.trim()) {
      setErrorMsg('Please enter your email and password.');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    const {error} = await signIn(email.trim(), password);
    setLoading(false);
    if (error) {
      setErrorMsg(error);
    }
    // Navigation is handled automatically by App.tsx auth state
  }

  async function handleSignUp() {
    if (!fullName.trim() || !email.trim() || !password.trim()) {
      setErrorMsg('Please fill in all fields.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    const {error} = await signUp(email.trim(), password, fullName.trim());
    setLoading(false);
    if (error) {
      setErrorMsg(error);
    } else {
      Alert.alert(
        'Account Created!',
        'Please check your email to confirm your account, then sign in.',
        [{text: 'OK', onPress: () => setMode('signin')}],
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

          {/* Logo & Tagline */}
          <View style={styles.logoSection}>
            <View style={styles.logoBox}>
              <Text style={styles.logoIcon}>💊</Text>
            </View>
            <Text style={styles.appName}>MediTrack</Text>
            <Text style={styles.tagline}>Smart Medication. Verified.</Text>
          </View>

          {/* Tab Toggle */}
          <View style={styles.tabRow}>
            <TouchableOpacity
              style={[styles.tab, mode === 'signin' && styles.tabActive]}
              onPress={() => {setMode('signin'); setErrorMsg('');}}>
              <Text style={[styles.tabText, mode === 'signin' && styles.tabTextActive]}>
                Sign In
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tab, mode === 'signup' && styles.tabActive]}
              onPress={() => {setMode('signup'); setErrorMsg('');}}>
              <Text style={[styles.tabText, mode === 'signup' && styles.tabTextActive]}>
                Register
              </Text>
            </TouchableOpacity>
          </View>

          {/* Form */}
          <View style={styles.form}>
            {mode === 'signup' && (
              <View style={styles.inputWrapper}>
                <Text style={styles.inputIcon}>👤</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Full Name"
                  placeholderTextColor={Colors.outlineVariant}
                  value={fullName}
                  onChangeText={setFullName}
                  autoCapitalize="words"
                />
              </View>
            )}
            <View style={styles.inputWrapper}>
              <Text style={styles.inputIcon}>✉️</Text>
              <TextInput
                style={styles.input}
                placeholder="Email address"
                placeholderTextColor={Colors.outlineVariant}
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
              />
            </View>
            <View style={styles.inputWrapper}>
              <Text style={styles.inputIcon}>🔒</Text>
              <TextInput
                style={styles.input}
                placeholder="Password"
                placeholderTextColor={Colors.outlineVariant}
                secureTextEntry
                value={password}
                onChangeText={setPassword}
              />
            </View>

            {errorMsg || authError ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>⚠️ {errorMsg || authError}</Text>
              </View>
            ) : null}

            {mode === 'signin' && (
              <TouchableOpacity
                style={styles.forgotLink}
                onPress={() => navigation.navigate('ForgotPassword')}>
                <Text style={styles.forgotLinkText}>Forgot password?</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[styles.signInButton, loading && styles.signInButtonDisabled]}
              onPress={mode === 'signin' ? handleSignIn : handleSignUp}
              activeOpacity={0.85}
              disabled={loading}>
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.signInText}>
                  {mode === 'signin' ? 'Sign In' : 'Create Account'}
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.mockButton}
              onPress={() => setMockMode(true)}
              activeOpacity={0.85}>
              <Text style={styles.mockButtonText}>
                Preview in Demo/Mock Mode
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.disclaimer}>
            Academic prototype — not a certified medical device.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  container: {flex: 1, backgroundColor: Colors.background},
  scroll: {flexGrow: 1, paddingHorizontal: 20, paddingVertical: 32, justifyContent: 'center'},
  logoSection: {alignItems: 'center', marginBottom: 36},
  logoBox: {
    width: 72, height: 72, backgroundColor: Colors.primaryContainer,
    borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 14,
  },
  logoIcon: {fontSize: 36},
  appName: {fontSize: 30, fontWeight: '700', color: Colors.primary, letterSpacing: -0.5, marginBottom: 4},
  tagline: {fontSize: 14, color: Colors.onSurfaceVariant},
  tabRow: {
    flexDirection: 'row', backgroundColor: '#131929',
    borderRadius: 12, borderWidth: 1, borderColor: Colors.cardBorder,
    marginBottom: 20, padding: 4,
  },
  tab: {flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 10},
  tabActive: {backgroundColor: Colors.primaryContainer},
  tabText: {fontSize: 14, fontWeight: '600', color: Colors.onSurfaceVariant},
  tabTextActive: {color: Colors.primary},
  form: {gap: 12, marginBottom: 24},
  inputWrapper: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#131929', borderWidth: 1,
    borderColor: Colors.cardBorder, borderRadius: 12, paddingHorizontal: 14,
  },
  inputIcon: {fontSize: 16, marginRight: 10},
  input: {flex: 1, height: 52, color: Colors.onSurface, fontSize: 15},
  errorBox: {
    backgroundColor: 'rgba(147,0,10,0.15)', borderWidth: 1,
    borderColor: 'rgba(255,180,171,0.3)', borderRadius: 10, padding: 12,
  },
  errorText: {color: '#ff7b72', fontSize: 13},
  signInButton: {
    backgroundColor: Colors.accent, borderRadius: 12, height: 52,
    alignItems: 'center', justifyContent: 'center', marginTop: 4,
    shadowColor: Colors.accent, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4,
  },
  signInButtonDisabled: {opacity: 0.6},
  signInText: {color: '#fff', fontSize: 16, fontWeight: '600'},
  forgotLink: {alignSelf: 'flex-end', paddingVertical: 4},
  forgotLinkText: {color: Colors.primary, fontSize: 13, fontWeight: '500'},
  mockButton: {
    borderRadius: 12,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    backgroundColor: Colors.surfaceContainer,
  },
  mockButtonText: {color: Colors.onSurfaceVariant, fontSize: 14, fontWeight: '600'},
  disclaimer: {textAlign: 'center', color: Colors.outlineVariant, fontSize: 11, marginTop: 8},
});
