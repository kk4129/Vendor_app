/**
 * Menu Item Detail Screen
 * View complete menu item details with edit and delete options
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Animated,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../styles/theme';
import { commonStyles } from '../styles/common';
import { menuAPI, restaurantAPI } from '../services/api';
import { MenuItem, MenuCategory } from '../types';

type ToastType = 'success' | 'error' | 'warning';

export default function MenuItemDetailScreen({ route, navigation }: any) {
  const { itemId } = route.params || {};

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [item, setItem] = useState<MenuItem | null>(null);
  const [category, setCategory] = useState<MenuCategory | null>(null);
  const [toggling, setToggling] = useState(false);

  // Toast state
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState<ToastType>('success');
  const [toastAnim] = useState(new Animated.Value(-100));

  // Delete confirmation state
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Reload when screen comes into focus
  useFocusEffect(
    React.useCallback(() => {
      loadItemData();
    }, [itemId])
  );

  const loadItemData = async () => {
    try {
      setLoading(true);

      const restaurantRes = await restaurantAPI.getMyRestaurants();
      if (!restaurantRes.data || restaurantRes.data.length === 0) {
        showToast('Restaurant not found', 'error');
        return;
      }

      const rest = restaurantRes.data[0];

      // Load categories and menu items
      const [categoriesRes, itemsRes] = await Promise.all([
        menuAPI.getCategories(rest.id),
        menuAPI.getMenuItems(rest.id),
      ]);

      // Find the specific item
      const foundItem = (itemsRes.data || []).find((i: MenuItem) => i.id === itemId);
      setItem(foundItem || null);

      // Find the category
      if (foundItem?.category_id) {
        const foundCategory = (categoriesRes.data || []).find(
          (c: MenuCategory) => c.id === foundItem.category_id
        );
        setCategory(foundCategory || null);
      }
    } catch (error: any) {
      console.error('Load item error:', error);
      showToast('Failed to load item details', 'error');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadItemData();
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

    setTimeout(() => hideToast(), 2500);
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

  // Toggle availability
  const toggleAvailability = async () => {
    if (!item) return;

    setToggling(true);
    try {
      await menuAPI.updateMenuItem(item.id, {
        is_available: !item.is_available,
      });

      setItem({ ...item, is_available: !item.is_available });
      showToast(
        `Item is now ${!item.is_available ? 'available' : 'unavailable'}`,
        'success'
      );
    } catch (error: any) {
      console.error('Toggle availability error:', error);
      showToast('Failed to update availability', 'error');
    } finally {
      setToggling(false);
    }
  };

  // Delete functions
  const handleDelete = () => {
    setDeleteConfirmVisible(true);
  };

  const cancelDelete = () => {
    setDeleteConfirmVisible(false);
  };

  const executeDelete = async () => {
    if (!item) return;

    setDeleteConfirmVisible(false);
    setDeleting(true);
    try {
      await menuAPI.deleteMenuItem(item.id);
      showToast('Menu item deleted successfully!', 'success');

      setTimeout(() => {
        navigation.goBack();
      }, 1000);
    } catch (error: any) {
      console.error('Delete item error:', error);
      showToast(
        error.response?.data?.detail || 'Failed to delete item',
        'error'
      );
    } finally {
      setDeleting(false);
    }
  };

  // Get price display
  const getItemPrice = (): string => {
    if (!item) return '₹0';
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

  // Get food type info
  const getFoodTypeInfo = () => {
    if (!item?.type) return null;
    switch (item.type) {
      case 'veg':
        return { emoji: '🟢', label: 'Vegetarian', color: '#10B981' };
      case 'non_veg':
        return { emoji: '🔴', label: 'Non-Vegetarian', color: '#EF4444' };
      case 'egg':
        return { emoji: '🥚', label: 'Contains Egg', color: '#F59E0B' };
      default:
        return null;
    }
  };

  // Get spice level display
  const getSpiceLevel = () => {
    if (!item?.spice_level) return null;
    const levels = ['Mild', 'Medium', 'Medium-Hot', 'Hot', 'Very Hot'];
    return {
      level: item.spice_level,
      label: levels[item.spice_level - 1] || 'Unknown',
      chilis: '🌶️'.repeat(item.spice_level),
    };
  };

  if (loading) {
    return (
      <View style={[commonStyles.centered, { backgroundColor: colors.white }]}>
        <ActivityIndicator size="large" color={colors.blue} />
        <Text style={{ marginTop: spacing.md, color: colors.blackLight }}>
          Loading item details...
        </Text>
      </View>
    );
  }

  if (!item) {
    return (
      <SafeAreaView style={commonStyles.container} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color={colors.black} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Item Not Found</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={[commonStyles.centered, { flex: 1 }]}>
          <Ionicons name="alert-circle-outline" size={64} color={colors.blackLight} />
          <Text style={styles.errorText}>Menu item not found</Text>
          <TouchableOpacity
            style={[commonStyles.button, { marginTop: spacing.lg }]}
            onPress={() => navigation.goBack()}
          >
            <Text style={commonStyles.buttonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const foodType = getFoodTypeInfo();
  const spiceLevel = getSpiceLevel();

  return (
    <SafeAreaView style={commonStyles.container} edges={['top']}>
      {/* Toast */}
      {toastVisible && (
        <Animated.View
          style={[
            styles.toastContainer,
            { backgroundColor: getToastStyle().backgroundColor },
            { transform: [{ translateY: toastAnim }] },
          ]}
        >
          <Ionicons name={getToastStyle().icon as any} size={24} color={colors.white} />
          <Text style={styles.toastText}>{toastMessage}</Text>
          <TouchableOpacity onPress={hideToast} style={styles.toastClose}>
            <Ionicons name="close" size={20} color={colors.white} />
          </TouchableOpacity>
        </Animated.View>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmVisible && (
        <View style={styles.deleteModalOverlay}>
          <View style={styles.deleteModal}>
            <View style={styles.deleteModalIcon}>
              <Ionicons name="trash-outline" size={40} color="#EF4444" />
            </View>
            <Text style={styles.deleteModalTitle}>Delete Item?</Text>
            <Text style={styles.deleteModalMessage}>
              Are you sure you want to delete "{item.name}"?{'\n'}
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
        <Text style={styles.headerTitle} numberOfLines={1}>
          Item Details
        </Text>
        <TouchableOpacity
          style={styles.editHeaderButton}
          onPress={() => navigation.navigate('EditItem', { itemId: item.id })}
        >
          <Ionicons name="create-outline" size={24} color={colors.blue} />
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
        {/* Item Image Placeholder */}
        <View style={styles.imageContainer}>
          {item.image_url ? (
            <View style={styles.imagePlaceholder}>
              <Ionicons name="image" size={48} color={colors.blackLight} />
            </View>
          ) : (
            <View style={styles.imagePlaceholder}>
              <Ionicons name="restaurant-outline" size={48} color={colors.blackLight} />
              <Text style={styles.noImageText}>No image</Text>
            </View>
          )}
        </View>

        {/* Item Name & Badges */}
        <View style={styles.nameSection}>
          <View style={styles.nameRow}>
            {foodType && (
              <Text style={styles.foodTypeEmoji}>{foodType.emoji}</Text>
            )}
            <Text style={styles.itemName}>{item.name}</Text>
          </View>

          <View style={styles.badgesRow}>
            {item.is_bestseller && (
              <View style={styles.bestsellerBadge}>
                <Ionicons name="star" size={14} color="#D97706" />
                <Text style={styles.bestsellerText}>Bestseller</Text>
              </View>
            )}
            <View
              style={[
                styles.availabilityBadge,
                item.is_available ? styles.availableBadge : styles.unavailableBadge,
              ]}
            >
              <Ionicons
                name={item.is_available ? 'checkmark-circle' : 'close-circle'}
                size={14}
                color={item.is_available ? '#10B981' : '#EF4444'}
              />
              <Text
                style={[
                  styles.availabilityText,
                  item.is_available ? styles.availableText : styles.unavailableText,
                ]}
              >
                {item.is_available ? 'In Stock' : 'Out of Stock'}
              </Text>
            </View>
          </View>

          {/* Price */}
          <Text style={styles.itemPrice}>{getItemPrice()}</Text>
        </View>

        {/* Description */}
        {item.description && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Description</Text>
            <Text style={styles.description}>{item.description}</Text>
          </View>
        )}

        {/* Details Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Details</Text>

          {/* Category */}
          <View style={styles.detailRow}>
            <View style={styles.detailIcon}>
              <Ionicons name="folder-outline" size={20} color={colors.blue} />
            </View>
            <View style={styles.detailContent}>
              <Text style={styles.detailLabel}>Category</Text>
              <Text style={styles.detailValue}>
                {category?.name || 'Uncategorized'}
              </Text>
            </View>
          </View>

          {/* Food Type */}
          {foodType && (
            <View style={styles.detailRow}>
              <View style={styles.detailIcon}>
                <Text style={{ fontSize: 18 }}>{foodType.emoji}</Text>
              </View>
              <View style={styles.detailContent}>
                <Text style={styles.detailLabel}>Food Type</Text>
                <Text style={[styles.detailValue, { color: foodType.color }]}>
                  {foodType.label}
                </Text>
              </View>
            </View>
          )}

          {/* Spice Level */}
          {spiceLevel && (
            <View style={styles.detailRow}>
              <View style={styles.detailIcon}>
                <Text style={{ fontSize: 18 }}>🌶️</Text>
              </View>
              <View style={styles.detailContent}>
                <Text style={styles.detailLabel}>Spice Level</Text>
                <Text style={styles.detailValue}>
                  {spiceLevel.chilis} {spiceLevel.label}
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* Variants */}
        {item.variants && item.variants.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              Variants ({item.variants.length})
            </Text>
            {item.variants.map((variant, index) => (
              <View key={index} style={styles.variantRow}>
                <Text style={styles.variantName}>{variant.name}</Text>
                <Text style={styles.variantPrice}>₹{variant.price}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Add-ons */}
        {item.addons && item.addons.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              Add-ons ({item.addons.length})
            </Text>
            {item.addons.map((addon, index) => (
              <View key={index} style={styles.variantRow}>
                <Text style={styles.variantName}>{addon.name}</Text>
                <Text style={styles.addonPrice}>+₹{addon.price}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Quick Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>

          {/* Toggle Availability */}
          <TouchableOpacity
            style={[
              styles.actionCard,
              item.is_available ? styles.actionCardGreen : styles.actionCardRed,
            ]}
            onPress={toggleAvailability}
            disabled={toggling}
            activeOpacity={0.7}
          >
            {toggling ? (
              <ActivityIndicator
                size="small"
                color={item.is_available ? '#10B981' : '#EF4444'}
              />
            ) : (
              <Ionicons
                name={item.is_available ? 'eye-off-outline' : 'eye-outline'}
                size={24}
                color={item.is_available ? '#10B981' : '#EF4444'}
              />
            )}
            <View style={styles.actionCardContent}>
              <Text style={styles.actionCardTitle}>
                {item.is_available ? 'Mark as Unavailable' : 'Mark as Available'}
              </Text>
              <Text style={styles.actionCardSubtitle}>
                {item.is_available
                  ? 'Hide this item from customers'
                  : 'Show this item to customers'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={24} color={colors.blackLight} />
          </TouchableOpacity>

          {/* Edit Item */}
          <TouchableOpacity
            style={[styles.actionCard, styles.actionCardBlue]}
            onPress={() => navigation.navigate('EditItem', { itemId: item.id })}
            activeOpacity={0.7}
          >
            <Ionicons name="create-outline" size={24} color={colors.blue} />
            <View style={styles.actionCardContent}>
              <Text style={styles.actionCardTitle}>Edit Item</Text>
              <Text style={styles.actionCardSubtitle}>
                Modify name, price, variants, and more
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={24} color={colors.blackLight} />
          </TouchableOpacity>

          {/* Delete Item */}
          <TouchableOpacity
            style={[styles.actionCard, styles.actionCardRedBorder]}
            onPress={handleDelete}
            disabled={deleting}
            activeOpacity={0.7}
          >
            {deleting ? (
              <ActivityIndicator size="small" color="#EF4444" />
            ) : (
              <Ionicons name="trash-outline" size={24} color="#EF4444" />
            )}
            <View style={styles.actionCardContent}>
              <Text style={[styles.actionCardTitle, { color: '#EF4444' }]}>
                Delete Item
              </Text>
              <Text style={styles.actionCardSubtitle}>
                Permanently remove this item
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={24} color={colors.blackLight} />
          </TouchableOpacity>
        </View>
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

  // Delete Modal Styles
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
  headerTitle: {
    flex: 1,
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.black,
  },
  editHeaderButton: {
    padding: spacing.sm,
  },

  // ScrollView
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: spacing.xxl,
  },

  // Image Section
  imageContainer: {
    backgroundColor: colors.blackLighter + '30',
    height: 200,
    justifyContent: 'center',
    alignItems: 'center',
  },
  imagePlaceholder: {
    alignItems: 'center',
  },
  noImageText: {
    marginTop: spacing.sm,
    fontSize: 14,
    color: colors.blackLight,
  },

  // Name Section
  nameSection: {
    padding: spacing.lg,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.blackLighter,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  foodTypeEmoji: {
    fontSize: 24,
    marginRight: spacing.sm,
  },
  itemName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.black,
    flex: 1,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  bestsellerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
    gap: 4,
  },
  bestsellerText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#D97706',
  },
  availabilityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
    gap: 4,
  },
  availableBadge: {
    backgroundColor: '#ECFDF5',
  },
  unavailableBadge: {
    backgroundColor: '#FEF2F2',
  },
  availabilityText: {
    fontSize: 13,
    fontWeight: '600',
  },
  availableText: {
    color: '#10B981',
  },
  unavailableText: {
    color: '#EF4444',
  },
  itemPrice: {
    fontSize: 28,
    fontWeight: 'bold',
    color: colors.blue,
  },

  // Section
  section: {
    backgroundColor: colors.white,
    padding: spacing.lg,
    marginTop: spacing.sm,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.blackLighter,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.black,
    marginBottom: spacing.md,
  },
  description: {
    fontSize: 16,
    color: colors.blackLight,
    lineHeight: 24,
  },

  // Detail Row
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.blackLighter + '50',
  },
  detailIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.blackLighter + '30',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  detailContent: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 13,
    color: colors.blackLight,
    marginBottom: 2,
  },
  detailValue: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.black,
  },

  // Variants & Addons
  variantRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.blackLighter + '50',
  },
  variantName: {
    fontSize: 16,
    color: colors.black,
  },
  variantPrice: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.blue,
  },
  addonPrice: {
    fontSize: 16,
    fontWeight: '600',
    color: '#10B981',
  },

  // Action Cards
  actionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
  },
  actionCardGreen: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  actionCardRed: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  actionCardBlue: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
  },
  actionCardRedBorder: {
    backgroundColor: colors.white,
    borderColor: '#FECACA',
  },
  actionCardContent: {
    flex: 1,
    marginLeft: spacing.md,
  },
  actionCardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.black,
    marginBottom: 2,
  },
  actionCardSubtitle: {
    fontSize: 13,
    color: colors.blackLight,
  },

  // Error State
  errorText: {
    fontSize: 18,
    color: colors.blackLight,
    marginTop: spacing.md,
  },
});