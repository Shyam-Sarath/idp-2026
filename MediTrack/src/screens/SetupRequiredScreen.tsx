import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  SafeAreaView,
  ScrollView,
} from 'react-native';
import {Colors} from '../theme/colors';
import {env} from '../config/env';
import {useMockMode} from '../context/MockModeContext';

export default function SetupRequiredScreen() {
  const {setMockMode} = useMockMode();

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <Text style={styles.icon}>⚙️</Text>
          <Text style={styles.title}>Supabase Configuration Required</Text>
          <Text style={styles.subtitle}>
            MediTrack cannot connect to Supabase because required environment
            variables are missing.
          </Text>

          <View style={styles.codeBox}>
            <Text style={styles.codeHeader}>Missing in MediTrack/.env:</Text>
            {env.missingEnvVars.map(key => (
              <Text key={key} style={styles.codeLine}>
                • {key}
              </Text>
            ))}
          </View>

          <Text style={styles.note}>
            Copy <Text style={styles.mono}>MediTrack/.env.example</Text> to{' '}
            <Text style={styles.mono}>MediTrack/.env</Text>, add your Supabase
            Project URL and Anon Key, and restart Metro. Never add the
            service-role key to the mobile app.
          </Text>

          <TouchableOpacity
            style={styles.mockButton}
            onPress={() => setMockMode(true)}
            activeOpacity={0.85}>
            <Text style={styles.mockButtonText}>
              Continue in Demo/Mock Mode
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: Colors.background},
  scroll: {flexGrow: 1, padding: 20, justifyContent: 'center'},
  card: {
    backgroundColor: Colors.surfaceContainer,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    padding: 20,
    gap: 14,
  },
  icon: {fontSize: 36, textAlign: 'center'},
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.onSurface,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
    lineHeight: 20,
  },
  codeBox: {
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    padding: 12,
    gap: 4,
  },
  codeHeader: {fontSize: 12, fontWeight: '600', color: Colors.primary},
  codeLine: {fontSize: 13, color: Colors.error, fontFamily: 'monospace'},
  note: {fontSize: 13, color: Colors.onSurfaceVariant, lineHeight: 19},
  mono: {fontFamily: 'monospace', color: Colors.primary},
  mockButton: {
    backgroundColor: Colors.accent,
    borderRadius: 12,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  mockButtonText: {color: '#fff', fontSize: 15, fontWeight: '600'},
});
