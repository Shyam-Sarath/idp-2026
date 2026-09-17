import React, {useState} from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  SafeAreaView, StatusBar,
} from 'react-native';
import {Colors} from '../theme/colors';

const WEEK_DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const BAR_DATA = [
  {taken: 100, missed: 0},
  {taken: 66, missed: 33},
  {taken: 100, missed: 0},
  {taken: 33, missed: 33},
  {taken: 100, missed: 0},
  {taken: 100, missed: 0},
  {taken: 66, missed: 0},
];

const STATS = [
  {label: 'Scheduled', value: '21', icon: '📅', color: Colors.onSurface},
  {label: 'Verified', value: '17', icon: '✅', color: Colors.primary},
  {label: 'Uncertain', value: '2', icon: '❓', color: Colors.outline},
  {label: 'Missed', value: '2', icon: '❌', color: Colors.error},
  {label: 'Delayed', value: '1', icon: '⏰', color: Colors.tertiary},
  {label: 'Anomalies', value: '3', icon: '⚠️', color: Colors.secondary},
];

const ANOMALY_EVENTS = [
  {name: 'Atorvastatin 20mg', scheduled: '08:00 PM', detected: '02:00 AM'},
];

interface ReportsScreenProps {}

export default function ReportsScreen({}: ReportsScreenProps) {
  const [weekLabel] = useState('Aug 18 – Aug 24');

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.background} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Weekly Report</Text>
          <View style={styles.weekSelector}>
            <TouchableOpacity><Text style={styles.chevron}>‹</Text></TouchableOpacity>
            <Text style={styles.weekLabel}>{weekLabel}</Text>
            <TouchableOpacity><Text style={styles.chevron}>›</Text></TouchableOpacity>
          </View>
        </View>

        {/* Adherence Score Card */}
        <View style={[styles.card, styles.adherenceCard]}>
          <Text style={styles.cardTitle}>Adherence Score</Text>
          <View style={styles.adherenceRing}>
            <View style={styles.ringOuter}>
              <View style={styles.ringArcBlue} />
              <View style={styles.ringCenter}>
                <Text style={styles.ringPct}>81%</Text>
                <Text style={styles.ringLabel}>Good</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Stats Grid */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Metrics Summary</Text>
          <View style={styles.statsGrid}>
            {STATS.map((stat, i) => (
              <View key={i} style={styles.statCell}>
                <Text style={styles.statIcon}>{stat.icon} <Text style={styles.statCellLabel}>{stat.label}</Text></Text>
                <Text style={[styles.statCellValue, {color: stat.color}]}>{stat.value}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Weekly Trend Chart */}
        <View style={styles.card}>
          <View style={styles.chartHeader}>
            <Text style={styles.cardTitle}>Weekly Trend</Text>
            <View style={styles.chartLegend}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, {backgroundColor: Colors.accent}]} />
                <Text style={styles.legendText}>Taken</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, {backgroundColor: Colors.error}]} />
                <Text style={styles.legendText}>Missed</Text>
              </View>
            </View>
          </View>
          <View style={styles.barChart}>
            {BAR_DATA.map((bar, i) => (
              <View key={i} style={styles.barCol}>
                <View style={styles.barWrapper}>
                  {bar.missed > 0 && (
                    <View style={[styles.barFill, {height: `${bar.missed}%` as any, backgroundColor: Colors.error}]} />
                  )}
                  <View style={[styles.barFill, {height: `${bar.taken}%` as any, backgroundColor: Colors.accent}]} />
                </View>
                <Text style={styles.barDay}>{WEEK_DAYS[i]}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Anomaly Section */}
        <View style={styles.card}>
          <Text style={[styles.cardTitle, {flexDirection: 'row'}]}>
            ⚠️ Unusual Events This Week
          </Text>
          {ANOMALY_EVENTS.length === 0 ? (
            <Text style={styles.noAnomalies}>No anomalies detected this week. ✅</Text>
          ) : (
            ANOMALY_EVENTS.map((ev, i) => (
              <View key={i} style={styles.anomalyCard}>
                <Text style={styles.anomalyMed}>{ev.name}</Text>
                <View style={styles.anomalyTimes}>
                  <Text style={styles.anomalyTimeLabel}>Scheduled: <Text style={styles.anomalyTimeVal}>{ev.scheduled}</Text></Text>
                  <Text style={styles.anomalyTimeLabel}>Detected:  <Text style={[styles.anomalyTimeVal, {color: Colors.error}]}>{ev.detected}</Text></Text>
                </View>
                <Text style={styles.anomalyNote}>
                  This event was identified as unusual compared with the historical medication pattern.
                </Text>
              </View>
            ))
          )}
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: Colors.background},
  content: {padding: 20, paddingBottom: 100, gap: 16},
  header: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  title: {fontSize: 26, fontWeight: '700', color: Colors.onSurface},
  weekSelector: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: Colors.surfaceContainerHigh, borderRadius: 8,
    paddingHorizontal: 8, paddingVertical: 6,
    borderWidth: 1, borderColor: Colors.outlineVariant,
  },
  chevron: {fontSize: 18, color: Colors.onSurfaceVariant, fontWeight: '600'},
  weekLabel: {fontSize: 12, color: Colors.onSurface, fontWeight: '500'},
  card: {backgroundColor: '#131929', borderWidth: 1, borderColor: Colors.cardBorder, borderRadius: 16, padding: 16},
  cardTitle: {fontSize: 17, fontWeight: '600', color: Colors.onSurface, marginBottom: 16},
  adherenceCard: {alignItems: 'center'},
  adherenceRing: {alignItems: 'center'},
  ringOuter: {
    width: 140, height: 140, borderRadius: 70, borderWidth: 10,
    borderColor: Colors.cardBorder, alignItems: 'center', justifyContent: 'center',
    position: 'relative',
  },
  ringArcBlue: {
    position: 'absolute', width: 140, height: 140, borderRadius: 70,
    borderWidth: 10, borderColor: Colors.accent,
    borderBottomColor: 'transparent', borderRightColor: 'transparent',
    transform: [{rotate: '-45deg'}],
  },
  ringCenter: {alignItems: 'center'},
  ringPct: {fontSize: 26, fontWeight: '700', color: Colors.primary},
  ringLabel: {fontSize: 12, color: Colors.onSurfaceVariant},
  statsGrid: {flexDirection: 'row', flexWrap: 'wrap', gap: 10},
  statCell: {
    flex: 1, minWidth: '44%', backgroundColor: Colors.surface,
    borderWidth: 1, borderColor: Colors.outlineVariant,
    borderRadius: 10, padding: 14, gap: 8,
    justifyContent: 'space-between', height: 80,
  },
  statIcon: {fontSize: 12, color: Colors.onSurfaceVariant},
  statCellLabel: {fontSize: 12, fontWeight: '500', color: Colors.onSurfaceVariant},
  statCellValue: {fontSize: 22, fontWeight: '700'},
  chartHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16},
  chartLegend: {flexDirection: 'row', gap: 12},
  legendItem: {flexDirection: 'row', alignItems: 'center', gap: 6},
  legendDot: {width: 10, height: 10, borderRadius: 5},
  legendText: {fontSize: 11, color: Colors.onSurface},
  barChart: {
    flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between',
    height: 120, paddingTop: 20, borderBottomWidth: 1, borderBottomColor: Colors.outlineVariant,
    paddingBottom: 8,
  },
  barCol: {flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 6, height: '100%'},
  barWrapper: {
    width: 10, borderRadius: 999, backgroundColor: Colors.cardBorder,
    height: '100%', flexDirection: 'column', justifyContent: 'flex-end', overflow: 'hidden',
  },
  barFill: {width: '100%', borderRadius: 999},
  barDay: {fontSize: 11, color: Colors.onSurfaceVariant},
  noAnomalies: {fontSize: 14, color: Colors.onSurfaceVariant},
  anomalyCard: {
    backgroundColor: 'rgba(255,180,171,0.05)', borderWidth: 1,
    borderColor: 'rgba(255,180,171,0.2)', borderRadius: 12, padding: 14, gap: 6,
  },
  anomalyMed: {fontSize: 15, fontWeight: '600', color: Colors.onSurface},
  anomalyTimes: {gap: 2},
  anomalyTimeLabel: {fontSize: 12, color: Colors.onSurfaceVariant},
  anomalyTimeVal: {color: Colors.onSurface, fontWeight: '500'},
  anomalyNote: {fontSize: 12, color: Colors.onSurfaceVariant, lineHeight: 18, marginTop: 4},
});
