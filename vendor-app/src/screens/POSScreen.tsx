/**
 * POS (Point of Sale) Screen
 * 
 * Two main categories:
 * 1. Dine-In - Shows TableLayoutScreen embedded (table grid)
 * 2. Quick Serve - Shows QuickServeScreen embedded (direct order)
 * 
 * The table layout and quick serve are rendered INSIDE this screen,
 * not as separate navigation screens.
 */

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Alert,
  RefreshControl,
  Modal,
  Image,
  Animated,
  useWindowDimensions,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../styles/theme';
import { commonStyles } from '../styles/common';
import { orderAPI, restaurantAPI, tableAPI, menuAPI } from '../services/api';
import { Order, Table, MenuCategory, MenuItem } from '../types';

type OrderCategory = 'dine_in' | 'quick_serve';
type ToastType = 'success' | 'error' | 'warning' | 'info';

interface ToastMessage {
  id: number;
  message: string;
  type: ToastType;
}

interface StatusConfig {
  color: string;
  bgColor: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}

interface CartItem {
  item: MenuItem;
  quantity: number;
  variant?: string;
  customizations?: string[];
  price: number;
}

const STATUS_CONFIG: Record<string, StatusConfig> = {
  available: { color: '#10B981', bgColor: '#D1FAE5', label: 'Available', icon: 'checkmark-circle' },
  occupied: { color: '#EF4444', bgColor: '#FEE2E2', label: 'Occupied', icon: 'people' },
  reserved: { color: '#F59E0B', bgColor: '#FEF3C7', label: 'Reserved', icon: 'calendar' },
  cleaning: { color: '#8B5CF6', bgColor: '#EDE9FE', label: 'Cleaning', icon: 'sparkles' },
  offline: { color: '#6B7280', bgColor: '#F3F4F6', label: 'Offline', icon: 'close-circle' },
};

// Helper functions
const toNumber = (value: any): number => {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const parsed = parseFloat(value);
    return isNaN(parsed) ? 0 : parsed;
  }
  return 0;
};

const formatCurrency = (value: any): string => {
  const num = toNumber(value);
  return `₹${num.toFixed(0)}`;
};

