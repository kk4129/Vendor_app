/**
 * CustomerSegmentCard Component
 * Displays customer segment breakdown
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../../styles/theme';
import type { CustomerSegments } from '../../types/dashboard';

interface CustomerSegmentCardProps {
  segments: CustomerSegments;
}

const SEGMENT_CONFIG = [
  { key: 'vip', label: 'VIP', icon: 'star', color: '#F59E0B' },
  { key: 'regular', label: 'Regular', icon: 'person', color: '#3B82F6' },
  { key: 'atRisk', label: 'At-Risk', icon: 'alert-circle', color: '#EF4444' },
  { key: 'new', label: 'New', icon: 'add-circle', color: '#10B981' },
] as const;

export function CustomerSegmentCard({ segments }: CustomerSegmentCardProps) {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>👥 Customers</Text>
      
      <View style={styles.grid}>
        {SEGMENT_CONFIG.map((config) => (
          <View key={config.key} style={styles.item}>
            <View style={[styles.iconContainer, { backgroundColor: config.color + '20' }]}>
              <Ionicons name={config.icon as any} size={16} color={config.color} />
            </View>
            <View style={styles.info}>
              <Text style={styles.value}>{segments[config.key]}</Text>
              <Text style={styles.label}>{config.label}</Text>
            </View>
          </View>
        ))}
      </View>
      
      <View style={styles.footer}>
        <Text style={styles.footerText}>Total: {segments.total} customers</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.black,
    marginBottom: spacing.md,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -spacing.xs,
  },
  item: {
    width: '50%',
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.xs,
    marginBottom: spacing.sm,
  },
  iconContainer: {
    width: 32,
    height: 32,
    borderRadius: borderRadius.sm,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.sm,
  },
  info: {
    flex: 1,
  },
  value: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.black,
  },
  label: {
    fontSize: 12,
    color: colors.blackLight,
  },
  footer: {
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.blackLighter,
  },
  footerText: {
    fontSize: 12,
    color: colors.blackLight,
    textAlign: 'center',
  },
});