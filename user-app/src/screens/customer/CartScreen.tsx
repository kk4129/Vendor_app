/**
 * Cart Screen - FIXED VERSION
 * 
 * KEY FEATURES:
 * 1. Displays ALL active carts (one per restaurant)
 * 2. Each restaurant cart has its own checkout button
 * 3. Properly passes cartId to CheckoutScreen
 * 4. Optimistic UI updates for clearing carts
 */

import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../../styles/theme';
import { useCart } from '../../context/CartContext';
import { CartResponse, CartItemResponse } from '../../services/cartTypes';
import { HomeStackParamList } from '../../navigation/types';
import { Platform } from 'react-native';

// ============================================
// TYPES
// ============================================

type CartScreenNavigationProp = NativeStackNavigationProp<HomeStackParamList, 'Cart'>;

// ============================================
// HELPERS
// ============================================

const toNumber = (value: string | number | undefined | null): number => {
  if (value === undefined || value === null) return 0;
  if (typeof value === 'number') return value;
  const parsed = parseFloat(value);
  return isNaN(parsed) ? 0 : parsed;
};

const formatCurrency = (value: string | number | undefined | null): string => {
  return `₹${toNumber(value).toFixed(2)}`;
};

// ============================================
// SUB-COMPONENTS
// ============================================

const FoodTypeIndicator = ({ type }: { type: 'veg' | 'non_veg' | 'egg' }) => {
  const color = type === 'veg' ? colors.green : type === 'egg' ? '#F59E0B' : colors.red;
  return (
    <View style={[styles.foodTypeIndicator, { borderColor: color }]}>
      <View style={[styles.foodTypeDot, { backgroundColor: color }]} />
    </View>
  );
};

const QuantityStepper = ({
  quantity,
  onIncrement,
  onDecrement,
  isLoading,
}: {
  quantity: number;
  onIncrement: () => void;
  onDecrement: () => void;
  isLoading: boolean;
}) => (
  <View style={styles.quantityStepper}>
    <TouchableOpacity
      style={styles.stepperButton}
      onPress={onDecrement}
      disabled={isLoading}
      accessibilityLabel={quantity === 1 ? 'Remove item' : 'Decrease quantity'}
      accessibilityRole="button"
    >
      <Ionicons
        name={quantity === 1 ? 'trash-outline' : 'remove'}
        size={18}
        color={quantity === 1 ? colors.red : colors.primary}
      />
    </TouchableOpacity>
    <View style={styles.quantityContainer}>
      {isLoading ? (
        <ActivityIndicator size="small" color={colors.primary} />
      ) : (
        <Text style={styles.quantityText}>{quantity}</Text>
      )}
    </View>
    <TouchableOpacity
      style={styles.stepperButton}
      onPress={onIncrement}
      disabled={isLoading}
      accessibilityLabel="Increase quantity"
      accessibilityRole="button"
    >
      <Ionicons name="add" size={18} color={colors.primary} />
    </TouchableOpacity>
  </View>
);

// Single Cart Item Row
const CartItemRow = ({
  item,
  onUpdateQuantity,
  isUpdating,
}: {
  item: CartItemResponse;
  onUpdateQuantity: (quantity: number) => void;
  isUpdating: boolean;
}) => (
  <View style={styles.cartItemCard}>
    <View style={styles.cartItemLeft}>
      <FoodTypeIndicator type={item.item_type} />
      <View style={styles.cartItemInfo}>
        <Text style={styles.cartItemName}>{item.item_name}</Text>
        {item.variant_name && (
          <Text style={styles.cartItemVariant}>{item.variant_name}</Text>
        )}
        {item.addons && item.addons.length > 0 && (
          <Text style={styles.cartItemAddons}>
            + {item.addons.map(a => a.name).join(', ')}
          </Text>
        )}
        {item.special_instructions && (
          <Text style={styles.cartItemInstructions} numberOfLines={1}>
            Note: {item.special_instructions}
          </Text>
        )}
        <Text style={styles.cartItemPrice}>{formatCurrency(item.total_price)}</Text>
      </View>
    </View>
    <View style={styles.cartItemRight}>
      {item.item_image_url && (
        <Image
          source={{ uri: item.item_image_url }}
          style={styles.cartItemImage}
          resizeMode="cover"
        />
      )}
      <QuantityStepper
        quantity={item.quantity}
        onIncrement={() => onUpdateQuantity(item.quantity + 1)}
        onDecrement={() => onUpdateQuantity(item.quantity - 1)}
        isLoading={isUpdating}
      />
    </View>
  </View>
);