export default function POSScreen({ navigation }: any) {
  const { width: screenWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  
  const isMobile = screenWidth < 768;
  const isTablet = screenWidth >= 768 && screenWidth < 1024;
  const isSmallMobile = screenWidth < 380;
  
  // Category state
  const [activeCategory, setActiveCategory] = useState<OrderCategory>('dine_in');
  
  // Restaurant state
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  
  // Dine-In (Table Layout) state
  const [tables, setTables] = useState<Table[]>([]);
  const [floors, setFloors] = useState<string[]>([]);
  const [selectedFloor, setSelectedFloor] = useState<string>('');
  const [showGuestModal, setShowGuestModal] = useState(false);
  const [selectedTable, setSelectedTable] = useState<Table | null>(null);
  const [guestCount, setGuestCount] = useState<string>('2');
  const [startingSession, setStartingSession] = useState(false);
  const [showCapacityWarning, setShowCapacityWarning] = useState(false);
  
  // Quick Serve state
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [selectedMenuCategory, setSelectedMenuCategory] = useState<string | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [orderNumber, setOrderNumber] = useState('');
  const [sendingOrder, setSendingOrder] = useState(false);
  
  // Toast state
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastIdRef = useRef(0);

  // Calculate grid for tables
  const gridConfig = useMemo(() => {
    const padding = isMobile ? 12 : 16;
    const gap = isMobile ? 10 : 12;
    let columns: number;
    
    if (isSmallMobile) columns = 2;
    else if (isMobile) columns = screenWidth > 500 ? 3 : 2;
    else if (isTablet) columns = 4;
    else columns = screenWidth > 1400 ? 6 : 5;
    
    const cardWidth = (screenWidth - padding * 2 - gap * (columns - 1)) / columns;
    const cardHeight = isMobile ? cardWidth * 0.9 : cardWidth * 0.85;
    
    return { columns, cardWidth, cardHeight, padding, gap };
  }, [screenWidth, isMobile, isTablet, isSmallMobile]);

  // Memoized styles
  const styles = useMemo(
    () => createStyles(screenWidth, isMobile, isTablet, isSmallMobile, gridConfig, insets),
    [screenWidth, isMobile, isTablet, isSmallMobile, gridConfig, insets]
  );

  // Toast functions
  const showToast = useCallback((message: string, type: ToastType = 'success') => {
    const id = ++toastIdRef.current;
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3500);
  }, []);

  const removeToast = useCallback((id: number) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const getToastStyle = useCallback((type: ToastType) => {
    switch (type) {
      case 'success': return { backgroundColor: '#10B981', icon: 'checkmark-circle' as const };
      case 'error': return { backgroundColor: '#EF4444', icon: 'close-circle' as const };
      case 'warning': return { backgroundColor: '#F59E0B', icon: 'warning' as const };
      case 'info': return { backgroundColor: '#3B82F6', icon: 'information-circle' as const };
    }
  }, []);

  // Load data on focus
  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  // Generate order number for quick serve
  useEffect(() => {
    const timestamp = Date.now().toString().slice(-6);
    setOrderNumber(`QS-${timestamp}`);
  }, [activeCategory]);

  const loadData = async () => {
    try {
      setLoading(true);
      const restaurantRes = await restaurantAPI.getMyRestaurants();
      if (restaurantRes.data && restaurantRes.data.length > 0) {
        const rest = restaurantRes.data[0];
        setRestaurantId(rest.id);
        await Promise.all([
          loadTables(rest.id),
          loadMenu(rest.id),
        ]);
      }
    } catch (error) {
      console.error('Load error:', error);
      showToast('Failed to load data', 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadTables = async (restId: string) => {
    try {
      const params: any = {};
      if (selectedFloor) params.floor = selectedFloor;
      
      const res = await tableAPI.getTables(restId, params);
      const tablesData = res.data || [];
      setTables(tablesData);

      const uniqueFloors = Array.from(
        new Set(tablesData.map((t: Table) => t.floor).filter(Boolean))
      ) as string[];
      setFloors(uniqueFloors);

      if (uniqueFloors.length > 0 && !selectedFloor) {
        setSelectedFloor(uniqueFloors[0]);
      }
    } catch (error) {
      console.error('Tables load error:', error);
    }
  };

  const loadMenu = async (restId: string) => {
    try {
      const [categoriesRes, itemsRes] = await Promise.all([
        menuAPI.getCategories(restId),
        menuAPI.getMenuItems(restId),
      ]);

      setCategories(categoriesRes.data || []);
      setMenuItems(itemsRes.data || []);

      if (categoriesRes.data && categoriesRes.data.length > 0) {
        setSelectedMenuCategory(categoriesRes.data[0].id);
      }
    } catch (error) {
      console.error('Menu load error:', error);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    if (restaurantId) {
      await Promise.all([
        loadTables(restaurantId),
        loadMenu(restaurantId),
      ]);
      showToast('Refreshed', 'success');
    }
    setRefreshing(false);
  }, [restaurantId, selectedFloor]);

  // Category change handler
  const handleCategoryChange = useCallback((category: OrderCategory) => {
    setActiveCategory(category);
    // Reset states
    if (category === 'quick_serve') {
      setCart([]);
      setCustomerName('');
      setCustomerPhone('');
      setSearchQuery('');
    }
    showToast(category === 'dine_in' ? 'Dine-In Mode' : 'Quick Serve Mode', 'info');
  }, [showToast]);

  // ==================== DINE-IN (TABLE LAYOUT) FUNCTIONS ====================
  
  const getStatusConfig = useCallback((status: string): StatusConfig => {
    return STATUS_CONFIG[status] || STATUS_CONFIG.offline;
  }, []);

  const formatDuration = useCallback((minutes: number | string | undefined) => {
    const mins = toNumber(minutes);
    if (mins <= 0) return '';
    if (mins < 60) return `${mins}m`;
    const hours = Math.floor(mins / 60);
    const remainingMins = mins % 60;
    return remainingMins > 0 ? `${hours}h ${remainingMins}m` : `${hours}h`;
  }, []);

  const getTableStatusText = useCallback((table: Table) => {
    if (table.status === 'occupied') {
      const bill = toNumber(table.current_bill);
      if (bill > 0) return formatCurrency(bill);
      const duration = toNumber(table.occupied_duration);
      if (duration > 0) return formatDuration(duration);
      return 'Occupied';
    }
    return getStatusConfig(table.status).label;
  }, [formatDuration, getStatusConfig]);

  const handleTablePress = useCallback((table: Table) => {
    if (table.status === 'available') {
      setSelectedTable(table);
      setGuestCount('2');
      setShowCapacityWarning(false);
      setShowGuestModal(true);
      showToast(`Table ${table.number} selected`, 'info');
    } else if (table.status === 'occupied') {
      navigation.navigate('TableOrder', { tableId: table.id, table });
    } else if (table.status === 'reserved') {
      showToast('This table is reserved', 'warning');
    } else if (table.status === 'cleaning') {
      showToast('Table is being cleaned', 'info');
    }
  }, [navigation, showToast]);

  const validateGuestCount = useCallback((count: string) => {
    if (!selectedTable) return;
    const guestNum = parseInt(count) || 0;
    const capacity = toNumber(selectedTable.capacity) || 10;
    setShowCapacityWarning(guestNum > capacity);
  }, [selectedTable]);

  const handleGuestCountChange = useCallback((value: string) => {
    setGuestCount(value);
    validateGuestCount(value);
  }, [validateGuestCount]);

  const handleGuestIncrement = useCallback((delta: number) => {
    const current = parseInt(guestCount) || 0;
    const newValue = Math.max(1, current + delta);
    setGuestCount(String(newValue));
    validateGuestCount(String(newValue));
  }, [guestCount, validateGuestCount]);

  const handleQuickSelect = useCallback((num: number) => {
    setGuestCount(String(num));
    validateGuestCount(String(num));
  }, [validateGuestCount]);

  const handleStartSession = async () => {
    if (!selectedTable || !restaurantId) return;

    const count = parseInt(guestCount);
    if (isNaN(count) || count < 1) {
      showToast('Please enter a valid guest count', 'error');
      return;
    }

    const capacity = toNumber(selectedTable.capacity) || 10;
    
    if (count > capacity) {
      showToast(`⚠️ Exceeds capacity by ${count - capacity}!`, 'warning');
      Alert.alert(
        'Exceeds Capacity',
        `Table ${selectedTable.number} has ${capacity} seats. Seat ${count} guests anyway?`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Continue', style: 'destructive', onPress: () => startSession(count) },
        ]
      );
      return;
    }

    await startSession(count);
  };

  const startSession = async (count: number) => {
    if (!selectedTable || !restaurantId) return;

    try {
      setStartingSession(true);
      await tableAPI.startSession({ table_id: selectedTable.id, guest_count: count });
      
      setShowGuestModal(false);
      setShowCapacityWarning(false);
      showToast(`✓ Table ${selectedTable.number} seated with ${count} guests`, 'success');
      
      await loadTables(restaurantId);

      const updatedTable = { ...selectedTable, status: 'occupied' };
      setSelectedTable(null);
      setGuestCount('2');

      navigation.navigate('TableOrder', { tableId: selectedTable.id, table: updatedTable });
    } catch (error: any) {
      showToast(error.response?.data?.detail || 'Failed to start session', 'error');
    } finally {
      setStartingSession(false);
    }
  };

  const filteredTables = useMemo(() => {
    return tables.filter((table) => !selectedFloor || table.floor === selectedFloor);
  }, [tables, selectedFloor]);

  const tableStats = useMemo(() => {
    const available = filteredTables.filter(t => t.status === 'available').length;
    const occupied = filteredTables.filter(t => t.status === 'occupied').length;
    return { available, occupied, total: filteredTables.length };
  }, [filteredTables]);

  // ==================== QUICK SERVE FUNCTIONS ====================

  const filteredMenuItems = useMemo(() => {
    return menuItems.filter((item) => {
      const matchesCategory = !selectedMenuCategory || item.category_id === selectedMenuCategory;
      const matchesSearch = !searchQuery || item.name.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch && item.is_available;
    });
  }, [menuItems, selectedMenuCategory, searchQuery]);

  const addToCart = useCallback((item: MenuItem) => {
    setCart(prevCart => {
      const existingItem = prevCart.find((ci) => ci.item.id === item.id);
      if (existingItem) {
        return prevCart.map((ci) =>
          ci.item.id === item.id
            ? { ...ci, quantity: ci.quantity + 1, price: ci.price + (item.base_price || item.variants?.[0]?.price || 0) }
            : ci
        );
      }
      return [...prevCart, { item, quantity: 1, price: item.base_price || item.variants?.[0]?.price || 0 }];
    });
    showToast(`${item.name} added`, 'success');
  }, [showToast]);

  const updateCartQuantity = useCallback((index: number, delta: number) => {
    setCart(prevCart => {
      const newCart = [...prevCart];
      newCart[index].quantity = Math.max(0, newCart[index].quantity + delta);
      if (newCart[index].quantity === 0) {
        newCart.splice(index, 1);
      } else {
        const item = newCart[index].item;
        newCart[index].price = (item.base_price || item.variants?.[0]?.price || 0) * newCart[index].quantity;
      }
      return newCart;
    });
  }, []);

  const calculateTotals = useCallback(() => {
    const subtotal = cart.reduce((sum, item) => sum + item.price, 0);
    const tax = subtotal * 0.18;
    const total = subtotal + tax;
    return { subtotal, tax, total };
  }, [cart]);

  const handleSendQuickOrder = async () => {
    if (cart.length === 0) {
      Alert.alert('Empty Cart', 'Please add items to cart');
      return;
    }

    if (!restaurantId) {
      showToast('Missing restaurant', 'error');
      return;
    }

    setSendingOrder(true);
    const { subtotal, tax, total } = calculateTotals();

    // Build order items for API
    const orderItems = cart.map((ci) => ({
      menu_item_id: ci.item.id,
      item_name: ci.item.name,
      quantity: ci.quantity,
      unit_price: ci.price / ci.quantity,
      total_price: ci.price,
      variant: ci.variant || null,
      customizations: ci.customizations || [],
    }));

    try {
      // Create order via API - this MUST succeed before going to payment
      const orderData = {
        restaurant_id: restaurantId,
        order_type: 'takeaway',
        order_source: 'pos',
        table_id: null,
        table_number: null,
        customer_name: customerName || null,
        customer_phone: customerPhone || null,
        items: orderItems,
        subtotal: subtotal,
        discount_amount: 0.0,
        delivery_charges: 0.0,
        tax_amount: tax,
        total_amount: total,
        payment_method: null,
        special_instructions: null,
      };

      console.log('Creating Quick Serve order...', orderData);
      const response = await orderAPI.createOrder(orderData);
      
      // Debug: Log the full response
      console.log('Full API response:', response);
      
      // Extract order data from response
      const responseData = response?.data;
      console.log('Response data:', responseData);
      
      // API returns: { success: true, order_id: '...', order_number: '...', total_amount: ... }
      // Note: It's order_id, NOT id
      const orderId = responseData?.order_id || responseData?.id;
      const orderNum = responseData?.order_number;
      
      console.log('Extracted order_id:', orderId);
      console.log('Extracted order_number:', orderNum);

      // Verify we have a valid order ID from the server
      if (!orderId) {
        console.error('Invalid order response - no order_id found');
        console.error('responseData:', responseData);
        throw new Error('Server did not return a valid order ID');
      }

      console.log('Order created successfully with ID:', orderId);

      // Build the order object for PaymentScreen using SERVER data
      const orderForPayment: any = {
        id: orderId,  // Use order_id from response
        order_number: orderNum || `QS-${Date.now()}`,
        restaurant_id: restaurantId,
        order_type: responseData?.order_type || 'takeaway',
        order_source: responseData?.order_source || 'pos',
        status: responseData?.status || 'pending',
        table_number: null,
        table_id: null,
        customer_name: responseData?.customer_name || customerName || null,
        customer_phone: responseData?.customer_phone || customerPhone || null,
        items: responseData?.items || orderItems.map((item, idx) => ({
          ...item,
          id: `${orderId}-item-${idx}`,
        })),
        subtotal: responseData?.subtotal || subtotal,
        tax_amount: responseData?.tax_amount || tax,
        discount_amount: responseData?.discount_amount || 0,
        delivery_charges: responseData?.delivery_charges || 0,
        total_amount: responseData?.total_amount || total,
        payment_method: responseData?.payment_method || null,
        payment_status: responseData?.payment_status || 'pending',
        special_instructions: responseData?.special_instructions || null,
        created_at: responseData?.created_at || new Date().toISOString(),
        updated_at: responseData?.updated_at || new Date().toISOString(),
      };

      console.log('Order for payment:', orderForPayment);

      showToast('Order created!', 'success');
      
      // Reset cart
      setCart([]);
      setCustomerName('');
      setCustomerPhone('');
      setSendingOrder(false);
      
      // Navigate to Payment screen with the SERVER-created order
      navigation.navigate('Payment', { 
        orders: [orderForPayment], 
        restaurantId: restaurantId,
        tableId: null,
        activeSessionId: null,
      });

    } catch (error: any) {
      console.error('Create order error:', error);
      console.error('Error response:', error.response?.data);
      setSendingOrder(false);
      
      // Show error - DO NOT navigate to payment without valid order
      Alert.alert(
        'Order Failed',
        error.response?.data?.detail || error.message || 'Failed to create order. Please try again.',
        [{ text: 'OK' }]
      );
    }
  };

  const getMenuItemWidth = useCallback(() => {
    const padding = isMobile ? spacing.sm * 2 : spacing.md * 2;
    const gap = isMobile ? spacing.sm : spacing.md;
    const availableWidth = screenWidth - padding;
    const columns = isMobile ? 2 : isTablet ? 3 : 4;
    return (availableWidth - (gap * (columns - 1))) / columns;
  }, [screenWidth, isMobile, isTablet]);

  const { subtotal, tax, total } = calculateTotals();

  if (loading) {
    return (
      <View style={[commonStyles.centered, { backgroundColor: '#f8f9fa' }]}>
        <ActivityIndicator size="large" color={colors.blue} />
        <Text style={{ marginTop: spacing.md, color: colors.blackLight }}>Loading...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Toast Container */}
      <View style={styles.toastContainer}>
        {toasts.map((toast) => {
          const toastStyle = getToastStyle(toast.type);
          return (
            <Animated.View key={toast.id} style={[styles.toast, { backgroundColor: toastStyle.backgroundColor }]}>
              <Ionicons name={toastStyle.icon} size={20} color={colors.white} />
              <Text style={styles.toastText}>{toast.message}</Text>
              <TouchableOpacity onPress={() => removeToast(toast.id)}>
                <Ionicons name="close" size={18} color={colors.white} />
              </TouchableOpacity>
            </Animated.View>
          );
        })}
      </View>

      {/* Category Header */}
      <View style={styles.categoryHeader}>
        <TouchableOpacity
          style={[styles.categoryButton, activeCategory === 'dine_in' && styles.categoryButtonActive]}
          onPress={() => handleCategoryChange('dine_in')}
        >
          <View style={[styles.categoryIcon, activeCategory === 'dine_in' && styles.categoryIconActive]}>
            <Ionicons name="restaurant" size={24} color={activeCategory === 'dine_in' ? colors.white : colors.blue} />
          </View>
          <Text style={[styles.categoryText, activeCategory === 'dine_in' && styles.categoryTextActive]}>Dine-In</Text>
          {tableStats.available > 0 && (
            <View style={[styles.categoryBadge, { backgroundColor: colors.blue }]}>
              <Text style={styles.categoryBadgeText}>{tableStats.available}</Text>
            </View>
          )}
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.categoryButton, activeCategory === 'quick_serve' && styles.categoryButtonActiveOrange]}
          onPress={() => handleCategoryChange('quick_serve')}
        >
          <View style={[styles.categoryIcon, activeCategory === 'quick_serve' && styles.categoryIconActiveOrange]}>
            <Ionicons name="flash" size={24} color={activeCategory === 'quick_serve' ? colors.white : '#F59E0B'} />
          </View>
          <Text style={[styles.categoryText, activeCategory === 'quick_serve' && styles.categoryTextActiveOrange]}>Quick Serve</Text>
          {cart.length > 0 && (
            <View style={[styles.categoryBadge, { backgroundColor: '#F59E0B' }]}>
              <Text style={styles.categoryBadgeText}>{cart.length}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Content based on category */}
      {activeCategory === 'dine_in' ? (
        // ==================== DINE-IN (TABLE LAYOUT) ====================
        <View style={styles.dineInContainer}>
          {/* Stats & Floor Selector */}
          <View style={styles.tableHeader}>
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <View style={[styles.statDot, { backgroundColor: STATUS_CONFIG.available.color }]} />
                <Text style={styles.statText}>{tableStats.available} Available</Text>
              </View>
              <View style={styles.statItem}>
                <View style={[styles.statDot, { backgroundColor: STATUS_CONFIG.occupied.color }]} />
                <Text style={styles.statText}>{tableStats.occupied} Occupied</Text>
              </View>
            </View>
            
            {floors.length > 1 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.floorScroll}>
                {floors.map((floor) => (
                  <TouchableOpacity
                    key={floor}
                    style={[styles.floorTab, selectedFloor === floor && styles.floorTabActive]}
                    onPress={() => setSelectedFloor(floor)}
                  >
                    <Text style={[styles.floorTabText, selectedFloor === floor && styles.floorTabTextActive]}>
                      {floor}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>

          {/* Table Grid */}
          <ScrollView
            style={styles.tableGridScroll}
            contentContainerStyle={styles.tableGridContainer}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          >
            {filteredTables.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="grid-outline" size={56} color={colors.blackLight} />
                <Text style={styles.emptyStateTitle}>No tables found</Text>
                <Text style={styles.emptyStateText}>Create tables in settings</Text>
              </View>
            ) : (
              <View style={styles.tableGrid}>
                {filteredTables.map((table) => {
                  const config = getStatusConfig(table.status);
                  const isOffline = table.status === 'offline';
                  const isOccupied = table.status === 'occupied';

                  return (
                    <TouchableOpacity
                      key={table.id}
                      style={[
                        styles.tableCard,
                        { backgroundColor: config.bgColor, borderColor: config.color, opacity: isOffline ? 0.5 : 1 },
                      ]}
                      onPress={() => !isOffline && handleTablePress(table)}
                      disabled={isOffline}
                      activeOpacity={0.7}
                    >
                      <View style={styles.tableCardHeader}>
                        <Text style={styles.tableNumber}>{table.number}</Text>
                        <View style={[styles.statusDot, { backgroundColor: config.color }]} />
                      </View>
                      <View style={styles.capacityRow}>
                        <Ionicons name="people" size={14} color={colors.blackLight} />
                        <Text style={styles.capacityText}>{toNumber(table.capacity) || '-'}</Text>
                      </View>
                      <Text style={[styles.tableStatusText, isOccupied && toNumber(table.current_bill) > 0 && styles.billText]}>
                        {getTableStatusText(table)}
                      </Text>
                      {table.status === 'available' && (
                        <View style={styles.quickActionIcon}>
                          <Ionicons name="add" size={16} color={config.color} />
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </ScrollView>
        </View>
      ) : (
        // ==================== QUICK SERVE ====================
        <View style={styles.quickServeContainer}>
          {/* Left: Cart Panel */}
          <View style={styles.cartPanel}>
            <View style={styles.cartHeader}>
              <Text style={styles.cartTitle}>Quick Order</Text>
              <Text style={styles.cartSubtitle}>#{orderNumber}</Text>
            </View>

            {/* Customer Info */}
            <View style={styles.customerSection}>
              <TextInput
                style={styles.customerInput}
                placeholder="Customer Name (Optional)"
                placeholderTextColor={colors.blackLight}
                value={customerName}
                onChangeText={setCustomerName}
              />
              <TextInput
                style={styles.customerInput}
                placeholder="Phone (Optional)"
                placeholderTextColor={colors.blackLight}
                value={customerPhone}
                onChangeText={setCustomerPhone}
                keyboardType="phone-pad"
              />
            </View>

            {/* Cart Items */}
            <ScrollView style={styles.cartItems}>
              {cart.length === 0 ? (
                <View style={styles.emptyCart}>
                  <Ionicons name="cart-outline" size={48} color={colors.blackLight} />
                  <Text style={styles.emptyCartText}>No items yet</Text>
                  <Text style={styles.emptyCartSubtext}>Tap menu items to add</Text>
                </View>
              ) : (
                cart.map((cartItem, index) => (
                  <View key={index} style={styles.cartItem}>
                    <View style={styles.cartItemInfo}>
                      <Text style={styles.cartItemName}>{cartItem.item.name}</Text>
                      <Text style={styles.cartItemPrice}>₹{(cartItem.price / cartItem.quantity).toFixed(0)} each</Text>
                    </View>
                    <View style={styles.cartItemActions}>
                      <View style={styles.qtyControls}>
                        <TouchableOpacity style={styles.qtyButton} onPress={() => updateCartQuantity(index, -1)}>
                          <Ionicons name="remove" size={16} color={colors.black} />
                        </TouchableOpacity>
                        <Text style={styles.qtyText}>{cartItem.quantity}</Text>
                        <TouchableOpacity style={styles.qtyButton} onPress={() => updateCartQuantity(index, 1)}>
                          <Ionicons name="add" size={16} color={colors.black} />
                        </TouchableOpacity>
                      </View>
                      <Text style={styles.cartItemTotal}>₹{cartItem.price.toFixed(0)}</Text>
                    </View>
                  </View>
                ))
              )}
            </ScrollView>

            {/* Cart Summary */}
            {cart.length > 0 && (
              <View style={styles.cartSummary}>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Subtotal</Text>
                  <Text style={styles.summaryValue}>₹{subtotal.toFixed(2)}</Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Tax (18%)</Text>
                  <Text style={styles.summaryValue}>₹{tax.toFixed(2)}</Text>
                </View>
                <View style={[styles.summaryRow, styles.totalRow]}>
                  <Text style={styles.totalLabel}>Total</Text>
                  <Text style={styles.totalValue}>₹{total.toFixed(2)}</Text>
                </View>
                <TouchableOpacity
                  style={[styles.sendOrderButton, sendingOrder && styles.buttonDisabled]}
                  onPress={handleSendQuickOrder}
                  disabled={sendingOrder}
                >
                  <Ionicons name="send" size={20} color={colors.white} />
                  <Text style={styles.sendOrderButtonText}>
                    {sendingOrder ? 'Sending...' : `Send Order • ₹${total.toFixed(0)}`}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Right: Menu Panel */}
          <View style={styles.menuPanel}>
            {/* Category Tabs */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.menuCategoryTabs}>
              {categories.map((category) => (
                <TouchableOpacity
                  key={category.id}
                  style={[styles.menuCategoryTab, selectedMenuCategory === category.id && styles.menuCategoryTabActive]}
                  onPress={() => setSelectedMenuCategory(category.id)}
                >
                  <Text style={[styles.menuCategoryTabText, selectedMenuCategory === category.id && styles.menuCategoryTabTextActive]}>
                    {category.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Search */}
            <View style={styles.menuSearchContainer}>
              <Ionicons name="search" size={20} color="#999" />
              <TextInput
                style={styles.menuSearchInput}
                placeholder="Search menu..."
                placeholderTextColor="#888"
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons name="close-circle" size={20} color="#999" />
                </TouchableOpacity>
              )}
            </View>

            {/* Menu Grid */}
            <ScrollView style={styles.menuGridScroll} contentContainerStyle={styles.menuGrid}>
              {filteredMenuItems.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.menuItemCard, { width: getMenuItemWidth() }]}
                  onPress={() => addToCart(item)}
                  activeOpacity={0.7}
                >
                  {item.image_url ? (
                    <Image source={{ uri: item.image_url }} style={styles.menuItemImage} resizeMode="cover" />
                  ) : (
                    <View style={styles.menuItemImagePlaceholder}>
                      <Ionicons name="fast-food-outline" size={32} color="#666" />
                    </View>
                  )}
                  <View style={styles.menuItemInfo}>
                    <Text style={styles.menuItemName} numberOfLines={2}>{item.name}</Text>
                    <Text style={styles.menuItemPrice}>₹{item.base_price || item.variants?.[0]?.price || 0}</Text>
                  </View>
                  {item.type === 'veg' && (
                    <View style={[styles.typeBadge, { borderColor: '#4CAF50' }]}>
                      <View style={[styles.typeDot, { backgroundColor: '#4CAF50' }]} />
                    </View>
                  )}
                  {item.type === 'non_veg' && (
                    <View style={[styles.typeBadge, { borderColor: '#F44336' }]}>
                      <View style={[styles.typeDot, { backgroundColor: '#F44336' }]} />
                    </View>
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      )}

      {/* Guest Count Modal for Dine-In */}
      <Modal
        visible={showGuestModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setShowGuestModal(false);
          setSelectedTable(null);
          setShowCapacityWarning(false);
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Seat Guests</Text>
              <TouchableOpacity onPress={() => { setShowGuestModal(false); setSelectedTable(null); }}>
                <Ionicons name="close" size={24} color={colors.black} />
              </TouchableOpacity>
            </View>

            {selectedTable && (
              <View style={styles.selectedTableCard}>
                <Text style={styles.selectedTableNumber}>{selectedTable.number}</Text>
                <View style={styles.selectedTableMeta}>
                  <Ionicons name="people" size={16} color={colors.blackLight} />
                  <Text style={styles.selectedTableCapacity}>Capacity: {toNumber(selectedTable.capacity)} seats</Text>
                </View>
              </View>
            )}

            {showCapacityWarning && selectedTable && (
              <View style={styles.capacityWarningBanner}>
                <Ionicons name="warning" size={20} color="#F59E0B" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.capacityWarningTitle}>Exceeds Capacity!</Text>
                  <Text style={styles.capacityWarningText}>
                    Table can accommodate {toNumber(selectedTable.capacity)} guests. You entered {guestCount}.
                  </Text>
                </View>
              </View>
            )}

            <View style={styles.guestInputContainer}>
              <Text style={styles.inputLabel}>Number of Guests</Text>
              <View style={styles.guestInputRow}>
                <TouchableOpacity style={styles.guestButton} onPress={() => handleGuestIncrement(-1)}>
                  <Ionicons name="remove" size={24} color={colors.black} />
                </TouchableOpacity>
                <TextInput
                  style={[styles.guestInput, showCapacityWarning && styles.guestInputWarning]}
                  value={guestCount}
                  onChangeText={handleGuestCountChange}
                  keyboardType="number-pad"
                  textAlign="center"
                />
                <TouchableOpacity style={styles.guestButton} onPress={() => handleGuestIncrement(1)}>
                  <Ionicons name="add" size={24} color={colors.black} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.quickSelectContainer}>
              <Text style={styles.quickSelectLabel}>Quick Select</Text>
              <View style={styles.quickSelectRow}>
                {[1, 2, 3, 4, 5, 6].map((num) => {
                  const capacity = selectedTable ? toNumber(selectedTable.capacity) : 10;
                  const exceedsCapacity = num > capacity;
                  return (
                    <TouchableOpacity
                      key={num}
                      style={[
                        styles.quickSelectButton,
                        parseInt(guestCount) === num && styles.quickSelectButtonActive,
                        exceedsCapacity && styles.quickSelectButtonWarning,
                      ]}
                      onPress={() => handleQuickSelect(num)}
                    >
                      <Text style={[
                        styles.quickSelectText,
                        parseInt(guestCount) === num && styles.quickSelectTextActive,
                        exceedsCapacity && styles.quickSelectTextWarning,
                      ]}>
                        {num}
                      </Text>
                      {exceedsCapacity && (
                        <Ionicons name="warning" size={10} color="#F59E0B" style={styles.quickSelectWarningIcon} />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelButton} onPress={() => { setShowGuestModal(false); setSelectedTable(null); }}>
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmButton, startingSession && styles.buttonDisabled, showCapacityWarning && styles.confirmButtonWarning]}
                onPress={handleStartSession}
                disabled={startingSession}
              >
                {startingSession ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <Ionicons name={showCapacityWarning ? "warning" : "checkmark"} size={20} color="#fff" />
                    <Text style={styles.confirmButtonText}>{showCapacityWarning ? 'Seat Anyway' : 'Start Session'}</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// Styles
const createStyles = (
  screenWidth: number,
  isMobile: boolean,
  isTablet: boolean,
  isSmallMobile: boolean,
  gridConfig: { columns: number; cardWidth: number; cardHeight: number; padding: number; gap: number },
  insets: { top: number; bottom: number; left: number; right: number }
) => {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: '#f8f9fa',
    },

    // Toast
    toastContainer: {
      position: 'absolute',
      top: insets.top + 10,
      left: spacing.md,
      right: spacing.md,
      zIndex: 9999,
      alignItems: 'center',
    },
    toast: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      borderRadius: borderRadius.md,
      marginBottom: spacing.sm,
      gap: spacing.sm,
      maxWidth: 400,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.25,
      shadowRadius: 8,
      elevation: 6,
    },
    toastText: {
      flex: 1,
      color: colors.white,
      fontSize: 14,
      fontWeight: '600',
    },

    // Category Header
    categoryHeader: {
      flexDirection: 'row',
      padding: spacing.md,
      backgroundColor: '#fff',
      borderBottomWidth: 1,
      borderBottomColor: '#e0e0e0',
      gap: spacing.md,
    },
    categoryButton: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.lg,
      borderRadius: borderRadius.lg,
      backgroundColor: '#f8f9fa',
      borderWidth: 2,
      borderColor: '#e0e0e0',
      gap: spacing.sm,
    },
    categoryButtonActive: {
      borderColor: colors.blue,
      backgroundColor: colors.blue + '10',
    },
    categoryButtonActiveOrange: {
      borderColor: '#F59E0B',
      backgroundColor: '#FEF3C7',
    },
    categoryIcon: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: '#e0e0e0',
      alignItems: 'center',
      justifyContent: 'center',
    },
    categoryIconActive: {
      backgroundColor: colors.blue,
    },
    categoryIconActiveOrange: {
      backgroundColor: '#F59E0B',
    },
    categoryText: {
      fontSize: 16,
      fontWeight: '600',
      color: colors.black,
    },
    categoryTextActive: {
      color: colors.blue,
    },
    categoryTextActiveOrange: {
      color: '#B45309',
    },
    categoryBadge: {
      borderRadius: 12,
      minWidth: 24,
      height: 24,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 6,
    },
    categoryBadgeText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.white,
    },

    // ==================== DINE-IN STYLES ====================
    dineInContainer: {
      flex: 1,
    },
    tableHeader: {
      backgroundColor: '#fff',
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: '#e0e0e0',
    },
    statsRow: {
      flexDirection: 'row',
      gap: spacing.lg,
      marginBottom: spacing.sm,
    },
    statItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    statDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
    },
    statText: {
      fontSize: 13,
      color: colors.blackLight,
      fontWeight: '500',
    },
    floorScroll: {
      marginTop: spacing.xs,
    },
    floorTab: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      borderRadius: borderRadius.round,
      backgroundColor: '#f0f0f0',
      marginRight: spacing.sm,
    },
    floorTabActive: {
      backgroundColor: colors.blue,
    },
    floorTabText: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.black,
    },
    floorTabTextActive: {
      color: '#fff',
    },
    tableGridScroll: {
      flex: 1,
    },
    tableGridContainer: {
      padding: gridConfig.padding,
    },
    tableGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: gridConfig.gap,
    },
    tableCard: {
      width: gridConfig.cardWidth,
      height: gridConfig.cardHeight,
      borderRadius: borderRadius.md,
      borderWidth: 2,
      padding: isMobile ? spacing.sm : spacing.md,
      justifyContent: 'space-between',
    },
    tableCardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    tableNumber: {
      fontSize: isMobile ? 16 : 18,
      fontWeight: '700',
      color: colors.black,
    },
    statusDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
    },
    capacityRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    capacityText: {
      fontSize: 12,
      color: colors.blackLight,
      fontWeight: '500',
    },
    tableStatusText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.black,
    },
    billText: {
      color: '#EF4444',
      fontWeight: '700',
    },
    quickActionIcon: {
      position: 'absolute',
      bottom: spacing.xs,
      right: spacing.xs,
    },
    emptyState: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: spacing.xxl * 2,
    },
    emptyStateTitle: {
      fontSize: 18,
      fontWeight: '700',
      color: colors.black,
      marginTop: spacing.md,
    },
    emptyStateText: {
      fontSize: 14,
      color: colors.blackLight,
      marginTop: spacing.xs,
    },

    // ==================== QUICK SERVE STYLES ====================
    quickServeContainer: {
      flex: 1,
      flexDirection: isMobile ? 'column' : 'row',
    },
    cartPanel: {
      width: isMobile ? '100%' : 320,
      backgroundColor: '#fff',
      borderRightWidth: isMobile ? 0 : 1,
      borderRightColor: '#e0e0e0',
      height: isMobile ? '45%' : '100%',
    },
    cartHeader: {
      padding: spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: '#e0e0e0',
    },
    cartTitle: {
      fontSize: 18,
      fontWeight: '700',
      color: colors.black,
    },
    cartSubtitle: {
      fontSize: 12,
      color: colors.blackLight,
    },
    customerSection: {
      padding: spacing.sm,
      backgroundColor: '#f8f9fa',
    },
    customerInput: {
      backgroundColor: '#fff',
      borderRadius: borderRadius.sm,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      fontSize: 14,
      color: colors.black,
      marginBottom: spacing.xs,
      borderWidth: 1,
      borderColor: '#e0e0e0',
    },
    cartItems: {
      flex: 1,
      padding: spacing.sm,
    },
    emptyCart: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: spacing.xl,
    },
    emptyCartText: {
      fontSize: 16,
      fontWeight: '600',
      color: colors.blackLight,
      marginTop: spacing.sm,
    },
    emptyCartSubtext: {
      fontSize: 13,
      color: colors.blackLight,
    },
    cartItem: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingVertical: spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: '#f0f0f0',
    },
    cartItemInfo: {
      flex: 1,
    },
    cartItemName: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.black,
    },
    cartItemPrice: {
      fontSize: 12,
      color: colors.blackLight,
    },
    cartItemActions: {
      alignItems: 'flex-end',
    },
    qtyControls: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    qtyButton: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: '#f0f0f0',
      alignItems: 'center',
      justifyContent: 'center',
    },
    qtyText: {
      fontSize: 14,
      fontWeight: '600',
      minWidth: 20,
      textAlign: 'center',
    },
    cartItemTotal: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.black,
      marginTop: 4,
    },
    cartSummary: {
      padding: spacing.md,
      borderTopWidth: 1,
      borderTopColor: '#e0e0e0',
      backgroundColor: '#fff',
    },
    summaryRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: spacing.xs,
    },
    summaryLabel: {
      fontSize: 14,
      color: colors.blackLight,
    },
    summaryValue: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.black,
    },
    totalRow: {
      marginTop: spacing.sm,
      paddingTop: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: '#e0e0e0',
    },
    totalLabel: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.black,
    },
    totalValue: {
      fontSize: 18,
      fontWeight: '700',
      color: '#10B981',
    },
    sendOrderButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#F59E0B',
      paddingVertical: spacing.md,
      borderRadius: borderRadius.md,
      marginTop: spacing.md,
      gap: spacing.sm,
    },
    sendOrderButtonText: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.white,
    },
    buttonDisabled: {
      opacity: 0.6,
    },

    // Menu Panel
    menuPanel: {
      flex: 1,
      backgroundColor: '#1a1a1a',
      height: isMobile ? '55%' : '100%',
    },
    menuCategoryTabs: {
      backgroundColor: '#2a2a2a',
      borderBottomWidth: 1,
      borderBottomColor: '#333',
      maxHeight: 50,
    },
    menuCategoryTab: {
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      borderBottomWidth: 3,
      borderBottomColor: 'transparent',
    },
    menuCategoryTabActive: {
      borderBottomColor: '#F59E0B',
    },
    menuCategoryTabText: {
      fontSize: 14,
      fontWeight: '600',
      color: '#888',
    },
    menuCategoryTabTextActive: {
      color: '#F59E0B',
    },
    menuSearchContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#333',
      margin: spacing.sm,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: borderRadius.md,
      gap: spacing.sm,
    },
    menuSearchInput: {
      flex: 1,
      fontSize: 14,
      color: '#fff',
    },
    menuGridScroll: {
      flex: 1,
    },
    menuGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      padding: spacing.sm,
      gap: spacing.sm,
    },
    menuItemCard: {
      backgroundColor: '#2a2a2a',
      borderRadius: borderRadius.md,
      overflow: 'hidden',
    },
    menuItemImage: {
      width: '100%',
      height: isMobile ? 80 : 100,
      backgroundColor: '#333',
    },
    menuItemImagePlaceholder: {
      width: '100%',
      height: isMobile ? 80 : 100,
      backgroundColor: '#3a3a3a',
      alignItems: 'center',
      justifyContent: 'center',
    },
    menuItemInfo: {
      padding: spacing.sm,
    },
    menuItemName: {
      fontSize: 12,
      fontWeight: '600',
      color: '#fff',
      marginBottom: 2,
    },
    menuItemPrice: {
      fontSize: 14,
      fontWeight: '700',
      color: '#F59E0B',
    },
    typeBadge: {
      position: 'absolute',
      top: spacing.xs,
      right: spacing.xs,
      width: 16,
      height: 16,
      borderRadius: 2,
      borderWidth: 1.5,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#2a2a2a',
    },
    typeDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
    },

    // ==================== MODAL STYLES ====================
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.5)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: spacing.md,
    },
    modalContent: {
      backgroundColor: '#fff',
      borderRadius: borderRadius.lg,
      padding: spacing.lg,
      width: '100%',
      maxWidth: 360,
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: spacing.lg,
    },
    modalTitle: {
      fontSize: 20,
      fontWeight: '700',
      color: colors.black,
    },
    selectedTableCard: {
      backgroundColor: '#f8f9fa',
      borderRadius: borderRadius.md,
      padding: spacing.md,
      alignItems: 'center',
      marginBottom: spacing.md,
    },
    selectedTableNumber: {
      fontSize: 24,
      fontWeight: '700',
      color: colors.black,
    },
    selectedTableMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      marginTop: 4,
    },
    selectedTableCapacity: {
      fontSize: 14,
      color: colors.blackLight,
    },
    capacityWarningBanner: {
      flexDirection: 'row',
      backgroundColor: '#FEF3C7',
      borderRadius: borderRadius.md,
      padding: spacing.sm,
      marginBottom: spacing.md,
      gap: spacing.sm,
      borderWidth: 1,
      borderColor: '#F59E0B',
    },
    capacityWarningTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: '#B45309',
    },
    capacityWarningText: {
      fontSize: 12,
      color: '#92400E',
    },
    guestInputContainer: {
      marginBottom: spacing.lg,
    },
    inputLabel: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.black,
      marginBottom: spacing.sm,
    },
    guestInputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
    },
    guestButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: '#f0f0f0',
      alignItems: 'center',
      justifyContent: 'center',
    },
    guestInput: {
      width: 100,
      fontSize: 28,
      fontWeight: '700',
      color: colors.black,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      backgroundColor: '#f8f9fa',
      borderRadius: borderRadius.md,
      borderWidth: 2,
      borderColor: '#e0e0e0',
      textAlign: 'center',
    },
    guestInputWarning: {
      color: '#F59E0B',
      borderColor: '#F59E0B',
      backgroundColor: '#FEF3C7',
    },
    quickSelectContainer: {
      marginBottom: spacing.lg,
    },
    quickSelectLabel: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.black,
      marginBottom: spacing.sm,
    },
    quickSelectRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: spacing.xs,
    },
    quickSelectButton: {
      width: 44,
      height: 44,
      borderRadius: borderRadius.md,
      backgroundColor: '#f0f0f0',
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
    },
    quickSelectButtonActive: {
      backgroundColor: colors.blue,
    },
    quickSelectButtonWarning: {
      backgroundColor: '#FEF3C7',
      borderWidth: 1,
      borderColor: '#F59E0B',
    },
    quickSelectText: {
      fontSize: 16,
      fontWeight: '600',
      color: colors.black,
    },
    quickSelectTextActive: {
      color: '#fff',
    },
    quickSelectTextWarning: {
      color: '#B45309',
    },
    quickSelectWarningIcon: {
      position: 'absolute',
      top: 2,
      right: 2,
    },
    modalActions: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    cancelButton: {
      flex: 1,
      paddingVertical: spacing.md,
      borderRadius: borderRadius.md,
      backgroundColor: '#f0f0f0',
      alignItems: 'center',
      justifyContent: 'center',
    },
    cancelButtonText: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.black,
    },
    confirmButton: {
      flex: 1,
      flexDirection: 'row',
      paddingVertical: spacing.md,
      borderRadius: borderRadius.md,
      backgroundColor: colors.blue,
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
    },
    confirmButtonWarning: {
      backgroundColor: '#F59E0B',
    },
    confirmButtonText: {
      fontSize: 15,
      fontWeight: '600',
      color: '#fff',
    },
  });
};