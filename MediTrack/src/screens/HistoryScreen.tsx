import React, {useState} from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  SafeAreaView, StatusBar,
} from 'react-native';
import {Colors} from '../theme/colors';

const FILTERS = ['All', 'Verified', 'Uncertain', 'Missed', 'Anomalies'];

const historyGroups = [
  {
    date: 'Monday, 26 Aug 2026',
    items: [
      {time: '08:00', name: 'Lisinopril 10mg', compartment: 'Compartment A1', status: 'Verified', anomaly: false},
      {time: '13:00', name: 'Metformin 500mg', compartment: 'Compartment B2', status: 'Missed', anomaly: false},
      {time: '20:00', name: 'Atorvastatin 20mg', compartment: 'Compartment C3', status: 'Uncertain', anomaly: true},
    ],
  },
  {
    date: 'Sunday, 25 Aug 2026',
    items: [
      {time: '08:00', name: 'Lisinopril 10mg', compartment: 'Compartment A1', status: 'Verified', anomaly: false},
    ],
  },
];

const STATUS_CHIP = {
  Verified: {bg: 'rgba(79,142,247,0.15)', border: '#4F8EF7', text: '#4F8EF7'},
  Missed: {bg: 'rgba(255,180,171,0.15)', border: Colors.error, text: Colors.error},
  Uncertain: {bg: 'rgba(194,198,219,0.15)', border: Colors.tertiary, text: Colors.tertiary},
} as const;

type HistoryStatus = keyof typeof STATUS_CHIP;

interface HistoryScreenProps {
  navigation: any;
}

export default function HistoryScreen({navigation}: HistoryScreenProps) {
  const [activeFilter, setActiveFilter] = useState('All');

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.background} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>Medication History</Text>

        {/* Filter Chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow}>
          {FILTERS.map(f => (
            <TouchableOpacity
              key={f}
              style={[styles.filterChip, activeFilter === f && styles.filterChipActive]}
              onPress={() => setActiveFilter(f)}>
              <Text style={[styles.filterChipText, activeFilter === f && styles.filterChipTextActive]}>{f}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity style={styles.calendarBtn}>
            <Text style={styles.calendarIcon}>📅</Text>
          </TouchableOpacity>
        </ScrollView>

        {/* History Groups */}
        {historyGroups.map((group, gi) => (
          <View key={gi} style={styles.group}>
            <Text style={styles.groupDate}>{group.date}</Text>
            <View style={styles.groupCard}>
              {group.items.map((item, ii) => {
                const cfg = STATUS_CHIP[item.status as HistoryStatus];
                const isLast = ii === group.items.length - 1;
                return (
                  <TouchableOpacity
                    key={ii}
                    style={[styles.historyRow, !isLast && styles.historyRowBorder]}
                    onPress={() => navigation.navigate('MedicationDetail', {item})}
                    activeOpacity={0.7}>
                    <Text style={styles.historyTime}>{item.time}</Text>
                    <View style={styles.historyInfo}>
                      <Text style={styles.historyName}>{item.name}</Text>
                      <Text style={styles.historyCompartment}>{item.compartment}</Text>
                    </View>
                    <View style={styles.historyRight}>
                      {item.anomaly && <Text style={styles.anomalyFlag}>⚠️</Text>}
                      <View style={[styles.statusChip, {backgroundColor: cfg.bg, borderColor: cfg.border}]}>
                        <Text style={[styles.statusChipText, {color: cfg.text}]}>{item.status}</Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: Colors.background},
  content: {padding: 20, paddingBottom: 100, gap: 16},
  title: {fontSize: 26, fontWeight: '700', color: Colors.onSurface},
  filterRow: {flexDirection: 'row'},
  filterChip: {
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, marginRight: 8,
    borderWidth: 1, borderColor: Colors.outlineVariant,
  },
  filterChipActive: {backgroundColor: Colors.primaryContainer, borderColor: Colors.primaryContainer},
  filterChipText: {fontSize: 13, fontWeight: '500', color: Colors.onSurface},
  filterChipTextActive: {color: Colors.onPrimaryContainer},
  calendarBtn: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.surfaceContainer,
    alignItems: 'center', justifyContent: 'center', marginLeft: 8,
  },
  calendarIcon: {fontSize: 18},
  group: {gap: 8},
  groupDate: {fontSize: 16, fontWeight: '600', color: Colors.onSurfaceVariant, paddingLeft: 4},
  groupCard: {backgroundColor: '#131929', borderWidth: 1, borderColor: Colors.cardBorder, borderRadius: 16},
  historyRow: {flexDirection: 'row', alignItems: 'center', padding: 16},
  historyRowBorder: {borderBottomWidth: 1, borderBottomColor: Colors.cardBorder},
  historyTime: {width: 52, fontSize: 13, color: Colors.onSurfaceVariant},
  historyInfo: {flex: 1},
  historyName: {fontSize: 16, fontWeight: '600', color: Colors.onSurface},
  historyCompartment: {fontSize: 11, color: Colors.outline, marginTop: 2},
  historyRight: {flexDirection: 'row', alignItems: 'center', gap: 8},
  anomalyFlag: {fontSize: 14},
  statusChip: {paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1},
  statusChipText: {fontSize: 11, fontWeight: '500'},
});
