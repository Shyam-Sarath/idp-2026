import React, {useState} from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, SafeAreaView, StatusBar,
} from 'react-native';
import {Colors} from '../theme/colors';

const medications = [
  {id: '1', name: 'Lisinopril', dose: '10mg', time: '08:00 AM', freq: 'Daily', box: 'Box 1', active: true, icon: '💊'},
  {id: '2', name: 'Atorvastatin', dose: '20mg', time: '08:00 PM', freq: 'Daily', box: 'Box 2', active: true, icon: '💊'},
  {id: '3', name: 'Amoxicillin', dose: '500mg', time: 'Completed', freq: '', box: 'Archived', active: false, icon: '💉'},
];

interface MedicationsScreenProps {
  navigation: any;
}

export default function MedicationsScreen({navigation}: MedicationsScreenProps) {
  const [search, setSearch] = useState('');

  const filtered = medications.filter(m =>
    m.name.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.background} />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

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

        {/* Medication Cards */}
        <View style={styles.list}>
          {filtered.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyIcon}>📦</Text>
              <Text style={styles.emptyText}>No medications found</Text>
              <TouchableOpacity
                style={styles.addEmptyBtn}
                onPress={() => navigation.navigate('AddMedication')}>
                <Text style={styles.addEmptyBtnText}>+ Add Medication</Text>
              </TouchableOpacity>
            </View>
          ) : (
            filtered.map(med => (
              <TouchableOpacity
                key={med.id}
                style={[styles.medCard, !med.active && styles.medCardInactive]}
                onPress={() => navigation.navigate('MedicationDetail', {item: med})}
                activeOpacity={0.75}>
                <View style={[styles.medIconCircle, !med.active && styles.medIconCircleInactive]}>
                  <Text style={styles.medIconText}>{med.icon}</Text>
                </View>
                <View style={styles.medInfo}>
                  <Text style={[styles.medName, !med.active && {opacity: 0.6}]}>{med.name}</Text>
                  <Text style={styles.medMeta}>
                    {med.dose}{med.freq ? ` · ${med.time} · ${med.freq}` : ` · ${med.time}`}
                  </Text>
                </View>
                <View style={styles.medRight}>
                  <View style={[styles.statusBadge, med.active ? styles.badgeActive : styles.badgeInactive]}>
                    <Text style={[styles.badgeText, med.active ? styles.badgeTextActive : styles.badgeTextInactive]}>
                      {med.active ? 'ACTIVE' : 'INACTIVE'}
                    </Text>
                  </View>
                  <Text style={styles.boxLabel}>{med.box}</Text>
                </View>
              </TouchableOpacity>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: Colors.background},
  scrollContent: {padding: 20, paddingBottom: 100, gap: 16},
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  title: {fontSize: 26, fontWeight: '700', color: Colors.onSurface},
  addButton: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.accent,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: Colors.accent, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4,
  },
  addButtonText: {fontSize: 22, color: '#fff', lineHeight: 26},
  searchWrapper: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#131929', borderWidth: 1, borderColor: Colors.cardBorder,
    borderRadius: 12, paddingHorizontal: 14,
  },
  searchIcon: {fontSize: 16, marginRight: 10},
  searchInput: {flex: 1, height: 48, color: Colors.onSurface, fontSize: 14},
  list: {gap: 12},
  medCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.surfaceContainerLow,
    borderWidth: 1, borderColor: Colors.outlineVariant,
    borderRadius: 16, padding: 16, gap: 12,
  },
  medCardInactive: {opacity: 0.75},
  medIconCircle: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: 'rgba(172,199,255,0.2)', alignItems: 'center', justifyContent: 'center',
  },
  medIconCircleInactive: {backgroundColor: Colors.surfaceVariant},
  medIconText: {fontSize: 22},
  medInfo: {flex: 1},
  medName: {fontSize: 18, fontWeight: '600', color: Colors.onSurface},
  medMeta: {fontSize: 13, color: Colors.onSurfaceVariant, marginTop: 2},
  medRight: {alignItems: 'flex-end', gap: 6},
  statusBadge: {paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999},
  badgeActive: {backgroundColor: 'rgba(172,199,255,0.15)', borderWidth: 1, borderColor: Colors.primary},
  badgeInactive: {backgroundColor: 'rgba(140,144,158,0.15)', borderWidth: 1, borderColor: Colors.outline},
  badgeText: {fontSize: 10, fontWeight: '600'},
  badgeTextActive: {color: Colors.primary},
  badgeTextInactive: {color: Colors.outline},
  boxLabel: {fontSize: 12, color: Colors.outline},
  emptyState: {alignItems: 'center', paddingVertical: 60, gap: 12},
  emptyIcon: {fontSize: 48},
  emptyText: {fontSize: 15, color: Colors.onSurfaceVariant},
  addEmptyBtn: {
    backgroundColor: Colors.accent, borderRadius: 12, paddingHorizontal: 20, paddingVertical: 12,
  },
  addEmptyBtnText: {color: '#fff', fontWeight: '600'},
});
