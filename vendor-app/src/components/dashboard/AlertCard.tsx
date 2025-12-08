/**
 * AlertCard Component
 * Displays a single alert with severity indicator
 */

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../../styles/theme';
import type { Alert } from '../../types/dashboard';

interface AlertCardProps {
  alert: Alert;
  onPress?: () => void;
}

const ALERT_COLORS = {
  danger: '#EF4444',
  warning: '#F59E0B',
  info: '#3B82F6',
};

export function AlertCard({ alert, onPress }: AlertCardProps) {
  const color = ALERT_COLORS[alert.type];

  return (
    <TouchableOpacity 
      style={[styles.card, { borderLeftColor: color }]} 
      activeOpacity={0.7}
      onPress={onPress}
    >
      <Ionicons name={alert.icon as any} size={20} color={color} />
      <View style={styles.content}>
        <Text style={styles.title}>{alert.title}</Text>
        <Text style={styles.description}>{alert.description}</Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={colors.blackLight} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderLeftWidth: 4,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  content: {
    flex: 1,
    marginLeft: spacing.md,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.black,
  },
  description: {
    fontSize: 12,
    color: colors.blackLight,
    marginTop: 2,
  },
});