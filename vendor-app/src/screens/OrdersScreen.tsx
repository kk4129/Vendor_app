/**
 * Orders Screen with In-store/Online Primary Filters
 * 
 * STRUCTURE:
 * - Primary filters: In-store | Online
 * - When "In-store" is selected: Shows sub-filters (All, Live, Kitchen, Today, Done)
 * - When "Online" is selected: No sub-filters, shows all online orders
 * 
 * ORDER TYPES:
 * - IN-STORE: POS orders, dine-in, takeaway (order_source: 'pos', 'manual', or null)
 * - ONLINE: Orders from Zomato, Swiggy, platform (order_source: 'zomato', 'swiggy', 'platform', 'online', 'web')
 */

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  Alert,
  useWindowDimensions,
  Platform,
  ActivityIndicator,
  Modal,
  Animated,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../styles/theme';
import { commonStyles } from '../styles/common';
import { orderAPI, restaurantAPI, tableAPI } from '../services/api';
import { Order } from '../types';

type PrimaryFilter = 'instore' | 'online';
type InStoreFilter = 'all' | 'live' | 'kitchen' | 'today' | 'completed' | 'table' | 'takeaway';
type ItemStatus = 'pending' | 'accepted' | 'preparing' | 'ready' | 'served' | 'cancelled';
type OrderSource = 'online' | 'offline';

interface InStoreFilterOption {
  key: InStoreFilter;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  color?: string;
}

const INSTORE_FILTER_OPTIONS: InStoreFilterOption[] = [
  { key: 'all', label: 'All', icon: 'list' },
  { key: 'table', label: 'Table', icon: 'restaurant', color: '#4CAF50' },
  { key: 'takeaway', label: 'Takeaway', icon: 'bag-handle', color: '#FF9800' },
  { key: 'live', label: 'Live', icon: 'pulse', color: '#FF5722' },
  { key: 'kitchen', label: 'Kitchen', icon: 'flame', color: '#059669' },
  { key: 'today', label: 'Today', icon: 'today', color: '#3B82F6' },
  { key: 'completed', label: 'Done', icon: 'checkmark-done', color: '#6B7280' },
];

// Auto-refresh interval for kitchen mode (10 seconds)
const KITCHEN_REFRESH_INTERVAL = 10000;

const ITEM_STATUS_CONFIG: Record<ItemStatus, { color: string; bgColor: string; label: string; icon: keyof typeof Ionicons.glyphMap }> = {
  pending: { color: '#F59E0B', bgColor: '#FEF3C7', label: 'Pending', icon: 'time' },
  accepted: { color: '#3B82F6', bgColor: '#DBEAFE', label: 'Accepted', icon: 'checkmark' },
  preparing: { color: '#8B5CF6', bgColor: '#EDE9FE', label: 'Preparing', icon: 'flame' },
  ready: { color: '#10B981', bgColor: '#D1FAE5', label: 'Ready', icon: 'checkmark-done' },
  served: { color: '#6B7280', bgColor: '#F3F4F6', label: 'Served', icon: 'restaurant' },
  cancelled: { color: '#EF4444', bgColor: '#FEE2E2', label: 'Cancelled', icon: 'close-circle' },
};

// Platform/source icons and colors
const ORDER_SOURCE_CONFIG = {
  zomato: { icon: 'logo-z' as keyof typeof Ionicons.glyphMap, color: '#E23744', label: 'Zomato' },
  swiggy: { icon: 'fast-food' as keyof typeof Ionicons.glyphMap, color: '#FC8019', label: 'Swiggy' },
  platform: { icon: 'globe' as keyof typeof Ionicons.glyphMap, color: '#8B5CF6', label: 'Platform' },
  online: { icon: 'globe' as keyof typeof Ionicons.glyphMap, color: '#8B5CF6', label: 'Online' },
  web: { icon: 'globe' as keyof typeof Ionicons.glyphMap, color: '#8B5CF6', label: 'Web' },
  pos: { icon: 'desktop' as keyof typeof Ionicons.glyphMap, color: '#059669', label: 'POS' },
  manual: { icon: 'create' as keyof typeof Ionicons.glyphMap, color: '#059669', label: 'Manual' },
};

// Helper function to determine if order is online or offline
const getOrderSourceType = (order: Order): OrderSource => {
  const source = order.order_source?.toLowerCase();
  
  // Online sources: zomato, swiggy, platform, online, web
  if (source === 'zomato' || source === 'swiggy' || source === 'platform' || source === 'online' || source === 'web') {
    return 'online';
  }
  
  // Offline/In-store sources: pos, manual, or null (default for dine-in/takeaway)
  return 'offline';
};

// Helper to get source badge info
const getOrderSourceInfo = (order: Order) => {
  const source = order.order_source?.toLowerCase() || 'pos';
  return ORDER_SOURCE_CONFIG[source as keyof typeof ORDER_SOURCE_CONFIG] || ORDER_SOURCE_CONFIG.pos;
};

// Helper to calculate order total excluding cancelled items
const calculateOrderTotal = (order: Order): number => {
  if (!order.items || order.items.length === 0) {
    return order.total_amount || 0;
  }
  
  const subtotal = order.items
    .filter((item: any) => item.status !== 'cancelled')
    .reduce((sum: number, item: any) => sum + (item.total_price || 0), 0);
  
  return subtotal * 1.18;
};

// Toast Component
interface ToastMessage {
  id: string;
  message: string;
  type: 'success' | 'error' | 'warning' | 'info';
}

const Toast = ({ message, type, onHide }: { message: string; type: string; onHide: () => void }) => {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(-100)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 300, useNativeDriver: true }),
    ]).start();

    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 0, duration: 300, useNativeDriver: true }),
        Animated.timing(slideAnim, { toValue: -100, duration: 300, useNativeDriver: true }),
      ]).start(() => onHide());
    }, 3000);

    return () => clearTimeout(timer);
  }, []);

  const getToastStyle = () => {
    switch (type) {
      case 'success': return { backgroundColor: '#10B981', icon: 'checkmark-circle' as const };
      case 'error': return { backgroundColor: '#EF4444', icon: 'close-circle' as const };
      case 'warning': return { backgroundColor: '#F59E0B', icon: 'warning' as const };
      default: return { backgroundColor: '#3B82F6', icon: 'information-circle' as const };
    }
  };

  const toastStyle = getToastStyle();

  return (
    <Animated.View
      style={[
        toastStyles.container,
        { opacity: fadeAnim, transform: [{ translateY: slideAnim }], backgroundColor: toastStyle.backgroundColor },
      ]}
    >
      <Ionicons name={toastStyle.icon} size={20} color="#fff" />
      <Text style={toastStyles.message}>{message}</Text>
      <TouchableOpacity onPress={onHide}>
        <Ionicons name="close" size={18} color="#fff" />
      </TouchableOpacity>
    </Animated.View>
  );
};

const toastStyles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: Platform.OS === 'web' ? 20 : 50,
    left: 20,
    right: 20,
    padding: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    zIndex: 9999,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  message: { flex: 1, color: '#fff', fontSize: 14, fontWeight: '600' },
});

// Confirmation Modal Component
interface ConfirmModalState {
  visible: boolean;
  title: string;
  message: string;
  confirmText: string;
  confirmColor: string;
  onConfirm: () => void;
  isLoading: boolean;
}

const ConfirmModal = ({
  visible, title, message, confirmText, confirmColor, onConfirm, onCancel, isLoading,
}: ConfirmModalState & { onCancel: () => void }) => {
  const { width: screenWidth } = useWindowDimensions();
  const isMobile = screenWidth < 768;
  const modalWidth = isMobile ? screenWidth - 40 : Math.min(400, screenWidth - 40);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={confirmModalStyles.overlay} onPress={onCancel}>
        <Pressable style={[confirmModalStyles.container, { width: modalWidth }]} onPress={(e) => e.stopPropagation()}>
          <View style={confirmModalStyles.iconContainer}>
            <Ionicons name="alert-circle" size={48} color={confirmColor} />
          </View>
          <Text style={confirmModalStyles.title}>{title}</Text>
          <Text style={confirmModalStyles.message}>{message}</Text>
          <View style={confirmModalStyles.buttonContainer}>
            <TouchableOpacity style={[confirmModalStyles.button, confirmModalStyles.cancelButton]} onPress={onCancel} disabled={isLoading}>
              <Text style={confirmModalStyles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[confirmModalStyles.button, confirmModalStyles.confirmButton, { backgroundColor: confirmColor }]}
              onPress={onConfirm}
              disabled={isLoading}
            >
              {isLoading ? <ActivityIndicator size="small" color="#fff" /> : <Text style={confirmModalStyles.confirmButtonText}>{confirmText}</Text>}
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const confirmModalStyles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.5)', justifyContent: 'center', alignItems: 'center' },
  container: { backgroundColor: '#fff', borderRadius: 16, padding: 24, alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.25, shadowRadius: 20, elevation: 10 },
  iconContainer: { marginBottom: 16 },
  title: { fontSize: 20, fontWeight: '700', color: '#1F2937', marginBottom: 8, textAlign: 'center' },
  message: { fontSize: 14, color: '#6B7280', textAlign: 'center', marginBottom: 24, lineHeight: 20 },
  buttonContainer: { flexDirection: 'row', gap: 12, width: '100%' },
  button: { flex: 1, paddingVertical: 14, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  cancelButton: { backgroundColor: '#F3F4F6' },
  cancelButtonText: { fontSize: 15, fontWeight: '600', color: '#4B5563' },
  confirmButton: { backgroundColor: '#EF4444' },
  confirmButtonText: { fontSize: 15, fontWeight: '600', color: '#fff' },
});

