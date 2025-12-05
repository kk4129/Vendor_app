/**
 * AlertsSection Component
 * Displays alerts with severity summary header
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, spacing } from '../../styles/theme';
import { AlertCard } from './AlertCard';
import type { Alert } from '../../types/dashboard';

interface AlertsSectionProps {
  alerts: Alert[];
}

export function AlertsSection({ alerts }: AlertsSectionProps) {
  const criticalCount = alerts.filter(a => a.type === 'danger').length;
  const warningCount = alerts.filter(a => a.type === 'warning').length;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>🔔 Alerts</Text>
        <View style={styles.summary}>
          {criticalCount > 0 && (
            <View style={styles.badge}>
              <View style={[styles.dot, { backgroundColor: '#EF4444' }]} />
              <Text style={styles.badgeText}>{criticalCount} Critical</Text>
            </View>
          )}
          {warningCount > 0 && (
            <View style={styles.badge}>
              <View style={[styles.dot, { backgroundColor: '#F59E0B' }]} />
              <Text style={styles.badgeText}>{warningCount} Warning</Text>
            </View>
          )}
        </View>
      </View>
      {alerts.map((alert) => (
        <AlertCard key={alert.id} alert={alert} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.black,
  },
  summary: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  badgeText: {
    fontSize: 12,
    color: colors.blackLight,
    fontWeight: '500',
  },
});