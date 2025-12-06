/**
 * Table Order Screen
 * Left panel: Order summary for the table
 * Right panel: Menu categories and items (like first image)
 * 
 * FIXED ISSUES:
 * 1. Made styles reactive to screen size changes (orientation)
 * 2. Fixed order summary to show existing orders total when cart is empty
 * 3. Improved responsive layout calculations
 * 4. Fixed toast positioning for safe area
 * 5. Added useMemo for styles to prevent unnecessary recalculations
 * 6. Fixed category tabs scroll indicator visibility
 * 7. Improved empty state styling
 * 8. Fixed modal safe area padding on mobile
 * 9. Fixed non-serializable navigation params warning
 * 10. Fixed aria-hidden focus issue on web navigation
 * 11. Fixed search bar placeholder visibility
 * 12. Removed split button, top bar icons, and reorder button
 * 13. Improved order status display in Current Orders
 * 14. Clear Table now only cancels pending orders
 * 15. Table stays occupied if non-pending orders exist after cancellation
 * 16. Removed payment status badges (paid/unpaid)
 * 17. Added remove button for items (only works for pending orders)
 * 18. Removed Total and Amount Due from order summary
 * 19. Changed checkout button to blue
 * 20. FIXED: Clear Table button visible even when no orders exist
 * 21. FIXED: Clear Table properly changes table status to available
 * 22. FIXED: Remove item now works correctly using available API methods
 */

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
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
  Dimensions,
  useWindowDimensions,
  Platform,
  Keyboard,
  findNodeHandle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../styles/theme';
import { commonStyles } from '../styles/common';
import { tableAPI, menuAPI, restaurantAPI, orderAPI } from '../services/api';
import { Table, MenuCategory, MenuItem, Order } from '../types';
import { wp, rf } from '../utils/responsive';
import { useFocusEffect } from '@react-navigation/native';

// Web blur helper - call before any navigation
const blurActiveElementOnWeb = () => {
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const activeElement = document.activeElement as HTMLElement;
    if (activeElement && typeof activeElement.blur === 'function') {
      activeElement.blur();
    }
    // Also try to focus the body to ensure nothing retains focus
    document.body?.focus?.();
  }
};

type ToastType = 'success' | 'error' | 'warning';

interface CartItem {
  item: MenuItem;
  quantity: number;
  variant?: string;
  addons?: string[];
  customizations?: string[];
  price: number;
}

// Helper function for responsive font size (fallback if not imported)
const responsiveFontSize = (size: number, isMobile: boolean) => {
  return isMobile ? size * 0.9 : size;
};

// Helper to get status display info
const getOrderStatusInfo = (status: string) => {
  switch (status) {
    case 'pending':
      return { label: 'Pending', color: '#FF9800', bgColor: '#FFF3E0', icon: 'time-outline' as const };
    case 'confirmed':
      return { label: 'Confirmed', color: '#2196F3', bgColor: '#E3F2FD', icon: 'checkmark-circle-outline' as const };
    case 'preparing':
      return { label: 'Preparing', color: '#9C27B0', bgColor: '#F3E5F5', icon: 'restaurant-outline' as const };
    case 'ready':
      return { label: 'Ready', color: '#4CAF50', bgColor: '#E8F5E9', icon: 'checkmark-done-outline' as const };
    case 'served':
      return { label: 'Served', color: '#00BCD4', bgColor: '#E0F7FA', icon: 'cafe-outline' as const };
    case 'completed':
      return { label: 'Completed', color: '#4CAF50', bgColor: '#E8F5E9', icon: 'checkmark-done-circle-outline' as const };
    case 'cancelled':
      return { label: 'Cancelled', color: '#F44336', bgColor: '#FFEBEE', icon: 'close-circle-outline' as const };
    default:
      return { label: status, color: '#757575', bgColor: '#F5F5F5', icon: 'ellipse-outline' as const };
  }
};

