/**
 * Menu Category Screen
 * Displays all menu items within a specific category
 * With Edit and Delete functionality
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../styles/theme';
import { commonStyles } from '../styles/common';
import { menuAPI, restaurantAPI } from '../services/api';
import { MenuItem, MenuCategory } from '../types';

type ToastType = 'success' | 'error' | 'warning';

export default function MenuCategoryScreen({ route, navigation }: any) {
  const { categoryId } = route.params || {};

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [category, setCategory] = useState<MenuCategory | null>(null);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [restaurantId, setRestaurantId] = useState<string | null>(null);

  // Toast state
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState<ToastType>('success');
  const [toastAnim] = useState(new Animated.Value(-100));

  // Reload data when screen comes into focus (after editing)
  useFocusEffect(
    React.useCallback(() => {
      loadCategoryData();
    }, [categoryId])
  );

  const loadCategoryData = async () => {
    try {
      setLoading(true);

      // Get restaurant first
      const restaurantRes = await restaurantAPI.getMyRestaurants();
      if (restaurantRes.data && restaurantRes.data.length > 0) {
        const rest = restaurantRes.data[0];
        setRestaurantId(rest.id);

        // Load category details and all menu items
        const [categoriesRes, itemsRes] = await Promise.all([
          menuAPI.getCategories(rest.id),
          menuAPI.getMenuItems(rest.id),
        ]);

        // Find the current category
        const currentCategory = (categoriesRes.data || []).find(
          (cat: MenuCategory) => cat.id === categoryId
        );
        setCategory(currentCategory || null);

        // Filter items by category
        const categoryItems = (itemsRes.data || []).filter(
          (item: MenuItem) => item.category_id === categoryId
        );
        setItems(categoryItems);

        // Update header title
        if (currentCategory) {
          navigation.setOptions({ title: currentCategory.name });
        }
      }
    } catch (error: any) {
      console.error('Load category error:', error);
      showToast('Failed to load category items', 'error');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadCategoryData();
    setRefreshing(false);
  };

  // Toast functions
  const showToast = (message: string, type: ToastType = 'success') => {
    setToastMessage(message);
    setToastType(type);
    setToastVisible(true);

    Animated.spring(toastAnim, {
      toValue: 0,
      useNativeDriver: true,
      tension: 100,
      friction: 8,
    }).start();

    setTimeout(() => {
      hideToast();
    }, 2500);
  };

  const hideToast = () => {
    Animated.timing(toastAnim, {
      toValue: -100,
      duration: 300,
      useNativeDriver: true,
    }).start(() => setToastVisible(false));
  };

  const getToastStyle = () => {
    switch (toastType) {
      case 'success':
        return { backgroundColor: '#10B981', icon: 'checkmark-circle' };
      case 'error':
        return { backgroundColor: '#EF4444', icon: 'close-circle' };
      case 'warning':
        return { backgroundColor: '#F59E0B', icon: 'warning' };
      default:
        return { backgroundColor: '#10B981', icon: 'checkmark-circle' };
    }
  };

  // Toggle item availability
  const toggleItemAvailability = async (item: MenuItem) => {
    try {
      await menuAPI.updateMenuItem(item.id, {
        is_available: !item.is_available,
      });

      // Update local state
      setItems((prev) =>
        prev.map((i) =>
          i.id === item.id ? { ...i, is_available: !i.is_available } : i
        )
      );

      showToast(
        `${item.name} is now ${!item.is_available ? 'available' : 'unavailable'}`,
        'success'
      );
    } catch (error: any) {
      console.error('Toggle availability error:', error);
      showToast('Failed to update availability', 'error');
    }
  };

  // State for delete confirmation
  const [deleteConfirmItem, setDeleteConfirmItem] = useState<MenuItem | null>(null);

  // Delete confirmation - show toast instead of alert
  const confirmDelete = (item: MenuItem) => {
    console.log('Delete button clicked for item:', item.name, item.id);
    setDeleteConfirmItem(item);
  };

  // Cancel delete
  const cancelDelete = () => {
    setDeleteConfirmItem(null);
  };

  // Confirm and execute delete
  const executeDelete = () => {
    if (deleteConfirmItem) {
      console.log('Confirmed delete for:', deleteConfirmItem.id);
      deleteItem(deleteConfirmItem);
      setDeleteConfirmItem(null);
    }
  };

  // Delete item
  const deleteItem = async (item: MenuItem) => {
    console.log('deleteItem called with:', item.id);
    try {
      console.log('Calling API to delete item:', item.id);
      const response = await menuAPI.deleteMenuItem(item.id);
      console.log('Delete API response:', response);
      
      // Remove from local state
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      
      showToast(`"${item.name}" deleted successfully`, 'success');
    } catch (error: any) {
      console.error('Delete item error:', error);
      console.error('Error response:', error.response?.data);
      showToast(
        error.response?.data?.detail || 'Failed to delete item',
        'error'
      );
    }
  };

  // Navigate to edit screen
  const handleEdit = (item: MenuItem) => {
    navigation.navigate('EditItem', { itemId: item.id });
  };

  // Get price display
  const getItemPrice = (item: MenuItem): string => {
    if (item.base_price) {
      return `₹${item.base_price}`;
    }
    if (item.variants && item.variants.length > 0) {
      const prices = item.variants.map((v) => v.price);
      const minPrice = Math.min(...prices);
      const maxPrice = Math.max(...prices);
      if (minPrice === maxPrice) {
        return `₹${minPrice}`;
      }
      return `₹${minPrice} - ₹${maxPrice}`;
    }
    return '₹0';
  };

  // Spice level indicator
  const getSpiceIndicator = (level: number | null) => {
    if (!level) return null;
    const chilis = '🌶️'.repeat(Math.min(level, 5));
    return <Text style={styles.spiceIndicator}>{chilis}</Text>;
  };

  if (loading) {
    return (
      <View style={[commonStyles.centered, { backgroundColor: colors.white }]}>
        <ActivityIndicator size="large" color={colors.blue} />
        <Text style={{ marginTop: spacing.md, color: colors.blackLight }}>
          Loading items...
        </Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={commonStyles.container} edges={['top']}>
      {/* Toast Notification */}
      {toastVisible && (
        <Animated.View
          style={[
            styles.toastContainer,
            { backgroundColor: getToastStyle().backgroundColor },
            { transform: [{ translateY: toastAnim }] },
          ]}
        >
          <Ionicons
            name={getToastStyle().icon as any}
            size={24}
            color={colors.white}
          />
          <Text style={styles.toastText}>{toastMessage}</Text>
          <TouchableOpacity onPress={hideToast} style={styles.toastClose}>
            <Ionicons name="close" size={20} color={colors.white} />
          </TouchableOpacity>
        </Animated.View>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmItem && (
        <View style={styles.deleteModalOverlay}>
          <View style={styles.deleteModal}>
            <View style={styles.deleteModalIcon}>
              <Ionicons name="trash-outline" size={40} color="#EF4444" />
            </View>
            <Text style={styles.deleteModalTitle}>Delete Item?</Text>
            <Text style={styles.deleteModalMessage}>
              Are you sure you want to delete "{deleteConfirmItem.name}"?{'\n'}
              This action cannot be undone.
            </Text>
            <View style={styles.deleteModalButtons}>
              <TouchableOpacity
                style={styles.deleteModalCancelButton}
                onPress={cancelDelete}
                activeOpacity={0.7}
              >
                <Text style={styles.deleteModalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.deleteModalConfirmButton}
                onPress={executeDelete}
                activeOpacity={0.7}
              >
                <Ionicons name="trash" size={20} color={colors.white} />
                <Text style={styles.deleteModalConfirmText}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color={colors.black} />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>{category?.name || 'Category'}</Text>
          <Text style={styles.headerSubtitle}>
            {items.length} item{items.length !== 1 ? 's' : ''}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => navigation.navigate('AddItem', { categoryId })}
        >
          <Ionicons name="add-circle" size={28} color={colors.blue} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.blue]}
          />
        }
      >
        {/* Items List */}
        {items.length > 0 ? (
          items.map((item) => (
            <View
              key={item.id}
              style={[
                styles.itemCard,
                !item.is_available && styles.itemCardUnavailable,
              ]}
            >
              {/* Main Item Content */}
              {/* Main Item Content - Navigate to Details */}
              <TouchableOpacity
                style={styles.itemContent}
                onPress={() => navigation.navigate('ItemDetail', { itemId: item.id })}
                activeOpacity={0.7}
              >
                {/* Left Side - Item Info */}
                <View style={styles.itemLeft}>
                  {/* Type Badge & Name */}
                  <View style={styles.itemHeader}>
                    {item.type === 'veg' && (
                      <View style={styles.typeBadge}>
                        <Text style={styles.typeBadgeText}>🟢</Text>
                      </View>
                    )}
                    {item.type === 'non_veg' && (
                      <View style={styles.typeBadge}>
                        <Text style={styles.typeBadgeText}>🔴</Text>
                      </View>
                    )}
                    {item.type === 'egg' && (
                      <View style={styles.typeBadge}>
                        <Text style={styles.typeBadgeText}>🥚</Text>
                      </View>
                    )}
                    <Text style={styles.itemName} numberOfLines={1}>
                      {item.name}
                    </Text>
                  </View>

                  {/* Badges Row */}
                  <View style={styles.badgesRow}>
                    {item.is_bestseller && (
                      <View style={styles.bestsellerBadge}>
                        <Text style={styles.bestsellerText}>⭐ Bestseller</Text>
                      </View>
                    )}
                    {!item.is_available && (
                      <View style={styles.unavailableBadge}>
                        <Text style={styles.unavailableText}>Out of Stock</Text>
                      </View>
                    )}
                  </View>

                  {/* Description */}
                  {item.description && (
                    <Text style={styles.itemDescription} numberOfLines={2}>
                      {item.description}
                    </Text>
                  )}

                  {/* Spice Level */}
                  {item.spice_level && getSpiceIndicator(item.spice_level)}

                  {/* Variants Info */}
                  {item.variants && item.variants.length > 0 && (
                    <Text style={styles.variantsInfo}>
                      {item.variants.length} variant
                      {item.variants.length !== 1 ? 's' : ''} available
                    </Text>
                  )}

                  {/* Price */}
                  <Text style={styles.itemPrice}>{getItemPrice(item)}</Text>
                </View>

                {/* Right Side - Image */}
                <View style={styles.itemRight}>
                  <View style={styles.itemImagePlaceholder}>
                    {item.image_url ? (
                      <Ionicons name="image" size={32} color={colors.blackLight} />
                    ) : (
                      <Ionicons
                        name="restaurant-outline"
                        size={32}
                        color={colors.blackLight}
                      />
                    )}
                  </View>
                </View>
              </TouchableOpacity>

              {/* Action Buttons */}
              <View style={styles.itemActions}>
                {/* Availability Toggle */}
                <TouchableOpacity
                  style={[
                    styles.actionButton,
                    styles.availabilityButton,
                    item.is_available
                      ? styles.availabilityButtonOn
                      : styles.availabilityButtonOff,
                  ]}
                  onPress={() => toggleItemAvailability(item)}
                >
                  <Ionicons
                    name={item.is_available ? 'checkmark-circle' : 'close-circle'}
                    size={20}
                    color={item.is_available ? '#10B981' : '#EF4444'}
                  />
                  <Text
                    style={[
                      styles.actionButtonText,
                      item.is_available
                        ? styles.availabilityTextOn
                        : styles.availabilityTextOff,
                    ]}
                  >
                    {item.is_available ? 'In Stock' : 'Out of Stock'}
                  </Text>
                </TouchableOpacity>

                {/* Edit Button */}
                <TouchableOpacity
                  style={[styles.actionButton, styles.editButton]}
                  onPress={() => handleEdit(item)}
                >
                  <Ionicons name="create-outline" size={20} color={colors.blue} />
                  <Text style={[styles.actionButtonText, styles.editButtonText]}>
                    Edit
                  </Text>
                </TouchableOpacity>

                {/* Delete Button */}
                <TouchableOpacity
                  style={[styles.actionButton, styles.deleteButton]}
                  onPress={() => confirmDelete(item)}
                  activeOpacity={0.6}
                >
                  <Ionicons name="trash-outline" size={20} color="#EF4444" />
                  <Text style={[styles.actionButtonText, styles.deleteButtonText]}>
                    Delete
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        ) : (
          /* Empty State */
          <View style={styles.emptyState}>
            <Ionicons
              name="restaurant-outline"
              size={64}
              color={colors.blackLight}
            />
            <Text style={styles.emptyStateTitle}>No items in this category</Text>
            <Text style={styles.emptyStateSubtitle}>
              Add your first item to get started
            </Text>
            <TouchableOpacity
              style={[commonStyles.button, { marginTop: spacing.lg }]}
              onPress={() => navigation.navigate('AddItem', { categoryId })}
            >
              <Ionicons
                name="add-circle-outline"
                size={24}
                color={colors.white}
                style={{ marginRight: spacing.xs }}
              />
              <Text style={commonStyles.buttonText}>Add Item</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Toast Styles
  toastContainer: {
    position: 'absolute',
    top: 50,
    left: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    zIndex: 9999,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  toastText: {
    flex: 1,
    marginLeft: spacing.sm,
    color: colors.white,
    fontSize: 16,
    fontWeight: '600',
  },
  toastClose: {
    padding: spacing.xs,
  },

  // Header Styles
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.blackLighter,
    backgroundColor: colors.white,
  },
  backButton: {
    padding: spacing.sm,
    marginRight: spacing.sm,
  },
  headerTitleContainer: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.black,
  },
  headerSubtitle: {
    fontSize: 14,
    color: colors.blackLight,
    marginTop: 2,
  },
  addButton: {
    padding: spacing.sm,
  },

  // ScrollView Styles
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },

  // Item Card Styles
  itemCard: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.blackLighter,
    overflow: 'hidden',
  },
  itemCardUnavailable: {
    opacity: 0.8,
    backgroundColor: '#FAFAFA',
  },
  itemContent: {
    flexDirection: 'row',
    padding: spacing.md,
  },
  itemLeft: {
    flex: 1,
    marginRight: spacing.md,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  typeBadge: {
    width: 22,
    height: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.xs,
  },
  typeBadgeText: {
    fontSize: 14,
  },
  itemName: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.black,
    flex: 1,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginBottom: spacing.xs,
  },
  bestsellerBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: 4,
  },
  bestsellerText: {
    fontSize: 12,
    color: '#D97706',
    fontWeight: '600',
  },
  unavailableBadge: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: 4,
  },
  unavailableText: {
    fontSize: 12,
    color: '#EF4444',
    fontWeight: '600',
  },
  itemDescription: {
    fontSize: 14,
    color: colors.blackLight,
    lineHeight: 20,
    marginBottom: spacing.xs,
  },
  spiceIndicator: {
    fontSize: 14,
    marginBottom: spacing.xs,
  },
  variantsInfo: {
    fontSize: 13,
    color: colors.blue,
    marginBottom: spacing.xs,
  },
  itemPrice: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.blue,
    marginTop: spacing.xs,
  },
  itemRight: {
    justifyContent: 'flex-start',
    alignItems: 'center',
  },
  itemImagePlaceholder: {
    width: 80,
    height: 80,
    borderRadius: borderRadius.md,
    backgroundColor: colors.blackLighter + '20',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.blackLighter,
    borderStyle: 'dashed',
  },

  // Action Buttons
  itemActions: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: colors.blackLighter,
    backgroundColor: '#FAFAFA',
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm + 2,
    gap: spacing.xs,
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  availabilityButton: {
    borderRightWidth: 1,
    borderRightColor: colors.blackLighter,
  },
  availabilityButtonOn: {
    backgroundColor: '#ECFDF5',
  },
  availabilityButtonOff: {
    backgroundColor: '#FEF2F2',
  },
  availabilityTextOn: {
    color: '#10B981',
  },
  availabilityTextOff: {
    color: '#EF4444',
  },
  editButton: {
    backgroundColor: '#EFF6FF',
    borderRightWidth: 1,
    borderRightColor: colors.blackLighter,
  },
  editButtonText: {
    color: colors.blue,
  },
  deleteButton: {
    backgroundColor: '#FEF2F2',
  },
  deleteButtonText: {
    color: '#EF4444',
  },

  // Empty State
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
  },

  // Delete Confirmation Modal
  deleteModalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
  },
  deleteModal: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    marginHorizontal: spacing.lg,
    width: '85%',
    maxWidth: 400,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 10,
  },
  deleteModalIcon: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#FEE2E2',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  deleteModalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.black,
    marginBottom: spacing.sm,
  },
  deleteModalMessage: {
    fontSize: 16,
    color: colors.blackLight,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: spacing.lg,
  },
  deleteModalButtons: {
    flexDirection: 'row',
    gap: spacing.md,
    width: '100%',
  },
  deleteModalCancelButton: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.blackLighter,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteModalCancelText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.black,
  },
  deleteModalConfirmButton: {
    flex: 1,
    flexDirection: 'row',
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  deleteModalConfirmText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.white,
  },
});