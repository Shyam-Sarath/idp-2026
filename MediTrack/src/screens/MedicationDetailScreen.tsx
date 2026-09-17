import React from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  SafeAreaView, StatusBar,
} from 'react-native';
import {Colors} from '../theme/colors';

interface MedicationDetailScreenProps {
  navigation: any;
  route: any;
}

const STATUS_CONFIGS = {
  Verified: {
    color: Colors.verified, bg: 'rgba(74,222,128,0.1)',
    border: Colors.verified, icon: '✅',
    desc: 'Evidence indicates the expected medication action occurred.',
  },
  Uncertain: {
    color: Colors.uncertain, bg: 'rgba(251,191,36,0.1)',
    border: Colors.uncertain, icon: '⚠️',
    desc: 'Evidence is conflicting or insufficient.',
  },
  'Not Detected': {
    color: Colors.missed, bg: 'rgba(248,113,113,0.1)',
    border: Colors.missed, icon: '❌',
    desc: 'The expected medication-taking action was not detected.',
  },
  Upcoming: {
    color: Colors.primary, bg: 'rgba(172,199,255,0.1)',
    border: Colors.primary, icon: '⏳',
    desc: 'This medication is scheduled for later today.',
  },
  Missed: {
    color: Colors.missed, bg: 'rgba(248,113,113,0.1)',
    border: Colors.missed, icon: '❌',
    desc: 'The expected medication-taking action was not detected.',
  },
} as const;

type StatusKey = keyof typeof STATUS_CONFIGS;

export default function MedicationDetailScreen({navigation, route}: MedicationDetailScreenProps) {
  const item = route?.params?.item || {
    name: 'Medicine A', time: '08:00 AM', box: 'Box 1',
    status: 'Verified', anomaly: false,
  };

  const statusKey: StatusKey = (item.status in STATUS_CONFIGS ? item.status : 'Verified') as StatusKey;
  const cfg = STATUS_CONFIGS[statusKey];
  const isAnomaly = item.anomaly === true;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.background} />

      {/* Header */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.topTitle}>{item.name || 'Medication'}</Text>
        <View style={{width: 60}} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        {/* Status Banner */}
        <View style={[styles.statusBanner, {backgroundColor: cfg.bg, borderColor: cfg.border}]}>
          <Text style={styles.statusBannerIcon}>{cfg.icon}</Text>
          <View style={styles.statusBannerText}>
            <Text style={[styles.statusLabel, {color: cfg.color}]}>{statusKey}</Text>
            <Text style={styles.statusDesc}>{cfg.desc}</Text>
          </View>
        </View>

        {/* Schedule Info Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Schedule Info</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Scheduled Time</Text>
            <Text style={styles.infoVal}>{item.time || '08:00 AM'}</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Frequency</Text>
            <Text style={styles.infoVal}>Daily</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Compartment</Text>
            <Text style={styles.infoVal}>{item.box || 'Box 1'}</Text>
          </View>
        </View>

        {/* Event Info Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Event Info</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Detected At</Text>
            <Text style={styles.infoVal}>08:04 AM</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Anomaly</Text>
            <Text style={[styles.infoVal, {color: isAnomaly ? Colors.uncertain : Colors.verified}]}>
              {isAnomaly ? '⚠️ Yes' : '✅ No'}
            </Text>
          </View>
        </View>

        {/* Anomaly Card */}
        {isAnomaly && (
          <View style={[styles.card, styles.anomalyCard]}>
            <Text style={[styles.cardTitle, {color: Colors.uncertain}]}>⚠️ Unusual Timing Detected</Text>
            <Text style={styles.anomalyText}>
              This event was identified as unusual compared with your historical medication pattern.
            </Text>
            <View style={styles.anomalyTimes}>
              <Text style={styles.anomalyTimeLine}>Scheduled: <Text style={styles.anomalyTimeVal}>08:00 PM</Text></Text>
              <Text style={styles.anomalyTimeLine}>Detected: <Text style={[styles.anomalyTimeVal, {color: Colors.error}]}>02:00 AM</Text></Text>
            </View>
          </View>
        )}

        {/* Action Buttons */}
        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.outlineBtn}
            onPress={() => navigation.navigate('History')}>
            <Text style={styles.outlineBtnText}>View Full History</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => navigation.navigate('AddMedication')}>
            <Text style={styles.primaryBtnText}>Edit Medication</Text>
          </TouchableOpacity>
        </View>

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
  topTitle: {fontSize: 17, fontWeight: '600', color: Colors.onSurface, flex: 1, textAlign: 'center'},
  content: {padding: 20, paddingBottom: 100, gap: 16},
  statusBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 16,
    borderWidth: 1, borderRadius: 16, padding: 16,
  },
  statusBannerIcon: {fontSize: 40},
  statusBannerText: {flex: 1, gap: 4},
  statusLabel: {fontSize: 20, fontWeight: '700'},
  statusDesc: {fontSize: 13, color: Colors.onSurfaceVariant, lineHeight: 18},
  card: {backgroundColor: '#131929', borderWidth: 1, borderColor: Colors.cardBorder, borderRadius: 16, padding: 16},
  cardTitle: {fontSize: 16, fontWeight: '600', color: Colors.onSurface, marginBottom: 12},
  infoRow: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8},
  infoKey: {fontSize: 13, color: Colors.onSurfaceVariant},
  infoVal: {fontSize: 14, fontWeight: '500', color: Colors.onSurface},
  divider: {height: 1, backgroundColor: Colors.cardBorder},
  anomalyCard: {borderColor: 'rgba(251,191,36,0.3)', backgroundColor: 'rgba(251,191,36,0.05)'},
  anomalyText: {fontSize: 13, color: Colors.onSurfaceVariant, lineHeight: 18, marginBottom: 10},
  anomalyTimes: {gap: 4},
  anomalyTimeLine: {fontSize: 13, color: Colors.onSurfaceVariant},
  anomalyTimeVal: {color: Colors.onSurface, fontWeight: '500'},
  actions: {gap: 12},
  outlineBtn: {
    borderWidth: 1, borderColor: Colors.cardBorder, borderRadius: 12,
    paddingVertical: 14, alignItems: 'center',
  },
  outlineBtnText: {fontSize: 15, fontWeight: '500', color: Colors.onSurface},
  primaryBtn: {
    backgroundColor: Colors.accent, borderRadius: 12, paddingVertical: 14, alignItems: 'center',
    shadowColor: Colors.accent, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4,
  },
  primaryBtnText: {fontSize: 15, fontWeight: '600', color: '#fff'},
});
