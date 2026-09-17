import React from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  SafeAreaView, StatusBar,
} from 'react-native';
import {Colors} from '../theme/colors';

interface AlertDetailScreenProps {
  navigation: any;
  route: any;
}

export default function AlertDetailScreen({navigation, route}: AlertDetailScreenProps) {
  const alert = route?.params?.alert || {
    icon: '🔴', type: 'Missed', title: 'Missed Medication',
    message: 'Medicine A was scheduled for 8:00 PM. No sufficiently verified medication event was detected.',
    time: 'Today, 8:05 PM',
  };

  const bgColor = alert.type === 'Missed' ? 'rgba(248,113,113,0.08)'
    : alert.type === 'Uncertain' ? 'rgba(251,191,36,0.08)'
    : 'rgba(255,180,171,0.08)';
  const borderColor = alert.type === 'Missed' ? Colors.missed
    : alert.type === 'Uncertain' ? Colors.uncertain
    : Colors.error;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.background} />

      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.topTitle}>Alert Detail</Text>
        <View style={{width: 60}} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        {/* Alert Banner */}
        <View style={[styles.alertBanner, {backgroundColor: bgColor, borderColor}]}>
          <Text style={styles.alertBannerIcon}>{alert.icon}</Text>
          <Text style={[styles.alertBannerType, {color: borderColor}]}>{alert.title}</Text>
          <Text style={styles.alertBannerTime}>{alert.time}</Text>
        </View>

        {/* Detail Section */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Detail</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Medicine</Text>
            <Text style={styles.infoVal}>Medicine A</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Scheduled Time</Text>
            <Text style={styles.infoVal}>8:00 PM</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Compartment</Text>
            <Text style={styles.infoVal}>Box 2</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Status</Text>
            <Text style={[styles.infoVal, {color: Colors.missed}]}>❌ Not Detected</Text>
          </View>
        </View>

        {/* System Message */}
        <View style={styles.messageCard}>
          <Text style={styles.messageText}>{alert.message}</Text>
        </View>

        {/* Action */}
        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={() => navigation.navigate('History')}
          activeOpacity={0.85}>
          <Text style={styles.primaryBtnText}>View Medication History</Text>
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
  backText: {color: Colors.primary, fontSize: 15},
  topTitle: {fontSize: 17, fontWeight: '600', color: Colors.onSurface},
  content: {padding: 20, gap: 16, paddingBottom: 60},
  alertBanner: {
    borderWidth: 1, borderRadius: 16, padding: 20, alignItems: 'center', gap: 8,
  },
  alertBannerIcon: {fontSize: 48},
  alertBannerType: {fontSize: 20, fontWeight: '700'},
  alertBannerTime: {fontSize: 12, color: Colors.onSurfaceVariant},
  card: {backgroundColor: '#131929', borderWidth: 1, borderColor: Colors.cardBorder, borderRadius: 16, padding: 16},
  cardTitle: {fontSize: 16, fontWeight: '600', color: Colors.onSurface, marginBottom: 12},
  infoRow: {flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10},
  infoKey: {fontSize: 13, color: Colors.onSurfaceVariant},
  infoVal: {fontSize: 14, fontWeight: '500', color: Colors.onSurface},
  divider: {height: 1, backgroundColor: Colors.cardBorder},
  messageCard: {
    backgroundColor: Colors.surfaceContainerLow, borderRadius: 12,
    padding: 16, borderWidth: 1, borderColor: Colors.outlineVariant,
  },
  messageText: {fontSize: 14, color: Colors.onSurface, lineHeight: 21},
  primaryBtn: {
    backgroundColor: Colors.accent, borderRadius: 12, paddingVertical: 16, alignItems: 'center',
    shadowColor: Colors.accent, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4,
  },
  primaryBtnText: {color: '#fff', fontSize: 16, fontWeight: '600'},
});
