/**
 * Inventory Management Screen
 * Track stock levels, expiry dates, and wastage
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../styles/theme';
import { commonStyles } from '../styles/common';

interface InventoryItem {
  id: string;
  name: string;
  category: string;
  current_stock: number;
  unit: string;
  reorder_level: number;
  expiry_date?: string;
  days_until_expiry?: number;
}

export default function InventoryScreen({ navigation }: any) {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [filter, setFilter] = useState<'all' | 'low_stock' | 'expiring'>('all');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadInventory();
  }, [filter]);

  const loadInventory = async () => {
    // TODO: Replace with actual API call
    // For now, using mock data
    const mockItems: InventoryItem[] = [
      {
        id: '1',
        name: 'Tomatoes',
        category: 'Vegetables',
        current_stock: 2,
        unit: 'kg',
        reorder_level: 5,
        expiry_date: '2024-11-20',
        days_until_expiry: 2,
      },
      {
        id: '2',
        name: 'Paneer',
        category: 'Dairy',
        current_stock: 3,
        unit: 'kg',
        reorder_level: 2,
        expiry_date: '2024-11-19',
        days_until_expiry: 1,
      },
      {
        id: '3',
        name: 'Chicken',
        category: 'Meat',
        current_stock: 8,
        unit: 'kg',
        reorder_level: 5,
      },
    ];

    let filtered = mockItems;
    if (filter === 'low_stock') {
      filtered = mockItems.filter((item) => item.current_stock < item.reorder_level);
    } else if (filter === 'expiring') {
      filtered = mockItems.filter(
        (item) => item.days_until_expiry !== undefined && item.days_until_expiry <= 3
      );
    }

    setItems(filtered);
    setRefreshing(false);
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadInventory();
  };

  const getStockStatus = (item: InventoryItem) => {
    if (item.current_stock < item.reorder_level) {
      return { color: '#EF4444', text: 'Low Stock', icon: 'warning' };
    }
    if (item.days_until_expiry !== undefined && item.days_until_expiry <= 3) {
      return { color: '#F59E0B', text: 'Expiring Soon', icon: 'time' };
    }
    return { color: '#10B981', text: 'In Stock', icon: 'checkmark-circle' };
  };

  return (
    <SafeAreaView style={commonStyles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Inventory</Text>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => navigation.navigate('AddItem')}
        >
          <Ionicons name="add-circle" size={28} color={colors.blue} />
        </TouchableOpacity>
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterContainer}>
        {(['all', 'low_stock', 'expiring'] as const).map((f) => (
          <TouchableOpacity
            key={f}
            style={[styles.filterButton, filter === f && styles.filterButtonActive]}
            onPress={() => setFilter(f)}
          >
            <Text
              style={[
                styles.filterText,
                filter === f && styles.filterTextActive,
              ]}
            >
              {f === 'low_stock'
                ? 'Low Stock'
                : f === 'expiring'
                ? 'Expiring'
                : 'All'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Alerts Summary */}
      {(filter === 'all' || filter === 'low_stock') && (
        <View style={styles.alertsContainer}>
          <View style={styles.alertSummary}>
            <Ionicons name="warning" size={20} color="#EF4444" />
            <Text style={styles.alertSummaryText}>
              {items.filter((i) => i.current_stock < i.reorder_level).length} items low on
              stock
            </Text>
          </View>
          {(filter === 'all' || filter === 'expiring') && (
            <View style={[styles.alertSummary, { backgroundColor: '#FEF3C7' }]}>
              <Ionicons name="time" size={20} color="#F59E0B" />
              <Text style={[styles.alertSummaryText, { color: '#92400E' }]}>
                {items.filter((i) => i.days_until_expiry && i.days_until_expiry <= 3).length}{' '}
                items expiring soon
              </Text>
            </View>
          )}
        </View>
      )}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {items.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="cube-outline" size={64} color={colors.blackLight} />
            <Text style={styles.emptyStateText}>No items found</Text>
          </View>
        ) : (
          items.map((item) => {
            const status = getStockStatus(item);
            return (
              <TouchableOpacity
                key={item.id}
                style={styles.itemCard}
                onPress={() => navigation.navigate('ItemDetail', { itemId: item.id })}
                activeOpacity={0.7}
              >
                <View style={styles.itemHeader}>
                  <View style={styles.itemLeft}>
                    <Text style={styles.itemName}>{item.name}</Text>
                    <Text style={styles.itemCategory}>{item.category}</Text>
                  </View>
                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: status.color + '20' },
                    ]}
                  >
                    <Ionicons name={status.icon as any} size={16} color={status.color} />
                    <Text style={[styles.statusText, { color: status.color }]}>
                      {status.text}
                    </Text>
                  </View>
                </View>

                <View style={styles.itemDetails}>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Current Stock:</Text>
                    <Text style={styles.detailValue}>
                      {item.current_stock} {item.unit}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Reorder Level:</Text>
                    <Text style={styles.detailValue}>
                      {item.reorder_level} {item.unit}
                    </Text>
                  </View>
                  {item.expiry_date && (
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Expiry Date:</Text>
                      <Text
                        style={[
                          styles.detailValue,
                          item.days_until_expiry && item.days_until_expiry <= 3
                            ? { color: '#F59E0B', fontWeight: '600' }
                            : {},
                        ]}
                      >
                        {new Date(item.expiry_date).toLocaleDateString('en-IN')}
                        {item.days_until_expiry !== undefined && (
                          <Text> ({item.days_until_expiry} days left)</Text>
                        )}
                      </Text>
                    </View>
                  )}
                </View>

                {/* AI Suggestion */}
                {item.current_stock < item.reorder_level && (
                  <View style={styles.aiSuggestion}>
                    <Ionicons name="sparkles" size={16} color={colors.blue} />
                    <Text style={styles.aiSuggestionText}>
                      💡 Reorder {item.reorder_level - item.current_stock} {item.unit} to
                      maintain stock
                    </Text>
                  </View>
                )}
                {item.days_until_expiry !== undefined && item.days_until_expiry <= 3 && (
                  <View style={styles.aiSuggestion}>
                    <Ionicons name="sparkles" size={16} color={colors.blue} />
                    <Text style={styles.aiSuggestionText}>
                      💡 Create offer to use {item.name} before expiry
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.blackLighter,
    backgroundColor: colors.white,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.black,
  },
  addButton: {
    padding: spacing.sm,
  },
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.blackLighter,
    gap: spacing.sm,
  },
  filterButton: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.round,
    borderWidth: 1,
    borderColor: colors.blackLighter,
    alignItems: 'center',
  },
  filterButtonActive: {
    backgroundColor: colors.blue,
    borderColor: colors.blue,
  },
  filterText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.black,
  },
  filterTextActive: {
    color: colors.white,
  },
  alertsContainer: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  alertSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    gap: spacing.sm,
  },
  alertSummaryText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#991B1B',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
  },
  itemCard: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.blackLighter,
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  itemLeft: {
    flex: 1,
  },
  itemName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.black,
    marginBottom: 4,
  },
  itemCategory: {
    fontSize: 14,
    color: colors.blackLight,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.sm,
    gap: spacing.xs,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  itemDetails: {
    marginTop: spacing.sm,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  detailLabel: {
    fontSize: 14,
    color: colors.blackLight,
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.black,
  },
  aiSuggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.blueLight,
    padding: spacing.sm,
    borderRadius: borderRadius.sm,
    marginTop: spacing.sm,
    gap: spacing.xs,
  },
  aiSuggestionText: {
    fontSize: 14,
    color: colors.black,
    flex: 1,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
  },
  emptyStateText: {
    fontSize: 18,
    color: colors.blackLight,
    marginTop: spacing.md,
  },
});

