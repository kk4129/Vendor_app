/**
 * Orders Screen with Online/Offline Order Distinction
 * 
 * NEW FEATURES:
 * - Distinguish between ONLINE orders (Zomato, unified platform) and OFFLINE orders (dine-in, takeaway)
 * - Visual indicators for order source
 * - All existing filters maintained (they apply to offline orders)
 * - Kitchen mode preserved with all functionality
 * 
 * ORDER TYPES:
 * - ONLINE: Orders from Zomato, unified platform (order_source: 'zomato', 'platform', 'online')
 * - OFFLINE: Dine-in and takeaway orders (order_source: 'pos', 'manual', or null)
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

type FilterType = 'all' | 'live' | 'kitchen' | 'today' | 'completed' | 'online' | 'offline';
type ItemStatus = 'pending' | 'accepted' | 'preparing' | 'ready' | 'served' | 'cancelled';
type OrderSource = 'online' | 'offline';

interface FilterOption {
  key: FilterType;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  color?: string;
}

const FILTER_OPTIONS: FilterOption[] = [
  { key: 'all', label: 'All', icon: 'list' },
  { key: 'online', label: 'Online', icon: 'globe', color: '#8B5CF6' },
  { key: 'offline', label: 'Offline', icon: 'business', color: '#059669' },
  { key: 'live', label: 'Live', icon: 'pulse' },
  { key: 'kitchen', label: 'Kitchen', icon: 'restaurant', color: '#059669' },
  { key: 'today', label: 'Today', icon: 'today' },
  { key: 'completed', label: 'Done', icon: 'checkmark-done' },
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
  pos: { icon: 'desktop' as keyof typeof Ionicons.glyphMap, color: '#059669', label: 'POS' },
  manual: { icon: 'create' as keyof typeof Ionicons.glyphMap, color: '#059669', label: 'Manual' },
};

// Helper function to determine if order is online or offline
const getOrderSourceType = (order: Order): OrderSource => {
  const source = order.order_source?.toLowerCase();
  
  // Online sources: zomato, swiggy, platform, online, or any web-based source
  if (source === 'zomato' || source === 'swiggy' || source === 'platform' || source === 'online' || source === 'web') {
    return 'online';
  }
  
  // Offline sources: pos, manual, or null (default for dine-in/takeaway)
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

// ============================================
// TOAST COMPONENT (keeping existing)
// ============================================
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

// ============================================
// CONFIRMATION MODAL COMPONENT (keeping existing)
// ============================================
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
  
  // Calculate number of columns
  const [filter, setFilter] = useState<FilterType>('all');
  const isKitchenMode = filter === 'kitchen';
  const numColumns = isKitchenMode 
    ? (isMobile ? 1 : isTablet ? 3 : 4)
    : (isMobile ? 1 : isTablet ? 2 : 3);
  
  const [orders, setOrders] = useState<Order[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [updatingItemId, setUpdatingItemId] = useState<string | null>(null);
  const [expandedOrders, setExpandedOrders] = useState<Set<string>>(new Set());
  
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
        
        // Sort by created_at (newest first)
        allOrders.sort((a: Order, b: Order) => 
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
        
        // Apply filter
        if (filter === 'online') {
          // Show only online orders
          allOrders = allOrders.filter((o: Order) => getOrderSourceType(o) === 'online');
        } else if (filter === 'offline') {
          // Show only offline orders
          allOrders = allOrders.filter((o: Order) => getOrderSourceType(o) === 'offline');
        } else if (filter === 'live') {
          allOrders = allOrders.filter((o: Order) =>
            ['pending', 'accepted', 'preparing', 'ready'].includes(o.status)
          );
        } else if (filter === 'kitchen') {
          allOrders = allOrders.filter((o: Order) => {
            const hasKitchenItems = o.items?.some((item: any) => 
              ['accepted', 'preparing'].includes(item.status)
            );
            const hasPendingItems = o.items?.some((item: any) => 
              item.status === 'pending'
            );
            return hasKitchenItems || (hasPendingItems && o.status !== 'cancelled');
          });
          
          allOrders.sort((a: Order, b: Order) => {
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
        } else if (filter === 'today') {
          const today = new Date().toISOString().split('T')[0];
          allOrders = allOrders.filter((o: Order) =>
            o.created_at?.startsWith(today)
          );
        } else if (filter === 'completed') {
          allOrders = allOrders.filter((o: Order) => 
            ['completed', 'cancelled'].includes(o.status)
          );
        }
        
        console.log(`Loaded ${allOrders.length} orders for filter: ${filter}`);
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
  }, [filter, refreshing, showToast, isKitchenMode]);

  // Reload when filter changes
  useEffect(() => {
    loadOrders();
  }, [filter]);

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

  // Update individual item status (keeping existing)
  const updateItemStatus = useCallback(async (orderId: string, itemId: string, newStatus: ItemStatus) => {
    console.log('Updating item status:', { orderId, itemId, newStatus });
    
    try {
      setUpdatingItemId(itemId);
      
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
      
      const response = await orderAPI.updateItemStatus(orderId, itemId, newStatus);
      
      if (response.success) {
        await loadOrders();
        if (!isKitchenMode) {
          showToast(`Item marked as ${newStatus}`, 'success');
        }
      }
      
    } catch (error: any) {
      if (!isKitchenMode) {
        showToast(error.response?.data?.detail || 'Failed to update item status', 'error');
      }
      await loadOrders();
    } finally {
      setUpdatingItemId(null);
    }
  }, [showToast, loadOrders, showConfirmModal, hideConfirmModal, isKitchenMode]);

  // Other functions remain the same...
  const acceptAllItems = useCallback(async (orderId: string) => {
    try {
      setUpdatingOrderId(orderId);
      await orderAPI.bulkUpdateItemsStatus(orderId, 'accepted');
      await loadOrders();
      if (!isKitchenMode) {
        showToast('Order accepted successfully!', 'success');
      }
    } catch (error: any) {
      if (!isKitchenMode) {
        showToast(error.response?.data?.detail || 'Failed to accept order', 'error');
      }
      await loadOrders();
    } finally {
      setUpdatingOrderId(null);
    }
  }, [showToast, loadOrders, isKitchenMode]);

  const rejectAllItems = useCallback((orderId: string, order: Order) => {
    showConfirmModal(
      'Reject Order',
      `Are you sure you want to reject order #${order.order_number}? This action cannot be undone.`,
      async () => {
        setConfirmModal(prev => ({ ...prev, isLoading: true }));
        try {
          await orderAPI.bulkUpdateItemsStatus(orderId, 'cancelled');
          hideConfirmModal();
          await loadOrders();
          if (!isKitchenMode) {
            showToast('Order rejected successfully', 'success');
          }
        } catch (error: any) {
          hideConfirmModal();
          if (!isKitchenMode) {
            showToast(error.response?.data?.detail || 'Failed to reject order', 'error');
          }
          await loadOrders();
        }
      },
      'Reject Order',
      '#EF4444'
    );
  }, [showConfirmModal, hideConfirmModal, showToast, loadOrders, isKitchenMode]);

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
    const created = new Date(createdAt);
    const now = new Date();
    const diffMinutes = Math.floor((now.getTime() - created.getTime()) / 60000);
    
    if (diffMinutes < 1) return 'Just now';
    if (diffMinutes === 1) return '1 min';
    if (diffMinutes < 60) return `${diffMinutes} mins`;
    
    const hours = Math.floor(diffMinutes / 60);
    const mins = diffMinutes % 60;
    if (hours === 1 && mins === 0) return '1 hour';
    if (hours === 1) return `1h ${mins}m`;
    if (mins === 0) return `${hours} hours`;
    return `${hours}h ${mins}m`;
  }, []);

  // Render single item row with status controls (keeping existing)
  const renderItemRow = (item: any, orderId: string, orderType: string) => {
    const status = (item.status || 'pending') as ItemStatus;
    const statusConfig = ITEM_STATUS_CONFIG[status];
    const isUpdating = updatingItemId === item.id;
    const isDineIn = orderType === 'dine_in';
    const isCancelled = status === 'cancelled';
    const needsAction = isKitchenMode && ['accepted', 'preparing'].includes(status);

    return (
      <View key={item.id} style={[
        styles.itemRow, 
        isCancelled && styles.itemRowCancelled,
        needsAction && styles.itemRowHighlight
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

        {status !== 'cancelled' && status !== 'served' && (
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

        {status === 'cancelled' && (
          <View style={styles.itemCancelledBadge}>
            <Ionicons name="close-circle" size={14} color="#EF4444" />
          </View>
        )}
      </View>
    );
  };

  // Render individual order card (updated with online/offline indicator)
  const renderOrderCard = useCallback((order: Order, index: number) => {
    const statusColor = getStatusColor(order.status);
    const isUpdating = updatingOrderId === order.id;
    const isExpanded = expandedOrders.has(order.id);
    const isOnlineOrder = getOrderSourceType(order) === 'online';
    const sourceInfo = getOrderSourceInfo(order);
    
    const isTakeaway = order.order_type === 'takeaway' || order.order_type === 'delivery';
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

    return (
      <View
        key={order.id}
        style={[
          styles.orderCard,
          order.status === 'pending' && styles.orderCardPending,
          isKitchenMode && needsKitchenAction && styles.orderCardKitchenHighlight,
          isOnlineOrder && styles.orderCardOnline,
        ]}
      >
        {/* Online/Offline Badge - NEW */}
        <View style={[styles.orderSourceBadge, isOnlineOrder ? styles.onlineBadge : styles.offlineBadge]}>
          <Ionicons 
            name={isOnlineOrder ? 'globe' : 'business'} 
            size={12} 
            color="#fff" 
          />
          <Text style={styles.orderSourceText}>
            {isOnlineOrder ? 'ONLINE' : 'OFFLINE'}
          </Text>
          {order.order_source && (
            <>
              <Text style={styles.orderSourceDivider}>•</Text>
              <Text style={styles.orderSourcePlatform}>
                {sourceInfo.label}
              </Text>
            </>
          )}
        </View>

        {/* Kitchen Mode Timer */}
        {isKitchenMode && (
          <View style={styles.kitchenTimerRow}>
            <View style={[styles.kitchenTimerBadge, needsKitchenAction && styles.kitchenTimerActive]}>
              <Ionicons name="time" size={14} color={needsKitchenAction ? '#fff' : '#666'} />
              <Text style={[styles.kitchenTimerText, needsKitchenAction && styles.kitchenTimerTextActive]}>
                {calculateWaitTime(order.created_at)}
              </Text>
            </View>
            {itemCounts.preparing > 0 && (
              <View style={styles.preparingIndicator}>
                <Ionicons name="flame" size={14} color="#8B5CF6" />
                <Text style={styles.preparingText}>Preparing</Text>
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
          {!isKitchenMode && (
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

        {/* Items Summary (collapsed view) */}
        {!isKitchenMode && !isExpanded && (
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

        {/* Expanded Items List */}
        {(isExpanded || isKitchenMode) && (
          <View style={[styles.expandedItemsContainer, isKitchenMode && styles.expandedItemsKitchen]}>
            {!isKitchenMode && (
              <View style={styles.expandedItemsHeader}>
                <Text style={styles.expandedItemsTitle}>Order Items</Text>
                <View style={styles.itemStatusLegend}>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: '#F59E0B' }]} />
                    <Text style={styles.legendText}>Pending</Text>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: '#8B5CF6' }]} />
                    <Text style={styles.legendText}>Preparing</Text>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: '#10B981' }]} />
                    <Text style={styles.legendText}>Ready</Text>
                  </View>
                </View>
              </View>
            )}
            {order.items?.map((item: any) => renderItemRow(item, order.id, order.order_type))}
          </View>
        )}

        {/* Payment Status */}
        {!isKitchenMode && (
          <View style={styles.paymentRow}>
            <View style={[
              styles.paymentBadge,
              order.payment_status === 'paid' ? styles.paymentPaid : styles.paymentPending
            ]}>
              <Ionicons 
                name={order.payment_status === 'paid' ? 'checkmark-circle' : 'time'} 
                size={12} 
                color={order.payment_status === 'paid' ? '#10B981' : '#F59E0B'} 
              />
              <Text style={[
                styles.paymentText,
                { color: order.payment_status === 'paid' ? '#10B981' : '#F59E0B' }
              ]}>
                {order.payment_status === 'paid' ? 'Paid' : 'Unpaid'}
              </Text>
            </View>
            {order.payment_method && (
              <Text style={styles.paymentMethod}>
                via {order.payment_method}
              </Text>
            )}
          </View>
        )}

        {/* Order-level Accept/Reject buttons (for takeaway/delivery only) */}
        {!isKitchenMode && isTakeaway && order.status === 'pending' && (
          <View style={styles.actionContainer}>
            <View style={styles.pendingActions}>
              <TouchableOpacity
                style={[styles.actionButton, styles.rejectButton]}
                onPress={() => rejectAllItems(order.id, order)}
                disabled={isUpdating}
              >
                <Ionicons name="close" size={18} color="#EF4444" />
                <Text style={styles.rejectButtonText}>Reject Order</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionButton, styles.acceptButton]}
                onPress={() => acceptAllItems(order.id)}
                disabled={isUpdating}
              >
                {isUpdating ? (
                  <ActivityIndicator size="small" color={colors.white} />
                ) : (
                  <>
                    <Ionicons name="checkmark" size={18} color={colors.white} />
                    <Text style={styles.acceptButtonText}>Accept Order</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Status Banners */}
        {!isKitchenMode && order.status === 'ready' && (
          <View style={styles.readyBanner}>
            <Ionicons name="checkmark-done-circle" size={16} color="#10B981" />
            <Text style={styles.readyText}>
              {isDineIn ? 'Ready to Serve - Proceed to Payment' : 'Ready for Pickup'}
            </Text>
          </View>
        )}

        {order.status === 'cancelled' && (
          <View style={styles.cancelledBanner}>
            <Ionicons name="close-circle" size={16} color="#EF4444" />
            <Text style={styles.cancelledText}>Order Cancelled</Text>
          </View>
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
  }, [styles, updatingOrderId, updatingItemId, expandedOrders, navigation, formatTime, formatDate, getStatusColor, getStatusIcon, getOrderTypeIcon, acceptAllItems, rejectAllItems, updateItemStatus, toggleOrderExpanded, calculateWaitTime, isKitchenMode]);

  // Group orders into rows for grid layout
  const orderRows = useMemo(() => {
    if (numColumns === 1) return orders.map(order => [order]);
    
    const rows: Order[][] = [];
    for (let i = 0; i < orders.length; i += numColumns) {
      rows.push(orders.slice(i, i + numColumns));
    }
    return rows;
  }, [orders, numColumns]);

  // Count orders by status for filter badges
  const orderCounts = useMemo(() => {
    const allOrders = orders;
    const counts = { 
      all: allOrders.length, 
      online: 0,
      offline: 0,
      live: 0, 
      kitchen: 0,
      today: 0, 
      completed: 0 
    };
    const today = new Date().toISOString().split('T')[0];
    
    allOrders.forEach(order => {
      // Count online/offline
      if (getOrderSourceType(order) === 'online') {
        counts.online++;
      } else {
        counts.offline++;
      }
      
      if (['pending', 'accepted', 'preparing', 'ready'].includes(order.status)) {
        counts.live++;
      }
      
      const hasKitchenItems = order.items?.some((item: any) => 
        ['accepted', 'preparing'].includes(item.status)
      );
      const hasPendingItems = order.items?.some((item: any) => 
        item.status === 'pending'
      );
      if (hasKitchenItems || (hasPendingItems && order.status !== 'cancelled')) {
        counts.kitchen++;
      }
      
      if (order.created_at?.startsWith(today)) {
        counts.today++;
      }
      if (['completed', 'cancelled'].includes(order.status)) {
        counts.completed++;
      }
    });
    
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
          {isKitchenMode ? 'Kitchen Display' : 'Orders'}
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

      {/* Filter Tabs */}
      <View style={[styles.filterContainer, isKitchenMode && styles.filterContainerKitchen]}>
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          {FILTER_OPTIONS.map((f) => {
            const count = orderCounts[f.key as keyof typeof orderCounts];
            const isActive = filter === f.key;
            
            return (
              <TouchableOpacity
                key={f.key}
                style={[
                  styles.filterButton,
                  isActive && styles.filterButtonActive,
                  f.key === 'kitchen' && isActive && styles.filterButtonKitchen,
                  f.key === 'online' && isActive && styles.filterButtonOnline,
                  f.key === 'offline' && isActive && styles.filterButtonOffline,
                ]}
                onPress={() => setFilter(f.key)}
              >
                <Ionicons 
                  name={f.icon} 
                  size={16} 
                  color={isActive ? colors.white : (f.color || colors.blackLight)} 
                />
                <Text style={[styles.filterText, isActive && styles.filterTextActive]}>
                  {f.label}
                </Text>
                {((f.key === 'online' || f.key === 'offline' || f.key === 'live' || f.key === 'kitchen') && count > 0) && (
                  <View style={[
                    styles.filterBadge, 
                    isActive && styles.filterBadgeActive,
                    f.key === 'kitchen' && !isActive && styles.filterBadgeKitchen,
                    f.key === 'online' && !isActive && styles.filterBadgeOnline,
                    f.key === 'offline' && !isActive && styles.filterBadgeOffline,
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

      {/* Orders List/Grid */}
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
          {orders.length === 0 ? (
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
                {filter === 'online'
                  ? 'No online orders at the moment'
                  : filter === 'offline'
                  ? 'No offline orders at the moment'
                  : filter === 'live'
                  ? 'No active orders at the moment'
                  : filter === 'kitchen'
                  ? 'All orders are ready or served'
                  : filter === 'today'
                  ? 'No orders placed today yet'
                  : filter === 'completed'
                  ? 'No completed orders'
                  : 'Orders will appear here'}
              </Text>
              {!isKitchenMode && (
                <TouchableOpacity style={styles.refreshEmptyButton} onPress={onRefresh}>
                  <Ionicons name="refresh" size={18} color={colors.blue} />
                  <Text style={styles.refreshEmptyText}>Refresh</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <>
              {/* Results count */}
              {!isKitchenMode && (
                <Text style={styles.resultsCount}>
                  {orders.length} order{orders.length !== 1 ? 's' : ''}
                  {filter !== 'all' && ` (${filter})`}
                </Text>
              )}
              
              {/* Kitchen mode stats */}
              {isKitchenMode && (
                <View style={styles.kitchenActiveOrders}>
                  <View style={styles.kitchenStatRow}>
                    <View style={styles.kitchenStat}>
                      <Text style={styles.kitchenStatCount}>{orderCounts.kitchen}</Text>
                      <Text style={styles.kitchenStatLabel}>Active Orders</Text>
                    </View>
                    <View style={styles.kitchenStat}>
                      <Text style={styles.kitchenStatCount}>
                        {orders.reduce((sum, order) => 
                          sum + (order.items?.filter((i: any) => i.status === 'preparing').length || 0), 0
                        )}
                      </Text>
                      <Text style={styles.kitchenStatLabel}>Preparing</Text>
                    </View>
                    <View style={styles.kitchenStat}>
                      <Text style={styles.kitchenStatCount}>
                        {orders.reduce((sum, order) => 
                          sum + (order.items?.filter((i: any) => i.status === 'accepted').length || 0), 0
                        )}
                      </Text>
                      <Text style={styles.kitchenStatLabel}>Waiting</Text>
                    </View>
                  </View>
                </View>
              )}
              
              {/* Grid/List of orders */}
              {numColumns === 1 ? (
                orders.map((order, index) => renderOrderCard(order, index))
              ) : (
                orderRows.map((row, rowIndex) => (
                  <View key={rowIndex} style={styles.gridRow}>
                    {row.map((order, colIndex) => (
                      <View key={order.id} style={styles.gridItem}>
                        {renderOrderCard(order, rowIndex * numColumns + colIndex)}
                      </View>
                    ))}
                    {row.length < numColumns && (
                      Array(numColumns - row.length).fill(null).map((_, i) => (
                        <View key={`empty-${i}`} style={styles.gridItem} />
                      ))
                    )}
                  </View>
                ))
              )}
            </>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

// Styles (adding new styles for online/offline distinction)
const createStyles = (
  screenWidth: number,
  isMobile: boolean,
  isTablet: boolean,
  isDesktop: boolean,
  numColumns: number,
  isKitchenMode: boolean
) => {
  const cardPadding = isKitchenMode ? spacing.sm : (isMobile ? spacing.md : spacing.lg);
  const gridGap = isMobile ? spacing.md : spacing.lg;

  return StyleSheet.create({
    // ... keep all existing styles ...
    
    // Container styles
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

    // New Online/Offline styles
    orderCardOnline: {
      borderTopWidth: 3,
      borderTopColor: '#8B5CF6',
    },
    orderSourceBadge: {
      position: 'absolute',
      top: 0,
      right: 0,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderBottomLeftRadius: 8,
      gap: 4,
    },
    onlineBadge: {
      backgroundColor: '#8B5CF6',
    },
    offlineBadge: {
      backgroundColor: '#059669',
    },
    orderSourceText: {
      fontSize: 10,
      fontWeight: '700',
      color: '#fff',
      letterSpacing: 0.5,
    },
    orderSourceDivider: {
      fontSize: 10,
      color: '#fff',
      opacity: 0.8,
    },
    orderSourcePlatform: {
      fontSize: 10,
      fontWeight: '600',
      color: '#fff',
      textTransform: 'capitalize',
    },
    filterButtonOnline: {
      backgroundColor: '#8B5CF6',
    },
    filterButtonOffline: {
      backgroundColor: '#059669',
    },
    filterBadgeOnline: {
      backgroundColor: '#8B5CF6',
    },
    filterBadgeOffline: {
      backgroundColor: '#059669',
    },

    // ... rest of the existing styles (keep all of them) ...
    
    // Filters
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

    // Keep all other existing styles as is...
    // (Kitchen Stats, Loading, Scroll, Results, Grid, Order Card, etc.)
    
    // Kitchen Stats
    kitchenActiveOrders: {
      backgroundColor: '#2a2a2a',
      borderRadius: borderRadius.md,
      padding: spacing.md,
      marginBottom: spacing.md,
    },
    kitchenStatRow: {
      flexDirection: 'row',
      justifyContent: 'space-around',
    },
    kitchenStat: {
      alignItems: 'center',
    },
    kitchenStatCount: {
      fontSize: 24,
      fontWeight: '700',
      color: '#fff',
    },
    kitchenStatLabel: {
      fontSize: 12,
      color: '#999',
      marginTop: 4,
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
      padding: isMobile ? spacing.md : spacing.lg,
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

    // Grid layout
    gridRow: {
      flexDirection: 'row',
      marginBottom: gridGap,
      gap: gridGap,
    },
    gridItem: {
      flex: 1,
    },

    // Order Card
    orderCard: {
      backgroundColor: colors.white,
      borderRadius: borderRadius.lg,
      padding: cardPadding,
      marginBottom: numColumns === 1 ? spacing.md : 0,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 8,
      elevation: 2,
    },
    orderCardPending: {
      borderLeftWidth: 4,
      borderLeftColor: '#F59E0B',
    },
    orderCardKitchenHighlight: {
      backgroundColor: '#2a2a2a',
      borderWidth: 2,
      borderColor: '#059669',
    },

    // Kitchen Timer
    kitchenTimerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: spacing.sm,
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
    preparingIndicator: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: '#8B5CF6' + '20',
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
      borderRadius: borderRadius.round,
    },
    preparingText: {
      fontSize: 11,
      fontWeight: '600',
      color: '#8B5CF6',
    },

    // Card Header
    cardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: spacing.sm,
      marginTop: 20, // Add space for the source badge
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
    orderAmount: {
      fontSize: isMobile ? 18 : 20,
      fontWeight: '700',
      color: colors.black,
    },

    // Rest of the existing styles...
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

    // Items Summary (collapsed)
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
    expandedItemsHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: spacing.sm,
      paddingBottom: spacing.xs,
      borderBottomWidth: 1,
      borderBottomColor: '#e0e0e0',
    },
    expandedItemsTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.black,
    },
    itemStatusLegend: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    legendItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
    },
    legendDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    legendText: {
      fontSize: 9,
      color: colors.blackLight,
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

    // Payment Row
    paymentRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: spacing.sm,
      gap: spacing.sm,
    },
    paymentBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
      borderRadius: borderRadius.sm,
      gap: 4,
    },
    paymentPaid: {
      backgroundColor: '#10B98115',
    },
    paymentPending: {
      backgroundColor: '#F59E0B15',
    },
    paymentText: {
      fontSize: 12,
      fontWeight: '600',
    },
    paymentMethod: {
      fontSize: 12,
      color: colors.blackLight,
      textTransform: 'capitalize',
    },

    // Action Container
    actionContainer: {
      marginTop: spacing.sm,
      paddingTop: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: '#f0f0f0',
    },
    pendingActions: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    actionButton: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: spacing.sm,
      borderRadius: borderRadius.md,
      gap: spacing.xs,
    },
    acceptButton: {
      backgroundColor: '#3B82F6',
    },
    acceptButtonText: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.white,
    },
    rejectButton: {
      backgroundColor: '#FEE2E2',
      borderWidth: 1,
      borderColor: '#FECACA',
    },
    rejectButtonText: {
      fontSize: 14,
      fontWeight: '600',
      color: '#EF4444',
    },

    // Ready Banner
    readyBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#D1FAE5',
      paddingVertical: spacing.sm,
      borderRadius: borderRadius.sm,
      marginTop: spacing.sm,
      gap: spacing.xs,
    },
    readyText: {
      fontSize: 13,
      fontWeight: '600',
      color: '#10B981',
    },

    // Cancelled Banner
    cancelledBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#FEE2E2',
      paddingVertical: spacing.sm,
      borderRadius: borderRadius.sm,
      marginTop: spacing.sm,
      gap: spacing.xs,
    },
    cancelledText: {
      fontSize: 13,
      fontWeight: '600',
      color: '#EF4444',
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
    refreshEmptyButton: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      borderRadius: borderRadius.round,
      backgroundColor: colors.blue + '15',
      gap: spacing.xs,
    },
    refreshEmptyText: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.blue,
    },
  });
};