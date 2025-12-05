/**
 * New Order Screen
 * Create new orders with menu items
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Modal,
  TextInput,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../styles/theme';
import { commonStyles } from '../styles/common';
import { menuAPI, restaurantAPI, orderAPI } from '../services/api';
import { MenuItem } from '../types';
import { SCREEN_WIDTH, rf } from '../utils/responsive';

interface CartItem {
  item: MenuItem;
  quantity: number;
  variant?: string;
  addons?: string[];
  customizations?: string[];
  price: number;
}

export default function NewOrderScreen({ navigation }: any) {
  const [orderType, setOrderType] = useState<'dine_in' | 'takeaway' | 'delivery'>('dine_in');
  const [tableNumber, setTableNumber] = useState<string>('');
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<string>('cash');
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadMenuData();
  }, []);

  const loadMenuData = async () => {
    try {
      const restaurantRes = await restaurantAPI.getMyRestaurants();
      if (restaurantRes.data && restaurantRes.data.length > 0) {
        const rest = restaurantRes.data[0];
        setRestaurantId(rest.id);
        const itemsRes = await menuAPI.getMenuItems(rest.id);
        setMenuItems(itemsRes.data || []);
      }
    } catch (error) {
      console.error('Menu load error:', error);
      Alert.alert('Error', 'Failed to load menu');
    }
  };

  const addToCart = (item: MenuItem) => {
    const existingItem = cart.find(
      (ci) => ci.item.id === item.id && !ci.variant
    );
    
    if (existingItem) {
      setCart(
        cart.map((ci) =>
          ci.item.id === item.id && !ci.variant
            ? { ...ci, quantity: ci.quantity + 1, price: ci.price + (item.base_price || 0) }
            : ci
        )
      );
    } else {
      setCart([
        ...cart,
        {
          item,
          quantity: 1,
          price: item.base_price || item.variants?.[0]?.price || 0,
        },
      ]);
    }
  };

  const updateQuantity = (index: number, delta: number) => {
    const newCart = [...cart];
    newCart[index].quantity = Math.max(0, newCart[index].quantity + delta);
    if (newCart[index].quantity === 0) {
      newCart.splice(index, 1);
    } else {
      newCart[index].price = (newCart[index].item.base_price || 0) * newCart[index].quantity;
    }
    setCart(newCart);
  };

  const calculateTotal = () => {
    return cart.reduce((sum, item) => sum + item.price, 0);
  };

  const handleCheckout = () => {
    if (cart.length === 0) {
      Alert.alert('Empty Cart', 'Please add items to cart');
      return;
    }
    if (orderType === 'dine_in' && !tableNumber) {
      Alert.alert('Table Required', 'Please enter table number');
      return;
    }
    setShowPaymentModal(true);
  };

  const processPayment = async () => {
    try {
      if (!restaurantId) {
        Alert.alert('Error', 'Restaurant not found');
        return;
      }

      setLoading(true);

      const orderData = {
        restaurant_id: restaurantId,
        order_type: orderType,
        order_source: 'pos',
        table_number: orderType === 'dine_in' && tableNumber ? tableNumber : null,
        items: cart.map((ci) => ({
          menu_item_id: ci.item.id,
          item_name: ci.item.name,
          quantity: ci.quantity,
          unit_price: ci.price / ci.quantity,
          total_price: ci.price,
          variant: ci.variant || null,
          customizations: ci.customizations || null,
        })),
        subtotal: calculateTotal(),
        discount_amount: 0.00,
        delivery_charges: orderType === 'delivery' ? 20.00 : 0.00,
        tax_amount: calculateTotal() * 0.18, // 18% GST
        total_amount: calculateTotal() + (orderType === 'delivery' ? 20.00 : 0.00) + (calculateTotal() * 0.18),
        payment_method: paymentMethod,
        special_instructions: null,
      };

      await orderAPI.createOrder(orderData);
      
      Alert.alert('Success', 'Order created successfully!', [
        {
          text: 'OK',
          onPress: () => {
            setCart([]);
            setTableNumber('');
            setShowPaymentModal(false);
            navigation.goBack();
          },
        },
      ]);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to create order');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={commonStyles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.black} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>New Order</Text>
        <View style={{ width: 24 }} />
      </View>

      {/* Order Type Selector */}
      <View style={styles.orderTypeContainer}>
        <TouchableOpacity
          style={[
            styles.orderTypeButton,
            orderType === 'dine_in' && styles.orderTypeButtonActive,
          ]}
          onPress={() => setOrderType('dine_in')}
        >
          <Ionicons
            name="restaurant"
            size={20}
            color={orderType === 'dine_in' ? colors.white : colors.black}
          />
          <Text
            style={[
              styles.orderTypeText,
              orderType === 'dine_in' && styles.orderTypeTextActive,
            ]}
          >
            Dine-In
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.orderTypeButton,
            orderType === 'takeaway' && styles.orderTypeButtonActive,
          ]}
          onPress={() => setOrderType('takeaway')}
        >
          <Ionicons
            name="bag"
            size={20}
            color={orderType === 'takeaway' ? colors.white : colors.black}
          />
          <Text
            style={[
              styles.orderTypeText,
              orderType === 'takeaway' && styles.orderTypeTextActive,
            ]}
          >
            Takeaway
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.orderTypeButton,
            orderType === 'delivery' && styles.orderTypeButtonActive,
          ]}
          onPress={() => setOrderType('delivery')}
        >
          <Ionicons
            name="bicycle"
            size={20}
            color={orderType === 'delivery' ? colors.white : colors.black}
          />
          <Text
            style={[
              styles.orderTypeText,
              orderType === 'delivery' && styles.orderTypeTextActive,
            ]}
          >
            Delivery
          </Text>
        </TouchableOpacity>
      </View>

      {/* Table Number Input (for Dine-In) */}
      {orderType === 'dine_in' && (
        <View style={styles.tableInputContainer}>
          <Text style={styles.tableLabel}>Table Number:</Text>
          <TextInput
            style={styles.tableInput}
            placeholder="Enter table number"
            value={tableNumber}
            onChangeText={setTableNumber}
            keyboardType="number-pad"
          />
        </View>
      )}

      <View style={styles.content}>
        {/* Menu Items Grid */}
        <ScrollView style={styles.menuScroll} contentContainerStyle={styles.menuGrid}>
          {menuItems
            .filter((item) => item.is_available)
            .map((item) => (
              <TouchableOpacity
                key={item.id}
                style={styles.menuItemCard}
                onPress={() => addToCart(item)}
                activeOpacity={0.7}
              >
                <View style={styles.menuItemContent}>
                  <Text style={styles.menuItemName} numberOfLines={2}>
                    {item.name}
                  </Text>
                  <Text style={styles.menuItemPrice}>
                    ₹{item.base_price || item.variants?.[0]?.price || 0}
                  </Text>
                  {item.type === 'veg' && (
                    <View style={styles.vegIndicator}>
                      <Text style={styles.vegIndicatorText}>🟢</Text>
                    </View>
                  )}
                  {item.type === 'non_veg' && (
                    <View style={styles.nonVegIndicator}>
                      <Text style={styles.nonVegIndicatorText}>🔴</Text>
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            ))}
        </ScrollView>

        {/* Cart Sidebar */}
        <View style={styles.cartContainer}>
          <View style={styles.cartHeader}>
            <Text style={styles.cartTitle}>Cart</Text>
            <Text style={styles.cartCount}>({cart.length})</Text>
          </View>

          <ScrollView style={styles.cartItems}>
            {cart.map((cartItem, index) => (
              <View key={index} style={styles.cartItem}>
                <View style={styles.cartItemLeft}>
                  <Text style={styles.cartItemName}>{cartItem.item.name}</Text>
                  <Text style={styles.cartItemPrice}>₹{cartItem.price}</Text>
                </View>
                <View style={styles.cartItemControls}>
                  <TouchableOpacity
                    style={styles.quantityButton}
                    onPress={() => updateQuantity(index, -1)}
                  >
                    <Ionicons name="remove" size={20} color={colors.white} />
                  </TouchableOpacity>
                  <Text style={styles.quantityText}>{cartItem.quantity}</Text>
                  <TouchableOpacity
                    style={styles.quantityButton}
                    onPress={() => updateQuantity(index, 1)}
                  >
                    <Ionicons name="add" size={20} color={colors.white} />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </ScrollView>

          <View style={styles.cartFooter}>
            <View style={styles.totalContainer}>
              <Text style={styles.totalLabel}>Total:</Text>
              <Text style={styles.totalAmount}>₹{calculateTotal()}</Text>
            </View>
            <TouchableOpacity
              style={[styles.checkoutButton, cart.length === 0 && styles.checkoutButtonDisabled]}
              onPress={handleCheckout}
              disabled={cart.length === 0 || loading}
            >
              <Text style={styles.checkoutButtonText}>
                {loading ? 'Processing...' : `Checkout ₹ ${calculateTotal().toFixed(2)} >`}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Payment Modal */}
      <Modal
        visible={showPaymentModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowPaymentModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Select Payment Method</Text>
            
            {['cash', 'upi', 'card'].map((method) => (
              <TouchableOpacity
                key={method}
                style={[
                  styles.paymentOption,
                  paymentMethod === method && styles.paymentOptionActive,
                ]}
                onPress={() => setPaymentMethod(method)}
              >
                <Text style={styles.paymentOptionText}>
                  {method === 'cash' ? '💵 Cash' : method === 'upi' ? '📱 UPI' : '💳 Card'}
                </Text>
                {paymentMethod === method && (
                  <Ionicons name="checkmark-circle" size={24} color={colors.blue} />
                )}
              </TouchableOpacity>
            ))}

            <View style={styles.modalTotal}>
              <Text style={styles.modalTotalLabel}>Total Amount:</Text>
              <Text style={styles.modalTotalAmount}>₹{calculateTotal()}</Text>
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonCancel]}
                onPress={() => setShowPaymentModal(false)}
              >
                <Text style={styles.modalButtonCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonConfirm]}
                onPress={processPayment}
                disabled={loading}
              >
                <Text style={styles.modalButtonConfirmText}>
                  {loading ? 'Processing...' : 'Confirm Payment'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.blackLighter,
    backgroundColor: colors.white,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.black,
  },
  orderTypeContainer: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.blackLighter,
    gap: spacing.sm,
  },
  orderTypeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.round,
    borderWidth: 2,
    borderColor: colors.blackLighter,
    gap: spacing.xs,
  },
  orderTypeButtonActive: {
    backgroundColor: colors.blue,
    borderColor: colors.blue,
  },
  orderTypeText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.black,
  },
  orderTypeTextActive: {
    color: colors.white,
  },
  tableInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.blackLighter,
  },
  tableLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.black,
    marginRight: spacing.md,
  },
  tableInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.blackLighter,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 16,
  },
  content: {
    flex: 1,
    flexDirection: SCREEN_WIDTH < 768 ? 'column' : 'row',
  },
  menuScroll: {
    flex: 1,
    backgroundColor: colors.white,
  },
  menuGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: spacing.md,
    gap: spacing.md,
  },
  menuItemCard: {
    width: SCREEN_WIDTH < 768 ? '48%' : SCREEN_WIDTH < 1024 ? '47%' : '31%',
    backgroundColor: colors.white,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    borderWidth: 2,
    borderColor: colors.blackLighter,
    minHeight: 120,
    justifyContent: 'center',
  },
  menuItemContent: {
    alignItems: 'center',
  },
  menuItemName: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.black,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  menuItemPrice: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.blue,
    marginTop: spacing.xs,
  },
  vegIndicator: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
  },
  vegIndicatorText: {
    fontSize: 12,
  },
  nonVegIndicator: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
  },
  nonVegIndicatorText: {
    fontSize: 12,
  },
  cartContainer: {
    width: SCREEN_WIDTH < 768 ? SCREEN_WIDTH : 300,
    maxWidth: SCREEN_WIDTH < 768 ? SCREEN_WIDTH : 400,
    backgroundColor: colors.white,
    borderLeftWidth: SCREEN_WIDTH < 768 ? 0 : 1,
    borderTopWidth: SCREEN_WIDTH < 768 ? 1 : 0,
    borderLeftColor: colors.blackLighter,
    borderTopColor: colors.blackLighter,
  },
  cartHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.blackLighter,
  },
  cartTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.black,
    marginRight: spacing.xs,
  },
  cartCount: {
    fontSize: 16,
    color: colors.blackLight,
  },
  cartItems: {
    flex: 1,
  },
  cartItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.blackLighter,
  },
  cartItemLeft: {
    flex: 1,
  },
  cartItemName: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.black,
    marginBottom: spacing.xs,
  },
  cartItemPrice: {
    fontSize: 16,
    color: colors.blue,
    fontWeight: '600',
  },
  cartItemControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  quantityButton: {
    width: 32,
    height: 32,
    borderRadius: borderRadius.md,
    backgroundColor: colors.blue,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quantityText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.black,
    minWidth: 30,
    textAlign: 'center',
  },
  cartFooter: {
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.blackLighter,
  },
  totalContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  totalLabel: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.black,
  },
  totalAmount: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.blue,
  },
  checkoutButton: {
    backgroundColor: '#4CAF50',
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
  },
  checkoutButtonDisabled: {
    opacity: 0.5,
  },
  checkoutButtonText: {
    color: colors.white,
    fontSize: rf(18),
    fontWeight: 'bold',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: colors.white,
    borderTopLeftRadius: borderRadius.lg,
    borderTopRightRadius: borderRadius.lg,
    padding: spacing.lg,
    maxHeight: '80%',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.black,
    marginBottom: spacing.lg,
  },
  paymentOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 2,
    borderColor: colors.blackLighter,
    marginBottom: spacing.md,
  },
  paymentOptionActive: {
    borderColor: colors.blue,
    backgroundColor: colors.blueLight,
  },
  paymentOptionText: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.black,
  },
  modalTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.blackLighter,
    marginTop: spacing.md,
  },
  modalTotalLabel: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.black,
  },
  modalTotalAmount: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.blue,
  },
  modalActions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.lg,
  },
  modalButton: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.round,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
  },
  modalButtonCancel: {
    backgroundColor: colors.white,
    borderWidth: 2,
    borderColor: colors.blackLighter,
  },
  modalButtonCancelText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.black,
  },
  modalButtonConfirm: {
    backgroundColor: colors.blue,
  },
  modalButtonConfirmText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.white,
  },
});

