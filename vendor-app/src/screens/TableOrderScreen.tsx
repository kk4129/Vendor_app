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
  const calculateSubtotal = useCallback(() => {
    if (cart.length > 0) {
      return cart.reduce((sum, item) => sum + item.price, 0);
    }
    // When cart is empty, show existing orders total
    return existingOrders
      .filter(order => order.status !== 'cancelled')
      .reduce((sum, order) => sum + (order.subtotal || order.total_amount / 1.18), 0);
  }, [cart, existingOrders]);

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

  const calculateAmountDue = useCallback(() => {
    // Amount due is only for unpaid orders
    return existingOrders
      .filter(order => order.payment_status !== 'paid' && order.status !== 'cancelled')
      .reduce((sum, order) => sum + order.total_amount, 0) + 
      (cart.length > 0 ? calculateTotal() : 0);
  }, [cart, existingOrders, calculateTotal]);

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

  const handleClearTable = async () => {
    try {
      setLoading(true);
      
      if (!tableId) {
        showToast('Table ID is missing', 'error');
        setLoading(false);
        return;
      }
      
      const hasOrders = existingOrders.length > 0;
      const totalBill = existingOrders.reduce(
        (sum, order) => sum + order.total_amount,
        0
      );
      
      if (activeSessionId) {
        try {
          await tableAPI.completeSession(activeSessionId, {
            total_amount: totalBill,
            payment_status: 'paid',
          });
        } catch (error) {
          console.error('Error completing session:', error);
        }
      }
      
      if (hasOrders) {
        for (const order of existingOrders) {
          try {
            await orderAPI.updateOrderStatus(order.id, 'completed');
          } catch (error) {
            console.error(`Error completing order ${order.id}:`, error);
          }
        }
      }
      
      await tableAPI.updateTableStatus(tableId, { status: 'available' });
      
      setLoading(false);
      showToast('Table cleared and ready', 'success');
      
      setTimeout(() => {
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

  const handleReorder = async () => {
    if (tableData?.status !== 'occupied') {
      showToast('Reorder is only available for occupied tables', 'warning');
      return;
    }

    if (existingOrders.length === 0) {
      showToast('No previous orders to reorder', 'warning');
      return;
    }

    const itemsToAdd: CartItem[] = [];
    
    existingOrders.forEach((order) => {
      order.items?.forEach((orderItem) => {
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

    const updatedCart = [...cart];
    
    itemsToAdd.forEach((itemToAdd) => {
      const existingIndex = updatedCart.findIndex(
        (ci) =>
          ci.item.id === itemToAdd.item.id &&
          ci.variant === itemToAdd.variant &&
          JSON.stringify(ci.customizations || []) === JSON.stringify(itemToAdd.customizations || [])
      );

      if (existingIndex >= 0) {
        updatedCart[existingIndex] = {
          ...updatedCart[existingIndex],
          quantity: updatedCart[existingIndex].quantity + itemToAdd.quantity,
          price: updatedCart[existingIndex].price + itemToAdd.price,
        };
      } else {
        updatedCart.push(itemToAdd);
      }
    });

    setCart(updatedCart);
    showToast('Items added to cart', 'success');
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

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.content}>
        {/* Left Panel - Order Summary */}
        <View style={styles.leftPanel}>
          {/* Top Bar */}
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
            <View style={styles.topBarRight}>
              <TouchableOpacity style={styles.iconButton}>
                <Ionicons name="cash-outline" size={22} color={colors.black} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.iconButton}>
                <Ionicons name="print-outline" size={22} color={colors.black} />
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
              <Ionicons name="refresh" size={18} color={colors.black} />
              <Text style={styles.actionBtnText}>Reorder</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => {
                Alert.alert('Coming Soon', 'Split bill feature coming soon');
              }}
            >
              <Ionicons name="git-branch" size={18} color={colors.black} />
              <Text style={styles.actionBtnText}>Split</Text>
            </TouchableOpacity>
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
                {existingOrders.map((order) => (
                  <View key={order.id} style={styles.existingOrderCard}>
                    <View style={styles.orderCardHeader}>
                      <Text style={styles.existingOrderNumber}>
                        {`Order ${order.order_number}`}
                      </Text>
                      <View style={[
                        styles.paymentStatusBadge,
                        order.payment_status === 'paid' 
                          ? styles.paymentStatusPaid 
                          : styles.paymentStatusPending
                      ]}>
                        <Text style={styles.paymentStatusText}>
                          {order.payment_status === 'paid' ? 'Paid' : 'Pending'}
                        </Text>
                      </View>
                    </View>
                    {order.items?.map((orderItem, idx) => (
                      <View key={idx} style={styles.orderItem}>
                        <View style={styles.orderItemLeft}>
                          <Text style={styles.orderItemName}>
                            {orderItem.item_name}
                          </Text>
                          {orderItem.variant && (
                            <Text style={styles.orderItemModifier}>
                              {orderItem.variant}
                            </Text>
                          )}
                          {orderItem.customizations?.map((mod, modIdx) => (
                            <Text key={modIdx} style={styles.orderItemModifier}>
                              {mod}
                            </Text>
                          ))}
                        </View>
                        <View style={styles.orderItemRight}>
                          <Text style={styles.orderItemQty}>
                            {`${orderItem.quantity} × ₹${orderItem.unit_price}`}
                          </Text>
                          <Text style={styles.orderItemTotal}>
                            {`₹${orderItem.total_price.toFixed(2)}`}
                          </Text>
                        </View>
                      </View>
                    ))}
                    <View style={styles.orderTotalRow}>
                      <Text style={styles.orderTotalLabel}>Order Total</Text>
                      <Text style={styles.orderTotalValue}>
                        {`₹${order.total_amount.toFixed(2)}`}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            ) : cart.length === 0 ? (
              <View style={styles.emptyCart}>
                <Ionicons name="cart-outline" size={48} color={colors.blackLight} />
                <Text style={styles.emptyCartText}>No items in order</Text>
                <Text style={styles.emptyCartSubtext}>Tap menu items to add</Text>
              </View>
            ) : (
              <View>
                <Text style={styles.cartTitle}>New Order</Text>
                {cart.map((cartItem, index) => (
                  <View key={index} style={styles.orderItem}>
                    <View style={styles.orderItemLeft}>
                      <Text style={styles.orderItemName}>{cartItem.item.name}</Text>
                      {cartItem.variant && (
                        <Text style={styles.orderItemModifier}>{cartItem.variant}</Text>
                      )}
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

          {/* Order Summary */}
          <View style={styles.orderSummary}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Subtotal</Text>
              <Text style={styles.summaryValue}>{`₹${calculateSubtotal().toFixed(2)}`}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Tax (18%)</Text>
              <Text style={styles.summaryValue}>{`₹${(calculateSubtotal() * 0.18).toFixed(2)}`}</Text>
            </View>
            <View style={[styles.summaryRow, styles.summaryRowTotal]}>
              <Text style={styles.summaryLabelTotal}>Total</Text>
              <Text style={styles.summaryValueTotal}>{`₹${calculateTotal().toFixed(2)}`}</Text>
            </View>
            {(cart.length > 0 || existingOrders.some(o => o.payment_status !== 'paid')) && (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabelDue}>Amount Due</Text>
                <Text style={styles.summaryValueDue}>{`₹${calculateAmountDue().toFixed(2)}`}</Text>
              </View>
            )}
          </View>

          {/* Action Buttons Container */}
          <View style={styles.bottomActions}>
            {/* Send Button - Show when cart has items */}
            {cart.length > 0 && (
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
            )}

            {/* Checkout Button - Show for existing orders that need payment */}
            {cart.length === 0 && existingOrders.length > 0 && ordersNeedingPaymentTotal > 0 && (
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
            )}
            
            {/* Clear Table Button - Show for occupied tables */}
            {tableData?.status === 'occupied' && (
              <TouchableOpacity
                style={[styles.clearTableButton, loading && styles.buttonDisabled]}
                onPress={() => !loading && setShowClearTableModal(true)}
                disabled={loading}
                activeOpacity={0.7}
              >
                <Ionicons name="checkmark-done" size={20} color={colors.white} />
                <Text style={styles.clearTableButtonText}>
                  {loading ? 'Processing...' : 'Clear Table & Pay'}
                </Text>
              </TouchableOpacity>
            )}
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

          {/* Search Bar */}
          <View style={styles.searchContainer}>
            <Ionicons name="search" size={20} color={colors.blackLight} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search menu items..."
              placeholderTextColor={colors.blackLight}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={20} color={colors.blackLight} />
              </TouchableOpacity>
            )}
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
                      <Ionicons name="image-outline" size={32} color={colors.blackLight} />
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
                  {item.type === 'veg' && (
                    <View style={[styles.typeBadge, styles.vegBadge]}>
                      <View style={styles.vegDot} />
                    </View>
                  )}
                  {item.type === 'non_veg' && (
                    <View style={[styles.typeBadge, styles.nonVegBadge]}>
                      <View style={styles.nonVegDot} />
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
                {paymentMethod === method && (
                  <Ionicons name="checkmark-circle" size={24} color={colors.blue} />
                )}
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
              <Ionicons name="checkmark-done-circle" size={48} color="#FF9800" />
            </View>
            <Text style={styles.confirmModalTitle}>Clear Table?</Text>
            <Text style={styles.confirmModalMessage}>
              {existingOrders.length > 0
                ? 'This will complete payment and make the table available for new guests.'
                : 'This will make the table available for new guests.'}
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
          <Ionicons name={getToastStyle().icon} size={24} color={colors.white} />
          <Text style={styles.toastText}>{toastMessage}</Text>
          <TouchableOpacity onPress={hideToast} style={styles.toastClose}>
            <Ionicons name="close" size={20} color={colors.white} />
          </TouchableOpacity>
        </Animated.View>
      )}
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
    topBarRight: {
      flexDirection: 'row',
      gap: spacing.xs,
    },
    iconButton: {
      padding: spacing.sm,
      borderRadius: borderRadius.sm,
    },
    
    actionButtons: {
      flexDirection: 'row',
      padding: spacing.sm,
      gap: spacing.sm,
      backgroundColor: '#fff',
      borderBottomWidth: 1,
      borderBottomColor: '#e0e0e0',
    },
    actionBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      borderRadius: borderRadius.md,
      backgroundColor: '#f0f0f0',
    },
    actionBtnDisabled: {
      opacity: 0.4,
    },
    actionBtnText: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.black,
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
    existingOrderCard: {
      backgroundColor: '#fff',
      borderRadius: borderRadius.md,
      padding: spacing.md,
      marginBottom: spacing.md,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 2,
      elevation: 1,
    },
    orderCardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: spacing.sm,
      paddingBottom: spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: '#f0f0f0',
    },
    existingOrderNumber: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.blue,
    },
    paymentStatusBadge: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
      borderRadius: borderRadius.round,
    },
    paymentStatusPaid: {
      backgroundColor: '#e8f5e9',
    },
    paymentStatusPending: {
      backgroundColor: '#fff3e0',
    },
    paymentStatusText: {
      fontSize: 12,
      fontWeight: '600',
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
    orderItemQty: {
      fontSize: 12,
      color: colors.blackLight,
    },
    orderItemPrice: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.black,
    },
    orderItemTotal: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.black,
      marginTop: 2,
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
    
    orderTotalRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: spacing.sm,
      paddingTop: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: '#e0e0e0',
    },
    orderTotalLabel: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.black,
    },
    orderTotalValue: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.blue,
    },
    
    orderSummary: {
      padding: spacing.md,
      backgroundColor: '#fff',
      borderTopWidth: 1,
      borderTopColor: '#e0e0e0',
    },
    summaryRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: spacing.xs,
    },
    summaryRowTotal: {
      paddingTop: spacing.sm,
      marginTop: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: '#e0e0e0',
    },
    summaryLabel: {
      fontSize: 14,
      color: colors.blackLight,
    },
    summaryValue: {
      fontSize: 14,
      color: colors.black,
    },
    summaryLabelTotal: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.black,
    },
    summaryValueTotal: {
      fontSize: 18,
      fontWeight: '700',
      color: colors.black,
    },
    summaryLabelDue: {
      fontSize: 14,
      fontWeight: '600',
      color: '#F44336',
    },
    summaryValueDue: {
      fontSize: 16,
      fontWeight: '700',
      color: '#F44336',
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
    checkoutButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.md,
      borderRadius: borderRadius.md,
      backgroundColor: '#4CAF50',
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
      backgroundColor: '#FF9800',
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
      borderBottomColor: '#4CAF50',
    },
    categoryTabText: {
      fontSize: 14,
      fontWeight: '600',
      color: '#888',
    },
    categoryTabTextActive: {
      color: '#4CAF50',
    },
    
    searchContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#2a2a2a',
      margin: spacing.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: borderRadius.md,
      gap: spacing.sm,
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
      backgroundColor: '#333',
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
      backgroundColor: '#FF9800',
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