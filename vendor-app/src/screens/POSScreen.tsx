/**
 * POS (Point of Sale) Screen with Session Isolation Fix
 * 
 * UPDATED VERSION - Fixed session isolation issue
 * 
 * KEY CHANGES:
 * 1. Pass isNewSession flag when starting new table sessions
 * 2. Pass sessionId when navigating to TableOrderScreen
 * 3. Distinguish between new sessions (isNewSession: true) and existing sessions (isNewSession: false)
 * 
 * FEATURES:
 * - Auto-prints kitchen receipt when order is created at checkout
 * - Thermal printer compatible (58mm, ASCII-only)  
 * - Shows items to prepare without prices for kitchen staff
 * - Separate receipts for Dine-In and Quick Serve orders
 * - Kitchen display format with item quantities prominent
 * - FIXED: Session isolation for multiple tables
 * 
 * Two main categories:
 * 1. Dine-In - Shows table layout with grid view
 *    - Prints table number prominently
 *    - Properly passes session information when navigating
 * 2. Quick Serve - Shows menu with cart for takeaway
 *    - Prints "TAKEAWAY" with customer name if provided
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
  Keyboard,
  Platform,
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

// Restaurant details interface
interface RestaurantDetails {
  id: string;
  name: string;
  phone?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  gstin?: string;
  fssai_license?: string;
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

// Utility function to blur active element on web
const blurActiveElementOnWeb = () => {
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const activeElement = document.activeElement as HTMLElement;
    if (activeElement?.blur) activeElement.blur();
  }
};

// ============== KITCHEN RECEIPT GENERATOR ==============
const generateKitchenReceipt = (
  orderData: any,
  restaurantData: RestaurantDetails | null,
  isQuickServe: boolean = false
): string => {
  // Strict ASCII sanitizer - only allows printable ASCII characters (32-126)
  const toASCII = (text: any): string => {
    if (text === null || text === undefined) return '';
    const str = String(text);
    let result = '';
    for (let i = 0; i < str.length; i++) {
      const code = str.charCodeAt(i);
      if (code >= 32 && code <= 126) {
        result += str.charAt(i);
      }
    }
    return result;
  };

  // Truncate text to max length
  const truncate = (text: any, maxLen: number): string => {
    const clean = toASCII(text);
    if (clean.length > maxLen) {
      return clean.substring(0, maxLen - 2) + '..';
    }
    return clean;
  };

  // Format date - ULTRA SAFE, no locale functions, pure ASCII
  const getDateTime = (): string => {
    const now = new Date();
    const day = now.getDate();
    const month = now.getMonth() + 1;
    const year = now.getFullYear() % 100;
    const hours = now.getHours();
    const mins = now.getMinutes();
    
    const dayStr = day < 10 ? '0' + day : '' + day;
    const monthStr = month < 10 ? '0' + month : '' + month;
    const yearStr = year < 10 ? '0' + year : '' + year;
    
    // 12-hour format
    const ampm = hours >= 12 ? 'PM' : 'AM';
    let hour12 = hours % 12;
    if (hour12 === 0) hour12 = 12;
    const hourStr = hour12 < 10 ? '0' + hour12 : '' + hour12;
    const minStr = mins < 10 ? '0' + mins : '' + mins;
    
    return dayStr + '-' + monthStr + '-' + yearStr + ' ' + hourStr + ':' + minStr + ' ' + ampm;
  };

  // Get order number
  const orderNum = truncate(orderData.order_number || 'NEW', 25);
  
  // Get table number or customer info
  let serviceInfo = '';
  if (isQuickServe) {
    serviceInfo = 'TAKEAWAY';
    if (orderData.customer_name) {
      serviceInfo += ' - ' + truncate(orderData.customer_name, 15);
    }
  } else if (orderData.table_number) {
    serviceInfo = 'TABLE ' + truncate(orderData.table_number, 10);
  } else {
    serviceInfo = 'DINE-IN';
  }

  // Build items HTML
  let itemsHTML = '';
  if (orderData.items && Array.isArray(orderData.items)) {
    orderData.items.forEach((item: any) => {
      const safeName = truncate(item.item_name || 'Item', 28);
      const qty = parseInt(String(item.quantity)) || 1;
      
      // Create item row with quantity prominently displayed
      itemsHTML += '<tr>';
      itemsHTML += '<td style="font-size:14pt;font-weight:bold;padding:3mm 0">';
      itemsHTML += qty + 'x ' + safeName;
      
      // Add customizations if any
      if (item.customizations && item.customizations.length > 0) {
        itemsHTML += '<br><span style="font-size:10pt;font-weight:normal;margin-left:10mm">';
        itemsHTML += truncate(item.customizations.join(', '), 30);
        itemsHTML += '</span>';
      }
      
      itemsHTML += '</td>';
      itemsHTML += '</tr>';
      
      // Add separator line between items
      itemsHTML += '<tr><td><div style="border-bottom:1px dashed #999;margin:2mm 0"></div></td></tr>';
    });
  }

  // Build the HTML - Kitchen-specific format
  let html = '';
  html += '<!DOCTYPE html>';
  html += '<html>';
  html += '<head>';
  html += '<meta charset="us-ascii">';
  html += '<title>Kitchen Order</title>';
  html += '<style>';
  html += '@page{size:58mm auto;margin:0}';
  html += '@media print{.no-print{display:none}}';
  html += 'body{font-family:Arial,sans-serif;font-size:12pt;width:58mm;padding:2mm;margin:0}';
  html += '.header{text-align:center;font-size:16pt;font-weight:bold;margin-bottom:3mm}';
  html += '.order-type{background:#000;color:#fff;text-align:center;font-size:14pt;font-weight:bold;padding:2mm;margin:2mm 0}';
  html += '.order-info{text-align:center;font-size:12pt;font-weight:bold;margin-bottom:2mm}';
  html += '.service-info{text-align:center;font-size:14pt;font-weight:bold;background:#f0f0f0;padding:2mm;margin:2mm 0}';
  html += '.datetime{text-align:center;font-size:10pt;margin-bottom:2mm}';
  html += '.line{border-bottom:2px solid #000;margin:2mm 0}';
  html += 'table{width:100%;border-collapse:collapse}';
  html += 'td{padding:1mm 0}';
  html += '.items-header{font-size:12pt;font-weight:bold;text-align:center;margin:2mm 0}';
  html += '.footer{text-align:center;font-size:10pt;margin-top:3mm}';
  html += '.cut{text-align:center;font-size:9pt;margin-top:4mm}';
  html += '.fire-icon{font-size:18pt;margin:0 2mm}';
  html += '</style>';
  html += '</head>';
  html += '<body>';
  
  // Kitchen header
  html += '<div class="header">*** KITCHEN ORDER ***</div>';
  
  // Order type badge
  if (isQuickServe) {
    html += '<div class="order-type">TAKEAWAY ORDER</div>';
  } else {
    html += '<div class="order-type">DINE-IN ORDER</div>';
  }
  
  // Order number
  html += '<div class="order-info">ORDER #' + orderNum + '</div>';
  
  // Service info (Table or Customer)
  html += '<div class="service-info">' + serviceInfo + '</div>';
  
  // Date/time
  html += '<div class="datetime">' + getDateTime() + '</div>';
  
  html += '<div class="line"></div>';
  
  // Items header
  html += '<div class="items-header">--- PREPARE ---</div>';
  
  // Items table
  html += '<table>' + itemsHTML + '</table>';
  
  html += '<div class="line"></div>';
  
  // Item count
  const itemCount = orderData.items ? orderData.items.length : 0;
  html += '<div class="footer">';
  html += '<strong>Total Items: ' + itemCount + '</strong><br>';
  html += '<span style="font-size:14pt">FIRE ORDER!</span>';
  html += '</div>';
  
  // Cut line
  html += '<div class="cut">--------------------------------</div>';
  
  // Optionally add a second copy for kitchen display
  if (!isQuickServe) {
    html += '<div style="page-break-before:always"></div>';
    html += '<div class="header">*** KITCHEN COPY ***</div>';
    html += '<div class="order-info">ORDER #' + orderNum + '</div>';
    html += '<div class="service-info">' + serviceInfo + '</div>';
    html += '<div class="datetime">' + getDateTime() + '</div>';
    html += '<div class="cut">--------------------------------</div>';
  }
  
  html += '</body>';
  html += '</html>';
  
  return html;
};

// Function to print kitchen receipt
const printKitchenReceipt = (
  orderData: any, 
  restaurantData: RestaurantDetails | null,
  isQuickServe: boolean = false
): Promise<void> => {
  return new Promise((resolve) => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const receiptHTML = generateKitchenReceipt(orderData, restaurantData, isQuickServe);
      const printWindow = window.open('', '_blank', 'width=300,height=600');
      
      if (printWindow) {
        printWindow.document.write(receiptHTML);
        printWindow.document.close();
        
        // Auto-print after a short delay
        setTimeout(() => {
          printWindow.print();
          // Close window after print dialog
          setTimeout(() => {
            printWindow.close();
            resolve();
          }, 1000);
        }, 100);
      } else {
        console.error('Failed to open print window');
        resolve();
      }
    } else {
      console.log('Printing not supported on this platform');
      resolve();
    }
  });
};

export default function POSScreen({ navigation }: any) {
  const { width: screenWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  
  const isMobile = screenWidth < 768;
  const isTablet = screenWidth >= 768 && screenWidth < 1024;
  const isLargeScreen = screenWidth >= 1440;
  const isSmallMobile = screenWidth < 380;
  
  // Category state
  const [activeCategory, setActiveCategory] = useState<OrderCategory>('dine_in');
  
  // Restaurant state
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [restaurantData, setRestaurantData] = useState<RestaurantDetails | null>(null);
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
  
  // For TableOrderScreen-like layout
  const leftPanelWidth = isMobile ? '100%' : isTablet ? '40%' : '33%';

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
    () => createStyles(screenWidth, isMobile, isTablet, isSmallMobile, gridConfig, insets, leftPanelWidth),
    [screenWidth, isMobile, isTablet, isSmallMobile, gridConfig, insets, leftPanelWidth]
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
        
        // Store restaurant data for receipt printing
        setRestaurantData({
          id: rest.id,
          name: rest.name || 'Restaurant',
          phone: rest.phone,
          address: rest.address,
          city: rest.city,
          state: rest.state,
          pincode: rest.pincode,
          gstin: rest.gstin,
          fssai_license: rest.fssai_license,
        });
        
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

  // ==================== FIXED: Handle table press with proper session info ====================
  const handleTablePress = useCallback((table: Table) => {
    if (table.status === 'available') {
      setSelectedTable(table);
      setGuestCount('2');
      setShowCapacityWarning(false);
      setShowGuestModal(true);
      showToast(`Table ${table.number} selected`, 'info');
    } else if (table.status === 'occupied') {
      // Navigate with isNewSession = false for existing occupied tables
      navigation.navigate('TableOrder', { 
        tableId: table.id, 
        table: table,
        sessionId: table.current_session_id || null,
        isNewSession: false  // CRITICAL: Mark as existing session
      });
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

  // ==================== FIXED: Start session with proper navigation params ====================
  const startSession = async (count: number) => {
    if (!selectedTable || !restaurantId) return;

    try {
      setStartingSession(true);
      
      // Start the session and get session ID
      const sessionResponse = await tableAPI.startSession({ 
        table_id: selectedTable.id, 
        guest_count: count 
      });
      
      // Extract session ID from response
      const sessionId = sessionResponse?.data?.id || sessionResponse?.data?.session_id;
      
      console.log('Session started with ID:', sessionId);
      
      setShowGuestModal(false);
      setShowCapacityWarning(false);
      showToast(`✓ Table ${selectedTable.number} seated with ${count} guests`, 'success');
      
      await loadTables(restaurantId);

      const updatedTable = { ...selectedTable, status: 'occupied', current_session_id: sessionId };
      setSelectedTable(null);
      setGuestCount('2');

      // Small delay to ensure state updates
      setTimeout(() => {
        // Navigate with isNewSession = true for newly started sessions
        navigation.navigate('TableOrder', { 
          tableId: selectedTable.id, 
          table: updatedTable,
          sessionId: sessionId,        // Pass the new session ID
          guestCount: count,           // Pass guest count
          isNewSession: true           // CRITICAL: Mark as NEW session
        });
      }, 100);
      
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
      const price = item.base_price || item.variants?.[0]?.price || 0;
      if (existingItem) {
        return prevCart.map((ci) =>
          ci.item.id === item.id
            ? { ...ci, quantity: ci.quantity + 1, price: ci.price + price }
            : ci
        );
      }
      return [...prevCart, { item, quantity: 1, price }];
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

  const handleCheckout = async () => {
    Keyboard.dismiss();
    blurActiveElementOnWeb();
    
    if (cart.length === 0) {
      Alert.alert('Empty Cart', 'Please add items to cart');
      return;
    }

    if (!restaurantId) {
      showToast('Missing restaurant', 'error');
      return;
    }

    setSendingOrder(true);
    
    try {
      const orderItems = cart.map((ci) => ({
        menu_item_id: ci.item.id,
        item_name: ci.item.name,
        quantity: ci.quantity,
        unit_price: ci.price / ci.quantity,
        total_price: ci.price,
        variant: ci.variant || null,
        customizations: ci.customizations || [],
      }));

      const { subtotal, tax, total } = calculateTotals();

      // Prepare order data for kitchen receipt
      const kitchenOrderData = {
        order_number: orderNumber,
        table_number: null,
        customer_name: customerName || null,
        customer_phone: customerPhone || null,
        items: orderItems,
        order_type: 'takeaway',
      };

      // Print kitchen receipt BEFORE creating order
      try {
        console.log('Printing kitchen receipt...');
        await printKitchenReceipt(kitchenOrderData, restaurantData, true);
        showToast('Kitchen order sent to printer', 'success');
      } catch (printError) {
        console.error('Failed to print kitchen receipt:', printError);
        // Continue even if printing fails
      }

      // Create the order in the backend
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
        discount_amount: 0,
        delivery_charges: 0,
        tax_amount: tax,
        total_amount: total,
        payment_method: null,
        special_instructions: null,
      };

      console.log('Creating Quick Serve order...', orderData);
      const response = await orderAPI.createOrder(orderData);
      
      const responseData = response?.data;
      const orderId = responseData?.order_id || responseData?.id;
      const orderNum = responseData?.order_number;
      
      if (!orderId) {
        throw new Error('Server did not return a valid order ID');
      }

      console.log('Order created successfully with ID:', orderId);

      // Create order object for Payment screen
      const orderForPayment: any = {
        id: orderId,
        order_number: orderNum || orderNumber,
        restaurant_id: restaurantId,
        order_type: 'takeaway',
        order_source: 'pos',
        status: 'pending',
        table_number: null,
        table_id: null,
        customer_name: customerName || null,
        customer_phone: customerPhone || null,
        items: orderItems.map((item, idx) => ({
          ...item,
          id: `${orderId}-item-${idx}`,
        })),
        subtotal: subtotal,
        tax_amount: tax,
        discount_amount: 0,
        delivery_charges: 0,
        total_amount: total,
        payment_method: null,
        payment_status: 'pending',
        special_instructions: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      console.log('Order for payment:', orderForPayment);

      // Reset cart and customer info
      setCart([]);
      setCustomerName('');
      setCustomerPhone('');
      
      // Navigate to Payment screen
      navigation.navigate('Payment', { 
        orders: [orderForPayment], 
        restaurantId: restaurantId,
        tableId: null,
        activeSessionId: null,
        isQuickServe: true,
        customerName,
        customerPhone,
        restaurant: restaurantData,
      });

    } catch (error: any) {
      console.error('Create order error:', error);
      console.error('Error response:', error.response?.data);
      
      Alert.alert(
        'Order Failed',
        error.response?.data?.detail || error.message || 'Failed to create order. Please try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setSendingOrder(false);
    }
  };

  const getMenuItemWidth = useCallback(() => {
    const pad = isMobile ? spacing.sm * 2 : spacing.md * 2;
    const gap = isMobile ? spacing.sm : spacing.md;
    const avail = isMobile ? screenWidth - pad : (screenWidth * (isTablet ? 0.6 : 0.67)) - pad;
    const cols = isMobile ? 2 : isTablet ? 3 : isLargeScreen ? 4 : 3;
    return (avail - gap * (cols - 1)) / cols;
  }, [screenWidth, isMobile, isTablet, isLargeScreen]);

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
          style={[styles.categoryButton, activeCategory === 'quick_serve' && styles.categoryButtonActiveBlue]}
          onPress={() => handleCategoryChange('quick_serve')}
        >
          <View style={[styles.categoryIcon, activeCategory === 'quick_serve' && styles.categoryIconActiveBlue]}>
            <Ionicons name="flash" size={24} color={activeCategory === 'quick_serve' ? colors.white : colors.blue} />
          </View>
          <Text style={[styles.categoryText, activeCategory === 'quick_serve' && styles.categoryTextActiveBlue]}>Quick Serve</Text>
          {cart.length > 0 && (
            <View style={[styles.categoryBadge, { backgroundColor: colors.blue }]}>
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
        <View style={styles.content}>
          {/* Left Panel - Cart & Customer Info */}
          <View style={styles.leftPanel}>
            <View style={styles.topBar}>
              <View style={styles.topBarCenter}>
                <Text style={styles.tableTitle}>Quick Serve</Text>
                <Text style={styles.tableSubtitle}>{`Takeaway • Order #${orderNumber}`}</Text>
              </View>
            </View>

            {/* Customer Info */}
            <View style={styles.customerInfoSection}>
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

            <ScrollView style={styles.orderItems} contentContainerStyle={styles.orderItemsContent}>
              {cart.length === 0 ? (
                <View style={styles.emptyCart}>
                  <Ionicons name="cart-outline" size={48} color={colors.blackLight} />
                  <Text style={styles.emptyCartText}>No items in order</Text>
                  <Text style={styles.emptyCartSubtext}>Tap menu items to add</Text>
                </View>
              ) : (
                <View>
                  <Text style={styles.cartTitle}>Current Order</Text>
                  {cart.map((cartItem, index) => (
                    <View key={index} style={styles.orderItem}>
                      <View style={styles.orderItemLeft}>
                        <Text style={styles.orderItemName}>{cartItem.item.name}</Text>
                      </View>
                      <View style={styles.orderItemRight}>
                        <View style={styles.cartItemControls}>
                          <TouchableOpacity style={styles.qtyButton} onPress={() => updateCartQuantity(index, -1)}>
                            <Ionicons name="remove" size={16} color={colors.black} />
                          </TouchableOpacity>
                          <Text style={styles.cartQty}>{cartItem.quantity}</Text>
                          <TouchableOpacity style={styles.qtyButton} onPress={() => updateCartQuantity(index, 1)}>
                            <Ionicons name="add" size={16} color={colors.black} />
                          </TouchableOpacity>
                        </View>
                        <Text style={styles.orderItemPrice}>₹{cartItem.price.toFixed(0)}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </ScrollView>

            {/* Bottom Actions - Only Checkout Button */}
            <View style={styles.bottomActions}>
              {cart.length > 0 && (
                <TouchableOpacity 
                  style={[styles.checkoutButton, sendingOrder && styles.buttonDisabled]} 
                  onPress={handleCheckout} 
                  disabled={sendingOrder}
                >
                  <Ionicons name="card" size={20} color={colors.white} />
                  <Text style={styles.checkoutButtonText}>
                    {sendingOrder ? 'Creating Order...' : `Checkout ₹${total.toFixed(0)}`}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Right Panel - Menu */}
          <View style={styles.rightPanel}>
            <View style={styles.categoryTabs}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryTabsContent}>
                {categories.map(cat => (
                  <TouchableOpacity 
                    key={cat.id} 
                    style={[styles.categoryTab, selectedMenuCategory === cat.id && styles.categoryTabActive]} 
                    onPress={() => setSelectedMenuCategory(cat.id)}
                  >
                    <Text style={[styles.categoryTabText, selectedMenuCategory === cat.id && styles.categoryTabTextActive]}>{cat.name}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
            
            <View style={styles.searchContainer}>
              <Ionicons name="search" size={20} color="#999" />
              <TextInput 
                style={styles.searchInput} 
                placeholder="Search menu..." 
                placeholderTextColor="#888" 
                value={searchQuery} 
                onChangeText={setSearchQuery} 
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons name="close-circle" size={20} color="#fff" />
                </TouchableOpacity>
              )}
            </View>
            
            <ScrollView style={styles.menuScroll} contentContainerStyle={styles.menuGrid}>
              {filteredMenuItems.length === 0 ? (
                <View style={styles.emptyMenu}>
                  <Ionicons name="restaurant-outline" size={48} color={colors.blackLight} />
                  <Text style={styles.emptyMenuText}>No items found</Text>
                </View>
              ) : filteredMenuItems.map(item => (
                <TouchableOpacity 
                  key={item.id} 
                  style={[styles.menuItemCard, { width: getMenuItemWidth() }]} 
                  onPress={() => addToCart(item)}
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

// Styles (keeping existing)
const createStyles = (
  screenWidth: number,
  isMobile: boolean,
  isTablet: boolean,
  isSmallMobile: boolean,
  gridConfig: { columns: number; cardWidth: number; cardHeight: number; padding: number; gap: number },
  insets: { top: number; bottom: number; left: number; right: number },
  leftPanelWidth: string
) => {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: '#1a1a1a',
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
    categoryButtonActiveBlue: {
      borderColor: colors.blue,
      backgroundColor: colors.blue + '10',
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
    categoryIconActiveBlue: {
      backgroundColor: colors.blue,
    },
    categoryText: {
      fontSize: 16,
      fontWeight: '600',
      color: colors.black,
    },
    categoryTextActive: {
      color: colors.blue,
    },
    categoryTextActiveBlue: {
      color: colors.blue,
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

    // DINE-IN STYLES
    dineInContainer: {
      flex: 1,
      backgroundColor: '#f8f9fa',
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

    // QUICK SERVE STYLES
    content: {
      flex: 1,
      flexDirection: isMobile ? 'column' : 'row',
    },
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
    topBarCenter: {
      flex: 1,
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
    customerInfoSection: {
      padding: spacing.md,
      backgroundColor: '#fff',
      borderBottomWidth: 1,
      borderBottomColor: '#e0e0e0',
    },
    customerInput: {
      backgroundColor: '#f8f9fa',
      borderRadius: borderRadius.sm,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      fontSize: 14,
      color: colors.black,
      marginBottom: spacing.sm,
      borderWidth: 1,
      borderColor: '#e0e0e0',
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
    buttonDisabled: {
      opacity: 0.6,
    },

    // Right Panel - Menu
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
      color: colors.blue,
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

    // MODAL STYLES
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