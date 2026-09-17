import React, {useState} from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  SafeAreaView, StatusBar,
} from 'react-native';
import {Colors} from '../theme/colors';

const FILTER_TABS = ['All', 'Missed', 'Uncertain', 'Anomalies', 'Delayed'];

const alerts = [
  {id: '1', type: 'Missed', icon: '🔴', title: 'Missed Medication',
    message: 'Medicine A was scheduled for 8:00 PM. No event was detected.', time: 'Today, 8:05 PM', read: false},
  {id: '2', type: 'Uncertain', icon: '🟡', title: 'Uncertain Event',
    message: 'Medicine C had conflicting sensor evidence at 6:00 PM.', time: 'Today, 6:12 PM', read: false},
  {id: '3', type: 'Anomalies', icon: '⚠️', title: 'Unusual Timing',
    message: 'Atorvastatin detected at 02:00 AM — scheduled for 08:00 PM.', time: 'Yesterday', read: true},
  {id: '4', type: 'Delayed', icon: '🕐', title: 'Delayed Intake',
    message: 'Medicine B taken 45 minutes after scheduled time.', time: 'Yesterday', read: true},
];

interface AlertsScreenProps {
  navigation: any;
}

export default function AlertsScreen({navigation}: AlertsScreenProps) {
  const [activeTab, setActiveTab] = useState('All');

  const filtered = activeTab === 'All' ? alerts : alerts.filter(a => a.type === activeTab);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.background} />

      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.topTitle}>Alerts</Text>
        <TouchableOpacity>
          <Text style={styles.markAllRead}>Mark All Read</Text>
        </TouchableOpacity>
      </View>

      {/* Filter Tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow}>
        {FILTER_TABS.map(tab => (
          <TouchableOpacity
            key={tab}
            style={[styles.filterTab, activeTab === tab && styles.filterTabActive]}
            onPress={() => setActiveTab(tab)}>
            <Text style={[styles.filterTabText, activeTab === tab && styles.filterTabTextActive]}>{tab}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {filtered.map(alert => (
          <TouchableOpacity
            key={alert.id}
            style={[styles.alertCard, !alert.read && styles.alertCardUnread]}
            onPress={() => navigation.navigate('AlertDetail', {alert})}
            activeOpacity={0.75}>
            <View style={styles.alertLeft}>
              <Text style={styles.alertTypeIcon}>{alert.icon}</Text>
            </View>
            <View style={styles.alertBody}>
              <Text style={[styles.alertTitle, !alert.read && {color: Colors.onSurface}]}>
                {alert.title}
              </Text>
              <Text style={styles.alertMessage} numberOfLines={2}>{alert.message}</Text>
              <Text style={styles.alertTime}>{alert.time}</Text>
            </View>
            {!alert.read && <View style={styles.unreadDot} />}
          </TouchableOpacity>
        ))}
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
  backText: {color: Colors.primary, fontSize: 20},
  topTitle: {fontSize: 17, fontWeight: '600', color: Colors.onSurface},
  markAllRead: {color: Colors.primary, fontSize: 13},
  filterRow: {paddingHorizontal: 16, paddingVertical: 10},
  filterTab: {
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, marginRight: 8,
    borderWidth: 1, borderColor: Colors.outlineVariant,
  },
  filterTabActive: {backgroundColor: Colors.primaryContainer, borderColor: Colors.primaryContainer},
  filterTabText: {fontSize: 13, fontWeight: '500', color: Colors.onSurface},
  filterTabTextActive: {color: Colors.onPrimaryContainer},
  content: {padding: 16, gap: 12, paddingBottom: 40},
  alertCard: {
    flexDirection: 'row', alignItems: 'flex-start',
    backgroundColor: Colors.surfaceContainerLow,
    borderWidth: 1, borderColor: Colors.outlineVariant,
    borderRadius: 16, padding: 14, gap: 12,
  },
  alertCardUnread: {borderColor: Colors.primaryContainer, borderWidth: 1.5},
  alertLeft: {
    width: 42, height: 42, borderRadius: 21,
    backgroundColor: Colors.surfaceContainerHigh,
    alignItems: 'center', justifyContent: 'center',
  },
  alertTypeIcon: {fontSize: 20},
  alertBody: {flex: 1, gap: 3},
  alertTitle: {fontSize: 14, fontWeight: '600', color: Colors.onSurfaceVariant},
  alertMessage: {fontSize: 13, color: Colors.onSurfaceVariant, lineHeight: 18},
  alertTime: {fontSize: 11, color: Colors.outline, marginTop: 2},
  unreadDot: {
    width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.primary,
    marginTop: 4, flexShrink: 0,
  },
});
