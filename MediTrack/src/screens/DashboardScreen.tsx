import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  SafeAreaView,
} from 'react-native';
import {Colors} from '../theme/colors';

const STATUS_CONFIG = {
  Verified: {color: Colors.verified, bg: 'rgba(74,222,128,0.15)', icon: '✅'},
  Upcoming: {color: Colors.primary, bg: 'rgba(172,199,255,0.15)', icon: '⏳'},
  Uncertain: {color: Colors.uncertain, bg: 'rgba(251,191,36,0.15)', icon: '⚠️'},
  'Not Detected': {color: Colors.outline, bg: 'rgba(140,144,158,0.15)', icon: '👁️‍🗨️'},
} as const;

type StatusKey = keyof typeof STATUS_CONFIG;

const todaySchedule = [
  {time: '08:00', period: 'AM', name: 'Medicine A', box: 'Box 1', status: 'Verified' as StatusKey},
  {time: '01:00', period: 'PM', name: 'Medicine B', box: 'Box 2', status: 'Upcoming' as StatusKey},
  {time: '06:00', period: 'PM', name: 'Medicine C', box: 'Box 3', status: 'Uncertain' as StatusKey},
  {time: '10:00', period: 'PM', name: 'Medicine D', box: 'Box 4', status: 'Not Detected' as StatusKey},
];

interface DashboardScreenProps {
  navigation: any;
}

