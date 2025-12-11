/**
 * TopSellingItems Component
 * Displays ranked list of best-selling items with progress bars
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../../styles/theme';
import type { TopItem } from '../../types/dashboard';

interface TopSellingItemsProps {
  items: TopItem[];
  formatCurrency: (amount: number) => string;
}

const RANK_STYLES = {
  gold: { bg: '#FEF3C7', text: '#D97706' },
  silver: { bg: '#E5E7EB', text: '#6B7280' },
  bronze: { bg: '#FED7AA', text: '#EA580C' },
  default: { bg: colors.blueLight, text: colors.blue },
};

const PROGRESS_COLORS = ['#10B981', '#3B82F6', '#8B5CF6', '#F59E0B', '#06B6D4'];

export function TopSellingItems({ items, formatCurrency }: TopSellingItemsProps) {
  if (items.length === 0) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>🏆 Top Selling Items (Today)</Text>
        <View style={styles.empty}>
          <Ionicons name="restaurant-outline" size={32} color={colors.blackLighter} />
          <Text style={styles.emptyText}>No orders yet today</Text>
        </View>
      </View>
    );
  }

  const getRankStyle = (index: number) => {
    if (index === 0) return RANK_STYLES.gold;
    if (index === 1) return RANK_STYLES.silver;
    if (index === 2) return RANK_STYLES.bronze;
    return RANK_STYLES.default;
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>🏆 Top Selling Items (Today)</Text>
      <View style={styles.card}>
        {items.map((item, index) => {
          const rankStyle = getRankStyle(index);
          const progressColor = PROGRESS_COLORS[index] || PROGRESS_COLORS[4];
          
          return (
            <View 
              key={item.name} 
              style={[styles.item, index < items.length - 1 && styles.itemBorder]}
            >
              <View style={[styles.rank, { backgroundColor: rankStyle.bg }]}>
                <Text style={[styles.rankText, { color: rankStyle.text }]}>
                  {index + 1}
                </Text>
              </View>
              
              <View style={styles.content}>
                <View style={styles.header}>
                  <Text style={styles.name}>{item.name}</Text>
                  <Text style={styles.revenue}>{formatCurrency(item.revenue)}</Text>
                </View>
                
                <View style={styles.progressContainer}>
                  <View 
                    style={[
                      styles.progressBar, 
                      { width: `${item.percentage}%`, backgroundColor: progressColor }
                    ]} 
                  />
                </View>
                
                <Text style={styles.quantity}>{item.quantity} sold</Text>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.lg,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.black,
    marginBottom: spacing.md,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.md,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
    overflow: 'hidden',
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
  },
  itemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.blackLighter,
  },
  rank: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  rankText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  content: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  name: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.black,
    flex: 1,
  },
  revenue: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.black,
    marginLeft: spacing.sm,
  },
  progressContainer: {
    height: 6,
    backgroundColor: '#E5E7EB',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    borderRadius: 3,
  },
  quantity: {
    fontSize: 11,
    color: colors.blackLight,
    marginTop: 4,
  },
  empty: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.md,
    padding: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    marginTop: spacing.sm,
    fontSize: 14,
    color: colors.blackLight,
  },
});