// Single Restaurant Cart Card
const RestaurantCartCard = ({
  cart,
  onUpdateItemQuantity,
  onClearCart,
  onCheckout,
  updatingItemId,
  isClearing,
}: {
  cart: CartResponse;
  onUpdateItemQuantity: (itemId: string, quantity: number) => void;
  onClearCart: (cartId: string) => void;
  onCheckout: (cart: CartResponse) => void;
  updatingItemId: string | null;
  isClearing: boolean;
}) => {
  const itemsCount = cart.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <View style={[styles.restaurantCartCard, isClearing && styles.cartClearing]}>
      {/* Restaurant Header */}
      <View style={styles.restaurantHeader}>
        <View style={styles.restaurantInfo}>
          {cart.restaurant?.logo_url && (
            <Image
              source={{ uri: cart.restaurant.logo_url }}
              style={styles.restaurantLogo}
            />
          )}
          <View style={styles.restaurantDetails}>
            <Text style={styles.restaurantName}>
              {cart.restaurant?.name || 'Restaurant'}
            </Text>
            <Text style={styles.restaurantAddress} numberOfLines={1}>
              {cart.restaurant?.address}, {cart.restaurant?.city}
            </Text>
          </View>
        </View>
        <TouchableOpacity
          onPress={() => onClearCart(cart.id)}
          accessibilityLabel="Clear cart"
          accessibilityRole="button"
          style={styles.clearButton}
          disabled={isClearing}
        >
          {isClearing ? (
            <ActivityIndicator size="small" color={colors.red} />
          ) : (
            <Text style={styles.clearText}>Clear</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Cart Items */}
      <View style={styles.itemsList}>
        {cart.items.map((item) => (
          <CartItemRow
            key={item.id}
            item={item}
            onUpdateQuantity={(qty) => onUpdateItemQuantity(item.id, qty)}
            isUpdating={updatingItemId === item.id}
          />
        ))}
      </View>

      {/* Cart Summary */}
      <View style={styles.cartSummary}>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Subtotal ({itemsCount} items)</Text>
          <Text style={styles.summaryValue}>{formatCurrency(cart.subtotal)}</Text>
        </View>
        {toNumber(cart.discount_amount) > 0 && (
          <View style={styles.summaryRow}>
            <Text style={styles.discountLabel}>Discount</Text>
            <Text style={styles.discountValue}>-{formatCurrency(cart.discount_amount)}</Text>
          </View>
        )}
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Delivery + Taxes</Text>
          <Text style={styles.summaryValue}>
            {formatCurrency(toNumber(cart.delivery_charges) + toNumber(cart.tax_amount))}
          </Text>
        </View>
        <View style={[styles.summaryRow, styles.totalRow]}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.totalValue}>{formatCurrency(cart.total_amount)}</Text>
        </View>
      </View>

      {/* Checkout Button */}
      <TouchableOpacity
        style={styles.checkoutButton}
        onPress={() => onCheckout(cart)}
        accessibilityLabel={`Checkout for ${formatCurrency(cart.total_amount)}`}
        accessibilityRole="button"
      >
        <Text style={styles.checkoutButtonText}>
          Checkout • {formatCurrency(cart.total_amount)}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

// ============================================
// MAIN SCREEN
// ============================================

export default function CartScreen() {
  const navigation = useNavigation<CartScreenNavigationProp>();
  const {
    carts,
    isLoading,
    updateItemQuantity,
    loadAllCarts,
    clearCart,
  } = useCart();

  const [updatingItemId, setUpdatingItemId] = useState<string | null>(null);
  const [clearingCartId, setClearingCartId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Track cleared cart IDs for optimistic UI
  const [clearedCartIds, setClearedCartIds] = useState<Set<string>>(new Set());

  // Filter: Remove empty carts AND recently cleared carts
  const activeCarts = useMemo(() => {
    return carts.filter(cart => {
      if (clearedCartIds.has(cart.id)) return false;
      if (!cart.items || cart.items.length === 0) return false;
      return true;
    });
  }, [carts, clearedCartIds]);

  // Refresh on focus
  useFocusEffect(
    useCallback(() => {
      console.log('[CartScreen] Screen focused - loading carts');
      setClearedCartIds(new Set());
      loadAllCarts();
    }, [loadAllCarts])
  );

  const onRefresh = useCallback(async () => {
    console.log('[CartScreen] Pull to refresh');
    setRefreshing(true);
    setClearedCartIds(new Set());
    await loadAllCarts();
    setRefreshing(false);
  }, [loadAllCarts]);

  const handleUpdateQuantity = useCallback(async (itemId: string, quantity: number) => {
    console.log(`[CartScreen] Update quantity: ${itemId} -> ${quantity}`);
    setUpdatingItemId(itemId);

    try {
      await updateItemQuantity(itemId, quantity);
    } finally {
      setUpdatingItemId(null);
    }
  }, [updateItemQuantity]);

  const handleClearCart = useCallback((cartId: string) => {
    const cartToClear = carts.find(c => c.id === cartId);
    const restaurantName = cartToClear?.restaurant?.name || 'this restaurant';

    Alert.alert(
      'Clear Cart',
      `Remove all items from ${restaurantName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            console.log(`[CartScreen] Clearing cart: ${cartId}`);
            setClearingCartId(cartId);

            // Optimistic hide
            setClearedCartIds(prev => new Set([...prev, cartId]));

            try {
              await clearCart(cartId);
              console.log('[CartScreen] Cart cleared successfully');
            } catch (error) {
              console.error('[CartScreen] Failed to clear cart:', error);

              // Remove from clearedCartIds to show it again
              setClearedCartIds(prev => {
                const newSet = new Set(prev);
                newSet.delete(cartId);
                return newSet;
              });

              Alert.alert('Error', 'Failed to clear cart. Please try again.');
            } finally {
              setClearingCartId(null);
            }
          },
        },
      ]
    );
  }, [carts, clearCart]);

  // ============================================
  // KEY: Navigate to Checkout with correct cartId
  // ============================================
  const handleCheckout = useCallback((cart: CartResponse) => {
    console.log('[CartScreen] handleCheckout called');
    console.log('[CartScreen] Cart ID:', cart.id);
    console.log('[CartScreen] order_type:', cart.order_type);
    console.log('[CartScreen] delivery_address:', cart.delivery_address);

    if (cart.order_type === 'delivery' && !cart.delivery_address) {
      console.log('[CartScreen] ⚠️ BLOCKED: Needs delivery address!');

      if (Platform.OS === 'web') {
        const confirmed = window.confirm('Delivery address required. Add address now?');
        if (confirmed) {
          navigation.navigate('SelectAddress', {
            cartId: cart.id,
            returnTo: 'Checkout',
          });
        }
      } else {
        Alert.alert(
          'Delivery Address Required',
          'Please add a delivery address to continue.',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Add Address',
              onPress: () => navigation.navigate('SelectAddress', {
                cartId: cart.id,
                returnTo: 'Checkout',
              }),
            },
          ]
        );
      }
      return;
    }

    console.log('[CartScreen] Navigating to Checkout...');
    navigation.navigate('Checkout', { cartId: cart.id });
    console.log('[CartScreen] Navigate called!');
  }, [navigation]);

  // Calculate totals
  const grandTotal = activeCarts.reduce((sum, cart) => sum + toNumber(cart.total_amount), 0);
  const totalItems = activeCarts.reduce((sum, cart) =>
    sum + cart.items.reduce((itemSum, item) => itemSum + item.quantity, 0), 0
  );

  // ============================================
  // EMPTY STATE
  // ============================================
  if (!isLoading && activeCarts.length === 0) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            accessibilityLabel="Go back"
            accessibilityRole="button"
          >
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Cart</Text>
          <View style={styles.headerSpacer} />
        </View>

        <View style={styles.emptyContainer}>
          <Ionicons name="cart-outline" size={80} color={colors.gray300} />
          <Text style={styles.emptyTitle}>Your cart is empty</Text>
          <Text style={styles.emptySubtitle}>
            Add items from a restaurant to get started
          </Text>
          <TouchableOpacity
            style={styles.browseButton}
            onPress={() => navigation.navigate('Home')}
            accessibilityLabel="Browse restaurants"
            accessibilityRole="button"
          >
            <Text style={styles.browseButtonText}>Browse Restaurants</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // ============================================
  // MAIN RENDER
  // ============================================
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          accessibilityLabel="Go back"
          accessibilityRole="button"
        >
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          Cart ({activeCarts.length} restaurant{activeCarts.length !== 1 ? 's' : ''})
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* Loading */}
      {isLoading && activeCarts.length === 0 ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          showsVerticalScrollIndicator={false}
        >
          {/* Render each restaurant's cart */}
          {activeCarts.map((cart) => (
            <RestaurantCartCard
              key={cart.id}
              cart={cart}
              onUpdateItemQuantity={handleUpdateQuantity}
              onClearCart={handleClearCart}
              onCheckout={handleCheckout}
              updatingItemId={updatingItemId}
              isClearing={clearingCartId === cart.id}
            />
          ))}

          {/* Grand Total Banner (if multiple carts) */}
          {activeCarts.length > 1 && (
            <View style={styles.grandTotalBanner}>
              <Text style={styles.grandTotalLabel}>
                Total across {activeCarts.length} restaurants
              </Text>
              <Text style={styles.grandTotalValue}>
                {totalItems} items • {formatCurrency(grandTotal)}
              </Text>
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

// ============================================
// STYLES
// ============================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.gray100,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
    flex: 1,
    textAlign: 'center',
  },
  headerSpacer: {
    width: 44,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.md,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Empty State
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: colors.textPrimary,
    marginTop: spacing.lg,
  },
  emptySubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  browseButton: {
    marginTop: spacing.xl,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.lg,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  browseButtonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '600',
  },

  // Restaurant Cart Card
  restaurantCartCard: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
  },
  cartClearing: {
    opacity: 0.5,
  },
  restaurantHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.gray100,
  },
  restaurantInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  restaurantLogo: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.md,
    marginRight: spacing.sm,
  },
  restaurantDetails: {
    flex: 1,
  },
  restaurantName: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  restaurantAddress: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  clearButton: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  clearText: {
    fontSize: 14,
    color: colors.red,
    fontWeight: '500',
  },

  // Items List
  itemsList: {
    paddingHorizontal: spacing.md,
  },
  cartItemCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.gray100,
  },
  cartItemLeft: {
    flex: 1,
    flexDirection: 'row',
  },
  foodTypeIndicator: {
    width: 16,
    height: 16,
    borderWidth: 1.5,
    borderRadius: 3,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.sm,
    marginTop: 2,
  },
  foodTypeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  cartItemInfo: {
    flex: 1,
  },
  cartItemName: {
    fontSize: 15,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  cartItemVariant: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  cartItemAddons: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  cartItemInstructions: {
    fontSize: 12,
    color: colors.gray400,
    fontStyle: 'italic',
    marginTop: 2,
  },
  cartItemPrice: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
    marginTop: spacing.xs,
  },
  cartItemRight: {
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  cartItemImage: {
    width: 60,
    height: 60,
    borderRadius: borderRadius.md,
  },

  // Quantity Stepper
  quantityStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: borderRadius.md,
    overflow: 'hidden',
  },
  stepperButton: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.primaryLight + '20',
  },
  quantityContainer: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.white,
  },
  quantityText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },

  // Cart Summary
  cartSummary: {
    padding: spacing.md,
    backgroundColor: colors.gray50,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  summaryLabel: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  summaryValue: {
    fontSize: 14,
    color: colors.textPrimary,
  },
  discountLabel: {
    fontSize: 14,
    color: colors.green,
  },
  discountValue: {
    fontSize: 14,
    color: colors.green,
    fontWeight: '500',
  },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: colors.gray200,
    marginTop: spacing.xs,
    paddingTop: spacing.sm,
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  totalValue: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },

  // Checkout Button
  checkoutButton: {
    backgroundColor: colors.primary,
    margin: spacing.md,
    marginTop: 0,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    minHeight: 48,
    justifyContent: 'center',
  },
  checkoutButtonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '600',
  },

  // Grand Total Banner
  grandTotalBanner: {
    backgroundColor: colors.primaryLight + '30',
    padding: spacing.lg,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
  },
  grandTotalLabel: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  grandTotalValue: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.primary,
    marginTop: 4,
  },
});