export default function DashboardScreen({navigation}: DashboardScreenProps) {
  const adherencePct = 75;
  const circumference = 2 * Math.PI * 40; // r=40
  const strokeDashoffset = circumference * (1 - adherencePct / 100);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.background} />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Good morning, Alex 👋</Text>
            <Text style={styles.dateText}>Thursday, 28 Aug 2026</Text>
          </View>
          <TouchableOpacity
            style={styles.bellButton}
            onPress={() => navigation.navigate('Alerts')}>
            <Text style={styles.bellIcon}>🔔</Text>
            <View style={styles.bellBadge} />
          </TouchableOpacity>
        </View>

        {/* Adherence Summary Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Today's Adherence</Text>
          <View style={styles.adherenceRow}>
            {/* Progress Ring via SVG-like View */}
            <View style={styles.ringContainer}>
              <View style={styles.ringOuter}>
                <View style={[styles.ringInner, {borderColor: Colors.accent}]} />
              </View>
              <View style={styles.ringCenter}>
                <Text style={styles.ringPct}>{adherencePct}%</Text>
              </View>
            </View>
            {/* Stat Chips */}
            <View style={styles.statChips}>
              <View style={styles.statChip}>
                <Text style={[styles.statLabel, {color: Colors.verified}]}>✅ Verified</Text>
                <Text style={styles.statValue}>3</Text>
              </View>
              <View style={styles.statChip}>
                <Text style={[styles.statLabel, {color: Colors.uncertain}]}>⚠️ Uncertain</Text>
                <Text style={styles.statValue}>1</Text>
              </View>
              <View style={styles.statChip}>
                <Text style={[styles.statLabel, {color: Colors.missed}]}>❌ Missed</Text>
                <Text style={[styles.statValue, {color: Colors.onSurfaceVariant}]}>0</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Next Medication Card */}
        <View style={[styles.card, styles.nextMedCard]}>
          <View style={styles.nextMedHeader}>
            <Text style={styles.nextMedTitle}>⏱️ Next Medication</Text>
            <View style={styles.countdownChip}>
              <Text style={styles.countdownText}>in 2h 15m</Text>
            </View>
          </View>
          <View style={styles.nextMedBody}>
            <View style={styles.pillIconBox}>
              <Text style={styles.pillIconText}>💊</Text>
            </View>
            <View>
              <Text style={styles.nextMedName}>Medicine B</Text>
              <Text style={styles.nextMedMeta}>🕐 01:00 PM  •  📦 Box 2</Text>
            </View>
          </View>
        </View>

        {/* Recent Alerts */}
        <View style={[styles.card, styles.alertCard]}>
          <Text style={[styles.cardTitle, {color: Colors.error}]}>⚠️ Recent Alerts</Text>
          <View style={styles.alertRow}>
            <View>
              <Text style={styles.alertRowTitle}>Missed Medication</Text>
              <Text style={styles.alertRowSub}>Medicine A • 09:00 AM</Text>
            </View>
            <TouchableOpacity onPress={() => navigation.navigate('Alerts')}>
              <Text style={styles.alertReview}>Review</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Today's Schedule */}
        <View style={styles.card}>
          <View style={styles.scheduleHeader}>
            <Text style={styles.cardTitle}>Today's Schedule</Text>
            <TouchableOpacity>
              <Text style={styles.seeAll}>See All</Text>
            </TouchableOpacity>
          </View>
          {todaySchedule.map((item, idx) => {
            const cfg = STATUS_CONFIG[item.status];
            return (
              <TouchableOpacity
                key={idx}
                style={[
                  styles.scheduleRow,
                  idx < todaySchedule.length - 1 && styles.scheduleRowBorder,
                ]}
                onPress={() => navigation.navigate('MedicationDetail', {item})}
                activeOpacity={0.7}>
                {item.status === 'Upcoming' && <View style={styles.upcomingAccent} />}
                <View style={styles.timeBlock}>
                  <Text style={styles.timeText}>{item.time}</Text>
                  <Text style={styles.timePeriod}>{item.period}</Text>
                </View>
                <View style={styles.scheduleInfo}>
                  <Text style={styles.scheduleName}>{item.name}</Text>
                  <Text style={styles.scheduleMeta}>📦 {item.box}</Text>
                </View>
                <View style={[styles.statusChip, {backgroundColor: cfg.bg, borderColor: cfg.color}]}>
                  <Text style={[styles.statusChipText, {color: cfg.color}]}>
                    {cfg.icon} {item.status}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: Colors.background},
  scrollContent: {padding: 20, paddingBottom: 100, gap: 16},
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 4,
  },
  greeting: {fontSize: 22, fontWeight: '700', color: Colors.onSurface, marginBottom: 2},
  dateText: {fontSize: 13, color: Colors.onSurfaceVariant},
  bellButton: {position: 'relative', padding: 8, backgroundColor: Colors.surfaceContainer, borderRadius: 20},
  bellIcon: {fontSize: 20},
  bellBadge: {
    position: 'absolute', top: 6, right: 6,
    width: 10, height: 10, borderRadius: 5,
    backgroundColor: Colors.error, borderWidth: 2, borderColor: Colors.surfaceContainer,
  },
  card: {
    backgroundColor: '#131929',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 16,
    padding: 16,
  },
  cardTitle: {fontSize: 18, fontWeight: '600', color: Colors.onSurface, marginBottom: 12},
  adherenceRow: {flexDirection: 'row', alignItems: 'center', gap: 16},
  ringContainer: {width: 100, height: 100, alignItems: 'center', justifyContent: 'center'},
  ringOuter: {
    width: 100, height: 100, borderRadius: 50,
    borderWidth: 8, borderColor: '#1E293B',
    alignItems: 'center', justifyContent: 'center',
  },
  ringInner: {
    position: 'absolute',
    width: 100, height: 100, borderRadius: 50,
    borderWidth: 8, borderColor: Colors.accent,
    borderTopColor: 'transparent', borderRightColor: 'transparent',
    transform: [{rotate: '-45deg'}],
  },
  ringCenter: {
    position: 'absolute',
    alignItems: 'center', justifyContent: 'center',
  },
  ringPct: {fontSize: 20, fontWeight: '700', color: Colors.primary},
  statChips: {flex: 1, gap: 8},
  statChip: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: 'rgba(30,41,59,0.3)', paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 8, borderWidth: 1, borderColor: Colors.cardBorder,
  },
  statLabel: {fontSize: 12, fontWeight: '500'},
  statValue: {fontSize: 18, fontWeight: '600', color: Colors.onSurface},
  nextMedCard: {backgroundColor: '#131929'},
  nextMedHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12},
  nextMedTitle: {fontSize: 16, fontWeight: '600', color: Colors.onSurface},
  countdownChip: {
    backgroundColor: 'rgba(172,199,255,0.2)', borderWidth: 1, borderColor: 'rgba(172,199,255,0.3)',
    borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4,
  },
  countdownText: {fontSize: 12, color: Colors.primary, fontWeight: '500'},
  nextMedBody: {flexDirection: 'row', alignItems: 'center', gap: 16},
  pillIconBox: {
    width: 56, height: 56, backgroundColor: Colors.surfaceContainer,
    borderRadius: 12, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: Colors.outlineVariant,
  },
  pillIconText: {fontSize: 28},
  nextMedName: {fontSize: 22, fontWeight: '700', color: Colors.onSurface, marginBottom: 4},
  nextMedMeta: {fontSize: 13, color: Colors.onSurfaceVariant},
  alertCard: {borderColor: 'rgba(255,180,171,0.3)', backgroundColor: 'rgba(147,0,10,0.1)'},
  alertRow: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: Colors.surface, padding: 12, borderRadius: 8,
    borderWidth: 1, borderColor: 'rgba(255,180,171,0.2)'},
  alertRowTitle: {fontSize: 13, fontWeight: '600', color: Colors.onSurface},
  alertRowSub: {fontSize: 11, color: Colors.onSurfaceVariant, marginTop: 2},
  alertReview: {fontSize: 12, color: Colors.primary, fontWeight: '500'},
  scheduleHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8},
  seeAll: {fontSize: 12, color: Colors.primary, backgroundColor: Colors.cardBorder,
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8,
    borderWidth: 1, borderColor: Colors.outlineVariant},
  scheduleRow: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 14,
    paddingHorizontal: 8, borderRadius: 8, position: 'relative', overflow: 'hidden',
  },
  scheduleRowBorder: {borderBottomWidth: 1, borderBottomColor: Colors.cardBorder},
  upcomingAccent: {
    position: 'absolute', left: 0, top: 0, bottom: 0,
    width: 3, backgroundColor: Colors.primary, borderRadius: 4,
  },
  timeBlock: {
    width: 56, alignItems: 'center', borderRightWidth: 1,
    borderRightColor: Colors.cardBorder, marginRight: 12,
  },
  timeText: {fontSize: 16, fontWeight: '600', color: Colors.onSurface},
  timePeriod: {fontSize: 11, color: Colors.onSurfaceVariant},
  scheduleInfo: {flex: 1},
  scheduleName: {fontSize: 15, fontWeight: '600', color: Colors.onSurface, marginBottom: 2},
  scheduleMeta: {fontSize: 11, color: Colors.onSurfaceVariant},
  statusChip: {
    borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4,
  },
  statusChipText: {fontSize: 11, fontWeight: '500'},
});
