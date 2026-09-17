import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  StatusBar,
  SafeAreaView,
} from 'react-native';
import {Colors} from '../theme/colors';

interface WelcomeScreenProps {
  navigation: any;
}

export default function WelcomeScreen({navigation}: WelcomeScreenProps) {
  const [selectedRole, setSelectedRole] = React.useState<'patient' | 'caregiver'>('patient');

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.background} />

      {/* Logo & Tagline */}
      <View style={styles.logoSection}>
        <View style={styles.logoBox}>
          <Text style={styles.logoIcon}>💊</Text>
        </View>
        <Text style={styles.appName}>MediTrack</Text>
        <Text style={styles.tagline}>Smart Medication. Verified.</Text>
      </View>

      {/* Role Selection */}
      <View style={styles.roleSection}>
        <TouchableOpacity
          style={[styles.roleCard, selectedRole === 'patient' && styles.roleCardActive]}
          onPress={() => setSelectedRole('patient')}
          activeOpacity={0.8}>
          <View style={styles.roleIconCircle}>
            <Text style={styles.roleEmoji}>🧑‍⚕️</Text>
          </View>
          <View style={styles.roleTextBlock}>
            <Text style={styles.roleTitle}>Patient</Text>
            <Text style={styles.roleSubtitle}>Manage your medications</Text>
          </View>
          {selectedRole === 'patient' && (
            <View style={styles.roleCheckDot} />
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.roleCard, selectedRole === 'caregiver' && styles.roleCardActive]}
          onPress={() => setSelectedRole('caregiver')}
          activeOpacity={0.8}>
          <View style={styles.roleIconCircle}>
            <Text style={styles.roleEmoji}>👤</Text>
          </View>
          <View style={styles.roleTextBlock}>
            <Text style={styles.roleTitle}>Caregiver</Text>
            <Text style={styles.roleSubtitle}>Monitor a patient remotely</Text>
          </View>
          {selectedRole === 'caregiver' && (
            <View style={styles.roleCheckDot} />
          )}
        </TouchableOpacity>
      </View>

      {/* Form */}
      <View style={styles.form}>
        <View style={styles.inputWrapper}>
          <Text style={styles.inputIcon}>✉️</Text>
          <TextInput
            style={styles.input}
            placeholder="Email address"
            placeholderTextColor={Colors.outlineVariant}
            keyboardType="email-address"
            autoCapitalize="none"
          />
        </View>
        <View style={styles.inputWrapper}>
          <Text style={styles.inputIcon}>🔒</Text>
          <TextInput
            style={styles.input}
            placeholder="Password"
            placeholderTextColor={Colors.outlineVariant}
            secureTextEntry
          />
        </View>
        <TouchableOpacity
          style={styles.signInButton}
          onPress={() => navigation.navigate('Main')}
          activeOpacity={0.85}>
          <Text style={styles.signInText}>Sign In</Text>
        </TouchableOpacity>
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>
          Don't have an account?{' '}
          <Text style={styles.registerLink}>Register</Text>
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    paddingHorizontal: 20,
    justifyContent: 'center',
  },
  logoSection: {
    alignItems: 'center',
    marginBottom: 32,
  },
  logoBox: {
    width: 64,
    height: 64,
    backgroundColor: Colors.primaryContainer,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  logoIcon: {
    fontSize: 32,
  },
  appName: {
    fontSize: 28,
    fontWeight: '700',
    color: Colors.primary,
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  tagline: {
    fontSize: 14,
    color: Colors.onSurfaceVariant,
    fontWeight: '400',
  },
  roleSection: {
    gap: 12,
    marginBottom: 24,
  },
  roleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(19, 25, 41, 0.7)',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 16,
    padding: 16,
    gap: 16,
  },
  roleCardActive: {
    borderColor: Colors.primaryContainer,
    shadowColor: Colors.primaryContainer,
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  roleIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.surfaceContainerHigh,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleEmoji: {
    fontSize: 22,
  },
  roleTextBlock: {
    flex: 1,
  },
  roleTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.onSurface,
    marginBottom: 2,
  },
  roleSubtitle: {
    fontSize: 13,
    color: Colors.onSurfaceVariant,
  },
  roleCheckDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.primaryContainer,
  },
  form: {
    gap: 12,
    marginBottom: 24,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#131929',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 12,
    paddingHorizontal: 14,
  },
  inputIcon: {
    fontSize: 16,
    marginRight: 10,
  },
  input: {
    flex: 1,
    height: 50,
    color: Colors.onSurface,
    fontSize: 14,
  },
  signInButton: {
    backgroundColor: Colors.accent,
    borderRadius: 12,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    shadowColor: Colors.accent,
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  signInText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  footer: {
    alignItems: 'center',
  },
  footerText: {
    color: Colors.onSurfaceVariant,
    fontSize: 14,
  },
  registerLink: {
    color: Colors.primary,
    fontWeight: '600',
  },
});
