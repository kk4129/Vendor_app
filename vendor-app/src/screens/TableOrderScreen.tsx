/**
 * Table Order Screen - With Kitchen Receipt Printing (Matching POSScreen Format)
 * 
 * FEATURES:
 * - Auto-prints kitchen receipt when sending orders
 * - Exact same receipt format as POSScreen
 * - Simple black and white thermal printer format
 * - Shows table number prominently
 * - Per-item status display with color coding
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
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
  useWindowDimensions,
  Platform,
  Keyboard,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../styles/theme';
import { commonStyles } from '../styles/common';
import { tableAPI, menuAPI, restaurantAPI, orderAPI } from '../services/api';
import { Table, MenuCategory, MenuItem, Order } from '../types';
import { useFocusEffect } from '@react-navigation/native';

const blurActiveElementOnWeb = () => {
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const activeElement = document.activeElement as HTMLElement;
    if (activeElement?.blur) activeElement.blur();
  }
};

type ToastType = 'success' | 'error' | 'warning';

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

const getOrderStatusInfo = (status: string) => {
  const configs: Record<string, any> = {
    pending: { label: 'Pending', color: '#FF9800', bgColor: '#FFF3E0', icon: 'time-outline' },
    accepted: { label: 'Accepted', color: '#3B82F6', bgColor: '#DBEAFE', icon: 'checkmark-circle-outline' },
    preparing: { label: 'Preparing', color: '#9C27B0', bgColor: '#F3E5F5', icon: 'restaurant-outline' },
    ready: { label: 'Ready', color: '#4CAF50', bgColor: '#E8F5E9', icon: 'checkmark-done-outline' },
    served: { label: 'Served', color: '#00BCD4', bgColor: '#E0F7FA', icon: 'cafe-outline' },
    completed: { label: 'Completed', color: '#4CAF50', bgColor: '#E8F5E9', icon: 'checkmark-done-circle-outline' },
    cancelled: { label: 'Cancelled', color: '#F44336', bgColor: '#FFEBEE', icon: 'close-circle-outline' },
  };
  return configs[status] || { label: status, color: '#757575', bgColor: '#F5F5F5', icon: 'ellipse-outline' };
};

// Per-item status configuration
const ITEM_STATUS_CONFIG: Record<string, { color: string; bgColor: string; label: string; icon: keyof typeof Ionicons.glyphMap }> = {
  pending: { color: '#F59E0B', bgColor: '#FEF3C7', label: 'Pending', icon: 'time' },
  accepted: { color: '#3B82F6', bgColor: '#DBEAFE', label: 'Accepted', icon: 'checkmark' },
  preparing: { color: '#8B5CF6', bgColor: '#EDE9FE', label: 'Preparing', icon: 'flame' },
  ready: { color: '#10B981', bgColor: '#D1FAE5', label: 'Ready', icon: 'checkmark-done' },
  served: { color: '#6B7280', bgColor: '#F3F4F6', label: 'Served', icon: 'restaurant' },
  cancelled: { color: '#EF4444', bgColor: '#FEE2E2', label: 'Cancelled', icon: 'close-circle' },
};

const getItemStatusInfo = (status: string) => ITEM_STATUS_CONFIG[status] || ITEM_STATUS_CONFIG['pending'];

// ============== KITCHEN RECEIPT GENERATOR - EXACT MATCH WITH POSSCREEN ==============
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
      const safeName = truncate(item.item_name || item.name || 'Item', 28);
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

  // Build the HTML - Kitchen-specific format (EXACT MATCH WITH POSSCREEN)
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
  
  // Optionally add a second copy for kitchen display (only for dine-in)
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

// Function to print kitchen receipt - EXACT MATCH WITH POSSCREEN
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

export default function TableOrderScreen({ route, navigation }: any) {
  const { tableId, table } = route.params;
  const { width: screenWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  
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
  const [restaurantData, setRestaurantData] = useState<RestaurantDetails | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showClearTableModal, setShowClearTableModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState<ToastType>('success');
  const [toastAnim] = useState(new Animated.Value(-100));

  const styles = useMemo(() => createStyles(screenWidth, isMobile, isTablet, isLargeScreen), [screenWidth, isMobile, isTablet, isLargeScreen]);

  useEffect(() => { loadData(); }, []);
  useEffect(() => { const u = navigation.addListener('beforeRemove', blurActiveElementOnWeb); return u; }, [navigation]);
  useEffect(() => { const u = navigation.addListener('blur', blurActiveElementOnWeb); return u; }, [navigation]);

  useFocusEffect(useCallback(() => {
    if (restaurantId) {
      loadExistingOrders(restaurantId);
      if (tableId) tableAPI.getTable(tableId).then(r => setTableData(r.data)).catch(console.error);
    }
  }, [restaurantId, tableId]));

  const loadData = async () => {
    try {
      setLoading(true);
      const restaurantRes = await restaurantAPI.getMyRestaurants();
      if (restaurantRes.data?.length > 0) {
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
        
        let loadedTable = table || null;
        if (tableId) { const t = await tableAPI.getTable(tableId); loadedTable = t.data; setTableData(loadedTable); }
        const [catRes, itemRes] = await Promise.all([menuAPI.getCategories(rest.id), menuAPI.getMenuItems(rest.id)]);
        setCategories(catRes.data || []);
        setMenuItems(itemRes.data || []);
        if (catRes.data?.length > 0) setSelectedCategory(catRes.data[0].id);
        if (tableId && loadedTable?.status === 'occupied') {
          await loadExistingOrders(rest.id);
          await loadActiveSession(rest.id);
        }
      }
    } catch (e) { console.error(e); Alert.alert('Error', 'Failed to load'); }
    finally { setLoading(false); }
  };

  const loadExistingOrders = async (restId: string) => {
    try {
      const res = await orderAPI.getRestaurantOrders(restId);
      const tableNum = tableData?.number?.replace(/[^0-9]/g, '');
      const filtered = (res.data || [])
        .filter((o: Order) => o.order_type === 'dine_in' && o.table_number?.replace(/[^0-9]/g, '') === tableNum)
        .filter((o: Order) => !['completed', 'cancelled'].includes(o.status))
        .map((o: Order) => ({
          ...o,
          items: (o.items || []).map((item: any, idx: number) => ({
            ...item, 
            id: item.id || `${o.id}-item-${idx}`, 
            status: item.status || 'pending'
          }))
        }));
      
      // Log item IDs for debugging
      if (filtered.length > 0) {
        console.log('Loaded orders with items:', filtered.map((o: any) => ({
          orderId: o.id,
          items: o.items?.map((it: any) => ({ id: it.id, name: it.item_name, status: it.status }))
        })));
      }
      
      setExistingOrders(filtered);
    } catch (e) { console.error(e); }
  };

  const loadActiveSession = async (restId: string) => {
    try {
      const res = await tableAPI.getActiveSessions(restId);
      const session = (res.data || []).find((s: any) => s.table_id === tableId);
      if (session) setActiveSessionId(session.id);
    } catch (e) { console.error(e); }
  };

  const showToast = useCallback((msg: string, type: ToastType = 'success') => {
    setToastMessage(msg); setToastType(type); setToastVisible(true);
    Animated.spring(toastAnim, { toValue: insets.top + 10, useNativeDriver: true }).start();
    setTimeout(hideToast, 2500);
  }, [insets.top]);

  const hideToast = useCallback(() => {
    Animated.timing(toastAnim, { toValue: -100, duration: 300, useNativeDriver: true }).start(() => setToastVisible(false));
  }, []);

  const getToastStyle = () => {
    const m: Record<string, any> = { success: { bg: '#4CAF50', icon: 'checkmark-circle' }, error: { bg: '#F44336', icon: 'close-circle' }, warning: { bg: '#FF9800', icon: 'warning' } };
    return { backgroundColor: m[toastType]?.bg || '#4CAF50', icon: m[toastType]?.icon || 'checkmark-circle' };
  };

  const filteredItems = useMemo(() => menuItems.filter(i => (!selectedCategory || i.category_id === selectedCategory) && (!searchQuery || i.name.toLowerCase().includes(searchQuery.toLowerCase())) && i.is_available), [menuItems, selectedCategory, searchQuery]);

  const addToCart = useCallback((item: MenuItem) => {
    setCart(prev => {
      const existing = prev.find(c => c.item.id === item.id);
      const price = item.base_price || item.variants?.[0]?.price || 0;
      if (existing) return prev.map(c => c.item.id === item.id ? { ...c, quantity: c.quantity + 1, price: c.price + price } : c);
      return [...prev, { item, quantity: 1, price }];
    });
  }, []);

  const updateQuantity = useCallback((idx: number, delta: number) => {
    setCart(prev => {
      const newCart = [...prev];
      newCart[idx].quantity = Math.max(0, newCart[idx].quantity + delta);
      if (newCart[idx].quantity === 0) { newCart.splice(idx, 1); return newCart; }
      const item = newCart[idx].item;
      newCart[idx].price = (item.base_price || item.variants?.[0]?.price || 0) * newCart[idx].quantity;
      return newCart;
    });
  }, []);

  const calculateTotal = useCallback(() => {
    if (cart.length > 0) { 
      const sub = cart.reduce((s, i) => s + i.price, 0); 
      return sub * 1.18; 
    }
    // Only count non-cancelled orders with non-cancelled items
    return existingOrders
      .filter(o => o.status !== 'cancelled')
      .reduce((s, o) => {
        // Calculate total from non-cancelled items only
        const itemsTotal = (o.items || [])
          .filter((item: any) => item.status !== 'cancelled')
          .reduce((itemSum: number, item: any) => itemSum + (item.total_price || 0), 0);
        // Use items total with tax, or fall back to order total if items calc fails
        return s + (itemsTotal > 0 ? itemsTotal * 1.18 : o.total_amount);
      }, 0);
  }, [cart, existingOrders]);

  const handleSend = async () => {
    if (!cart.length) { Alert.alert('Empty Cart', 'Add items'); return; }
    if (!restaurantId || !tableData) { showToast('Missing info', 'error'); return; }
    try {
      setLoading(true);
      
      // Check for existing orders to determine if this is additional items
      const isAdditionalItems = existingOrders.length > 0;
      
      if (!activeSessionId) {
        await loadActiveSession(restaurantId);
        if (!activeSessionId) {
          const sRes = await tableAPI.startSession({ table_id: tableId, guest_count: tableData.current_guests || 2 });
          setActiveSessionId(sRes.data.id);
        }
      }
      
      const sub = cart.reduce((s, i) => s + i.price, 0);
      
      // Generate a temporary order number for the kitchen receipt
      const timestamp = Date.now().toString().slice(-6);
      const orderNumber = `DI-${timestamp}`;
      
      // Prepare order data for kitchen receipt
      const kitchenOrderData = {
        order_number: orderNumber,
        table_number: tableData.number,
        items: cart.map(c => ({
          menu_item_id: c.item.id,
          item_name: c.item.name,
          name: c.item.name, // Include both for compatibility
          quantity: c.quantity,
          unit_price: c.price / c.quantity,
          total_price: c.price,
          variant: c.variant,
          customizations: c.customizations
        })),
        order_type: 'dine_in',
      };

      // Print kitchen receipt BEFORE creating order (using POSSCREEN format)
      try {
        console.log('Printing kitchen receipt for table order...');
        await printKitchenReceipt(kitchenOrderData, restaurantData, false); // false = not quick serve
        showToast('Kitchen order sent to printer', 'success');
      } catch (printError) {
        console.error('Failed to print kitchen receipt:', printError);
        // Continue even if printing fails
      }

      // Create the order in the backend
      const orderData = {
        restaurant_id: restaurantId, 
        order_type: 'dine_in', 
        order_source: 'pos', 
        table_id: tableId, 
        table_number: tableData.number,
        items: cart.map(c => ({ 
          menu_item_id: c.item.id, 
          item_name: c.item.name, 
          quantity: c.quantity, 
          unit_price: c.price / c.quantity, 
          total_price: c.price 
        })),
        subtotal: sub, 
        discount_amount: 0, 
        delivery_charges: 0, 
        tax_amount: sub * 0.18, 
        total_amount: sub * 1.18
      };
      
      await orderAPI.createOrder(orderData);
      await loadExistingOrders(restaurantId);
      if (tableId) { const t = await tableAPI.getTable(tableId); setTableData(t.data); }
      showToast(isAdditionalItems ? 'Additional items sent!' : 'Order sent!', 'success');
      setCart([]);
    } catch (e: any) { 
      showToast(e.response?.data?.detail || 'Failed', 'error'); 
    }
    finally { setLoading(false); }
  };

  const handleCheckout = () => {
    Keyboard.dismiss(); blurActiveElementOnWeb();
    if (!existingOrders.length) { Alert.alert('No Orders'); return; }
    const unpaid = existingOrders.filter(o => o.payment_status !== 'paid' && o.status !== 'cancelled');
    if (!unpaid.length) { Alert.alert('All Paid'); return; }
    const nav = () => navigation.navigate('Payment', { 
      orders: unpaid, 
      tableId, 
      activeSessionId, 
      restaurantId,
      restaurant: restaurantData 
    });
    Platform.OS === 'web' ? requestAnimationFrame(() => setTimeout(nav, 0)) : nav();
  };

  const handleClearTable = async () => {
    try {
      setLoading(true);
      if (!tableId) { showToast('No table ID', 'error'); return; }
      
      // Find all pending ITEMS across all orders (not just pending orders)
      const pendingItems: { orderId: string; itemId: string; itemName: string }[] = [];
      existingOrders.forEach(order => {
        (order.items || []).forEach((item: any) => {
          if (item.status === 'pending' || !item.status) {
            pendingItems.push({ orderId: order.id, itemId: item.id, itemName: item.item_name });
          }
        });
      });
      
      console.log('Pending items to cancel:', pendingItems);
      
      // Cancel each pending item
      let cancelledCount = 0;
      for (const pendingItem of pendingItems) {
        try { 
          await orderAPI.updateItemStatus(pendingItem.orderId, pendingItem.itemId, 'cancelled');
          cancelledCount++;
          console.log('Cancelled item:', pendingItem.itemName);
        } catch (e) {
          console.error('Failed to cancel item:', pendingItem, e);
        }
      }
      
      // Check if there are still active (non-cancelled) items remaining
      const hasActiveItems = existingOrders.some(order => 
        (order.items || []).some((item: any) => 
          item.status && !['pending', 'cancelled'].includes(item.status)
        )
      );
      
      if (hasActiveItems || cancelledCount < pendingItems.length) {
        // Reload orders to show updated state
        if (restaurantId) await loadExistingOrders(restaurantId);
        showToast(`${cancelledCount} pending item(s) cancelled.`, cancelledCount > 0 ? 'success' : 'warning');
        return;
      }
      
      // If no active items remain, clear the table
      if (activeSessionId) { 
        try { 
          await tableAPI.completeSession(activeSessionId, { total_amount: 0, payment_status: 'cancelled' }); 
          setActiveSessionId(null); 
        } catch {} 
      }
      try { await tableAPI.updateTableStatus(tableId, { status: 'available' }); } catch {}
      setExistingOrders([]);
      showToast('Table cleared!', 'success');
      setTimeout(() => navigation.goBack(), 1000);
    } catch (e: any) { showToast(e.response?.data?.detail || 'Failed', 'error'); }
    finally { setLoading(false); }
  };

  const handleRemoveItem = async (orderId: string, itemId: string) => {
    console.log('handleRemoveItem called:', { orderId, itemId });
    
    const order = existingOrders.find(o => o.id === orderId);
    if (!order) { 
      console.log('Order not found:', orderId);
      showToast('Order not found', 'error'); 
      return; 
    }
    
    // Find the item
    const item: any = order.items?.find((it: any) => it.id === itemId);
    console.log('Found item:', item);
    
    if (!item) { 
      console.log('Item not found:', itemId, 'Available items:', order.items?.map((it: any) => ({ id: it.id, name: it.item_name })));
      showToast('Item not found', 'error'); 
      return; 
    }
    
    // Check if item can be cancelled (must be pending)
    if (item.status && item.status !== 'pending') { 
      showToast('Can only cancel pending items', 'warning'); 
      return; 
    }
    
    try {
      setLoading(true);
      console.log('Calling updateItemStatus API:', { orderId, itemId, status: 'cancelled' });
      
      // Use the per-item status API to cancel this specific item
      const response = await orderAPI.updateItemStatus(orderId, itemId, 'cancelled');
      console.log('API response:', response);
      
      if (response.success) {
        showToast('Item cancelled', 'success');
        // Reload orders to get updated state
        if (restaurantId) await loadExistingOrders(restaurantId);
      } else {
        showToast('Failed to cancel item', 'error');
      }
    } catch (e: any) { 
      console.error('Remove item error:', e);
      console.error('Error response:', e.response?.data);
      showToast(e.response?.data?.detail || 'Failed to cancel item', 'error'); 
    }
    finally { setLoading(false); }
  };

  const getMenuItemWidth = useCallback(() => {
    const pad = isMobile ? spacing.sm * 2 : spacing.md * 2;
    const gap = isMobile ? spacing.sm : spacing.md;
    const avail = isMobile ? screenWidth - pad : (screenWidth * (isTablet ? 0.6 : 0.67)) - pad;
    const cols = isMobile ? 2 : isTablet ? 3 : isLargeScreen ? 4 : 3;
    return (avail - gap * (cols - 1)) / cols;
  }, [screenWidth, isMobile, isTablet, isLargeScreen]);

  const getItemStatusSummary = (items: any[]) => {
    const s = { pending: 0, accepted: 0, preparing: 0, ready: 0, served: 0, cancelled: 0 };
    items?.forEach(i => { const st = i.status || 'pending'; if (s[st as keyof typeof s] !== undefined) s[st as keyof typeof s]++; });
    return s;
  };

  if (loading && !tableData) return <View style={[commonStyles.centered, { backgroundColor: colors.white }]}><Text>Loading...</Text></View>;

  // Calculate unpaid total excluding cancelled orders and cancelled items
  const unpaidTotal = useMemo(() => {
    return existingOrders
      .filter(o => o.payment_status !== 'paid' && o.status !== 'cancelled')
      .reduce((sum, o) => {
        // Calculate from non-cancelled items
        const itemsTotal = (o.items || [])
          .filter((item: any) => item.status !== 'cancelled')
          .reduce((itemSum: number, item: any) => itemSum + (item.total_price || 0), 0);
        // Add tax (18%)
        return sum + (itemsTotal > 0 ? itemsTotal * 1.18 : o.total_amount);
      }, 0);
  }, [existingOrders]);
  
  // Count pending ITEMS across all orders (not pending orders)
  const pendingCount = existingOrders.reduce((count, order) => {
    return count + (order.items || []).filter((item: any) => item.status === 'pending' || !item.status).length;
  }, 0);
  
  // Check if there are active (non-pending, non-cancelled) items
  const activeNonPending = existingOrders.reduce((count, order) => {
    return count + (order.items || []).filter((item: any) => 
      item.status && !['pending', 'cancelled'].includes(item.status)
    ).length;
  }, 0);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.content}>
        {/* Left Panel */}
        <View style={styles.leftPanel}>
          <View style={styles.topBar}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
              <Ionicons name="arrow-back" size={24} color={colors.black} />
            </TouchableOpacity>
            <View style={styles.topBarCenter}>
              <Text style={styles.tableTitle}>{tableData?.number || 'Table'}</Text>
              <Text style={styles.tableSubtitle}>{`Dine In${tableData?.current_guests ? ` • ${tableData.current_guests} Guests` : ''}`}</Text>
            </View>
          </View>

          <ScrollView style={styles.orderItems} contentContainerStyle={styles.orderItemsContent}>
            {cart.length === 0 && existingOrders.length > 0 ? (
              <View>
                <Text style={styles.existingOrdersTitle}>Current Orders</Text>
                {existingOrders.map(order => {
                  const statusInfo = getOrderStatusInfo(order.status);
                  const itemSummary = getItemStatusSummary(order.items || []);
                  return (
                    <View key={order.id} style={styles.existingOrderCard}>
                      <View style={styles.orderCardHeader}>
                        <Text style={styles.orderNumberText}>#{order.order_number || order.id.slice(-6).toUpperCase()}</Text>
                        <Text style={styles.orderTimeText}>{order.created_at ? new Date(order.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : ''}</Text>
                      </View>
                      <View style={styles.statusBadgesRow}>
                        <View style={[styles.statusBadge, { backgroundColor: statusInfo.bgColor }]}>
                          <Ionicons name={statusInfo.icon as any} size={14} color={statusInfo.color} />
                          <Text style={[styles.statusBadgeText, { color: statusInfo.color }]}>{statusInfo.label}</Text>
                        </View>
                        <View style={styles.itemStatusSummary}>
                          {itemSummary.pending > 0 && <View style={[styles.statusDot, { backgroundColor: '#F59E0B' }]}><Text style={styles.statusDotText}>{itemSummary.pending}</Text></View>}
                          {itemSummary.accepted > 0 && <View style={[styles.statusDot, { backgroundColor: '#3B82F6' }]}><Text style={styles.statusDotText}>{itemSummary.accepted}</Text></View>}
                          {itemSummary.preparing > 0 && <View style={[styles.statusDot, { backgroundColor: '#8B5CF6' }]}><Text style={styles.statusDotText}>{itemSummary.preparing}</Text></View>}
                          {itemSummary.ready > 0 && <View style={[styles.statusDot, { backgroundColor: '#10B981' }]}><Text style={styles.statusDotText}>{itemSummary.ready}</Text></View>}
                          {itemSummary.served > 0 && <View style={[styles.statusDot, { backgroundColor: '#6B7280' }]}><Text style={styles.statusDotText}>{itemSummary.served}</Text></View>}
                        </View>
                      </View>
                      <View style={styles.orderItemsList}>
                        {order.items?.map((item: any, idx: number) => {
                          const itemStatusInfo = getItemStatusInfo(item.status || 'pending');
                          const isCancelled = item.status === 'cancelled';
                          return (
                            <View key={item.id || idx} style={[styles.orderItemRow, isCancelled && styles.cancelledItemRow]}>
                              <View style={styles.orderItemInfo}>
                                <Text style={[styles.orderItemQtyBadge, isCancelled && styles.cancelledQtyBadge]}>{item.quantity}x</Text>
                                <View style={styles.orderItemNameContainer}>
                                  <Text style={[styles.orderItemNameText, isCancelled && styles.cancelledItemText]} numberOfLines={1}>{item.item_name}</Text>
                                  <View style={[styles.itemStatusBadge, { backgroundColor: itemStatusInfo.bgColor }]}>
                                    <Ionicons name={itemStatusInfo.icon} size={10} color={itemStatusInfo.color} />
                                    <Text style={[styles.itemStatusText, { color: itemStatusInfo.color }]}>{itemStatusInfo.label}</Text>
                                  </View>
                                </View>
                              </View>
                              <View style={styles.orderItemActions}>
                                <Text style={[styles.orderItemPriceText, isCancelled && styles.cancelledItemText]}>
                                  {isCancelled ? '—' : `₹${item.total_price?.toFixed(0)}`}
                                </Text>
                                {order.status === 'pending' && item.status === 'pending' && (
                                  <TouchableOpacity style={styles.removeItemButton} onPress={() => handleRemoveItem(order.id, item.id)}>
                                    <Ionicons name="trash-outline" size={16} color="#F44336" />
                                  </TouchableOpacity>
                                )}
                              </View>
                            </View>
                          );
                        })}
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
                <Text style={styles.cartTitle}>{existingOrders.length > 0 ? 'Additional Items' : 'New Order'}</Text>
                {cart.map((c, i) => (
                  <View key={i} style={styles.orderItem}>
                    <View style={styles.orderItemLeft}><Text style={styles.orderItemName}>{c.item.name}</Text></View>
                    <View style={styles.orderItemRight}>
                      <View style={styles.cartItemControls}>
                        <TouchableOpacity style={styles.qtyButton} onPress={() => updateQuantity(i, -1)}><Ionicons name="remove" size={16} color={colors.black} /></TouchableOpacity>
                        <Text style={styles.cartQty}>{c.quantity}</Text>
                        <TouchableOpacity style={styles.qtyButton} onPress={() => updateQuantity(i, 1)}><Ionicons name="add" size={16} color={colors.black} /></TouchableOpacity>
                      </View>
                      <Text style={styles.orderItemPrice}>₹{c.price.toFixed(2)}</Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </ScrollView>

          <View style={styles.bottomActions}>
            {cart.length > 0 && existingOrders.length === 0 && (
              <TouchableOpacity style={[styles.sendButton, loading && styles.buttonDisabled]} onPress={handleSend} disabled={loading}>
                <Ionicons name="send" size={20} color={colors.white} />
                <Text style={styles.sendButtonText}>{loading ? 'Sending...' : 'Send Order'}</Text>
              </TouchableOpacity>
            )}
            {cart.length > 0 && existingOrders.length > 0 && (
              <TouchableOpacity style={[styles.addToOrderButton, loading && styles.buttonDisabled]} onPress={handleSend} disabled={loading}>
                <Ionicons name="add-circle" size={20} color={colors.white} />
                <Text style={styles.addToOrderButtonText}>{loading ? 'Adding...' : `Add to Order • ₹${calculateTotal().toFixed(2)}`}</Text>
              </TouchableOpacity>
            )}
            {cart.length === 0 && existingOrders.length > 0 && unpaidTotal > 0 && (
              <TouchableOpacity style={[styles.checkoutButton, loading && styles.buttonDisabled]} onPress={handleCheckout} disabled={loading}>
                <Ionicons name="card" size={20} color={colors.white} />
                <Text style={styles.checkoutButtonText}>{loading ? 'Processing...' : `Checkout ₹${unpaidTotal.toFixed(2)}`}</Text>
              </TouchableOpacity>
            )}
            {tableData?.status === 'occupied' && cart.length === 0 && (
              <TouchableOpacity style={[styles.clearTableButton, loading && styles.buttonDisabled]} onPress={() => setShowClearTableModal(true)} disabled={loading}>
                <Ionicons name="close-circle" size={20} color={colors.white} />
                <Text style={styles.clearTableButtonText}>{activeNonPending > 0 ? 'Cancel Pending' : 'Clear Table'}</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Right Panel - Menu */}
        <View style={styles.rightPanel}>
          <View style={styles.categoryTabs}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryTabsContent}>
              {categories.map(cat => (
                <TouchableOpacity key={cat.id} style={[styles.categoryTab, selectedCategory === cat.id && styles.categoryTabActive]} onPress={() => setSelectedCategory(cat.id)}>
                  <Text style={[styles.categoryTabText, selectedCategory === cat.id && styles.categoryTabTextActive]}>{cat.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
          <View style={styles.searchContainer}>
            <Ionicons name="search" size={20} color="#999" />
            <TextInput style={styles.searchInput} placeholder="Search menu..." placeholderTextColor="#888" value={searchQuery} onChangeText={setSearchQuery} />
            {searchQuery.length > 0 && <TouchableOpacity onPress={() => setSearchQuery('')}><Ionicons name="close-circle" size={20} color="#fff" /></TouchableOpacity>}
          </View>
          <ScrollView style={styles.menuScroll} contentContainerStyle={styles.menuGrid}>
            {filteredItems.length === 0 ? (
              <View style={styles.emptyMenu}><Ionicons name="restaurant-outline" size={48} color={colors.blackLight} /><Text style={styles.emptyMenuText}>No items found</Text></View>
            ) : filteredItems.map(item => (
              <TouchableOpacity key={item.id} style={[styles.menuItemCard, { width: getMenuItemWidth() }]} onPress={() => addToCart(item)}>
                {item.image_url ? <Image source={{ uri: item.image_url }} style={styles.menuItemImage} resizeMode="cover" /> : <View style={styles.menuItemImagePlaceholder}><Ionicons name="fast-food-outline" size={32} color="#666" /></View>}
                <View style={styles.menuItemInfo}><Text style={styles.menuItemName} numberOfLines={2}>{item.name}</Text><Text style={styles.menuItemPrice}>₹{item.base_price || item.variants?.[0]?.price || 0}</Text></View>
                {item.type === 'veg' && <View style={[styles.typeBadge, styles.vegBadge]}><View style={styles.vegDot} /></View>}
                {item.type === 'non_veg' && <View style={[styles.typeBadge, styles.nonVegBadge]}><View style={styles.nonVegDot} /></View>}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </View>

      {/* Clear Table Modal */}
      <Modal visible={showClearTableModal} transparent animationType="fade" onRequestClose={() => setShowClearTableModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.confirmModalContent, { paddingBottom: insets.bottom + spacing.lg }]}>
            <View style={styles.confirmModalIcon}><Ionicons name="warning" size={48} color="#F44336" /></View>
            <Text style={styles.confirmModalTitle}>{activeNonPending > 0 ? 'Cancel Pending Orders?' : 'Clear Table?'}</Text>
            <Text style={styles.confirmModalMessage}>
              {existingOrders.length === 0 ? 'Make table available.' : activeNonPending > 0 ? `Cancel ${pendingCount} pending. ${activeNonPending} active remain.` : `Cancel ${pendingCount} pending and clear table.`}
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity style={[styles.modalButton, styles.modalButtonCancel]} onPress={() => setShowClearTableModal(false)}><Text style={styles.modalButtonCancelText}>Cancel</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.modalButton, styles.clearConfirmButton, loading && styles.buttonDisabled]} onPress={() => { setShowClearTableModal(false); handleClearTable(); }} disabled={loading}>
                <Text style={styles.modalButtonConfirmText}>{loading ? 'Processing...' : 'Confirm'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Toast */}
      {toastVisible && (
        <Animated.View style={[styles.toastContainer, { backgroundColor: getToastStyle().backgroundColor }, { transform: [{ translateY: toastAnim }] }]}>
          <Ionicons name={getToastStyle().icon as any} size={24} color={colors.white} />
          <Text style={styles.toastText}>{toastMessage}</Text>
          <TouchableOpacity onPress={hideToast}><Ionicons name="close" size={20} color={colors.white} /></TouchableOpacity>
        </Animated.View>
      )}
    </SafeAreaView>
  );
}

const createStyles = (screenWidth: number, isMobile: boolean, isTablet: boolean, isLargeScreen: boolean) => {
  const leftPanelWidth = isMobile ? '100%' : isTablet ? '40%' : '33%';
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: '#1a1a1a' },
    content: { flex: 1, flexDirection: isMobile ? 'column' : 'row' },
    leftPanel: { width: leftPanelWidth as any, backgroundColor: '#f8f9fa', borderRightWidth: isMobile ? 0 : 1, borderBottomWidth: isMobile ? 1 : 0, borderColor: '#e0e0e0', height: isMobile ? '50%' : '100%', ...(isMobile ? {} : { minWidth: 320, maxWidth: 420 }) },
    topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: '#e0e0e0', backgroundColor: '#fff' },
    backButton: { padding: spacing.xs },
    topBarCenter: { flex: 1, marginLeft: spacing.sm },
    tableTitle: { fontSize: isMobile ? 18 : 20, fontWeight: '700', color: colors.black },
    tableSubtitle: { fontSize: isMobile ? 12 : 14, color: colors.blackLight, marginTop: 2 },
    orderItems: { flex: 1 },
    orderItemsContent: { padding: spacing.md, paddingBottom: spacing.xl },
    emptyCart: { alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.xl * 2 },
    emptyCartText: { fontSize: 16, fontWeight: '600', color: colors.blackLight, marginTop: spacing.md },
    emptyCartSubtext: { fontSize: 14, color: colors.blackLight, marginTop: spacing.xs },
    cartTitle: { fontSize: 16, fontWeight: '700', color: colors.black, marginBottom: spacing.md },
    existingOrdersTitle: { fontSize: 16, fontWeight: '700', color: colors.black, marginBottom: spacing.md },
    existingOrderCard: { backgroundColor: '#fff', borderRadius: borderRadius.md, marginBottom: spacing.md, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 4, elevation: 2, overflow: 'hidden' },
    orderCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.sm, backgroundColor: '#f8f9fa', borderBottomWidth: 1, borderBottomColor: '#e0e0e0' },
    orderNumberText: { fontSize: 14, fontWeight: '700', color: colors.black },
    orderTimeText: { fontSize: 12, color: colors.blackLight },
    statusBadgesRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
    statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: 999 },
    statusBadgeText: { fontSize: 12, fontWeight: '600' },
    itemStatusSummary: { flexDirection: 'row', gap: 4 },
    statusDot: { minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
    statusDotText: { fontSize: 10, fontWeight: '700', color: '#fff' },
    orderItemsList: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
    orderItemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f5f5f5' },
    cancelledItemRow: { opacity: 0.6, backgroundColor: '#fafafa' },
    orderItemInfo: { flexDirection: 'row', alignItems: 'flex-start', flex: 1, gap: spacing.sm },
    orderItemQtyBadge: { fontSize: 12, fontWeight: '700', color: colors.white, backgroundColor: '#4CAF50', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, minWidth: 28, textAlign: 'center', overflow: 'hidden' },
    cancelledQtyBadge: { backgroundColor: '#9E9E9E' },
    orderItemNameContainer: { flex: 1, gap: 4 },
    orderItemNameText: { fontSize: 14, color: colors.black, fontWeight: '500' },
    cancelledItemText: { textDecorationLine: 'line-through', color: '#9E9E9E' },
    itemStatusBadge: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 3, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
    itemStatusText: { fontSize: 10, fontWeight: '600' },
    orderItemPriceText: { fontSize: 14, fontWeight: '600', color: colors.black },
    orderItemActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    removeItemButton: { padding: 6, borderRadius: borderRadius.sm, backgroundColor: '#FFEBEE' },
    orderItem: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: '#f5f5f5' },
    orderItemLeft: { flex: 1, paddingRight: spacing.sm },
    orderItemName: { fontSize: 14, fontWeight: '600', color: colors.black },
    orderItemRight: { alignItems: 'flex-end' },
    orderItemPrice: { fontSize: 14, fontWeight: '600', color: colors.black },
    cartItemControls: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginBottom: spacing.xs },
    qtyButton: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f0f0f0', borderRadius: borderRadius.sm },
    cartQty: { fontSize: 14, fontWeight: '600', minWidth: 24, textAlign: 'center' },
    bottomActions: { padding: spacing.sm, gap: spacing.sm, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#e0e0e0' },
    sendButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingVertical: spacing.md, borderRadius: borderRadius.md, backgroundColor: colors.blue },
    sendButtonText: { fontSize: 16, fontWeight: '700', color: colors.white },
    addToOrderButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingVertical: spacing.md, borderRadius: borderRadius.md, backgroundColor: '#9C27B0' },
    addToOrderButtonText: { fontSize: 16, fontWeight: '700', color: colors.white },
    checkoutButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingVertical: spacing.md, borderRadius: borderRadius.md, backgroundColor: colors.blue },
    checkoutButtonText: { fontSize: 16, fontWeight: '700', color: colors.white },
    clearTableButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingVertical: spacing.md, borderRadius: borderRadius.md, backgroundColor: '#F44336' },
    clearTableButtonText: { fontSize: 16, fontWeight: '700', color: colors.white },
    buttonDisabled: { opacity: 0.6 },
    rightPanel: { flex: 1, backgroundColor: '#1a1a1a', height: isMobile ? '50%' : '100%' },
    categoryTabs: { backgroundColor: '#2a2a2a', borderBottomWidth: 1, borderBottomColor: '#333' },
    categoryTabsContent: { paddingHorizontal: spacing.sm },
    categoryTab: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: 3, borderBottomColor: 'transparent' },
    categoryTabActive: { borderBottomColor: colors.blue },
    categoryTabText: { fontSize: 14, fontWeight: '600', color: colors.white },
    categoryTabTextActive: { color: colors.blue },
    searchContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#333', margin: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: borderRadius.md, gap: spacing.sm, borderWidth: 1, borderColor: '#555' },
    searchInput: { flex: 1, fontSize: 14, color: '#fff', paddingVertical: Platform.OS === 'ios' ? spacing.xs : 0 },
    menuScroll: { flex: 1 },
    menuGrid: { flexDirection: 'row', flexWrap: 'wrap', padding: spacing.md, gap: spacing.md },
    emptyMenu: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.xl * 2, width: '100%' },
    emptyMenuText: { fontSize: 16, fontWeight: '600', color: colors.blackLight, marginTop: spacing.md },
    menuItemCard: { backgroundColor: '#2a2a2a', borderRadius: borderRadius.md, overflow: 'hidden' },
    menuItemImage: { width: '100%', height: isMobile ? 100 : 120, backgroundColor: '#333' },
    menuItemImagePlaceholder: { width: '100%', height: isMobile ? 100 : 120, backgroundColor: '#3a3a3a', alignItems: 'center', justifyContent: 'center' },
    menuItemInfo: { padding: spacing.sm },
    menuItemName: { fontSize: 13, fontWeight: '600', color: '#fff', marginBottom: 4 },
    menuItemPrice: { fontSize: 15, fontWeight: '700', color: '#4CAF50' },
    typeBadge: { position: 'absolute', top: spacing.xs, right: spacing.xs, width: 18, height: 18, borderRadius: 3, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
    vegBadge: { borderColor: '#4CAF50' },
    nonVegBadge: { borderColor: '#F44336' },
    vegDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#4CAF50' },
    nonVegDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#F44336' },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
    confirmModalContent: { backgroundColor: '#fff', borderTopLeftRadius: borderRadius.lg, borderTopRightRadius: borderRadius.lg, padding: spacing.lg, alignItems: 'center' },
    confirmModalIcon: { marginBottom: spacing.md },
    confirmModalTitle: { fontSize: 20, fontWeight: '700', color: colors.black, marginBottom: spacing.sm },
    confirmModalMessage: { fontSize: 14, color: colors.blackLight, textAlign: 'center', marginBottom: spacing.lg, lineHeight: 20 },
    modalActions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.lg },
    modalButton: { flex: 1, paddingVertical: spacing.md, borderRadius: borderRadius.md, alignItems: 'center', justifyContent: 'center' },
    modalButtonCancel: { backgroundColor: '#f5f5f5' },
    modalButtonCancelText: { fontSize: 16, fontWeight: '600', color: colors.black },
    clearConfirmButton: { backgroundColor: '#F44336' },
    modalButtonConfirmText: { fontSize: 16, fontWeight: '600', color: colors.white },
    toastContainer: { position: 'absolute', top: 0, left: spacing.md, right: spacing.md, flexDirection: 'row', alignItems: 'center', padding: spacing.md, borderRadius: borderRadius.md, gap: spacing.sm, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 8 },
    toastText: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.white },
  });
};