export default function OrdersScreen({ navigation }: any) {
  const { width: screenWidth } = useWindowDimensions();
  
  // Responsive breakpoints
  const isMobile = screenWidth < 768;
  const isTablet = screenWidth >= 768 && screenWidth < 1024;
  const isDesktop = screenWidth >= 1024;
  
  // State
  const [primaryFilter, setPrimaryFilter] = useState<PrimaryFilter>('instore');
  const [inStoreFilter, setInStoreFilter] = useState<InStoreFilter>('all');
  const [orders, setOrders] = useState<Order[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [restaurantData, setRestaurantData] = useState<any>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [updatingItemId, setUpdatingItemId] = useState<string | null>(null);
  const [expandedOrders, setExpandedOrders] = useState<Set<string>>(new Set());
  
  // Kitchen mode
  const isKitchenMode = primaryFilter === 'instore' && inStoreFilter === 'kitchen';
  const numColumns = isKitchenMode 
    ? (isMobile ? 1 : isTablet ? 3 : 4)
    : (isMobile ? 1 : isTablet ? 2 : 3);
  
  // Auto-refresh timer for kitchen mode
  const kitchenRefreshTimer = useRef<NodeJS.Timeout | null>(null);
  const [lastRefreshTime, setLastRefreshTime] = useState<Date>(new Date());
  
  // Toast state
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  
  // Confirmation modal state
  const [confirmModal, setConfirmModal] = useState<ConfirmModalState>({
    visible: false,
    title: '',
    message: '',
    confirmText: 'Confirm',
    confirmColor: '#EF4444',
    onConfirm: () => {},
    isLoading: false,
  });

  // Toast functions
  const showToast = useCallback((message: string, type: 'success' | 'error' | 'warning' | 'info') => {
    const id = Date.now().toString();
    setToasts(prev => [...prev, { id, message, type }]);
  }, []);

  const hideToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  // Modal functions
  const showConfirmModal = useCallback((title: string, message: string, onConfirm: () => void, confirmText = 'Confirm', confirmColor = '#EF4444') => {
    setConfirmModal({ visible: true, title, message, confirmText, confirmColor, onConfirm, isLoading: false });
  }, []);

  const hideConfirmModal = useCallback(() => {
    setConfirmModal(prev => ({ ...prev, visible: false, isLoading: false }));
  }, []);

  // Memoized styles
  const styles = useMemo(
    () => createStyles(screenWidth, isMobile, isTablet, isDesktop, numColumns, isKitchenMode),
    [screenWidth, isMobile, isTablet, isDesktop, numColumns, isKitchenMode]
  );

  useFocusEffect(
    useCallback(() => {
      loadOrders();
    }, [])
  );

  // Auto-refresh for kitchen mode
  useEffect(() => {
    if (isKitchenMode) {
      if (orders.length > 0) {
        setExpandedOrders(new Set(orders.map(o => o.id)));
      }
      
      kitchenRefreshTimer.current = setInterval(() => {
        loadOrders();
        setLastRefreshTime(new Date());
      }, KITCHEN_REFRESH_INTERVAL);
      
      return () => {
        if (kitchenRefreshTimer.current) {
          clearInterval(kitchenRefreshTimer.current);
        }
      };
    } else {
      setExpandedOrders(new Set());
      
      if (kitchenRefreshTimer.current) {
        clearInterval(kitchenRefreshTimer.current);
      }
    }
  }, [isKitchenMode, orders.length]);

  const loadOrders = useCallback(async () => {
    try {
      if (!refreshing && !isKitchenMode) setLoading(true);
      
      const restaurantRes = await restaurantAPI.getMyRestaurants();
      if (restaurantRes.data && restaurantRes.data.length > 0) {
        const rest = restaurantRes.data[0];
        setRestaurantId(rest.id);
        setRestaurantData(rest); // Store restaurant data for receipt printing
        
        const ordersRes = await orderAPI.getRestaurantOrders(rest.id);
        let allOrders = ordersRes.data || [];
        
        // Process orders
        allOrders = allOrders.map((order: Order) => ({
          ...order,
          items: (order.items || []).map((item: any, idx: number) => {
            const itemId = item.id ? String(item.id) : `${order.id}-item-${idx}`;
            const itemStatus = item.status || 'pending';
            
            return {
              ...item,
              id: itemId,
              status: itemStatus,
            };
          }),
        }));
        
        // Important: Don't auto-complete takeaway orders that are just paid
        // They should go through kitchen workflow first
        allOrders = allOrders.map((order: Order) => {
          const isToGo = order.order_type === 'takeaway' || order.order_type === 'delivery';
          
          // If it's a takeaway order that's marked as completed but items aren't ready,
          // revert it back to its proper status based on items
          if (isToGo && order.status === 'completed' && order.payment_status === 'paid') {
            const hasUnreadyItems = order.items?.some((item: any) => 
              item.status !== 'ready' && item.status !== 'cancelled' && item.status !== 'served'
            );
            
            if (hasUnreadyItems) {
              // Determine proper status based on items
              const hasPreparingItems = order.items?.some((item: any) => item.status === 'preparing');
              const hasAcceptedItems = order.items?.some((item: any) => item.status === 'accepted');
              const hasPendingItems = order.items?.some((item: any) => item.status === 'pending');
              
              let correctStatus = 'pending';
              if (hasPreparingItems) correctStatus = 'preparing';
              else if (hasAcceptedItems) correctStatus = 'accepted';
              else if (hasPendingItems) correctStatus = 'pending';
              
              console.log(`Correcting takeaway order ${order.order_number} from completed to ${correctStatus}`);
              return { ...order, status: correctStatus };
            }
          }
          
          return order;
        });
        
        // Sort by created_at (newest first)
        allOrders.sort((a: Order, b: Order) => 
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
        
        setOrders(allOrders);
      }
    } catch (error) {
      console.error('Orders load error:', error);
      if (!isKitchenMode) {
        showToast('Failed to load orders', 'error');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [refreshing, showToast, isKitchenMode]);

  // Filter orders based on primary and secondary filters
  const filteredOrders = useMemo(() => {
    let filtered = [...orders];
    
    // Apply primary filter (In-store vs Online)
    if (primaryFilter === 'online') {
      filtered = filtered.filter(order => getOrderSourceType(order) === 'online');
    } else {
      // In-store orders
      filtered = filtered.filter(order => getOrderSourceType(order) === 'offline');
      
      // Apply secondary in-store filters
      if (inStoreFilter !== 'all') {
        if (inStoreFilter === 'table') {
          // Show only dine-in/table orders
          filtered = filtered.filter(o => o.order_type === 'dine_in');
        } else if (inStoreFilter === 'takeaway') {
          // Show only takeaway and delivery orders
          filtered = filtered.filter(o => 
            o.order_type === 'takeaway' || o.order_type === 'delivery'
          );
        } else if (inStoreFilter === 'live') {
          // Live filter: Show all active orders (not completed/cancelled)
          // This includes recently created orders and orders in progress
          filtered = filtered.filter(o => {
            // Include all orders that are actively being processed
            const isActive = ['pending', 'accepted', 'preparing', 'ready'].includes(o.status);
            
            // For dine-in orders, also check if items need serving
            const isDineInActive = o.order_type === 'dine_in' && 
                                 o.items?.some((item: any) => 
                                   ['pending', 'accepted', 'preparing', 'ready'].includes(item.status)
                                 );
            
            return isActive || isDineInActive;
          });
          
          // Sort by urgency and time
          filtered.sort((a, b) => {
            // Priority order: ready > preparing > accepted > pending
            const statusPriority: { [key: string]: number } = {
              'ready': 4,
              'preparing': 3,
              'accepted': 2,
              'pending': 1,
              'completed': 0,
            };
            
            const priorityA = statusPriority[a.status] || 0;
            const priorityB = statusPriority[b.status] || 0;
            
            if (priorityA !== priorityB) return priorityB - priorityA;
            
            // If same priority, sort by creation time (older first)
            return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
          });
        } else if (inStoreFilter === 'kitchen') {
          // Kitchen filter: Only orders that need kitchen action (NOT completed)
          filtered = filtered.filter(o => {
            // Exclude completed orders
            if (o.status === 'completed') return false;
            
            const hasKitchenItems = o.items?.some((item: any) => 
              ['accepted', 'preparing'].includes(item.status)
            );
            const hasPendingItems = o.items?.some((item: any) => 
              item.status === 'pending'
            );
            return hasKitchenItems || (hasPendingItems && o.status !== 'cancelled');
          });
          
          // Sort kitchen orders by urgency
          filtered.sort((a, b) => {
            const getOrderUrgency = (order: Order) => {
              const hasPreparingItems = order.items?.some((item: any) => item.status === 'preparing');
              const hasAcceptedItems = order.items?.some((item: any) => item.status === 'accepted');
              
              if (hasPreparingItems) return 3;
              if (hasAcceptedItems) return 2;
              return 1;
            };
            
            const urgencyA = getOrderUrgency(a);
            const urgencyB = getOrderUrgency(b);
            
            if (urgencyA !== urgencyB) return urgencyB - urgencyA;
            
            return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
          });
        } else if (inStoreFilter === 'today') {
          const today = new Date().toISOString().split('T')[0];
          filtered = filtered.filter(o =>
            o.created_at?.startsWith(today)
          );
        } else if (inStoreFilter === 'completed') {
          // Show only orders that are completed/served AND paid
          filtered = filtered.filter(o => {
            // Check if order is completed or all items are served
            const allItemsServed = o.items?.every((item: any) => 
              item.status === 'served' || item.status === 'completed' || item.status === 'cancelled'
            );
            // Check if payment is done
            const isPaid = o.payment_status === 'paid';
            // Order should be completed/served AND paid
            return (o.status === 'completed' || allItemsServed) && isPaid;
          });
        }
      }
    }
    
    return filtered;
  }, [orders, primaryFilter, inStoreFilter]);

  // Reload when filters change
  useEffect(() => {
    loadOrders();
  }, []);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadOrders();
  }, [loadOrders]);

  const toggleOrderExpanded = useCallback((orderId: string) => {
    if (isKitchenMode) return;
    
    setExpandedOrders(prev => {
      const newSet = new Set(prev);
      if (newSet.has(orderId)) {
        newSet.delete(orderId);
      } else {
        newSet.add(orderId);
      }
      return newSet;
    });
  }, [isKitchenMode]);

  const getStatusColor = useCallback((status: string) => {
    switch (status) {
      case 'pending': return '#F59E0B';
      case 'accepted': return '#3B82F6';
      case 'preparing': return '#8B5CF6';
      case 'ready': return '#10B981';
      case 'completed': return '#6B7280';
      case 'cancelled': return '#EF4444';
      default: return colors.blackLight;
    }
  }, []);

  const getStatusIcon = useCallback((status: string): keyof typeof Ionicons.glyphMap => {
    switch (status) {
      case 'pending': return 'time';
      case 'accepted': return 'checkmark';
      case 'preparing': return 'flame';
      case 'ready': return 'checkmark-done';
      case 'completed': return 'checkbox';
      case 'cancelled': return 'close-circle';
      default: return 'help-circle';
    }
  }, []);

  const getOrderTypeIcon = useCallback((orderType: string): keyof typeof Ionicons.glyphMap => {
    switch (orderType) {
      case 'dine_in': return 'restaurant';
      case 'takeaway': return 'bag-handle';
      case 'delivery': return 'bicycle';
      default: return 'receipt';
    }
  }, []);

  // Update individual item status
  const updateItemStatus = useCallback(async (orderId: string, itemId: string, newStatus: ItemStatus) => {
    console.log('Updating item status:', { orderId, itemId, newStatus });
    
    try {
      setUpdatingItemId(itemId);
      
      // Find the current order
      const currentOrder = orders.find(o => o.id === orderId);
      if (!currentOrder) {
        console.error('Order not found in current state');
        await loadOrders(); // Reload and try again
        return;
      }
      
      // For takeaway/delivery orders, check if payment is done before allowing kitchen actions
      const isToGo = currentOrder.order_type === 'takeaway' || currentOrder.order_type === 'delivery';
      if (isToGo && currentOrder.payment_status !== 'paid' && newStatus !== 'cancelled') {
        showToast('⚠️ Payment required before preparing takeaway orders', 'warning');
        setUpdatingItemId(null);
        return;
      }
      
      if (newStatus === 'cancelled' && !isKitchenMode) {
        return new Promise<void>((resolve) => {
          showConfirmModal(
            'Cancel Item',
            'Are you sure you want to cancel this item? This action cannot be undone.',
            async () => {
              setConfirmModal(prev => ({ ...prev, isLoading: true }));
              try {
                const response = await orderAPI.updateItemStatus(orderId, itemId, newStatus);
                if (response.success) {
                  hideConfirmModal();
                  await loadOrders();
                  showToast('Item cancelled', 'success');
                }
              } catch (error: any) {
                hideConfirmModal();
                showToast(error.response?.data?.detail || 'Failed to cancel item', 'error');
                await loadOrders();
              } finally {
                setUpdatingItemId(null);
                resolve();
              }
            },
            'Cancel Item',
            '#EF4444'
          );
          setUpdatingItemId(null);
        });
      }
      
      // Update the item status
      const response = await orderAPI.updateItemStatus(orderId, itemId, newStatus);
      
      if (response.success) {
        // For takeaway/delivery orders, only auto-complete when all items are ready
        if (newStatus === 'ready' && isToGo && currentOrder.payment_status === 'paid') {
          console.log('Checking if all items ready for auto-complete...');
          
          // Reload orders to get the latest state
          await loadOrders();
          
          // Get the updated order
          const ordersRes = await orderAPI.getRestaurantOrders(restaurantId!);
          const updatedOrders = ordersRes.data || [];
          const updatedOrder = updatedOrders.find((o: Order) => o.id === orderId);
          
          if (updatedOrder && updatedOrder.status !== 'completed') {
            // Check if ALL non-cancelled items are ready
            const allItemsReady = updatedOrder.items?.length > 0 && 
              updatedOrder.items.every((item: any) => {
                return item.status === 'ready' || item.status === 'cancelled' || item.status === 'served';
              });
            
            // Also ensure there's at least one ready item (not all cancelled)
            const hasReadyItems = updatedOrder.items?.some((item: any) => 
              item.status === 'ready' || item.status === 'served'
            );
            
            console.log('Auto-complete check:', { 
              allItemsReady, 
              hasReadyItems,
              currentStatus: updatedOrder.status,
              items: updatedOrder.items?.map((i: any) => ({ name: i.item_name, status: i.status }))
            });
            
            if (allItemsReady && hasReadyItems) {
              console.log('✅ All items ready, auto-completing takeaway order');
              
              try {
                await orderAPI.updateOrderStatus(orderId, 'completed');
                showToast('✅ Order completed - ready for pickup!', 'success');
                setTimeout(() => loadOrders(), 500);
              } catch (error: any) {
                console.error('Failed to auto-complete order:', error);
                showToast('Failed to complete order', 'error');
                await loadOrders();
              }
              return;
            } else {
              console.log('Not all items ready yet, order remains in progress');
            }
          }
        }
        
        // Normal flow - just reload orders
        await loadOrders();
        
        if (!isKitchenMode) {
          showToast(`Item marked as ${newStatus}`, 'success');
        }
      }
      
    } catch (error: any) {
      console.error('Error updating item status:', error);
      if (!isKitchenMode) {
        showToast(error.response?.data?.detail || 'Failed to update item status', 'error');
      }
      await loadOrders();
    } finally {
      setUpdatingItemId(null);
    }
  }, [showToast, loadOrders, showConfirmModal, hideConfirmModal, isKitchenMode, orders, restaurantId]);

  // Other helper functions
  const formatTime = useCallback((dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    });
  }, []);

  const formatDate = useCallback((dateString: string) => {
    const date = new Date(dateString);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) {
      return 'Today';
    } else if (date.toDateString() === yesterday.toDateString()) {
      return 'Yesterday';
    } else {
      return date.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
      });
    }
  }, []);

  const calculateWaitTime = useCallback((createdAt: string) => {
    try {
      const created = new Date(createdAt);
      const now = new Date();
      const diffMs = now.getTime() - created.getTime();
      const diffMinutes = Math.floor(diffMs / 60000);
      
      if (diffMinutes < 0) return 'Just now'; // Handle future times
      if (diffMinutes < 1) return 'Just now';
      if (diffMinutes === 1) return '1 min';
      if (diffMinutes < 60) return `${diffMinutes} mins`;
      
      const hours = Math.floor(diffMinutes / 60);
      const mins = diffMinutes % 60;
      if (hours === 1 && mins === 0) return '1 hour';
      if (hours === 1) return `1h ${mins}m`;
      if (mins === 0) return `${hours} hours`;
      return `${hours}h ${mins}m`;
    } catch (error) {
      console.error('Error calculating wait time:', error);
      return 'Recently';
    }
  }, []);

  // Receipt printing function - adapted from PaymentScreen
  const printOrderReceipt = useCallback((order: Order) => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const receiptHTML = generateReceiptHTML(order);
      const printWindow = window.open('', '_blank', 'width=300,height=600');
      if (printWindow) {
        printWindow.document.write(receiptHTML);
        printWindow.document.close();
        setTimeout(() => {
          printWindow.print();
          setTimeout(() => {
            printWindow.close();
            showToast('Receipt sent to printer', 'success');
          }, 1000);
        }, 100);
      }
    } else {
      showToast('Printing not supported on this platform', 'error');
    }
  }, [showToast]);

  // Generate receipt HTML - adapted from PaymentScreen (without change given)
  const generateReceiptHTML = (order: Order): string => {
    // Strict ASCII sanitizer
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

    const truncate = (text: any, maxLen: number): string => {
      const clean = toASCII(text);
      if (clean.length > maxLen) {
        return clean.substring(0, maxLen - 2) + '..';
      }
      return clean;
    };

    const formatPrice = (amount: number): string => {
      return 'Rs.' + amount.toFixed(2);
    };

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
      
      const ampm = hours >= 12 ? 'PM' : 'AM';
      let hour12 = hours % 12;
      if (hour12 === 0) hour12 = 12;
      const hourStr = hour12 < 10 ? '0' + hour12 : '' + hour12;
      const minStr = mins < 10 ? '0' + mins : '' + mins;
      
      return dayStr + '-' + monthStr + '-' + yearStr + ' ' + hourStr + ':' + minStr + ' ' + ampm;
    };

    const restaurantDetails = {
      name: restaurantData?.name || 'Restaurant',
      phone: restaurantData?.phone || '',
      address: restaurantData?.address || '',
      city: restaurantData?.city || '',
      state: restaurantData?.state || '',
      pincode: restaurantData?.pincode || '',
      gstin: restaurantData?.gstin || '',
      fssai_license: restaurantData?.fssai_license || '',
    };

    // Calculate totals
    const subtotal = (order.items || [])
      .filter((item: any) => item.status !== 'cancelled')
      .reduce((sum: number, item: any) => sum + (item.total_price || 0), 0);
    const taxAmount = subtotal * 0.18;
    const totalAmount = subtotal + taxAmount;

    // Build items HTML
    let itemsHTML = '';
    if (order.items && Array.isArray(order.items)) {
      order.items
        .filter((item: any) => item.status !== 'cancelled')
        .forEach((item: any) => {
          const safeName = truncate(item.item_name || 'Item', 20);
          const qty = parseInt(String(item.quantity)) || 1;
          const price = parseFloat(String(item.total_price)) || 0;
          
          itemsHTML += '<tr>';
          itemsHTML += '<td>' + qty + 'x ' + safeName + '</td>';
          itemsHTML += '<td align="right">Rs.' + price.toFixed(0) + '</td>';
          itemsHTML += '</tr>';
        });
    }

    // Build the HTML
    let html = '';
    html += '<!DOCTYPE html>';
    html += '<html>';
    html += '<head>';
    html += '<meta charset="us-ascii">';
    html += '<title>Receipt</title>';
    html += '<style>';
    html += '@page{size:58mm auto;margin:0}';
    html += 'body{font-family:Arial,sans-serif;font-size:11pt;width:58mm;padding:2mm;margin:0}';
    html += '.c{text-align:center}';
    html += '.name{font-size:14pt;font-weight:bold;text-align:center;margin-bottom:3mm}';
    html += '.info{text-align:center;font-size:9pt;line-height:1.5;margin-bottom:2mm}';
    html += '.badge{text-align:center;font-size:12pt;font-weight:bold;padding:2mm 0;margin:2mm 0;border-top:1px solid #000;border-bottom:1px solid #000}';
    html += '.orderinfo{text-align:center;font-size:10pt;margin-bottom:2mm;line-height:1.5}';
    html += '.line{border-bottom:1px dashed #000;margin:2mm 0}';
    html += '.line2{border-bottom:1px solid #000;margin:2mm 0}';
    html += 'table{width:100%;border-collapse:collapse;font-size:10pt}';
    html += 'td{padding:1mm 0}';
    html += '.totals td{padding:0.5mm 0}';
    html += '.grand td{font-size:13pt;font-weight:bold;padding:2mm 0}';
    html += '.footer{text-align:center;font-size:10pt;margin-top:3mm;line-height:1.5}';
    html += '.thanks{font-size:12pt;font-weight:bold}';
    html += '.cut{text-align:center;font-size:9pt;margin-top:4mm}';
    html += '</style>';
    html += '</head>';
    html += '<body>';
    
    // Restaurant name
    html += '<div class="name">' + truncate(restaurantDetails.name, 26) + '</div>';
    
    // Restaurant info
    html += '<div class="info">';
    if (restaurantDetails.address) {
      html += truncate(restaurantDetails.address, 32) + '<br>';
    }
    if (restaurantDetails.city) {
      html += truncate(restaurantDetails.city, 15);
      if (restaurantDetails.state) {
        html += ', ' + truncate(restaurantDetails.state, 12);
      }
      if (restaurantDetails.pincode) {
        html += ' ' + truncate(restaurantDetails.pincode, 8);
      }
      html += '<br>';
    }
    if (restaurantDetails.phone) {
      html += 'Tel: ' + truncate(restaurantDetails.phone, 15) + '<br>';
    }
    if (restaurantDetails.gstin) {
      html += 'GSTIN: ' + truncate(restaurantDetails.gstin, 20) + '<br>';
    }
    if (restaurantDetails.fssai_license) {
      html += 'FSSAI: ' + truncate(restaurantDetails.fssai_license, 20);
    }
    html += '</div>';
    
    // Order type badge
    const orderType = order.order_type === 'dine_in' ? 'Dine-In' : 
                     order.order_type === 'takeaway' ? 'Takeaway' : 
                     order.order_type === 'delivery' ? 'Delivery' : 'Order';
    html += '<div class="badge">' + orderType + '</div>';
    
    // Order info
    html += '<div class="orderinfo">';
    html += 'Order ' + truncate(order.order_number || 'NA', 25);
    html += '</div>';
    
    if (order.table_number && order.order_type === 'dine_in') {
      html += '<div class="orderinfo">';
      html += 'Table ' + truncate(order.table_number, 10);
      html += '</div>';
    }
    
    if (order.customer_name) {
      html += '<div class="orderinfo">';
      html += 'Customer: ' + truncate(order.customer_name, 20);
      html += '</div>';
    }
    
    html += '<div class="orderinfo">';
    html += getDateTime();
    html += '</div>';
    
    // Items
    html += '<div class="line2"></div>';
    html += '<table>' + itemsHTML + '</table>';
    html += '<div class="line"></div>';
    
    // Totals
    html += '<table class="totals">';
    html += '<tr><td>Subtotal</td><td align="right">' + formatPrice(subtotal) + '</td></tr>';
    html += '<tr><td>Tax GST</td><td align="right">' + formatPrice(taxAmount) + '</td></tr>';
    html += '</table>';
    html += '<div class="line"></div>';
    
    // Grand total
    html += '<table class="grand">';
    html += '<tr><td>TOTAL</td><td align="right">' + formatPrice(totalAmount) + '</td></tr>';
    html += '</table>';
    html += '<table class="totals">';
    html += '<tr><td>Payment Status</td><td align="right">PAID</td></tr>';
    html += '</table>';
    html += '<div class="line2"></div>';
    
    // Footer
    html += '<div class="footer">';
    html += '<div class="thanks">Thank You!</div>';
    html += '<div>Visit Again</div>';
    html += '</div>';
    
    // Cut line
    html += '<div class="cut">--------------------------------</div>';
    
    html += '</body>';
    html += '</html>';
    
    return html;
  };

  // Render single item row with status controls
  const renderItemRow = (item: any, orderId: string, orderType: string, orderStatus: string, paymentStatus?: string) => {
    const status = (item.status || 'pending') as ItemStatus;
    const statusConfig = ITEM_STATUS_CONFIG[status];
    const isUpdating = updatingItemId === item.id;
    const isDineIn = orderType === 'dine_in';
    const isCancelled = status === 'cancelled';
    const needsAction = isKitchenMode && ['accepted', 'preparing'].includes(status);
    
    // Check if order is completed - hide all status indicators
    const isOrderCompleted = orderStatus === 'completed';
    
    // Check if takeaway/delivery order needs payment
    const isToGo = orderType === 'takeaway' || orderType === 'delivery';
    const needsPayment = isToGo && paymentStatus !== 'paid';

    // For completed orders, show simplified view
    if (isOrderCompleted) {
      return (
        <View key={item.id} style={styles.itemRowSimple}>
          <View style={styles.itemInfo}>
            <View style={styles.itemNameRow}>
              <Text style={styles.itemQuantity}>{item.quantity}x</Text>
              <Text style={styles.itemName} numberOfLines={1}>
                {item.item_name}
              </Text>
            </View>
            {!isKitchenMode && (
              <Text style={styles.itemPrice}>
                ₹{(item.total_price || (item.unit_price || 0) * (item.quantity || 1)).toFixed(0)}
              </Text>
            )}
          </View>
        </View>
      );
    }

    // Regular view for non-completed orders
    return (
      <View key={item.id} style={[
        styles.itemRow, 
        isCancelled && styles.itemRowCancelled,
        needsAction && styles.itemRowHighlight,
        needsPayment && styles.itemRowDisabled
      ]}>
        <View style={styles.itemInfo}>
          <View style={styles.itemNameRow}>
            <Text style={[styles.itemQuantity, isCancelled && styles.itemTextCancelled]}>{item.quantity}x</Text>
            <Text style={[styles.itemName, isCancelled && styles.itemTextCancelled]} numberOfLines={isKitchenMode ? 2 : 1}>
              {item.item_name}
            </Text>
          </View>
          {!isKitchenMode && (
            <Text style={[styles.itemPrice, isCancelled && styles.itemTextCancelled]}>
              {isCancelled ? '—' : `₹${(item.total_price || (item.unit_price || 0) * (item.quantity || 1)).toFixed(0)}`}
            </Text>
          )}
        </View>

        <View style={[styles.itemStatusBadge, { backgroundColor: statusConfig.bgColor }]}>
          <Ionicons name={statusConfig.icon} size={12} color={statusConfig.color} />
          <Text style={[styles.itemStatusText, { color: statusConfig.color }]}>{statusConfig.label}</Text>
        </View>

        {/* Show action buttons only if payment is done for takeaway or if dine-in */}
        {!needsPayment && status !== 'cancelled' && status !== 'served' && (
          <View style={styles.itemActions}>
            {status === 'pending' && (
              <>
                {!isKitchenMode && (
                  <TouchableOpacity
                    style={[styles.itemActionBtn, styles.itemRejectBtn]}
                    onPress={() => updateItemStatus(orderId, item.id, 'cancelled')}
                    disabled={isUpdating}
                  >
                    <Ionicons name="close" size={14} color="#EF4444" />
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={[styles.itemActionBtn, styles.itemAcceptBtn]}
                  onPress={() => updateItemStatus(orderId, item.id, 'accepted')}
                  disabled={isUpdating}
                >
                  {isUpdating ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Ionicons name="checkmark" size={14} color="#fff" />
                  )}
                </TouchableOpacity>
              </>
            )}

            {status === 'accepted' && (
              <TouchableOpacity
                style={[styles.itemActionBtn, styles.itemPreparingBtn, isKitchenMode && styles.kitchenActionBtn]}
                onPress={() => updateItemStatus(orderId, item.id, 'preparing')}
                disabled={isUpdating}
              >
                {isUpdating ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <Ionicons name="flame" size={isKitchenMode ? 16 : 14} color="#fff" />
                    {isKitchenMode && <Text style={styles.kitchenActionText}>Start</Text>}
                  </>
                )}
              </TouchableOpacity>
            )}

            {status === 'preparing' && (
              <TouchableOpacity
                style={[styles.itemActionBtn, styles.itemReadyBtn, isKitchenMode && styles.kitchenActionBtn]}
                onPress={() => updateItemStatus(orderId, item.id, 'ready')}
                disabled={isUpdating}
              >
                {isUpdating ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <Ionicons name="checkmark-done" size={isKitchenMode ? 16 : 14} color="#fff" />
                    {isKitchenMode && <Text style={styles.kitchenActionText}>Ready</Text>}
                  </>
                )}
              </TouchableOpacity>
            )}

            {status === 'ready' && isDineIn && !isKitchenMode && (
              <TouchableOpacity
                style={[styles.itemActionBtn, styles.itemServedBtn]}
                onPress={() => updateItemStatus(orderId, item.id, 'served')}
                disabled={isUpdating}
              >
                {isUpdating ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Ionicons name="restaurant" size={14} color="#fff" />
                )}
              </TouchableOpacity>
            )}
          </View>
        )}
        
        {/* Show payment required indicator for takeaway orders */}
        {needsPayment && (
          <View style={styles.paymentRequiredBadge}>
            <Ionicons name="lock-closed" size={14} color="#F59E0B" />
            <Text style={styles.paymentRequiredText}>Payment Required</Text>
          </View>
        )}

        {status === 'cancelled' && (
          <View style={styles.itemCancelledBadge}>
            <Ionicons name="close-circle" size={14} color="#EF4444" />
          </View>
        )}
      </View>
    );
  };

  // Render individual order card
  const renderOrderCard = useCallback((order: Order, index: number) => {
    const statusColor = getStatusColor(order.status);
    const isExpanded = expandedOrders.has(order.id);
    const isOnlineOrder = getOrderSourceType(order) === 'online';
    const sourceInfo = getOrderSourceInfo(order);
    
    const isDineIn = order.order_type === 'dine_in';
    
    const itemCounts = {
      pending: 0,
      accepted: 0,
      preparing: 0,
      ready: 0,
      served: 0,
      cancelled: 0,
    };
    order.items?.forEach((item: any) => {
      const status = item.status || 'pending';
      if (itemCounts[status as keyof typeof itemCounts] !== undefined) {
        itemCounts[status as keyof typeof itemCounts]++;
      }
    });

    const totalItems = order.items?.length || 0;
    const activeItems = totalItems - itemCounts.cancelled;
    const needsKitchenAction = itemCounts.accepted > 0 || itemCounts.preparing > 0;
    
    // Determine card border color based on status
    const getCardBorderStyle = () => {
      if (order.status === 'completed') {
        return styles.orderCardCompleted; // Green border
      } else if (order.status === 'pending') {
        return styles.orderCardPending; // Red border
      } else if (order.status === 'cancelled') {
        return styles.orderCardCancelled; // Gray border
      } else if (order.status === 'accepted') {
        return styles.orderCardAccepted; // Blue border
      } else if (order.status === 'preparing') {
        return styles.orderCardPreparing; // Purple border
      } else if (order.status === 'ready') {
        return styles.orderCardReady; // Orange border
      }
      return null;
    };

    return (
      <View
        key={order.id}
        style={[
          styles.orderCard,
          getCardBorderStyle(),
          isKitchenMode && needsKitchenAction && styles.orderCardKitchenHighlight,
          isOnlineOrder && styles.orderCardOnline,
        ]}
      >
        {/* Platform Badge */}
        {order.order_source && (
          <View style={[styles.platformBadge, isOnlineOrder && styles.platformBadgeOnline]}>
            <Text style={styles.platformText}>
              {sourceInfo.label}
            </Text>
          </View>
        )}

        {/* Kitchen Mode Timer */}
        {isKitchenMode && (
          <View style={styles.kitchenTimerRow}>
            <View style={[styles.kitchenTimerBadge, needsKitchenAction && styles.kitchenTimerActive]}>
              <Ionicons name="time" size={14} color={needsKitchenAction ? '#fff' : '#666'} />
              <Text style={[styles.kitchenTimerText, needsKitchenAction && styles.kitchenTimerTextActive]}>
                {calculateWaitTime(order.created_at)}
              </Text>
            </View>
          </View>
        )}
        
        {/* Live Order Timer - Show elapsed time for live orders */}
        {!isKitchenMode && primaryFilter === 'instore' && inStoreFilter === 'live' && (
          <View style={styles.liveOrderTimerRow}>
            <View style={[
              styles.liveOrderTimerBadge,
              new Date().getTime() - new Date(order.created_at).getTime() > 60 * 60 * 1000 && styles.liveOrderTimerUrgent
            ]}>
              <Ionicons name="time-outline" size={12} color="#FF5722" />
              <Text style={styles.liveOrderTimerText}>
                {calculateWaitTime(order.created_at)} ago
              </Text>
            </View>
            {order.status === 'ready' && (
              <View style={styles.readyIndicator}>
                <Ionicons name="checkmark-circle" size={12} color="#10B981" />
                <Text style={styles.readyIndicatorText}>Ready</Text>
              </View>
            )}
          </View>
        )}

        {/* Card Header */}
        <TouchableOpacity 
          style={styles.cardHeader}
          onPress={() => toggleOrderExpanded(order.id)}
          activeOpacity={isKitchenMode ? 1 : 0.7}
          disabled={isKitchenMode}
        >
          <View style={styles.orderNumberContainer}>
            <View style={styles.orderNumberRow}>
              <Text style={[styles.orderNumber, isKitchenMode && styles.orderNumberKitchen]}>
                #{order.order_number}
              </Text>
              {!isKitchenMode && (
                <Ionicons 
                  name={isExpanded ? 'chevron-up' : 'chevron-down'} 
                  size={18} 
                  color={colors.blackLight} 
                />
              )}
            </View>
            {!isKitchenMode && (
              <View style={styles.orderMeta}>
                <Text style={styles.orderTime}>{formatTime(order.created_at)}</Text>
                <Text style={styles.orderDate}>{formatDate(order.created_at)}</Text>
              </View>
            )}
          </View>
          {!isKitchenMode && order.status !== 'completed' && (
            <View style={[styles.statusBadge, { backgroundColor: statusColor + '15' }]}>
              <Ionicons 
                name={getStatusIcon(order.status)} 
                size={14} 
                color={statusColor} 
              />
              <Text style={[styles.statusText, { color: statusColor }]}>
                {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
              </Text>
            </View>
          )}
          {!isKitchenMode && order.status === 'completed' && (
            <View style={[styles.statusBadge, { backgroundColor: '#10B98115' }]}>
              <Ionicons 
                name="checkmark-circle" 
                size={14} 
                color="#10B981" 
              />
              <Text style={[styles.statusText, { color: '#10B981' }]}>
                Completed
              </Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Order Type & Table */}
        <View style={styles.orderTypeRow}>
          <View style={styles.orderTypeContainer}>
            <View style={[styles.orderTypeBadge, isDineIn && styles.dineInBadge]}>
              <Ionicons
                name={getOrderTypeIcon(order.order_type)}
                size={16}
                color={isDineIn ? '#059669' : colors.blue}
              />
              <Text style={[styles.orderTypeText, isDineIn && styles.dineInText]}>
                {order.order_type.replace('_', ' ')}
              </Text>
            </View>
            {order.table_number && (
              <View style={[styles.tableBadge, isKitchenMode && styles.tableBadgeKitchen]}>
                <Ionicons name="grid" size={12} color={isKitchenMode ? '#fff' : colors.black} />
                <Text style={[styles.tableText, isKitchenMode && styles.tableTextKitchen]}>
                  Table {order.table_number}
                </Text>
              </View>
            )}
            {/* Payment status for takeaway/delivery */}
            {(order.order_type === 'takeaway' || order.order_type === 'delivery') && (
              <View style={[
                styles.paymentStatusBadge,
                order.payment_status === 'paid' ? styles.paymentPaidBadge : styles.paymentPendingBadge
              ]}>
                <Ionicons 
                  name={order.payment_status === 'paid' ? 'checkmark-circle' : 'time-outline'} 
                  size={11} 
                  color={order.payment_status === 'paid' ? '#059669' : '#F59E0B'} 
                />
                <Text style={[
                  styles.paymentStatusText,
                  { color: order.payment_status === 'paid' ? '#059669' : '#F59E0B' }
                ]}>
                  {order.payment_status === 'paid' ? 'Paid' : 'Unpaid'}
                </Text>
              </View>
            )}
            {/* Auto-complete indicator for paid takeaway/delivery */}
            {(order.order_type === 'takeaway' || order.order_type === 'delivery') && 
             order.payment_status === 'paid' && order.status !== 'completed' && (
              <View style={styles.autoCompleteBadge}>
                <Ionicons name="checkmark-circle-outline" size={11} color="#059669" />
                <Text style={styles.autoCompleteText}>Auto-complete</Text>
              </View>
            )}
          </View>
          {!isKitchenMode && (
            <Text style={styles.orderAmount}>₹{calculateOrderTotal(order).toFixed(2)}</Text>
          )}
        </View>

        {/* Customer Info */}
        {!isKitchenMode && order.customer_name && (
          <View style={styles.customerRow}>
            <Ionicons name="person" size={14} color={colors.blackLight} />
            <Text style={styles.customerName}>{order.customer_name}</Text>
            {order.customer_phone && (
              <Text style={styles.customerPhone}>{order.customer_phone}</Text>
            )}
          </View>
        )}

        {/* Items Summary (collapsed view) - hide for completed orders */}
        {!isKitchenMode && !isExpanded && order.status !== 'completed' && (
          <TouchableOpacity 
            style={styles.itemsSummary}
            onPress={() => toggleOrderExpanded(order.id)}
            activeOpacity={0.7}
          >
            <View style={styles.itemsSummaryHeader}>
              <Text style={styles.itemsCount}>
                {activeItems} item{activeItems !== 1 ? 's' : ''} 
                <Text style={styles.tapToExpand}> (tap to expand)</Text>
              </Text>
              <View style={styles.itemStatusSummary}>
                {itemCounts.pending > 0 && (
                  <View style={[styles.statusDot, { backgroundColor: '#F59E0B' }]}>
                    <Text style={styles.statusDotText}>{itemCounts.pending}</Text>
                  </View>
                )}
                {itemCounts.accepted > 0 && (
                  <View style={[styles.statusDot, { backgroundColor: '#3B82F6' }]}>
                    <Text style={styles.statusDotText}>{itemCounts.accepted}</Text>
                  </View>
                )}
                {itemCounts.preparing > 0 && (
                  <View style={[styles.statusDot, { backgroundColor: '#8B5CF6' }]}>
                    <Text style={styles.statusDotText}>{itemCounts.preparing}</Text>
                  </View>
                )}
                {itemCounts.ready > 0 && (
                  <View style={[styles.statusDot, { backgroundColor: '#10B981' }]}>
                    <Text style={styles.statusDotText}>{itemCounts.ready}</Text>
                  </View>
                )}
              </View>
            </View>
            <Text style={styles.itemsList} numberOfLines={2}>
              {order.items?.map((item: any) => `${item.quantity}x ${item.item_name}`).join(', ') || 'No items'}
            </Text>
          </TouchableOpacity>
        )}

        {/* Expanded Items List - always show for completed orders */}
        {(isExpanded || isKitchenMode || order.status === 'completed') && (
          <View style={[styles.expandedItemsContainer, isKitchenMode && styles.expandedItemsKitchen]}>
            {order.items?.map((item: any) => renderItemRow(item, order.id, order.order_type, order.status, order.payment_status))}
          </View>
        )}

        {/* Print Receipt Button for Completed Orders */}
        {order.status === 'completed' && (
          <TouchableOpacity
            style={styles.printReceiptBtn}
            onPress={() => printOrderReceipt(order)}
          >
            <Ionicons name="print-outline" size={16} color={colors.white} />
            <Text style={styles.printReceiptText}>Print Receipt</Text>
          </TouchableOpacity>
        )}

        {/* View Details Button */}
        {!isKitchenMode && (
          <TouchableOpacity
            style={styles.viewDetailsBtn}
            onPress={() => navigation.navigate('OrderDetail', { orderId: order.id })}
          >
            <Text style={styles.viewDetailsText}>View Full Details</Text>
            <Ionicons name="arrow-forward" size={14} color={colors.blue} />
          </TouchableOpacity>
        )}
      </View>
    );
  }, [styles, updatingItemId, expandedOrders, navigation, formatTime, formatDate, getStatusColor, getStatusIcon, getOrderTypeIcon, updateItemStatus, toggleOrderExpanded, calculateWaitTime, isKitchenMode, printOrderReceipt]);

  // Count orders for display
  const orderCounts = useMemo(() => {
    const onlineOrders = orders.filter(o => getOrderSourceType(o) === 'online');
    const instoreOrders = orders.filter(o => getOrderSourceType(o) === 'offline');
    const today = new Date().toISOString().split('T')[0];
    
    const counts = {
      online: onlineOrders.length,
      instore: instoreOrders.length,
      all: instoreOrders.length,
      table: instoreOrders.filter(o => o.order_type === 'dine_in').length,
      takeaway: instoreOrders.filter(o => o.order_type === 'takeaway' || o.order_type === 'delivery').length,
      live: instoreOrders.filter(o => {
        // Count all active orders (not completed or cancelled)
        const isActive = ['pending', 'accepted', 'preparing', 'ready'].includes(o.status);
        const isDineInActive = o.order_type === 'dine_in' && 
                              o.items?.some((item: any) => 
                                ['pending', 'accepted', 'preparing', 'ready'].includes(item.status)
                              );
        return isActive || isDineInActive;
      }).length,
      kitchen: instoreOrders.filter(o => {
        // Exclude completed orders from kitchen count
        if (o.status === 'completed') return false;
        
        const hasKitchenItems = o.items?.some((item: any) => 
          ['accepted', 'preparing'].includes(item.status)
        );
        const hasPendingItems = o.items?.some((item: any) => 
          item.status === 'pending'
        );
        return hasKitchenItems || (hasPendingItems && o.status !== 'cancelled');
      }).length,
      today: instoreOrders.filter(o => o.created_at?.startsWith(today)).length,
      completed: instoreOrders.filter(o => {
        const allItemsServed = o.items?.every((item: any) => 
          item.status === 'served' || item.status === 'completed' || item.status === 'cancelled'
        );
        const isPaid = o.payment_status === 'paid';
        return (o.status === 'completed' || allItemsServed) && isPaid;
      }).length,
    };
    
    return counts;
  }, [orders]);

  return (
    <SafeAreaView style={[styles.container, isKitchenMode && styles.containerKitchen]} edges={['top']}>
      {/* Toast Messages */}
      {toasts.map(toast => (
        <Toast
          key={toast.id}
          message={toast.message}
          type={toast.type}
          onHide={() => hideToast(toast.id)}
        />
      ))}

      {/* Confirmation Modal */}
      <ConfirmModal
        visible={confirmModal.visible}
        title={confirmModal.title}
        message={confirmModal.message}
        confirmText={confirmModal.confirmText}
        confirmColor={confirmModal.confirmColor}
        onConfirm={confirmModal.onConfirm}
        onCancel={hideConfirmModal}
        isLoading={confirmModal.isLoading}
      />

      {/* Header */}
      <View style={[styles.header, isKitchenMode && styles.headerKitchen]}>
        <Text style={[styles.headerTitle, isKitchenMode && styles.headerTitleKitchen]}>
          {isKitchenMode ? 'Kitchen Display' : primaryFilter === 'online' ? 'Online Orders' : 'In-store Orders'}
        </Text>
        {isKitchenMode && (
          <View style={styles.kitchenHeaderInfo}>
            <Text style={styles.lastRefreshText}>
              Updated: {lastRefreshTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
            </Text>
            <View style={styles.autoRefreshBadge}>
              <Ionicons name="refresh-circle" size={14} color="#059669" />
              <Text style={styles.autoRefreshText}>Auto-refresh</Text>
            </View>
          </View>
        )}
        <TouchableOpacity 
          style={styles.refreshButton}
          onPress={onRefresh}
          disabled={refreshing}
        >
          <Ionicons 
            name="refresh" 
            size={22} 
            color={refreshing ? colors.blackLight : (isKitchenMode ? '#059669' : colors.black)} 
          />
        </TouchableOpacity>
      </View>

      {/* Primary Filter: In-store vs Online */}
      <View style={styles.primaryFilterContainer}>
        <TouchableOpacity
          style={[
            styles.primaryFilterButton,
            primaryFilter === 'instore' && styles.primaryFilterButtonActive
          ]}
          onPress={() => setPrimaryFilter('instore')}
        >
          <Ionicons 
            name="business" 
            size={18} 
            color={primaryFilter === 'instore' ? colors.white : '#059669'} 
          />
          <Text style={[
            styles.primaryFilterText,
            primaryFilter === 'instore' && styles.primaryFilterTextActive
          ]}>
            In-store
          </Text>
          <View style={[
            styles.primaryFilterBadge,
            primaryFilter === 'instore' && styles.primaryFilterBadgeActive
          ]}>
            <Text style={[
              styles.primaryFilterBadgeText,
              primaryFilter === 'instore' && styles.primaryFilterBadgeTextActive
            ]}>
              {orderCounts.instore}
            </Text>
          </View>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[
            styles.primaryFilterButton,
            primaryFilter === 'online' && styles.primaryFilterButtonActive
          ]}
          onPress={() => setPrimaryFilter('online')}
        >
          <Ionicons 
            name="globe" 
            size={18} 
            color={primaryFilter === 'online' ? colors.white : '#8B5CF6'} 
          />
          <Text style={[
            styles.primaryFilterText,
            primaryFilter === 'online' && styles.primaryFilterTextActive
          ]}>
            Online
          </Text>
          <View style={[
            styles.primaryFilterBadge,
            primaryFilter === 'online' && styles.primaryFilterBadgeActive
          ]}>
            <Text style={[
              styles.primaryFilterBadgeText,
              primaryFilter === 'online' && styles.primaryFilterBadgeTextActive
            ]}>
              {orderCounts.online}
            </Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* In-store Sub-filters (only show when In-store is selected) */}
      {primaryFilter === 'instore' && (
        <View style={[styles.filterContainer, isKitchenMode && styles.filterContainerKitchen]}>
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterScroll}
          >
            {INSTORE_FILTER_OPTIONS.map((f) => {
              const count = orderCounts[f.key as keyof typeof orderCounts];
              const isActive = inStoreFilter === f.key;
              
              return (
                <TouchableOpacity
                  key={f.key}
                  style={[
                    styles.filterButton,
                    isActive && styles.filterButtonActive,
                    f.key === 'kitchen' && isActive && styles.filterButtonKitchen,
                  ]}
                  onPress={() => setInStoreFilter(f.key)}
                >
                  <Ionicons 
                    name={f.icon} 
                    size={16} 
                    color={isActive ? colors.white : (f.color || colors.blackLight)} 
                  />
                  <Text style={[styles.filterText, isActive && styles.filterTextActive]}>
                    {f.label}
                  </Text>
                  {((f.key === 'table' || f.key === 'takeaway' || f.key === 'live' || f.key === 'kitchen') && count > 0) && (
                    <View style={[
                      styles.filterBadge, 
                      isActive && styles.filterBadgeActive,
                      f.key === 'kitchen' && !isActive && styles.filterBadgeKitchen,
                    ]}>
                      <Text style={[styles.filterBadgeText, isActive && styles.filterBadgeTextActive]}>
                        {count}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Orders List */}
      {loading && !refreshing && !isKitchenMode ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.blue} />
          <Text style={styles.loadingText}>Loading orders...</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[styles.scrollContent, isKitchenMode && styles.scrollContentKitchen]}
          refreshControl={
            <RefreshControl 
              refreshing={refreshing} 
              onRefresh={onRefresh}
              colors={[isKitchenMode ? '#059669' : colors.blue]}
              tintColor={isKitchenMode ? '#059669' : colors.blue}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          {filteredOrders.length === 0 ? (
            <View style={styles.emptyState}>
              <View style={[styles.emptyIconContainer, isKitchenMode && styles.emptyIconKitchen]}>
                <Ionicons 
                  name={isKitchenMode ? 'restaurant-outline' : 'receipt-outline'} 
                  size={64} 
                  color={isKitchenMode ? '#059669' : colors.blackLight} 
                />
              </View>
              <Text style={styles.emptyStateTitle}>
                {isKitchenMode ? 'No orders to prepare' : 'No orders found'}
              </Text>
              <Text style={styles.emptyStateText}>
                {primaryFilter === 'online'
                  ? 'No online orders at the moment'
                  : inStoreFilter === 'live'
                  ? 'No active orders in progress'
                  : inStoreFilter === 'table'
                  ? 'No active table orders'
                  : inStoreFilter === 'takeaway'
                  ? 'No takeaway or delivery orders'
                  : inStoreFilter === 'kitchen'
                  ? 'All orders are ready or served'
                  : inStoreFilter === 'today'
                  ? 'No in-store orders placed today'
                  : inStoreFilter === 'completed'
                  ? 'No completed in-store orders'
                  : 'Orders will appear here'}
              </Text>
            </View>
          ) : (
            <>
              {!isKitchenMode && (
                <Text style={styles.resultsCount}>
                  {filteredOrders.length} {primaryFilter === 'online' ? 'online' : 'in-store'} order{filteredOrders.length !== 1 ? 's' : ''}
                </Text>
              )}
              
              {/* Grid layout for orders */}
              <View style={styles.ordersGrid}>
                {filteredOrders.map((order, index) => (
                  <View key={order.id} style={styles.orderCardWrapper}>
                    {renderOrderCard(order, index)}
                  </View>
                ))}
              </View>
            </>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

// Styles
const createStyles = (
  screenWidth: number,
  isMobile: boolean,
  isTablet: boolean,
  isDesktop: boolean,
  numColumns: number,
  isKitchenMode: boolean
) => {
  return StyleSheet.create({
    // Container
    container: {
      flex: 1,
      backgroundColor: '#f5f5f5',
    },
    containerKitchen: {
      backgroundColor: '#1a1a1a',
    },

    // Header
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      backgroundColor: colors.white,
      borderBottomWidth: 1,
      borderBottomColor: '#e0e0e0',
    },
    headerKitchen: {
      backgroundColor: '#2a2a2a',
      borderBottomColor: '#059669',
    },
    headerTitle: {
      fontSize: isMobile ? 24 : 28,
      fontWeight: '700',
      color: colors.black,
    },
    headerTitleKitchen: {
      color: '#fff',
    },
    kitchenHeaderInfo: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.md,
    },
    lastRefreshText: {
      fontSize: 12,
      color: '#999',
    },
    autoRefreshBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
      backgroundColor: '#059669' + '20',
      borderRadius: borderRadius.round,
    },
    autoRefreshText: {
      fontSize: 11,
      fontWeight: '600',
      color: '#059669',
    },
    refreshButton: {
      padding: spacing.sm,
      borderRadius: borderRadius.round,
    },

    // Primary Filter
    primaryFilterContainer: {
      flexDirection: 'row',
      backgroundColor: colors.white,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: '#e0e0e0',
      gap: spacing.sm,
    },
    primaryFilterButton: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: spacing.sm + 2,
      borderRadius: borderRadius.md,
      backgroundColor: '#f5f5f5',
      gap: spacing.xs,
    },
    primaryFilterButtonActive: {
      backgroundColor: colors.blue,
    },
    primaryFilterText: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.black,
    },
    primaryFilterTextActive: {
      color: colors.white,
    },
    primaryFilterBadge: {
      backgroundColor: colors.blackLight + '20',
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 10,
      minWidth: 24,
      alignItems: 'center',
    },
    primaryFilterBadgeActive: {
      backgroundColor: 'rgba(255,255,255,0.2)',
    },
    primaryFilterBadgeText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.black,
    },
    primaryFilterBadgeTextActive: {
      color: colors.white,
    },

    // In-store Filters
    filterContainer: {
      backgroundColor: colors.white,
      borderBottomWidth: 1,
      borderBottomColor: '#e0e0e0',
    },
    filterContainerKitchen: {
      backgroundColor: '#2a2a2a',
      borderBottomColor: '#333',
    },
    filterScroll: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      gap: spacing.sm,
    },
    filterButton: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      borderRadius: borderRadius.round,
      backgroundColor: '#f0f0f0',
      gap: spacing.xs,
      marginRight: spacing.sm,
    },
    filterButtonActive: {
      backgroundColor: colors.blue,
    },
    filterButtonKitchen: {
      backgroundColor: '#059669',
    },
    filterText: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.blackLight,
    },
    filterTextActive: {
      color: colors.white,
    },
    filterBadge: {
      backgroundColor: '#EF4444',
      borderRadius: 10,
      minWidth: 20,
      height: 20,
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: 4,
    },
    filterBadgeActive: {
      backgroundColor: 'rgba(255,255,255,0.3)',
    },
    filterBadgeKitchen: {
      backgroundColor: '#059669',
    },
    filterBadgeText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.white,
    },
    filterBadgeTextActive: {
      color: colors.white,
    },

    // Loading
    loadingContainer: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    loadingText: {
      marginTop: spacing.md,
      fontSize: 16,
      color: colors.blackLight,
    },

    // Scroll
    scrollView: {
      flex: 1,
    },
    scrollContent: {
      paddingVertical: spacing.md,
      paddingHorizontal: isMobile ? spacing.sm : spacing.lg,
      paddingBottom: spacing.xxl + 60,
    },
    scrollContentKitchen: {
      paddingBottom: spacing.lg,
    },

    // Results count
    resultsCount: {
      fontSize: 14,
      color: colors.blackLight,
      marginBottom: spacing.md,
    },

    // Orders Grid
    ordersGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      marginHorizontal: isMobile ? 0 : -spacing.sm,
    },
    orderCardWrapper: {
      paddingHorizontal: isMobile ? 0 : spacing.sm,
      paddingBottom: spacing.md,
      width: isMobile 
        ? '100%' 
        : isTablet 
        ? '50%' 
        : isKitchenMode 
        ? '25%'
        : '33.333%',
    },

    // Order Card
    orderCard: {
      backgroundColor: colors.white,
      borderRadius: borderRadius.lg,
      padding: isMobile ? spacing.md : spacing.lg,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.1,
      shadowRadius: 12,
      elevation: 4,
      position: 'relative',
      width: '100%',
      borderWidth: 2,
      borderColor: '#e0e0e0',
      minHeight: 200,
    },
    orderCardCompleted: {
      borderLeftWidth: 4,
      borderColor: '#10B981',
      borderLeftColor: '#10B981',
      backgroundColor: '#F0FDF4',
    },
    orderCardPending: {
      borderLeftWidth: 4,
      borderColor: '#EF4444',
      borderLeftColor: '#EF4444',
      backgroundColor: '#FEF2F2',
    },
    orderCardCancelled: {
      borderLeftWidth: 4,
      borderColor: '#6B7280',
      borderLeftColor: '#6B7280',
      backgroundColor: '#F9FAFB',
      opacity: 0.8,
    },
    orderCardAccepted: {
      borderLeftWidth: 4,
      borderColor: '#3B82F6',
      borderLeftColor: '#3B82F6',
      backgroundColor: '#EFF6FF',
    },
    orderCardPreparing: {
      borderLeftWidth: 4,
      borderColor: '#8B5CF6',
      borderLeftColor: '#8B5CF6',
      backgroundColor: '#F5F3FF',
    },
    orderCardReady: {
      borderLeftWidth: 4,
      borderColor: '#F59E0B',
      borderLeftColor: '#F59E0B',
      backgroundColor: '#FFFBEB',
    },
    orderCardKitchenHighlight: {
      borderWidth: 3,
      borderColor: '#059669',
      shadowColor: '#059669',
      shadowOpacity: 0.3,
      // Don't override background color
    },
    orderCardOnline: {
      borderTopWidth: 4,
      borderTopColor: '#8B5CF6',
    },

    // Platform Badge
    platformBadge: {
      position: 'absolute',
      top: 0,
      right: 0,
      backgroundColor: '#059669',
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
      borderBottomLeftRadius: borderRadius.sm,
    },
    platformBadgeOnline: {
      backgroundColor: '#8B5CF6',
    },
    platformText: {
      fontSize: 10,
      fontWeight: '700',
      color: colors.white,
      textTransform: 'uppercase',
    },

    // Kitchen Timer
    kitchenTimerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: spacing.sm,
      marginTop: 20,
    },
    kitchenTimerBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: '#333',
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
      borderRadius: borderRadius.round,
    },
    kitchenTimerActive: {
      backgroundColor: '#8B5CF6',
    },
    kitchenTimerText: {
      fontSize: 12,
      fontWeight: '600',
      color: '#999',
    },
    kitchenTimerTextActive: {
      color: '#fff',
    },

    // Live Order Timer
    liveOrderTimerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
      backgroundColor: '#FFF3E0',
      marginTop: -spacing.xs,
      marginBottom: spacing.xs,
    },
    liveOrderTimerBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    liveOrderTimerUrgent: {
      backgroundColor: '#FFEBEE',
    },
    liveOrderTimerText: {
      fontSize: 11,
      fontWeight: '600',
      color: '#FF5722',
    },
    readyIndicator: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      backgroundColor: '#10B98120',
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 10,
    },
    readyIndicatorText: {
      fontSize: 10,
      fontWeight: '600',
      color: '#10B981',
    },

    // Card Header
    cardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: spacing.sm,
      marginTop: 20,
    },
    orderNumberContainer: {
      flex: 1,
    },
    orderNumberRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    orderNumber: {
      fontSize: isMobile ? 18 : 20,
      fontWeight: '700',
      color: colors.black,
    },
    orderNumberKitchen: {
      color: '#fff',
      fontSize: 22,
    },
    orderMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 4,
      gap: spacing.xs,
    },
    orderTime: {
      fontSize: 13,
      color: colors.blackLight,
    },
    orderDate: {
      fontSize: 13,
      color: colors.blackLight,
    },
    statusBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
      borderRadius: borderRadius.round,
      gap: 4,
    },
    statusText: {
      fontSize: 12,
      fontWeight: '600',
    },

    // Order Type Row
    orderTypeRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: spacing.sm,
    },
    orderTypeContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      flexWrap: 'wrap',
    },
    orderTypeBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.blue + '10',
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
      borderRadius: borderRadius.sm,
      gap: 4,
    },
    dineInBadge: {
      backgroundColor: '#D1FAE5',
    },
    orderTypeText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.blue,
      textTransform: 'capitalize',
    },
    dineInText: {
      color: '#059669',
    },
    tableBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#f0f0f0',
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
      borderRadius: borderRadius.sm,
      gap: 4,
    },
    tableBadgeKitchen: {
      backgroundColor: '#059669',
    },
    tableText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.black,
    },
    tableTextKitchen: {
      color: '#fff',
    },
    autoCompleteBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#05966915',
      paddingHorizontal: spacing.xs,
      paddingVertical: 2,
      borderRadius: borderRadius.sm,
      gap: 2,
    },
    autoCompleteText: {
      fontSize: 10,
      fontWeight: '600',
      color: '#059669',
    },
    paymentStatusBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.xs,
      paddingVertical: 2,
      borderRadius: borderRadius.sm,
      gap: 3,
    },
    paymentPaidBadge: {
      backgroundColor: '#05966915',
    },
    paymentPendingBadge: {
      backgroundColor: '#F59E0B15',
    },
    paymentStatusText: {
      fontSize: 10,
      fontWeight: '700',
      textTransform: 'uppercase',
    },
    orderAmount: {
      fontSize: isMobile ? 18 : 20,
      fontWeight: '700',
      color: colors.black,
    },

    // Customer Row
    customerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: spacing.sm,
      gap: spacing.xs,
    },
    customerName: {
      fontSize: 14,
      fontWeight: '500',
      color: colors.black,
    },
    customerPhone: {
      fontSize: 13,
      color: colors.blackLight,
    },

    // Items Summary
    itemsSummary: {
      backgroundColor: '#f8f9fa',
      borderRadius: borderRadius.sm,
      padding: spacing.sm,
      marginBottom: spacing.sm,
    },
    itemsSummaryHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 4,
    },
    itemsCount: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.black,
    },
    tapToExpand: {
      fontSize: 11,
      fontWeight: '400',
      color: colors.blue,
    },
    itemStatusSummary: {
      flexDirection: 'row',
      gap: 4,
    },
    statusDot: {
      minWidth: 18,
      height: 18,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
    },
    statusDotText: {
      fontSize: 10,
      fontWeight: '700',
      color: '#fff',
    },
    itemsList: {
      fontSize: 13,
      color: colors.blackLight,
    },

    // Expanded Items
    expandedItemsContainer: {
      backgroundColor: '#f8f9fa',
      borderRadius: borderRadius.md,
      padding: spacing.sm,
      marginBottom: spacing.sm,
    },
    expandedItemsKitchen: {
      backgroundColor: '#333',
    },

    // Item Row
    itemRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: '#e8e8e8',
      gap: spacing.sm,
    },
    itemRowSimple: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: '#e8e8e8',
    },
    itemRowDisabled: {
      opacity: 0.5,
      backgroundColor: '#f5f5f5',
    },
    itemRowCancelled: {
      opacity: 0.6,
      backgroundColor: '#fafafa',
    },
    itemRowHighlight: {
      backgroundColor: '#059669' + '10',
      borderRadius: borderRadius.sm,
      paddingHorizontal: spacing.xs,
    },
    itemInfo: {
      flex: 1,
    },
    itemNameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    itemQuantity: {
      fontSize: 13,
      fontWeight: '700',
      color: isKitchenMode ? '#fff' : colors.blue,
    },
    itemName: {
      fontSize: 13,
      fontWeight: '500',
      color: isKitchenMode ? '#fff' : colors.black,
      flex: 1,
    },
    itemPrice: {
      fontSize: 12,
      color: colors.blackLight,
      marginTop: 2,
    },
    itemTextCancelled: {
      textDecorationLine: 'line-through',
      color: '#9E9E9E',
    },
    itemStatusBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 4,
      gap: 3,
    },
    itemStatusText: {
      fontSize: 10,
      fontWeight: '600',
    },
    itemActions: {
      flexDirection: 'row',
      gap: 6,
    },
    itemActionBtn: {
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    kitchenActionBtn: {
      width: 'auto',
      height: 32,
      paddingHorizontal: spacing.md,
      flexDirection: 'row',
      gap: 4,
    },
    kitchenActionText: {
      fontSize: 12,
      fontWeight: '600',
      color: '#fff',
    },
    itemRejectBtn: {
      backgroundColor: '#FEE2E2',
      borderWidth: 1,
      borderColor: '#FECACA',
    },
    itemAcceptBtn: {
      backgroundColor: '#3B82F6',
    },
    itemPreparingBtn: {
      backgroundColor: '#8B5CF6',
    },
    itemReadyBtn: {
      backgroundColor: '#10B981',
    },
    itemServedBtn: {
      backgroundColor: '#6B7280',
    },
    itemCancelledBadge: {
      padding: 4,
    },
    itemCompletedBadge: {
      padding: 4,
    },
    paymentRequiredBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: '#F59E0B15',
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: borderRadius.sm,
    },
    paymentRequiredText: {
      fontSize: 10,
      fontWeight: '600',
      color: '#F59E0B',
    },

    // View Details Button
    viewDetailsBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: spacing.sm,
      marginTop: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: '#f0f0f0',
      gap: spacing.xs,
    },
    viewDetailsText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.blue,
    },

    // Print Receipt Button
    printReceiptBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: spacing.md,
      marginTop: spacing.md,
      backgroundColor: colors.blue,
      borderRadius: borderRadius.md,
      gap: spacing.xs,
    },
    printReceiptText: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.white,
    },

    // Empty State
    emptyState: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: spacing.xxl * 2,
    },
    emptyIconContainer: {
      width: 120,
      height: 120,
      borderRadius: 60,
      backgroundColor: '#f0f0f0',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.lg,
    },
    emptyIconKitchen: {
      backgroundColor: '#2a2a2a',
    },
    emptyStateTitle: {
      fontSize: 20,
      fontWeight: '700',
      color: isKitchenMode ? '#fff' : colors.black,
      marginBottom: spacing.xs,
    },
    emptyStateText: {
      fontSize: 14,
      color: isKitchenMode ? '#999' : colors.blackLight,
      textAlign: 'center',
      marginBottom: spacing.lg,
    },
  });
};