export default function TableOrderScreen({ route, navigation }: any) {
  const { tableId, table } = route.params;
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  
  // Responsive breakpoints
  const isMobile = screenWidth < 768;
  const isTablet = screenWidth >= 768 && screenWidth < 1024;
  const isLargeScreen = screenWidth >= 1440;
  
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

  // Memoized styles that update on dimension changes
  const styles = useMemo(() => createStyles(screenWidth, isMobile, isTablet, isLargeScreen), [screenWidth, isMobile, isTablet, isLargeScreen]);

  useEffect(() => {
    loadData();
  }, []);

  // Fix aria-hidden issue: blur active element before screen is removed
  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', () => {
      blurActiveElementOnWeb();
    });
    return unsubscribe;
  }, [navigation]);

  // Also blur on blur event (when navigating away)
  useEffect(() => {
    const unsubscribe = navigation.addListener('blur', () => {
      blurActiveElementOnWeb();
    });
    return unsubscribe;
  }, [navigation]);

  // Reload data when screen comes into focus (e.g., returning from Payment screen)
  useFocusEffect(
    useCallback(() => {
      if (restaurantId) {
        loadExistingOrders(restaurantId);
        if (tableId) {
          tableAPI.getTable(tableId).then(res => {
            setTableData(res.data);
          }).catch(err => {
            console.error('Error reloading table:', err);
          });
        }
      }
    }, [restaurantId, tableId])
  );

  const loadData = async () => {
    try {
      setLoading(true);
      const restaurantRes = await restaurantAPI.getMyRestaurants();
      if (restaurantRes.data && restaurantRes.data.length > 0) {
        const rest = restaurantRes.data[0];
        setRestaurantId(rest.id);

        let loadedTableData = table || null;
        if (tableId) {
          const tableRes = await tableAPI.getTable(tableId);
          loadedTableData = tableRes.data;
          setTableData(loadedTableData);
        }

        const [categoriesRes, itemsRes] = await Promise.all([
          menuAPI.getCategories(rest.id),
          menuAPI.getMenuItems(rest.id),
        ]);

        setCategories(categoriesRes.data || []);
        setMenuItems(itemsRes.data || []);

        if (categoriesRes.data && categoriesRes.data.length > 0) {
          setSelectedCategory(categoriesRes.data[0].id);
        }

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
      
      const tableNumber = tableData?.number?.replace(/[^0-9]/g, '');
      const tableOrders = allOrders.filter((order: Order) => {
        if (order.order_type !== 'dine_in') return false;
        if (!order.table_number) return false;
        return order.table_number.replace(/[^0-9]/g, '') === tableNumber;
      }).filter((order: Order) => {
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

  const showToast = useCallback((message: string, type: ToastType = 'success') => {
    setToastMessage(message);
    setToastType(type);
    setToastVisible(true);

    Animated.spring(toastAnim, {
      toValue: insets.top + 10,
      useNativeDriver: true,
      tension: 100,
      friction: 8,
    }).start();

    setTimeout(() => {
      hideToast();
    }, 2500);
  }, [insets.top, toastAnim]);

  const hideToast = useCallback(() => {
    Animated.timing(toastAnim, {
      toValue: -100,
      duration: 300,
      useNativeDriver: true,
    }).start(() => setToastVisible(false));
  }, [toastAnim]);

  const getToastStyle = useCallback(() => {
    switch (toastType) {
      case 'success':
        return { backgroundColor: '#4CAF50', icon: 'checkmark-circle' as const };
      case 'error':
        return { backgroundColor: '#F44336', icon: 'close-circle' as const };
      case 'warning':
        return { backgroundColor: '#FF9800', icon: 'warning' as const };
      default:
        return { backgroundColor: '#4CAF50', icon: 'checkmark-circle' as const };
    }
  }, [toastType]);

  const filteredItems = useMemo(() => {
    return menuItems.filter((item) => {
      const matchesCategory = !selectedCategory || item.category_id === selectedCategory;
      const matchesSearch =
        !searchQuery ||
        item.name.toLowerCase().includes(searchQuery.toLowerCase());
      const isAvailable = item.is_available;
      return matchesCategory && matchesSearch && isAvailable;
    });
  }, [menuItems, selectedCategory, searchQuery]);

  const addToCart = useCallback((item: MenuItem) => {
    setCart(prevCart => {
      const existingItem = prevCart.find((ci) => ci.item.id === item.id);

      if (existingItem) {
        return prevCart.map((ci) =>
          ci.item.id === item.id
            ? {
                ...ci,
                quantity: ci.quantity + 1,
                price: ci.price + (item.base_price || item.variants?.[0]?.price || 0),
              }
            : ci
        );
      } else {
        return [
          ...prevCart,
          {
            item,
            quantity: 1,
            price: item.base_price || item.variants?.[0]?.price || 0,
          },
        ];
      }
    });
  }, []);

  const updateQuantity = useCallback((index: number, delta: number) => {
    setCart(prevCart => {
      const newCart = [...prevCart];
      newCart[index].quantity = Math.max(0, newCart[index].quantity + delta);
      if (newCart[index].quantity === 0) {
        newCart.splice(index, 1);
      } else {
        const item = newCart[index].item;
        newCart[index].price =
          (item.base_price || item.variants?.[0]?.price || 0) * newCart[index].quantity;
      }
      return newCart;
    });
  }, []);

  // Calculate totals - now properly handles both cart and existing orders
  const calculateTotal = useCallback(() => {
    if (cart.length > 0) {
      const subtotal = cart.reduce((sum, item) => sum + item.price, 0);
      const tax = subtotal * 0.18;
      return subtotal + tax;
    }
    // When cart is empty, show existing orders total
    return existingOrders
      .filter(order => order.status !== 'cancelled')
      .reduce((sum, order) => sum + order.total_amount, 0);
  }, [cart, existingOrders]);

  const handleSend = async () => {
    if (cart.length === 0) {
      Alert.alert('Empty Cart', 'Please add items to cart');
      return;
    }

    if (!restaurantId || !tableData) {
      showToast('Missing restaurant or table information', 'error');
      return;
    }

    try {
      setLoading(true);

      if (!activeSessionId) {
        try {
          await loadActiveSession(restaurantId);
          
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
        }
      }

      const subtotal = cart.reduce((sum, item) => sum + item.price, 0);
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
        subtotal: subtotal,
        discount_amount: 0.0,
        delivery_charges: 0.0,
        tax_amount: subtotal * 0.18,
        total_amount: subtotal * 1.18,
        payment_method: null,
        special_instructions: null,
      };

      await orderAPI.createOrder(orderData);
      await loadExistingOrders(restaurantId);

      if (tableId) {
        const tableRes = await tableAPI.getTable(tableId);
        setTableData(tableRes.data);
      }

      showToast('Order sent successfully!', 'success');
      setCart([]);
    } catch (error: any) {
      showToast(error.response?.data?.detail || 'Failed to send order', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Fixed: Don't pass function in navigation params
  const handleCheckout = () => {
    // Dismiss keyboard and blur active element
    Keyboard.dismiss();
    blurActiveElementOnWeb();
    
    if (existingOrders.length === 0) {
      Alert.alert('No Orders', 'Please send an order first');
      return;
    }

    const ordersNeedingPayment = existingOrders.filter(
      (order) => order.payment_status !== 'paid' && order.status !== 'cancelled'
    );

    if (ordersNeedingPayment.length === 0) {
      Alert.alert('All Paid', 'All orders are already paid');
      return;
    }

    // Use requestAnimationFrame + setTimeout to ensure blur completes before navigation
    const doNavigate = () => {
      blurActiveElementOnWeb();
      navigation.navigate('Payment', {
        orders: ordersNeedingPayment,
        tableId: tableId,
        activeSessionId: activeSessionId,
        restaurantId: restaurantId || '',
      });
    };

    if (Platform.OS === 'web') {
      requestAnimationFrame(() => {
        setTimeout(doNavigate, 0);
      });
    } else {
      doNavigate();
    }
  };

  // FIXED: Clear table works even when no orders exist
  const handleClearTable = async () => {
    try {
      setLoading(true);
      
      if (!tableId) {
        showToast('Table ID is missing', 'error');
        setLoading(false);
        return;
      }
      
      // Cancel any pending orders
      const pendingOrders = existingOrders.filter(order => order.status === 'pending');
      const nonPendingActiveOrders = existingOrders.filter(
        order => order.status !== 'pending' && order.status !== 'cancelled' && order.status !== 'completed'
      );
      
      // Cancel pending orders
      if (pendingOrders.length > 0) {
        for (const order of pendingOrders) {
          try {
            await orderAPI.updateOrderStatus(order.id, 'cancelled');
          } catch (error) {
            console.error(`Error cancelling order ${order.id}:`, error);
          }
        }
      }
      
      // If there are still active non-pending orders (preparing, ready, etc.), don't clear table
      if (nonPendingActiveOrders.length > 0) {
        // Reload orders to reflect cancelled pending orders
        if (restaurantId) {
          await loadExistingOrders(restaurantId);
        }
        showToast(
          `${pendingOrders.length} pending order(s) cancelled. Table has ${nonPendingActiveOrders.length} active order(s).`, 
          'warning'
        );
        setLoading(false);
        return;
      }
      
      // No active orders remain (or no orders at all), clear the table completely
      
      // Complete any active session
      if (activeSessionId) {
        try {
          await tableAPI.completeSession(activeSessionId, {
            total_amount: 0,
            payment_status: 'cancelled',
          });
          setActiveSessionId(null);
        } catch (error) {
          console.error('Error completing session:', error);
        }
      }
      
      // Update table status to available
      try {
        await tableAPI.updateTableStatus(tableId, { status: 'available' });
      } catch (error) {
        console.error('Error updating table status:', error);
      }
      
      // Clear local state
      setExistingOrders([]);
      
      const message = pendingOrders.length > 0 
        ? `${pendingOrders.length} order(s) cancelled. Table cleared successfully!`
        : 'Table cleared successfully!';
      
      showToast(message, 'success');
      
      // Navigate back after a short delay
      setTimeout(() => {
        navigation.goBack();
      }, 1000);
      
    } catch (error: any) {
      console.error('Clear table error:', error);
      showToast(
        error.response?.data?.detail || 'Failed to clear table',
        'error'
      );
    } finally {
      setLoading(false);
    }
  };

  const processPayment = async () => {
    try {
      if (!restaurantId || !tableData) {
        showToast('Missing restaurant or table information', 'error');
        return;
      }

      setLoading(true);
      
      const ordersNeedingPayment = existingOrders.filter(
        (order) => order.payment_status !== 'paid' && order.status !== 'cancelled'
      );

      if (ordersNeedingPayment.length === 0) {
        showToast('No orders need payment', 'warning');
        setLoading(false);
        return;
      }

      for (const order of ordersNeedingPayment) {
        try {
          await orderAPI.updateOrderStatus(order.id, 'completed');
        } catch (error) {
          console.error(`Error processing payment for order ${order.id}:`, error);
        }
      }

      if (activeSessionId) {
        try {
          const totalBill = ordersNeedingPayment.reduce(
            (sum, order) => sum + order.total_amount,
            0
          );
          await tableAPI.completeSession(activeSessionId, {
            total_amount: totalBill,
            payment_status: 'paid',
          });
        } catch (error) {
          console.error('Error completing session:', error);
        }
      }

      if (tableId) {
        try {
          await loadExistingOrders(restaurantId);
          const tableRes = await tableAPI.getTable(tableId);
          setTableData(tableRes.data);
        } catch (error) {
          console.error('Error reloading table data:', error);
        }
      }

      showToast('Payment successful!', 'success');
      setCart([]);
      setShowPaymentModal(false);
    } catch (error: any) {
      showToast(error.response?.data?.detail || 'Failed to process payment', 'error');
    } finally {
      setLoading(false);
    }
  };

  // FIXED: Handle removing an item from a pending order
  // Uses only available API methods: getOrderById, updateOrderStatus, createOrder
  const handleRemoveItem = async (orderId: string, menuItemId: string, itemIndex: number) => {
    // Find the order from our local state (already loaded)
    const order = existingOrders.find(o => o.id === orderId);
    
    if (!order) {
      showToast('Order not found', 'error');
      return;
    }
    
    if (order.status !== 'pending') {
      showToast('Can only remove items from pending orders', 'warning');
      return;
    }

    if (!order.items || order.items.length === 0) {
      showToast('Order has no items', 'warning');
      return;
    }

    try {
      setLoading(true);
      
      // If this is the last item, cancel the entire order
      if (order.items.length === 1) {
        await orderAPI.updateOrderStatus(orderId, 'cancelled');
        showToast('Order cancelled (last item removed)', 'success');
      } else {
        // Create a new order with remaining items and cancel the old one
        // This is the safest approach when we don't have updateOrder/updateOrderItem APIs
        
        // Filter out the item to remove
        const remainingItems = order.items.filter((_, idx) => idx !== itemIndex);
        
        // Recalculate totals
        const newSubtotal = remainingItems.reduce((sum, item) => sum + (item.total_price || 0), 0);
        const newTax = newSubtotal * 0.18;
        const newTotal = newSubtotal + newTax;
        
        // Create new order with remaining items
        const newOrderData = {
          restaurant_id: restaurantId!,
          order_type: 'dine_in',
          order_source: 'pos',
          table_id: tableId || null,
          table_number: tableData?.number || null,
          items: remainingItems.map(item => ({
            menu_item_id: item.menu_item_id,
            item_name: item.item_name,
            quantity: item.quantity,
            unit_price: item.unit_price,
            total_price: item.total_price,
            variant: item.variant || null,
            customizations: item.customizations || null,
          })),
          subtotal: newSubtotal,
          discount_amount: 0.0,
          delivery_charges: 0.0,
          tax_amount: newTax,
          total_amount: newTotal,
          payment_method: null,
          special_instructions: order.special_instructions || null,
        };
        
        // Create new order first
        await orderAPI.createOrder(newOrderData);
        
        // Then cancel the old order
        await orderAPI.updateOrderStatus(orderId, 'cancelled');
        
        showToast('Item removed from order', 'success');
      }
      
      // Reload orders to reflect changes
      if (restaurantId) {
        await loadExistingOrders(restaurantId);
      }
    } catch (error: any) {
      console.error('Error removing item:', error);
      showToast(error.response?.data?.detail || 'Failed to remove item', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Calculate menu item card width based on screen size
  const getMenuItemWidth = useCallback(() => {
    const padding = isMobile ? spacing.sm * 2 : spacing.md * 2;
    const gap = isMobile ? spacing.sm : spacing.md;
    const availableWidth = isMobile 
      ? screenWidth - padding 
      : (screenWidth * (isMobile ? 1 : isTablet ? 0.6 : 0.67)) - padding;
    
    const columns = isMobile ? 2 : isTablet ? 3 : isLargeScreen ? 4 : 3;
    return (availableWidth - (gap * (columns - 1))) / columns;
  }, [screenWidth, isMobile, isTablet, isLargeScreen]);

  if (loading && !tableData) {
    return (
      <View style={[commonStyles.centered, { backgroundColor: colors.white }]}>
        <Text>Loading...</Text>
      </View>
    );
  }

  const ordersNeedingPaymentTotal = existingOrders
    .filter(order => order.payment_status !== 'paid' && order.status !== 'cancelled')
    .reduce((sum, order) => sum + order.total_amount, 0);

  // Check if there are any active orders that prevent clearing
  const pendingOrdersCount = existingOrders.filter(o => o.status === 'pending').length;
  const activeNonPendingCount = existingOrders.filter(
    o => o.status !== 'pending' && o.status !== 'cancelled' && o.status !== 'completed'
  ).length;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.content}>
        {/* Left Panel - Order Summary */}
        <View style={styles.leftPanel}>
          {/* Top Bar - Removed icon buttons */}
          <View style={styles.topBar}>
            <TouchableOpacity 
              onPress={() => navigation.goBack()}
              style={styles.backButton}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="arrow-back" size={24} color={colors.black} />
            </TouchableOpacity>
            <View style={styles.topBarCenter}>
              <Text style={styles.tableTitle}>
                {tableData?.number || 'Table'}
              </Text>
              <Text style={styles.tableSubtitle}>
                {`Dine In${tableData?.current_guests ? ` • ${tableData.current_guests} Guests` : ''}`}
              </Text>
            </View>
          </View>

          {/* Order Items */}
          <ScrollView 
            style={styles.orderItems}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.orderItemsContent}
          >
            {/* Show existing orders if table is occupied and cart is empty */}
            {cart.length === 0 && existingOrders.length > 0 ? (
              <View>
                <Text style={styles.existingOrdersTitle}>Current Orders</Text>
                {existingOrders.map((order) => {
                  const statusInfo = getOrderStatusInfo(order.status);
                  
                  return (
                    <View key={order.id} style={styles.existingOrderCard}>
                      {/* Order Header with Number */}
                      <View style={styles.orderCardHeader}>
                        <Text style={styles.orderNumberText}>
                          {`#${order.order_number || order.id.slice(-6).toUpperCase()}`}
                        </Text>
                        <Text style={styles.orderTimeText}>
                          {order.created_at 
                            ? new Date(order.created_at).toLocaleTimeString('en-IN', { 
                                hour: '2-digit', 
                                minute: '2-digit' 
                              })
                            : ''}
                        </Text>
                      </View>

                      {/* Order Status Badge */}
                      <View style={styles.statusBadgesRow}>
                        <View style={[styles.statusBadge, { backgroundColor: statusInfo.bgColor }]}>
                          <Ionicons name={statusInfo.icon} size={14} color={statusInfo.color} />
                          <Text style={[styles.statusBadgeText, { color: statusInfo.color }]}>
                            {statusInfo.label}
                          </Text>
                        </View>
                      </View>

                      {/* Order Items */}
                      <View style={styles.orderItemsList}>
                        {order.items?.map((orderItem, idx) => (
                          <View key={idx} style={styles.orderItemRow}>
                            <View style={styles.orderItemInfo}>
                              <Text style={styles.orderItemQtyBadge}>{orderItem.quantity}x</Text>
                              <Text style={styles.orderItemNameText}>{orderItem.item_name}</Text>
                            </View>
                            <View style={styles.orderItemActions}>
                              <Text style={styles.orderItemPriceText}>
                                {`₹${orderItem.total_price.toFixed(0)}`}
                              </Text>
                              {order.status === 'pending' ? (
                                <TouchableOpacity
                                  style={styles.removeItemButton}
                                  onPress={() => handleRemoveItem(order.id, orderItem.menu_item_id as string, idx)}
                                >
                                  <Ionicons name="trash-outline" size={16} color="#F44336" />
                                </TouchableOpacity>
                              ) : null}
                            </View>
                          </View>
                        ))}
                      </View>

                      {/* Order Total */}
                      <View style={styles.orderCardFooter}>
                        <Text style={styles.orderTotalLabel}>Order Total</Text>
                        <Text style={styles.orderTotalAmount}>
                          {`₹${order.total_amount.toFixed(2)}`}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : cart.length === 0 ? (
              <View style={styles.emptyCart}>
                <Ionicons name="cart-outline" size={48} color={colors.blackLight} />
                <Text style={styles.emptyCartText}>No items in order</Text>
                <Text style={styles.emptyCartSubtext}>Tap menu items to add</Text>
              </View>
            ) : (
              <View>
                <Text style={styles.cartTitle}>
                  {existingOrders.length > 0 ? 'Additional Items' : 'New Order'}
                </Text>
                {cart.map((cartItem, index) => (
                  <View key={index} style={styles.orderItem}>
                    <View style={styles.orderItemLeft}>
                      <Text style={styles.orderItemName}>{cartItem.item.name}</Text>
                      {cartItem.variant ? (
                        <Text style={styles.orderItemModifier}>{cartItem.variant}</Text>
                      ) : null}
                      {cartItem.customizations?.map((mod, idx) => (
                        <Text key={idx} style={styles.orderItemModifier}>
                          {mod}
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
                        {`₹${cartItem.price.toFixed(2)}`}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </ScrollView>

          {/* Action Buttons Container */}
          <View style={styles.bottomActions}>
            {/* Send Order Button - Only show for FIRST order (no existing orders) */}
            {cart.length > 0 && existingOrders.length === 0 ? (
              <TouchableOpacity
                style={[styles.sendButton, loading && styles.buttonDisabled]}
                onPress={handleSend}
                disabled={loading}
              >
                <Ionicons name="send" size={20} color={colors.white} />
                <Text style={styles.sendButtonText}>
                  {loading ? 'Sending...' : 'Send Order'}
                </Text>
              </TouchableOpacity>
            ) : null}

            {/* Add to Order Button - Show when adding more items to existing orders */}
            {cart.length > 0 && existingOrders.length > 0 ? (
              <TouchableOpacity
                style={[styles.addToOrderButton, loading && styles.buttonDisabled]}
                onPress={handleSend}
                disabled={loading}
              >
                <Ionicons name="add-circle" size={20} color={colors.white} />
                <Text style={styles.addToOrderButtonText}>
                  {loading ? 'Adding...' : `Add to Order • ₹${calculateTotal().toFixed(2)}`}
                </Text>
              </TouchableOpacity>
            ) : null}

            {/* Checkout Button - Show for existing orders that need payment */}
            {cart.length === 0 && existingOrders.length > 0 && ordersNeedingPaymentTotal > 0 ? (
              <TouchableOpacity
                style={[styles.checkoutButton, loading && styles.buttonDisabled]}
                onPress={handleCheckout}
                disabled={loading}
              >
                <Ionicons name="card" size={20} color={colors.white} />
                <Text style={styles.checkoutButtonText}>
                  {loading ? 'Processing...' : `Checkout ₹${ordersNeedingPaymentTotal.toFixed(2)}`}
                </Text>
              </TouchableOpacity>
            ) : null}
            
            {/* Clear Table Button - Show for occupied tables when no cart items */}
            {tableData?.status === 'occupied' && cart.length === 0 ? (
              <TouchableOpacity
                style={[styles.clearTableButton, loading && styles.buttonDisabled]}
                onPress={() => !loading && setShowClearTableModal(true)}
                disabled={loading}
                activeOpacity={0.7}
              >
                <Ionicons name="close-circle" size={20} color={colors.white} />
                <Text style={styles.clearTableButtonText}>
                  {loading ? 'Processing...' : 
                    activeNonPendingCount > 0
                      ? 'Cancel Pending Orders'
                      : 'Clear Table'}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        {/* Right Panel - Menu */}
        <View style={styles.rightPanel}>
          {/* Category Tabs */}
          <View style={styles.categoryTabs}>
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoryTabsContent}
            >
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

          {/* Search Bar - Fixed placeholder color */}
          <View style={styles.searchContainer}>
            <Ionicons name="search" size={20} color="#999" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search menu items..."
              placeholderTextColor="#888"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 ? (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={20} color="#fff" />
              </TouchableOpacity>
            ) : null}
          </View>

          {/* Menu Items Grid */}
          <ScrollView 
            style={styles.menuScroll} 
            contentContainerStyle={styles.menuGrid}
            showsVerticalScrollIndicator={false}
          >
            {filteredItems.length === 0 ? (
              <View style={styles.emptyMenu}>
                <Ionicons name="restaurant-outline" size={48} color={colors.blackLight} />
                <Text style={styles.emptyMenuText}>No items found</Text>
                {searchQuery ? (
                  <Text style={styles.emptyMenuSubtext}>Try a different search term</Text>
                ) : null}
              </View>
            ) : (
              filteredItems.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.menuItemCard, { width: getMenuItemWidth() }]}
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
                      <Ionicons name="fast-food-outline" size={32} color="#666" />
                    </View>
                  )}
                  <View style={styles.menuItemInfo}>
                    <Text style={styles.menuItemName} numberOfLines={2}>
                      {item.name}
                    </Text>
                    <Text style={styles.menuItemPrice}>
                      {`₹${item.base_price || item.variants?.[0]?.price || 0}`}
                    </Text>
                  </View>
                  {item.type === 'veg' ? (
                    <View style={[styles.typeBadge, styles.vegBadge]}>
                      <View style={styles.vegDot} />
                    </View>
                  ) : null}
                  {item.type === 'non_veg' ? (
                    <View style={[styles.typeBadge, styles.nonVegBadge]}>
                      <View style={styles.nonVegDot} />
                    </View>
                  ) : null}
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
          <View style={[styles.modalContent, { paddingBottom: insets.bottom + spacing.lg }]}>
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
                <View style={styles.paymentOptionContent}>
                  <Ionicons 
                    name={method === 'cash' ? 'cash' : method === 'upi' ? 'phone-portrait' : 'card'} 
                    size={24} 
                    color={paymentMethod === method ? colors.blue : colors.black} 
                  />
                  <Text style={[
                    styles.paymentOptionText,
                    paymentMethod === method && styles.paymentOptionTextActive
                  ]}>
                    {method === 'cash' ? 'Cash' : method === 'upi' ? 'UPI' : 'Card'}
                  </Text>
                </View>
                {paymentMethod === method ? (
                  <Ionicons name="checkmark-circle" size={24} color={colors.blue} />
                ) : null}
              </TouchableOpacity>
            ))}

            <View style={styles.modalTotal}>
              <Text style={styles.modalTotalLabel}>Total Amount</Text>
              <Text style={styles.modalTotalAmount}>
                {`₹${ordersNeedingPaymentTotal.toFixed(2)}`}
              </Text>
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonCancel]}
                onPress={() => setShowPaymentModal(false)}
              >
                <Text style={styles.modalButtonCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonConfirm, loading && styles.buttonDisabled]}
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
          <View style={[styles.confirmModalContent, { paddingBottom: insets.bottom + spacing.lg }]}>
            <View style={styles.confirmModalIcon}>
              <Ionicons name="warning" size={48} color="#F44336" />
            </View>
            <Text style={styles.confirmModalTitle}>
              {activeNonPendingCount > 0
                ? 'Cancel Pending Orders?'
                : 'Clear Table?'}
            </Text>
            <Text style={styles.confirmModalMessage}>
              {(() => {
                if (existingOrders.length === 0) {
                  return 'This will make the table available for new guests.';
                } else if (pendingOrdersCount === 0 && activeNonPendingCount === 0) {
                  return 'This will make the table available for new guests.';
                } else if (activeNonPendingCount > 0) {
                  return `This will cancel ${pendingOrdersCount} pending order(s). ${activeNonPendingCount} active order(s) (preparing/ready) will remain and the table will stay occupied.`;
                } else {
                  return `This will cancel ${pendingOrdersCount} pending order(s) and make the table available for new guests.`;
                }
              })()}
            </Text>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonCancel]}
                onPress={() => setShowClearTableModal(false)}
              >
                <Text style={styles.modalButtonCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.clearConfirmButton, loading && styles.buttonDisabled]}
                onPress={() => {
                  setShowClearTableModal(false);
                  handleClearTable();
                }}
                disabled={loading}
              >
                <Text style={styles.modalButtonConfirmText}>
                  {loading ? 'Processing...' : 'Confirm'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Toast Notification */}
      {toastVisible ? (
        <Animated.View
          style={[
            styles.toastContainer,
            { backgroundColor: getToastStyle().backgroundColor },
            { transform: [{ translateY: toastAnim }] },
          ]}
        >
          <Ionicons name={getToastStyle().icon} size={24} color={colors.white} />
          <Text style={styles.toastText}>{toastMessage}</Text>
          <TouchableOpacity onPress={hideToast} style={styles.toastClose}>
            <Ionicons name="close" size={20} color={colors.white} />
          </TouchableOpacity>
        </Animated.View>
      ) : null}
    </SafeAreaView>
  );
}

// Create styles function that takes screen dimensions
const createStyles = (
  screenWidth: number, 
  isMobile: boolean, 
  isTablet: boolean, 
  isLargeScreen: boolean
) => {
  const leftPanelWidth = isMobile ? '100%' : isTablet ? '40%' : '33%';

  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: '#1a1a1a',
    },
    content: {
      flex: 1,
      flexDirection: isMobile ? 'column' : 'row',
    },
    
    // Left Panel
    leftPanel: {
      width: leftPanelWidth as any,
      backgroundColor: '#f8f9fa',
      borderRightWidth: isMobile ? 0 : 1,
      borderBottomWidth: isMobile ? 1 : 0,
      borderColor: '#e0e0e0',
      height: isMobile ? '50%' : '100%',
      ...(isMobile ? {} : { minWidth: 320, maxWidth: 420 }),
    },
    
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: '#e0e0e0',
      backgroundColor: '#fff',
    },
    backButton: {
      padding: spacing.xs,
    },
    topBarCenter: {
      flex: 1,
      marginLeft: spacing.sm,
    },
    tableTitle: {
      fontSize: isMobile ? 18 : 20,
      fontWeight: '700',
      color: colors.black,
    },
    tableSubtitle: {
      fontSize: isMobile ? 12 : 14,
      color: colors.blackLight,
      marginTop: 2,
    },
    
    orderItems: {
      flex: 1,
    },
    orderItemsContent: {
      padding: spacing.md,
      paddingBottom: spacing.xl,
    },
    
    emptyCart: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: spacing.xl * 2,
    },
    emptyCartText: {
      fontSize: 16,
      fontWeight: '600',
      color: colors.blackLight,
      marginTop: spacing.md,
    },
    emptyCartSubtext: {
      fontSize: 14,
      color: colors.blackLight,
      marginTop: spacing.xs,
    },
    
    cartTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.black,
      marginBottom: spacing.md,
    },
    
    existingOrdersTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.black,
      marginBottom: spacing.md,
    },
    
    // Improved existing order card styles
    existingOrderCard: {
      backgroundColor: '#fff',
      borderRadius: borderRadius.md,
      marginBottom: spacing.md,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.08,
      shadowRadius: 4,
      elevation: 2,
      overflow: 'hidden',
    },
    orderCardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      backgroundColor: '#f8f9fa',
      borderBottomWidth: 1,
      borderBottomColor: '#e0e0e0',
    },
    orderNumberText: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.black,
    },
    orderTimeText: {
      fontSize: 12,
      color: colors.blackLight,
    },
    statusBadgesRow: {
      flexDirection: 'row',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: '#f0f0f0',
    },
    statusBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
      borderRadius: borderRadius.round,
    },
    statusBadgeText: {
      fontSize: 12,
      fontWeight: '600',
    },
    orderItemsList: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    orderItemRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 6,
    },
    orderItemInfo: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
      gap: spacing.sm,
    },
    orderItemQtyBadge: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.white,
      backgroundColor: '#4CAF50',
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 4,
      minWidth: 28,
      textAlign: 'center',
      overflow: 'hidden',
    },
    orderItemNameText: {
      fontSize: 14,
      color: colors.black,
      flex: 1,
    },
    orderItemPriceText: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.black,
    },
    orderItemActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    removeItemButton: {
      padding: 6,
      borderRadius: borderRadius.sm,
      backgroundColor: '#FFEBEE',
    },
    orderCardFooter: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      backgroundColor: '#f8f9fa',
      borderTopWidth: 1,
      borderTopColor: '#e0e0e0',
    },
    orderTotalLabel: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.black,
    },
    orderTotalAmount: {
      fontSize: 16,
      fontWeight: '700',
      color: '#4CAF50',
    },
    
    orderItem: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingVertical: spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: '#f5f5f5',
    },
    orderItemLeft: {
      flex: 1,
      paddingRight: spacing.sm,
    },
    orderItemName: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.black,
    },
    orderItemModifier: {
      fontSize: 12,
      color: colors.blackLight,
      marginTop: 2,
    },
    orderItemRight: {
      alignItems: 'flex-end',
    },
    orderItemPrice: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.black,
    },
    
    cartItemControls: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      marginBottom: spacing.xs,
    },
    qtyButton: {
      width: 28,
      height: 28,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#f0f0f0',
      borderRadius: borderRadius.sm,
    },
    cartQty: {
      fontSize: 14,
      fontWeight: '600',
      minWidth: 24,
      textAlign: 'center',
    },
    
    bottomActions: {
      padding: spacing.sm,
      gap: spacing.sm,
      backgroundColor: '#fff',
      borderTopWidth: 1,
      borderTopColor: '#e0e0e0',
    },
    sendButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.md,
      borderRadius: borderRadius.md,
      backgroundColor: colors.blue,
    },
    sendButtonText: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.white,
    },
    addToOrderButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.md,
      borderRadius: borderRadius.md,
      backgroundColor: '#9C27B0',
    },
    addToOrderButtonText: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.white,
    },
    checkoutButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.md,
      borderRadius: borderRadius.md,
      backgroundColor: colors.blue,
    },
    checkoutButtonText: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.white,
    },
    clearTableButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.md,
      borderRadius: borderRadius.md,
      backgroundColor: '#F44336',
    },
    clearTableButtonText: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.white,
    },
    buttonDisabled: {
      opacity: 0.6,
    },
    
    // Right Panel
    rightPanel: {
      flex: 1,
      backgroundColor: '#1a1a1a',
      height: isMobile ? '50%' : '100%',
    },
    
    categoryTabs: {
      backgroundColor: '#2a2a2a',
      borderBottomWidth: 1,
      borderBottomColor: '#333',
    },
    categoryTabsContent: {
      paddingHorizontal: spacing.sm,
    },
    categoryTab: {
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      borderBottomWidth: 3,
      borderBottomColor: 'transparent',
    },
    categoryTabActive: {
      borderBottomColor: colors.blue,
    },
    categoryTabText: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.white,
    },
    categoryTabTextActive: {
      color: colors.blue,
    },
    
    searchContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#333',
      margin: spacing.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: borderRadius.md,
      gap: spacing.sm,
      borderWidth: 1,
      borderColor: '#555',
    },
    searchInput: {
      flex: 1,
      fontSize: 14,
      color: '#fff',
      paddingVertical: Platform.OS === 'ios' ? spacing.xs : 0,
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
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: spacing.xl * 2,
      width: '100%',
    },
    emptyMenuText: {
      fontSize: 16,
      fontWeight: '600',
      color: colors.blackLight,
      marginTop: spacing.md,
    },
    emptyMenuSubtext: {
      fontSize: 14,
      color: colors.blackLight,
      marginTop: spacing.xs,
    },
    
    menuItemCard: {
      backgroundColor: '#2a2a2a',
      borderRadius: borderRadius.md,
      overflow: 'hidden',
    },
    menuItemImage: {
      width: '100%',
      height: isMobile ? 100 : 120,
      backgroundColor: '#333',
    },
    menuItemImagePlaceholder: {
      width: '100%',
      height: isMobile ? 100 : 120,
      backgroundColor: '#3a3a3a',
      alignItems: 'center',
      justifyContent: 'center',
    },
    menuItemInfo: {
      padding: spacing.sm,
    },
    menuItemName: {
      fontSize: 13,
      fontWeight: '600',
      color: '#fff',
      marginBottom: 4,
    },
    menuItemPrice: {
      fontSize: 15,
      fontWeight: '700',
      color: '#4CAF50',
    },
    typeBadge: {
      position: 'absolute',
      top: spacing.xs,
      right: spacing.xs,
      width: 18,
      height: 18,
      borderRadius: 3,
      borderWidth: 1.5,
      alignItems: 'center',
      justifyContent: 'center',
    },
    vegBadge: {
      borderColor: '#4CAF50',
    },
    nonVegBadge: {
      borderColor: '#F44336',
    },
    vegDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: '#4CAF50',
    },
    nonVegDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: '#F44336',
    },
    
    // Modals
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      justifyContent: 'flex-end',
    },
    modalContent: {
      backgroundColor: '#fff',
      borderTopLeftRadius: borderRadius.lg,
      borderTopRightRadius: borderRadius.lg,
      padding: spacing.lg,
    },
    confirmModalContent: {
      backgroundColor: '#fff',
      borderTopLeftRadius: borderRadius.lg,
      borderTopRightRadius: borderRadius.lg,
      padding: spacing.lg,
      alignItems: 'center',
    },
    confirmModalIcon: {
      marginBottom: spacing.md,
    },
    confirmModalTitle: {
      fontSize: 20,
      fontWeight: '700',
      color: colors.black,
      marginBottom: spacing.sm,
    },
    confirmModalMessage: {
      fontSize: 14,
      color: colors.blackLight,
      textAlign: 'center',
      marginBottom: spacing.lg,
      lineHeight: 20,
    },
    modalTitle: {
      fontSize: 20,
      fontWeight: '700',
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
      borderColor: '#e0e0e0',
      marginBottom: spacing.sm,
    },
    paymentOptionActive: {
      borderColor: colors.blue,
      backgroundColor: '#e3f2fd',
    },
    paymentOptionContent: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    paymentOptionText: {
      fontSize: 16,
      fontWeight: '600',
      color: colors.black,
    },
    paymentOptionTextActive: {
      color: colors.blue,
    },
    
    modalTotal: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: spacing.md,
      borderTopWidth: 1,
      borderTopColor: '#e0e0e0',
      marginTop: spacing.md,
    },
    modalTotalLabel: {
      fontSize: 16,
      fontWeight: '600',
      color: colors.black,
    },
    modalTotalAmount: {
      fontSize: 24,
      fontWeight: '700',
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
      borderRadius: borderRadius.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalButtonCancel: {
      backgroundColor: '#f5f5f5',
    },
    modalButtonCancelText: {
      fontSize: 16,
      fontWeight: '600',
      color: colors.black,
    },
    modalButtonConfirm: {
      backgroundColor: colors.blue,
    },
    clearConfirmButton: {
      backgroundColor: '#F44336',
    },
    modalButtonConfirmText: {
      fontSize: 16,
      fontWeight: '600',
      color: colors.white,
    },
    
    // Toast
    toastContainer: {
      position: 'absolute',
      top: 0,
      left: spacing.md,
      right: spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      padding: spacing.md,
      borderRadius: borderRadius.md,
      gap: spacing.sm,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
      elevation: 8,
    },
    toastText: {
      flex: 1,
      fontSize: 14,
      fontWeight: '600',
      color: colors.white,
    },
    toastClose: {
      padding: spacing.xs,
    },
  });
};