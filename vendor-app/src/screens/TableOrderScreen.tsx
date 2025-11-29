/**
 * Table Order Screen
 * Left panel: Order summary for the table
 * Right panel: Menu categories and items (like first image)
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
  Image,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../styles/theme';
import { commonStyles } from '../styles/common';
import { tableAPI, menuAPI, restaurantAPI, orderAPI } from '../services/api';
import { Table, MenuCategory, MenuItem, Order } from '../types';

type ToastType = 'success' | 'error' | 'warning';

interface CartItem {
  item: MenuItem;
  quantity: number;
  variant?: string;
  addons?: string[];
  customizations?: string[];
  price: number;
}

export default function TableOrderScreen({ route, navigation }: any) {
  const { tableId, table } = route.params;
  const [tableData, setTableData] = useState<Table | null>(table || null);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [existingOrders, setExistingOrders] = useState<Order[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showClearTableModal, setShowClearTableModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<string>('cash');
  const [loading, setLoading] = useState(true);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  
  // Toast state
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState<ToastType>('success');
  const [toastAnim] = useState(new Animated.Value(-100));

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      // Get restaurant
      const restaurantRes = await restaurantAPI.getMyRestaurants();
      if (restaurantRes.data && restaurantRes.data.length > 0) {
        const rest = restaurantRes.data[0];
        setRestaurantId(rest.id);

        // Load table details
        let loadedTableData = table || null;
        if (tableId) {
          const tableRes = await tableAPI.getTable(tableId);
          loadedTableData = tableRes.data;
          setTableData(loadedTableData);
        }

        // Load menu categories and items
        const [categoriesRes, itemsRes] = await Promise.all([
          menuAPI.getCategories(rest.id),
          menuAPI.getMenuItems(rest.id),
        ]);

        setCategories(categoriesRes.data || []);
        setMenuItems(itemsRes.data || []);

        // Select first category by default
        if (categoriesRes.data && categoriesRes.data.length > 0) {
          setSelectedCategory(categoriesRes.data[0].id);
        }

        // Load existing orders for this table if occupied
        if (tableId && loadedTableData?.status === 'occupied') {
          await loadExistingOrders(rest.id);
          await loadActiveSession(rest.id);
        }
      }
    } catch (error) {
      console.error('Load error:', error);
      Alert.alert('Error', 'Failed to load menu data');
    } finally {
      setLoading(false);
    }
  };

  const loadExistingOrders = async (restId: string) => {
    try {
      const ordersRes = await orderAPI.getRestaurantOrders(restId);
      const allOrders = ordersRes.data || [];
      
      // Filter orders for this table (dine_in orders with matching table number)
      const tableNumber = tableData?.number?.replace(/[^0-9]/g, '');
      const tableOrders = allOrders.filter((order: Order) => {
        if (order.order_type !== 'dine_in') return false;
        if (!order.table_number) return false;
        return order.table_number.replace(/[^0-9]/g, '') === tableNumber;
      }).filter((order: Order) => {
        // Only show active orders (not completed or cancelled)
        return !['completed', 'cancelled'].includes(order.status);
      });

      setExistingOrders(tableOrders);
    } catch (error) {
      console.error('Load orders error:', error);
    }
  };

  const loadActiveSession = async (restId: string) => {
    try {
      const sessionsRes = await tableAPI.getActiveSessions(restId);
      const sessions = sessionsRes.data || [];
      const tableSession = sessions.find((s: any) => s.table_id === tableId);
      if (tableSession) {
        setActiveSessionId(tableSession.id);
      }
    } catch (error) {
      console.error('Load session error:', error);
    }
  };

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
        return { backgroundColor: '#4CAF50', icon: 'checkmark-circle' };
      case 'error':
        return { backgroundColor: '#F44336', icon: 'close-circle' };
      case 'warning':
        return { backgroundColor: '#FF9800', icon: 'warning' };
      default:
        return { backgroundColor: '#4CAF50', icon: 'checkmark-circle' };
    }
  };

  const filteredItems = menuItems.filter((item) => {
    const matchesCategory = !selectedCategory || item.category_id === selectedCategory;
    const matchesSearch =
      !searchQuery ||
      item.name.toLowerCase().includes(searchQuery.toLowerCase());
    const isAvailable = item.is_available;
    return matchesCategory && matchesSearch && isAvailable;
  });

  const addToCart = (item: MenuItem) => {
    const existingItem = cart.find((ci) => ci.item.id === item.id);

    if (existingItem) {
      setCart(
        cart.map((ci) =>
          ci.item.id === item.id
            ? {
                ...ci,
                quantity: ci.quantity + 1,
                price: ci.price + (item.base_price || item.variants?.[0]?.price || 0),
              }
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
      const item = newCart[index].item;
      newCart[index].price =
        (item.base_price || item.variants?.[0]?.price || 0) * newCart[index].quantity;
    }
    setCart(newCart);
  };

  const calculateSubtotal = () => {
    return cart.reduce((sum, item) => sum + item.price, 0);
  };

  const calculateTotal = () => {
    const subtotal = calculateSubtotal();
    const tax = subtotal * 0.18; // 18% GST
    return subtotal + tax;
  };

  const handleCheckout = () => {
    if (cart.length === 0) {
      Alert.alert('Empty Cart', 'Please add items to cart');
      return;
    }
    setShowPaymentModal(true);
  };

  const handleClearTable = async () => {
    try {
      console.log('handleClearTable called', { tableId, activeSessionId });
      setLoading(true);
      
      if (!tableId) {
        console.error('Table ID is missing');
        showToast('Table ID is missing', 'error');
        setLoading(false);
        return;
      }
      
      const hasOrders = existingOrders.length > 0;
      
      // Calculate total bill from all orders (if any)
      const totalBill = existingOrders.reduce(
        (sum, order) => sum + order.total_amount,
        0
      );
      
      // Complete the session if it exists
      if (activeSessionId) {
        try {
          console.log('Completing session:', activeSessionId);
          await tableAPI.completeSession(activeSessionId, {
            total_amount: totalBill,
            payment_status: 'paid',
          });
          console.log('Session completed successfully');
        } catch (error) {
          console.error('Error completing session:', error);
          // Continue even if session completion fails
        }
      }
      
      // Mark all orders as completed (if any)
      if (hasOrders) {
        console.log('Completing orders:', existingOrders.length);
        for (const order of existingOrders) {
          try {
            await orderAPI.updateOrderStatus(order.id, 'completed');
            console.log(`Order ${order.id} completed`);
          } catch (error) {
            console.error(`Error completing order ${order.id}:`, error);
            // Continue with other orders even if one fails
          }
        }
      }
      
      // Update table status to available
      // Backend automatically resets: current_bill = 0, current_guests = None, occupied_since = None
      console.log('Updating table status to available:', tableId);
      await tableAPI.updateTableStatus(tableId, { status: 'available' });
      console.log('Table status updated successfully');
      
      // All operations completed successfully
      setLoading(false);
      
      // Show success message
      showToast('Table cleared and ready', 'success');
      
      // Navigate back to table layout screen after showing toast
      setTimeout(() => {
        console.log('Navigating back to table layout');
        navigation.goBack();
      }, 1000);
    } catch (error: any) {
      console.error('Clear table error:', error);
      setLoading(false);
      showToast(
        error.response?.data?.detail || 'Failed to clear table',
        'error'
      );
    }
  };

  const processPayment = async () => {
    try {
      if (!restaurantId || !tableData) {
        showToast('Missing restaurant or table information', 'error');
        return;
      }

      setLoading(true);
      
      // Check if there's an existing active order for this table
      const existingActiveOrder = existingOrders.find(
        (order) => order.status !== 'completed' && order.status !== 'cancelled'
      );

      // If there's an existing active order, add items to it instead of creating new order
      if (existingActiveOrder) {
        // Add items to existing order
        const itemsToAdd = cart.map((ci) => ({
          menu_item_id: ci.item.id,
          item_name: ci.item.name,
          quantity: ci.quantity,
          unit_price: ci.price / ci.quantity,
          total_price: ci.price,
          variant: ci.variant || null,
          customizations: ci.customizations || null,
        }));
        
        await orderAPI.addItemsToOrder(existingActiveOrder.id, itemsToAdd);
      } else {
        // Create new order only if no active order exists
        // Ensure table has an active session and is marked as occupied
        if (!activeSessionId) {
          try {
            // Try to load active session
            await loadActiveSession(restaurantId);
            
            // If still no session, start one
            if (!activeSessionId) {
              const guestCount = tableData.current_guests || 2;
              const sessionRes = await tableAPI.startSession({
                table_id: tableId,
                guest_count: guestCount,
              });
              setActiveSessionId(sessionRes.data.id);
            }
          } catch (error) {
            console.error('Error ensuring session exists:', error);
            // Continue anyway - order can still be created
          }
        }
        
        const orderData = {
          restaurant_id: restaurantId,
          order_type: 'dine_in',
          order_source: 'pos',
          table_id: tableId || null,
          table_number: tableData.number || null,
          items: cart.map((ci) => ({
            menu_item_id: ci.item.id,
            item_name: ci.item.name,
            quantity: ci.quantity,
            unit_price: ci.price / ci.quantity,
            total_price: ci.price,
            variant: ci.variant || null,
            customizations: ci.customizations || null,
          })),
          subtotal: calculateSubtotal(),
          discount_amount: 0.0,
          delivery_charges: 0.0,
          tax_amount: calculateSubtotal() * 0.18,
          total_amount: calculateTotal(),
          payment_method: paymentMethod,
          special_instructions: null,
        };

        await orderAPI.createOrder(orderData);
      }

      // Reload table data and orders to get updated current_bill and show new order
      if (tableId) {
        try {
          // Reload existing orders first (includes the new order)
          await loadExistingOrders(restaurantId);
          
          // Calculate total current bill from all active orders
          const ordersRes = await orderAPI.getRestaurantOrders(restaurantId);
          const allOrders = ordersRes.data || [];
          const tableNumber = tableData?.number?.replace(/[^0-9]/g, '');
          const tableOrders = allOrders.filter((order: Order) => {
            if (order.order_type !== 'dine_in') return false;
            if (!order.table_number) return false;
            return order.table_number?.replace(/[^0-9]/g, '') === tableNumber;
          }).filter((order: Order) => {
            return !['completed', 'cancelled'].includes(order.status);
          });
          
          const totalCurrentBill = tableOrders.reduce(
            (sum: number, order: Order) => sum + order.total_amount,
            0
          );
          
          // Reload table data to get updated current_bill
          const tableRes = await tableAPI.getTable(tableId);
          let updatedTableData = tableRes.data;
          
          setTableData({
            ...updatedTableData,
            current_bill: totalCurrentBill,
          });
        } catch (error) {
          console.error('Error reloading table data:', error);
        }
      }

      showToast('Payment successful! Order created.', 'success');
      setCart([]);
      setShowPaymentModal(false);
      
      // Stay on the table order screen so more orders can be added
    } catch (error: any) {
      showToast(error.response?.data?.detail || 'Failed to create order', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleReorder = async () => {
    // Only allow reorder for occupied tables
    if (tableData?.status !== 'occupied') {
      showToast('Reorder is only available for occupied tables', 'warning');
      return;
    }

    if (existingOrders.length === 0) {
      showToast('No previous orders to reorder', 'warning');
      return;
    }

    // Get all items from existing orders
    const itemsToAdd: CartItem[] = [];
    
    existingOrders.forEach((order) => {
      order.items?.forEach((orderItem) => {
        // Find menu item
        const menuItem = menuItems.find((mi) => mi.id === orderItem.menu_item_id);
        if (menuItem) {
          itemsToAdd.push({
            item: menuItem,
            quantity: orderItem.quantity,
            variant: orderItem.variant || undefined,
            customizations: orderItem.customizations || undefined,
            price: orderItem.total_price,
          });
        }
      });
    });

    // Merge with existing cart items
    const updatedCart = [...cart];
    
    itemsToAdd.forEach((itemToAdd) => {
      const existingIndex = updatedCart.findIndex(
        (ci) =>
          ci.item.id === itemToAdd.item.id &&
          ci.variant === itemToAdd.variant &&
          JSON.stringify(ci.customizations || []) === JSON.stringify(itemToAdd.customizations || [])
      );

      if (existingIndex >= 0) {
        // Update quantity and price for existing item
        updatedCart[existingIndex] = {
          ...updatedCart[existingIndex],
          quantity: updatedCart[existingIndex].quantity + itemToAdd.quantity,
          price: updatedCart[existingIndex].price + itemToAdd.price,
        };
      } else {
        // Add new item to cart
        updatedCart.push(itemToAdd);
      }
    });

    setCart(updatedCart);
    showToast('Items added to cart', 'success');
  };

  if (loading && !tableData) {
    return (
      <View style={[commonStyles.centered, { backgroundColor: colors.white }]}>
        <Text>Loading...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.content}>
        {/* Left Panel - Order Summary */}
        <View style={styles.leftPanel}>
          {/* Top Bar */}
          <View style={styles.topBar}>
            <TouchableOpacity onPress={() => navigation.goBack()}>
              <Ionicons name="arrow-back" size={24} color={colors.black} />
            </TouchableOpacity>
            <View style={styles.topBarCenter}>
              <Text style={styles.tableTitle}>
                {tableData?.number || 'Table'} {'>'}
              </Text>
              <Text style={styles.tableSubtitle}>
                Dine In
                {tableData?.current_guests ? ` - ${tableData.current_guests} Guests` : ''}
              </Text>
            </View>
            <View style={styles.topBarRight}>
              <TouchableOpacity style={styles.iconButton}>
                <Ionicons name="cash-outline" size={24} color={colors.black} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.iconButton}>
                <Ionicons name="print-outline" size={24} color={colors.black} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Action Buttons */}
          <View style={styles.actionButtons}>
            <TouchableOpacity
              style={[
                styles.actionBtn,
                (tableData?.status !== 'occupied' || existingOrders.length === 0) &&
                  styles.actionBtnDisabled,
              ]}
              onPress={handleReorder}
              disabled={tableData?.status !== 'occupied' || existingOrders.length === 0}
            >
              <Ionicons name="refresh" size={20} color={colors.black} />
              <Text style={styles.actionBtnText}>Reorder</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => {
                Alert.alert('Coming Soon', 'Split bill feature coming soon');
              }}
            >
              <Ionicons name="git-branch" size={20} color={colors.black} />
              <Text style={styles.actionBtnText}>Split</Text>
            </TouchableOpacity>
          </View>

          {/* Order Items */}
          <ScrollView style={styles.orderItems}>
            {/* Show existing orders if table is occupied and cart is empty */}
            {cart.length === 0 && existingOrders.length > 0 ? (
              <View>
                <Text style={styles.existingOrdersTitle}>Current Orders</Text>
                {existingOrders.map((order) => (
                  <View key={order.id} style={styles.existingOrderCard}>
                    <Text style={styles.existingOrderNumber}>
                      Order {order.order_number}
                    </Text>
                    {order.items?.map((orderItem, idx) => (
                      <View key={idx} style={styles.orderItem}>
                        <View style={styles.orderItemLeft}>
                          <Text style={styles.orderItemName}>
                            {orderItem.item_name}
                          </Text>
                          {orderItem.variant && (
                            <Text style={styles.orderItemModifier}>
                              - {orderItem.variant}
                            </Text>
                          )}
                          {orderItem.customizations &&
                            orderItem.customizations.map((mod, modIdx) => (
                              <Text key={modIdx} style={styles.orderItemModifier}>
                                - {mod}
                              </Text>
                            ))}
                        </View>
                        <View style={styles.orderItemRight}>
                          <Text style={styles.orderItemPrice}>
                            {orderItem.quantity} x ₹{orderItem.unit_price}
                          </Text>
                          <Text style={styles.orderItemTotal}>
                            ₹{orderItem.total_price}
                          </Text>
                        </View>
                      </View>
                    ))}
                    <View style={styles.orderTotalRow}>
                      <Text style={styles.orderTotalLabel}>Total:</Text>
                      <Text style={styles.orderTotalValue}>
                        ₹{order.total_amount}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            ) : cart.length === 0 ? (
              <View style={styles.emptyCart}>
                <Text style={styles.emptyCartText}>No items in order</Text>
              </View>
            ) : (
              cart.map((cartItem, index) => (
                <View key={index} style={styles.orderItem}>
                  <View style={styles.orderItemLeft}>
                    <Text style={styles.orderItemName}>{cartItem.item.name}</Text>
                    {cartItem.item.variants && cartItem.variant && (
                      <Text style={styles.orderItemModifier}>- {cartItem.variant}</Text>
                    )}
                    {cartItem.customizations &&
                      cartItem.customizations.map((mod, idx) => (
                        <Text key={idx} style={styles.orderItemModifier}>
                          - {mod}
                        </Text>
                      ))}
                  </View>
                  <View style={styles.orderItemRight}>
                    <View style={styles.cartItemControls}>
                      <TouchableOpacity
                        style={styles.qtyButton}
                        onPress={() => updateQuantity(index, -1)}
                      >
                        <Ionicons name="remove" size={16} color={colors.black} />
                      </TouchableOpacity>
                      <Text style={styles.cartQty}>{cartItem.quantity}</Text>
                      <TouchableOpacity
                        style={styles.qtyButton}
                        onPress={() => updateQuantity(index, 1)}
                      >
                        <Ionicons name="add" size={16} color={colors.black} />
                      </TouchableOpacity>
                    </View>
                    <Text style={styles.orderItemPrice}>
                      ₹{cartItem.price.toFixed(2)}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </ScrollView>

          {/* Order Summary */}
          <View style={styles.orderSummary}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Subtotal:</Text>
              <Text style={styles.summaryValue}>₹{calculateSubtotal().toFixed(2)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Total:</Text>
              <Text style={styles.summaryValue}>₹{calculateTotal().toFixed(2)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Amount Due:</Text>
              <Text style={styles.summaryValue}>₹{calculateTotal().toFixed(2)}</Text>
            </View>
          </View>

          {/* Checkout Button */}
          <TouchableOpacity
            style={[styles.checkoutButton, cart.length === 0 && styles.checkoutButtonDisabled]}
            onPress={handleCheckout}
            disabled={cart.length === 0 || loading}
          >
            <Text style={styles.checkoutButtonText}>
              {loading ? 'Processing...' : `Checkout ₹ ${calculateTotal().toFixed(2)} >`}
            </Text>
          </TouchableOpacity>
          
          {/* Clear Table Button - Show for occupied tables (with or without orders) */}
          {tableData?.status === 'occupied' && (
            <TouchableOpacity
              style={[styles.clearTableButton, loading && styles.clearTableButtonDisabled]}
              onPress={() => {
                if (loading) return;
                setShowClearTableModal(true);
              }}
              disabled={loading}
              activeOpacity={0.7}
            >
              <Text style={styles.clearTableButtonText}>
                {loading ? 'Processing...' : 'Clear Table & Pay'}
              </Text>
            </TouchableOpacity>
          )}

          {/* Bottom Bar */}
          <View style={styles.bottomBar}>
            <View style={styles.bottomBarLeft}>
              <Ionicons name="menu" size={20} color={colors.blackLight} />
              <Text style={styles.bottomBarText}>Table Order</Text>
            </View>
            <View style={styles.bottomBarCenter}>
              <Text style={styles.bottomBarText}>SEAT</Text>
              <View style={styles.quantityControl}>
                <TouchableOpacity style={styles.qtyButton}>
                  <Ionicons name="remove" size={16} color={colors.black} />
                </TouchableOpacity>
                <Text style={styles.qtyValue}>1</Text>
                <TouchableOpacity style={styles.qtyButton}>
                  <Ionicons name="add" size={16} color={colors.black} />
                </TouchableOpacity>
              </View>
              <Text style={styles.bottomBarText}>COURSE</Text>
              <View style={styles.quantityControl}>
                <TouchableOpacity style={styles.qtyButton}>
                  <Ionicons name="remove" size={16} color={colors.black} />
                </TouchableOpacity>
                <Text style={styles.qtyValue}>1</Text>
                <TouchableOpacity style={styles.qtyButton}>
                  <Ionicons name="add" size={16} color={colors.black} />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>

        {/* Right Panel - Menu */}
        <View style={styles.rightPanel}>
          {/* Category Tabs */}
          <View style={styles.categoryTabs}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {categories.map((category) => (
                <TouchableOpacity
                  key={category.id}
                  style={[
                    styles.categoryTab,
                    selectedCategory === category.id && styles.categoryTabActive,
                  ]}
                  onPress={() => setSelectedCategory(category.id)}
                >
                  <Text
                    style={[
                      styles.categoryTabText,
                      selectedCategory === category.id && styles.categoryTabTextActive,
                    ]}
                  >
                    {category.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* Search Bar */}
          <View style={styles.searchContainer}>
            <Ionicons name="search" size={20} color={colors.blackLight} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search"
              placeholderTextColor={colors.blackLight}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>

          {/* Menu Items Grid */}
          <ScrollView style={styles.menuScroll} contentContainerStyle={styles.menuGrid}>
            {filteredItems.length === 0 ? (
              <View style={styles.emptyMenu}>
                <Text style={styles.emptyMenuText}>No items found</Text>
              </View>
            ) : (
              filteredItems.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={styles.menuItemCard}
                  onPress={() => addToCart(item)}
                  activeOpacity={0.7}
                >
                  {item.image_url ? (
                    <Image
                      source={{ uri: item.image_url }}
                      style={styles.menuItemImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.menuItemImagePlaceholder}>
                      <Ionicons name="image-outline" size={32} color={colors.blackLight} />
                    </View>
                  )}
                  <Text style={styles.menuItemName} numberOfLines={2}>
                    {item.name}
                  </Text>
                  <Text style={styles.menuItemPrice}>
                    ₹{item.base_price || item.variants?.[0]?.price || 0}
                  </Text>
                  {item.type === 'veg' && (
                    <View style={styles.vegBadge}>
                      <Text style={styles.vegBadgeText}>🟢</Text>
                    </View>
                  )}
                  {item.type === 'non_veg' && (
                    <View style={styles.nonVegBadge}>
                      <Text style={styles.nonVegBadgeText}>🔴</Text>
                    </View>
                  )}
                </TouchableOpacity>
              ))
            )}
          </ScrollView>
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
                  {method === 'cash'
                    ? '💵 Cash'
                    : method === 'upi'
                    ? '📱 UPI'
                    : '💳 Card'}
                </Text>
                {paymentMethod === method && (
                  <Ionicons name="checkmark-circle" size={24} color={colors.blue} />
                )}
              </TouchableOpacity>
            ))}

            <View style={styles.modalTotal}>
              <Text style={styles.modalTotalLabel}>Total Amount:</Text>
              <Text style={styles.modalTotalAmount}>₹{calculateTotal().toFixed(2)}</Text>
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

      {/* Clear Table Confirmation Modal */}
      <Modal
        visible={showClearTableModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowClearTableModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Clear Table</Text>
            <Text style={styles.modalMessage}>
              {existingOrders.length > 0
                ? 'Complete payment and clear this table?'
                : 'Clear this table? (No orders to complete)'}
            </Text>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonCancel]}
                onPress={() => setShowClearTableModal(false)}
              >
                <Text style={styles.modalButtonCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonConfirm]}
                onPress={() => {
                  setShowClearTableModal(false);
                  handleClearTable();
                }}
                disabled={loading}
              >
                <Text style={styles.modalButtonConfirmText}>
                  {loading ? 'Processing...' : 'Clear Table'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Toast Notification */}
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a1a', // Dark background like in image
  },
  content: {
    flex: 1,
    flexDirection: 'row',
  },
  // Left Panel Styles
  leftPanel: {
    width: 400,
    backgroundColor: '#f5f5f5',
    borderRightWidth: 1,
    borderRightColor: colors.blackLighter,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.blackLighter,
  },
  topBarCenter: {
    flex: 1,
    alignItems: 'center',
  },
  tableTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.black,
  },
  tableSubtitle: {
    fontSize: 14,
    color: colors.blackLight,
  },
  topBarRight: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  iconButton: {
    padding: spacing.xs,
  },
  actionButtons: {
    flexDirection: 'row',
    padding: spacing.md,
    gap: spacing.md,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: borderRadius.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.blackLighter,
  },
  actionBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.black,
  },
  orderItems: {
    flex: 1,
    padding: spacing.md,
  },
  emptyCart: {
    padding: spacing.xl,
    alignItems: 'center',
  },
  emptyCartText: {
    fontSize: 16,
    color: colors.blackLight,
  },
  orderItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.blackLighter,
  },
  orderItemLeft: {
    flex: 1,
  },
  orderItemName: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.black,
    marginBottom: spacing.xs,
  },
  orderItemModifier: {
    fontSize: 14,
    color: colors.blackLight,
    marginBottom: 2,
  },
  orderItemRight: {
    alignItems: 'flex-end',
  },
  orderItemPrice: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.black,
  },
  orderSummary: {
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.blackLighter,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  summaryLabel: {
    fontSize: 16,
    color: colors.black,
  },
  summaryValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.black,
  },
  checkoutButton: {
    margin: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: '#4CAF50',
    alignItems: 'center',
  },
  checkoutButtonDisabled: {
    opacity: 0.5,
  },
  checkoutButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.white,
  },
  bottomBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.blackLighter,
    backgroundColor: '#e0e0e0',
  },
  bottomBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  bottomBarCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  bottomBarText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.black,
  },
  quantityControl: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.white,
    borderRadius: borderRadius.sm,
    padding: spacing.xs,
  },
  qtyValue: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.black,
    minWidth: 20,
    textAlign: 'center',
  },
  // Right Panel Styles
  rightPanel: {
    flex: 1,
    backgroundColor: '#1a1a1a',
  },
  categoryTabs: {
    backgroundColor: '#2a2a2a',
    borderBottomWidth: 1,
    borderBottomColor: colors.blackLighter,
  },
  categoryTab: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  categoryTabActive: {
    borderBottomColor: '#4CAF50',
  },
  categoryTabText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.blackLight,
  },
  categoryTabTextActive: {
    color: '#4CAF50',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: '#2a2a2a',
    margin: spacing.md,
    borderRadius: borderRadius.md,
    gap: spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: colors.white,
  },
  menuScroll: {
    flex: 1,
  },
  menuGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: spacing.md,
    gap: spacing.md,
  },
  emptyMenu: {
    padding: spacing.xl,
    alignItems: 'center',
  },
  emptyMenuText: {
    fontSize: 16,
    color: colors.blackLight,
  },
  menuItemCard: {
    width: '47%',
    backgroundColor: '#2a2a2a',
    borderRadius: borderRadius.md,
    marginBottom: spacing.md,
    overflow: 'hidden',
    position: 'relative',
  },
  menuItemImage: {
    width: '100%',
    height: 120,
    backgroundColor: colors.blackLighter,
  },
  menuItemImagePlaceholder: {
    width: '100%',
    height: 120,
    backgroundColor: colors.blackLighter,
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuItemName: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.white,
    padding: spacing.sm,
    textAlign: 'center',
  },
  menuItemPrice: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#4CAF50',
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.sm,
    textAlign: 'center',
  },
  vegBadge: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
  },
  vegBadgeText: {
    fontSize: 16,
  },
  nonVegBadge: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
  },
  nonVegBadgeText: {
    fontSize: 16,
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
  modalMessage: {
    fontSize: 16,
    color: colors.black,
    marginBottom: spacing.lg,
    textAlign: 'center',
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
  // Toast Styles
  toastContainer: {
    position: 'absolute',
    top: 60,
    left: spacing.md,
    right: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
    gap: spacing.sm,
    zIndex: 9999,
  },
  toastText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: colors.white,
  },
  toastClose: {
    padding: spacing.xs,
  },
  // Existing Orders Styles
  existingOrdersTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.black,
    marginBottom: spacing.md,
  },
  existingOrderCard: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.blackLighter,
  },
  existingOrderNumber: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.blue,
    marginBottom: spacing.sm,
  },
  orderTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.blackLighter,
  },
  orderTotalLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.black,
  },
  orderTotalValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.blue,
  },
  orderItemTotal: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.black,
    marginTop: spacing.xs,
  },
  cartItemControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.xs,
  },
  cartQty: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.black,
    minWidth: 30,
    textAlign: 'center',
  },
  qtyButton: {
    padding: spacing.xs,
    backgroundColor: colors.white,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: colors.blackLighter,
  },
  actionBtnDisabled: {
    opacity: 0.5,
  },
  clearTableButton: {
    margin: spacing.md,
    marginTop: spacing.sm,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: '#FF9800',
    alignItems: 'center',
  },
  clearTableButtonDisabled: {
    opacity: 0.5,
  },
  clearTableButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.white,
  },
});


