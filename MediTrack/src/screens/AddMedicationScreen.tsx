import React, {useState} from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, SafeAreaView, StatusBar, Platform,
} from 'react-native';
import {Colors} from '../theme/colors';

const COMPARTMENTS = ['1', '2', '3', '4', '5', '6'];
const FREQUENCIES = ['Daily', 'Twice Daily', 'Weekly', 'Custom'];

interface AddMedicationScreenProps {
  navigation: any;
}

export default function AddMedicationScreen({navigation}: AddMedicationScreenProps) {
  const [name, setName] = useState('');
  const [freq, setFreq] = useState('Daily');
  const [time, setTime] = useState('08:00 AM');
  const [compartment, setCompartment] = useState('1');
  const [notes, setNotes] = useState('');

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.background} />
      {/* Top Header */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.topTitle}>Add Medication</Text>
        <TouchableOpacity>
          <Text style={styles.saveTopBtn}>Save</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Medicine Name */}
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Medicine Name</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Metformin 500mg"
            placeholderTextColor={Colors.outlineVariant}
            value={name}
            onChangeText={setName}
          />
        </View>

        {/* Frequency */}
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Frequency</Text>
          <View style={styles.freqRow}>
            {FREQUENCIES.map(f => (
              <TouchableOpacity
                key={f}
                style={[styles.freqChip, freq === f && styles.freqChipActive]}
                onPress={() => setFreq(f)}>
                <Text style={[styles.freqChipText, freq === f && styles.freqChipTextActive]}>{f}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Time */}
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Scheduled Time</Text>
          <View style={styles.timeRow}>
            <Text style={styles.timeIconText}>🕐</Text>
            <TextInput
              style={[styles.input, {flex: 1, marginBottom: 0}]}
              value={time}
              onChangeText={setTime}
              placeholder="HH:MM AM/PM"
              placeholderTextColor={Colors.outlineVariant}
            />
          </View>
        </View>

        {/* Compartment Selector */}
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Compartment</Text>
          <View style={styles.compartmentGrid}>
            {COMPARTMENTS.map(c => (
              <TouchableOpacity
                key={c}
                style={[styles.compartmentBox, compartment === c && styles.compartmentBoxActive]}
                onPress={() => setCompartment(c)}>
                <Text style={[styles.compartmentText, compartment === c && styles.compartmentTextActive]}>
                  {c}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Notes */}
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Notes (optional)</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Add any notes..."
            placeholderTextColor={Colors.outlineVariant}
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={4}
          />
        </View>

        {/* Save Button */}
        <TouchableOpacity
          style={styles.saveButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.85}>
          <Text style={styles.saveButtonText}>Save Medication</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: Colors.background},
  topBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: Colors.cardBorder,
  },
  backBtn: {padding: 4},
  backText: {color: Colors.primary, fontSize: 15},
  topTitle: {fontSize: 17, fontWeight: '600', color: Colors.onSurface},
  saveTopBtn: {color: Colors.primary, fontSize: 15, fontWeight: '600'},
  content: {padding: 20, paddingBottom: 100, gap: 24},
  fieldGroup: {gap: 8},
  label: {fontSize: 13, fontWeight: '500', color: Colors.onSurfaceVariant, letterSpacing: 0.4},
  input: {
    backgroundColor: '#131929', borderWidth: 1, borderColor: Colors.cardBorder,
    borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14,
    color: Colors.onSurface, fontSize: 14, marginBottom: 0,
  },
  textArea: {height: 100, textAlignVertical: 'top'},
  freqRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
  freqChip: {
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999,
    borderWidth: 1, borderColor: Colors.outlineVariant,
  },
  freqChipActive: {borderColor: Colors.accent, backgroundColor: 'rgba(79,142,247,0.15)'},
  freqChipText: {fontSize: 13, color: Colors.onSurface, fontWeight: '500'},
  freqChipTextActive: {color: Colors.accent},
  timeRow: {flexDirection: 'row', alignItems: 'center', gap: 12},
  timeIconText: {fontSize: 22},
  compartmentGrid: {flexDirection: 'row', gap: 10},
  compartmentBox: {
    width: 48, height: 48, borderRadius: 10, borderWidth: 1,
    borderColor: Colors.outlineVariant, backgroundColor: Colors.surfaceContainer,
    alignItems: 'center', justifyContent: 'center',
  },
  compartmentBoxActive: {borderColor: Colors.accent, backgroundColor: 'rgba(79,142,247,0.15)'},
  compartmentText: {fontSize: 16, fontWeight: '600', color: Colors.onSurface},
  compartmentTextActive: {color: Colors.accent},
  saveButton: {
    backgroundColor: Colors.accent, borderRadius: 12, paddingVertical: 16,
    alignItems: 'center',
    shadowColor: Colors.accent, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4,
  },
  saveButtonText: {color: '#fff', fontSize: 16, fontWeight: '600'},
});
