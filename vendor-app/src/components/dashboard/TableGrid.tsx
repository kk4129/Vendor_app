/**
 * TableGrid Component
 * Visual grid display of table statuses
 */

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../../styles/theme';
import type { TableData, TableStats } from '../../types/dashboard';

interface TableGridProps {
  tables: TableData[];
  stats: TableStats;
  maxDisplay?: number;
  onViewAll?: () => void;
}

const STATUS_COLORS: Record<string, string> = {
  available: '#10B981',
  occupied: '#EF4444',
  cleaning: '#F59E0B',
  reserved: '#3B82F6',
  offline: '#6B7280',
};

const STATUS_ICONS: Record<string, string> = {
  available: 'checkmark',
  occupied: 'people',
  cleaning: 'sparkles',
  reserved: 'calendar',
  offline: 'close',
};

export function TableGrid({ tables, stats, maxDisplay = 8, onViewAll }: TableGridProps) {
  const displayTables = tables.slice(0, maxDisplay);
  const hasMore = tables.length > maxDisplay;
  const cleaningCount = tables.filter(t => t.status === 'cleaning').length;

  if (tables.length === 0) {
    return (
      <View style={styles.card}>
        <Text style={styles.title}>🪑 Table Status</Text>
        <View style={styles.empty}>
          <Ionicons name="grid-outline" size={32} color={colors.blackLighter} />
          <Text style={styles.emptyText}>No tables configured</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>🪑 Table Status</Text>
      
      <View style={styles.grid}>
        {displayTables.map((table) => {
          const color = STATUS_COLORS[table.status] || STATUS_COLORS.offline;
          const icon = STATUS_ICONS[table.status] || STATUS_ICONS.offline;
          
          return (
            <TouchableOpacity
              key={table.id}
              style={[styles.square, { backgroundColor: color + '20', borderColor: color }]}
              activeOpacity={0.7}
            >
              <Text style={[styles.number, { color }]}>
                {table.number || `T${table.id?.slice(-2)}`}
              </Text>
              <Ionicons name={icon as any} size={12} color={color} />
            </TouchableOpacity>
          );
        })}
      </View>
      
      <View style={styles.summary}>
        <View style={styles.statusItem}>
          <View style={[styles.dot, { backgroundColor: '#10B981' }]} />
          <Text style={styles.statusText}>{stats.availableTables} Available</Text>
        </View>
        <View style={styles.statusItem}>
          <View style={[styles.dot, { backgroundColor: '#EF4444' }]} />
          <Text style={styles.statusText}>{stats.occupiedTables} Occupied</Text>
        </View>
        {cleaningCount > 0 && (
          <View style={styles.statusItem}>
            <View style={[styles.dot, { backgroundColor: '#F59E0B' }]} />
            <Text style={styles.statusText}>{cleaningCount} Cleaning</Text>
          </View>
        )}
      </View>
      
      {hasMore && (
        <TouchableOpacity style={styles.viewAll} activeOpacity={0.7} onPress={onViewAll}>
          <Text style={styles.viewAllText}>View All {tables.length} Tables</Text>
          <Ionicons name="chevron-forward" size={16} color={colors.blue} />
        </TouchableOpacity>
      )}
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
    marginHorizontal: -4,
  },
  square: {
    width: '22%',
    aspectRatio: 1,
    margin: '1.5%',
    borderRadius: borderRadius.sm,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  number: {
    fontSize: 12,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl,
  },
  emptyText: {
    marginTop: spacing.sm,
    fontSize: 14,
    color: colors.blackLight,
  },
  summary: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.blackLighter,
    gap: spacing.md,
  },
  statusItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 12,
    color: colors.blackLight,
  },
  viewAll: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.blackLighter,
    gap: spacing.xs,
  },
  viewAllText: {
    fontSize: 14,
    color: colors.blue,
    fontWeight: '500',
  },
});