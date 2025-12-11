/**
 * KPICard Component
 * Displays a single KPI metric with optional change badge and subtitle
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../../styles/theme';

interface KPICardProps {
  title: string;
  value: string;
  change?: number;
  subtitle?: string;
  icon: string;
  color: string;
}

export function KPICard({ title, value, change, subtitle, icon, color }: KPICardProps) {
  const showChange = change !== undefined && change !== 0;
  const isPositive = (change ?? 0) >= 0;

  return (
    <View style={[styles.card, { borderLeftColor: color }]}>
      <View style={styles.header}>
        <View style={[styles.iconContainer, { backgroundColor: color + '20' }]}>
          <Ionicons name={icon as any} size={20} color={color} />
        </View>
        {showChange && (
          <View style={[
            styles.changeBadge,
            { backgroundColor: isPositive ? '#10B98120' : '#EF444420' }
          ]}>
            <Ionicons
              name={isPositive ? 'arrow-up' : 'arrow-down'}
              size={10}
              color={isPositive ? '#10B981' : '#EF4444'}
            />
            <Text style={[
              styles.changeText,
              { color: isPositive ? '#10B981' : '#EF4444' }
            ]}>
              {Math.abs(change!).toFixed(1)}%
            </Text>
          </View>
        )}
      </View>
      <Text style={styles.value}>{value}</Text>
      <Text style={styles.title}>{title}</Text>
      {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    borderLeftWidth: 4,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  changeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 2,
    paddingHorizontal: spacing.xs,
    borderRadius: borderRadius.sm,
  },
  changeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  value: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.black,
    marginBottom: 4,
  },
  title: {
    fontSize: 13,
    color: colors.blackLight,
  },
  subtitle: {
    fontSize: 11,
    color: colors.blackLighter,
    marginTop: 2,
  },
});