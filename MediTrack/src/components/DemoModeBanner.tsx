import React from 'react';
import {View, Text, StyleSheet} from 'react-native';
import {Colors} from '../theme/colors';

interface DemoModeBannerProps {
  compact?: boolean;
}

export default function DemoModeBanner({compact = false}: DemoModeBannerProps) {
  return (
    <View style={[styles.banner, compact && styles.bannerCompact]}>
      <Text style={styles.badge}>DEMO/MOCK MODE</Text>
      {!compact && (
        <Text style={styles.text}>
          Simulated data only — separate from real Supabase records
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    backgroundColor: 'rgba(251, 191, 36, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.45)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  bannerCompact: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  badge: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.uncertain,
    letterSpacing: 0.6,
  },
  text: {
    fontSize: 12,
    color: Colors.onSurface,
    flexShrink: 1,
  },
});
