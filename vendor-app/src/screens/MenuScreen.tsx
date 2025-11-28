/**
 * Menu Management Screen
 * View and manage menu categories and items
 * Large, accessible design for all ages
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../styles/theme';
import { commonStyles } from '../styles/common';
import { menuAPI, restaurantAPI } from '../services/api';
import { MenuCategory, MenuItem } from '../types';

export default function MenuScreen({ navigation }: any) {
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [restaurantId, setRestaurantId] = useState<string | null>(null);

  useFocusEffect(
    React.useCallback(() => {
      loadMenuData();
    }, [])
  );

  const loadMenuData = async () => {
    try {
      setLoading(true);
      // Get restaurant
      const restaurantRes = await restaurantAPI.getMyRestaurants();
      if (restaurantRes.data && restaurantRes.data.length > 0) {
        const rest = restaurantRes.data[0];
        setRestaurantId(rest.id);

        // Load categories and items
        const [categoriesRes, itemsRes] = await Promise.all([
          menuAPI.getCategories(rest.id),
          menuAPI.getMenuItems(rest.id),
        ]);

        setCategories(categoriesRes.data || []);
        setItems(itemsRes.data || []);
      }
    } catch (error: any) {
      console.error('Menu load error:', error);
      Alert.alert('Error', 'Failed to load menu');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={[commonStyles.centered, { backgroundColor: colors.white }]}>
        <ActivityIndicator size="large" color={colors.blue} />
        <Text style={{ marginTop: spacing.md, color: colors.blackLight }}>
          Loading menu...
        </Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={commonStyles.container} edges={['top']}>
      {/* Header Actions */}
      <View style={styles.header}>
        <Text style={styles.title}>Menu Management</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => navigation.navigate('VoiceEntry')}
            activeOpacity={0.7}
          >
            <Ionicons name="mic" size={24} color={colors.blue} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => navigation.navigate('AddItem')}
            activeOpacity={0.7}
          >
            <Ionicons name="add-circle" size={24} color={colors.blue} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {/* Add Methods */}
        <View style={styles.addMethodsContainer}>
          <Text style={styles.sectionTitle}>Add Menu Items</Text>
          <View style={styles.addMethodsGrid}>
            <TouchableOpacity
              style={styles.addMethodCard}
              onPress={() => navigation.navigate('VoiceEntry')}
              activeOpacity={0.7}
            >
              <View style={[styles.addMethodIcon, { backgroundColor: '#8B5CF6' + '20' }]}>
                <Ionicons name="mic" size={32} color="#8B5CF6" />
              </View>
              <Text style={styles.addMethodTitle}>Voice Entry</Text>
              <Text style={styles.addMethodSubtitle}>Speak in Hindi/English</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.addMethodCard}
              onPress={() => navigation.navigate('AddItem')}
              activeOpacity={0.7}
            >
              <View style={[styles.addMethodIcon, { backgroundColor: colors.blue + '20' }]}>
                <Ionicons name="create-outline" size={32} color={colors.blue} />
              </View>
              <Text style={styles.addMethodTitle}>Manual Entry</Text>
              <Text style={styles.addMethodSubtitle}>Type details</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Categories */}
        {categories.length > 0 && (
          <View style={styles.categoriesContainer}>
            <Text style={styles.sectionTitle}>Categories</Text>
            {categories.map((category) => {
              const categoryItems = items.filter((item) => item.category_id === category.id);
              return (
                <TouchableOpacity
                  key={category.id}
                  style={styles.categoryCard}
                  onPress={() =>
                    navigation.navigate('Category', { categoryId: category.id })
                  }
                  activeOpacity={0.7}
                >
                  <View style={styles.categoryContent}>
                    <View style={styles.categoryLeft}>
                      <Text style={styles.categoryName}>{category.name}</Text>
                      <Text style={styles.categoryCount}>
                        {categoryItems.length} item{categoryItems.length !== 1 ? 's' : ''}
                      </Text>
                    </View>
                    <Ionicons
                      name="chevron-forward"
                      size={24}
                      color={colors.blackLight}
                    />
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* All Items */}
        {items.length > 0 && (
          <View style={styles.itemsContainer}>
            <Text style={styles.sectionTitle}>All Items ({items.length})</Text>
            {items.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={styles.itemCard}
                onPress={() =>
                  navigation.navigate('ItemDetail', { itemId: item.id })
                }
                activeOpacity={0.7}
              >
                <View style={styles.itemContent}>
                  <View style={styles.itemLeft}>
                    <View style={styles.itemHeader}>
                      <Text style={styles.itemName}>{item.name}</Text>
                      {item.type === 'veg' && (
                        <View style={styles.vegBadge}>
                          <Text style={styles.vegBadgeText}>🟢 Veg</Text>
                        </View>
                      )}
                      {item.type === 'non_veg' && (
                        <View style={styles.nonVegBadge}>
                          <Text style={styles.nonVegBadgeText}>🔴 Non-Veg</Text>
                        </View>
                      )}
                    </View>
                    {item.description && (
                      <Text style={styles.itemDescription} numberOfLines={2}>
                        {item.description}
                      </Text>
                    )}
                    <Text style={styles.itemPrice}>
                      ₹{item.base_price || item.variants?.[0]?.price || 0}
                    </Text>
                  </View>
                  <View style={styles.itemRight}>
                    {item.image_url ? (
                      <View style={styles.itemImagePlaceholder}>
                        <Ionicons name="image" size={24} color={colors.blackLight} />
                      </View>
                    ) : (
                      <View style={styles.itemImagePlaceholder}>
                        <Ionicons name="image-outline" size={24} color={colors.blackLight} />
                      </View>
                    )}
                    {!item.is_available && (
                      <View style={styles.unavailableBadge}>
                        <Text style={styles.unavailableText}>Out of Stock</Text>
                      </View>
                    )}
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Empty State */}
        {categories.length === 0 && items.length === 0 && (
          <View style={styles.emptyState}>
            <Ionicons name="restaurant-outline" size={64} color={colors.blackLight} />
            <Text style={styles.emptyStateTitle}>No menu items yet</Text>
            <Text style={styles.emptyStateSubtitle}>
              Add your first item using voice or manual entry
            </Text>
            <TouchableOpacity
              style={[commonStyles.button, { marginTop: spacing.lg }]}
              onPress={() => navigation.navigate('AddItem')}
            >
              <Text style={commonStyles.buttonText}>Add First Item</Text>
            </TouchableOpacity>
          </View>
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
  headerActions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  headerButton: {
    padding: spacing.sm,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xl,
  },
  addMethodsContainer: {
    marginBottom: spacing.xl,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.black,
    marginBottom: spacing.md,
  },
  addMethodsGrid: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  addMethodCard: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: borderRadius.md,
    padding: spacing.lg,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.blackLighter,
    minHeight: 140,
    justifyContent: 'center',
  },
  addMethodIcon: {
    width: 64,
    height: 64,
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  addMethodTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.black,
    marginBottom: 4,
  },
  addMethodSubtitle: {
    fontSize: 14,
    color: colors.blackLight,
    textAlign: 'center',
  },
  categoriesContainer: {
    marginBottom: spacing.xl,
  },
  categoryCard: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.blackLighter,
  },
  categoryContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  categoryLeft: {
    flex: 1,
  },
  categoryName: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.black,
    marginBottom: 4,
  },
  categoryCount: {
    fontSize: 14,
    color: colors.blackLight,
  },
  itemsContainer: {
    marginBottom: spacing.xl,
  },
  itemCard: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.blackLighter,
  },
  itemContent: {
    flexDirection: 'row',
  },
  itemLeft: {
    flex: 1,
    marginRight: spacing.md,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xs,
    flexWrap: 'wrap',
  },
  itemName: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.black,
  },
  vegBadge: {
    backgroundColor: '#10B981' + '20',
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: 4,
  },
  vegBadgeText: {
    fontSize: 12,
    color: '#10B981',
    fontWeight: '600',
  },
  nonVegBadge: {
    backgroundColor: '#EF4444' + '20',
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: 4,
  },
  nonVegBadgeText: {
    fontSize: 12,
    color: '#EF4444',
    fontWeight: '600',
  },
  itemDescription: {
    fontSize: 14,
    color: colors.blackLight,
    marginBottom: spacing.xs,
    lineHeight: 20,
  },
  itemPrice: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.blue,
    marginTop: spacing.xs,
  },
  itemRight: {
    alignItems: 'flex-end',
  },
  itemImagePlaceholder: {
    width: 80,
    height: 80,
    backgroundColor: colors.blackLighter + '20',
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  unavailableBadge: {
    backgroundColor: '#EF4444',
    paddingHorizontal: spacing.xs,
    paddingVertical: 4,
    borderRadius: 4,
  },
  unavailableText: {
    fontSize: 12,
    color: colors.white,
    fontWeight: '600',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
  },
  emptyStateTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.black,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  emptyStateSubtitle: {
    fontSize: 16,
    color: colors.blackLight,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
});

