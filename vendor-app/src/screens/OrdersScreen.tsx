/**
 * Orders Screen
 * View and manage all orders
 * 
 * FEATURES:
 * - Accept/Reject only for TAKEAWAY/DELIVERY orders (not dine-in)
 * - Per-item status controls (Accept, Reject, Preparing, Ready)
 * - Expandable order cards to show item details
 * - Dine-in orders show per-item controls only (no order-level accept/reject)
 * 
 * RESPONSIVE DESIGN:
 * - Mobile: Single column, compact cards
 * - Tablet: 2-column grid layout
 * - Desktop: 3-column grid layout with larger cards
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

type FilterType = 'all' | 'live' | 'today' | 'completed';
type ItemStatus = 'pending' | 'accepted' | 'preparing' | 'ready' | 'served' | 'cancelled';

interface FilterOption {
  key: FilterType;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}

const FILTER_OPTIONS: FilterOption[] = [
  { key: 'all', label: 'All', icon: 'list' },
  { key: 'live', label: 'Live', icon: 'pulse' },
  { key: 'today', label: 'Today', icon: 'today' },
  { key: 'completed', label: 'Done', icon: 'checkmark-done' },
];

const ITEM_STATUS_CONFIG: Record<ItemStatus, { color: string; bgColor: string; label: string; icon: keyof typeof Ionicons.glyphMap }> = {
  pending: { color: '#F59E0B', bgColor: '#FEF3C7', label: 'Pending', icon: 'time' },
  accepted: { color: '#3B82F6', bgColor: '#DBEAFE', label: 'Accepted', icon: 'checkmark' },
  preparing: { color: '#8B5CF6', bgColor: '#EDE9FE', label: 'Preparing', icon: 'flame' },
  ready: { color: '#10B981', bgColor: '#D1FAE5', label: 'Ready', icon: 'checkmark-done' },
  served: { color: '#6B7280', bgColor: '#F3F4F6', label: 'Served', icon: 'restaurant' },
  cancelled: { color: '#EF4444', bgColor: '#FEE2E2', label: 'Cancelled', icon: 'close-circle' },
};

// Helper to calculate order total excluding cancelled items
const calculateOrderTotal = (order: Order): number => {
  if (!order.items || order.items.length === 0) {
    return order.total_amount || 0;
  }
  
  // Calculate subtotal from non-cancelled items
  const subtotal = order.items
    .filter((item: any) => item.status !== 'cancelled')
    .reduce((sum: number, item: any) => sum + (item.total_price || 0), 0);
  
  // Add 18% tax
  return subtotal * 1.18;
};

// ============================================
// TOAST COMPONENT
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
// CONFIRMATION MODAL COMPONENT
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
  const numColumns = isMobile ? 1 : isTablet ? 2 : 3;
  
  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState<FilterType>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [updatingItemId, setUpdatingItemId] = useState<string | null>(null);
  const [expandedOrders, setExpandedOrders] = useState<Set<string>>(new Set());
  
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
    () => createStyles(screenWidth, isMobile, isTablet, isDesktop, numColumns),
    [screenWidth, isMobile, isTablet, isDesktop, numColumns]
  );

  useFocusEffect(
    useCallback(() => {
      loadOrders();
    }, [])
  );

  const loadOrders = useCallback(async () => {
    try {
      if (!refreshing) setLoading(true);
      
      const restaurantRes = await restaurantAPI.getMyRestaurants();
      if (restaurantRes.data && restaurantRes.data.length > 0) {
        const rest = restaurantRes.data[0];
        setRestaurantId(rest.id);
        const ordersRes = await orderAPI.getRestaurantOrders(rest.id);
        let allOrders = ordersRes.data || [];
        
        // Log first order's items to verify status is coming from backend
        if (allOrders.length > 0 && allOrders[0].items?.length > 0) {
          console.log('Sample item from backend:', {
            item_name: allOrders[0].items[0].item_name,
            status: allOrders[0].items[0].status,
            id: allOrders[0].items[0].id,
          });
        }
        
        // Process orders and ensure item IDs and statuses are correct
        allOrders = allOrders.map((order: Order) => ({
          ...order,
          items: (order.items || []).map((item: any, idx: number) => {
            // Ensure item ID is a string and exists
            const itemId = item.id ? String(item.id) : `${order.id}-item-${idx}`;
            // Use status from backend, default to pending only if not present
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
        if (filter === 'live') {
          allOrders = allOrders.filter((o: Order) =>
            ['pending', 'accepted', 'preparing', 'ready'].includes(o.status)
          );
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
        
        console.log('Loaded orders:', allOrders.length);
        setOrders(allOrders);
      }
    } catch (error) {
      console.error('Orders load error:', error);
      showToast('Failed to load orders', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filter, refreshing, showToast]);

  // Reload when filter changes
  useEffect(() => {
    loadOrders();
  }, [filter]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadOrders();
  }, [loadOrders]);

  const toggleOrderExpanded = useCallback((orderId: string) => {
    setExpandedOrders(prev => {
      const newSet = new Set(prev);
      if (newSet.has(orderId)) {
        newSet.delete(orderId);
      } else {
        newSet.add(orderId);
      }
      return newSet;
    });
  }, []);

  const getStatusColor = useCallback((status: string) => {
    switch (status) {
      case 'pending':
        return '#F59E0B';
      case 'accepted':
        return '#3B82F6';
      case 'preparing':
        return '#8B5CF6';
      case 'ready':
        return '#10B981';
      case 'completed':
        return '#6B7280';
      case 'cancelled':
        return '#EF4444';
      default:
        return colors.blackLight;
    }
  }, []);

  const getStatusIcon = useCallback((status: string): keyof typeof Ionicons.glyphMap => {
    switch (status) {
      case 'pending':
        return 'time';
      case 'accepted':
        return 'checkmark';
      case 'preparing':
        return 'flame';
      case 'ready':
        return 'checkmark-done';
      case 'completed':
        return 'checkbox';
      case 'cancelled':
        return 'close-circle';
      default:
        return 'help-circle';
    }
  }, []);

  const getOrderTypeIcon = useCallback((orderType: string): keyof typeof Ionicons.glyphMap => {
    switch (orderType) {
      case 'dine_in':
        return 'restaurant';
      case 'takeaway':
        return 'bag-handle';
      case 'delivery':
        return 'bicycle';
      default:
        return 'receipt';
    }
  }, []);

  // Update individual item status
  const updateItemStatus = useCallback(async (orderId: string, itemId: string, newStatus: ItemStatus) => {
    console.log('Updating item status:', { orderId, itemId, newStatus });
    
    try {
      setUpdatingItemId(itemId);
      
      // If cancelling, show confirmation first
      if (newStatus === 'cancelled') {
        return new Promise<void>((resolve) => {
          showConfirmModal(
            'Cancel Item',
            'Are you sure you want to cancel this item? This action cannot be undone.',
            async () => {
              setConfirmModal(prev => ({ ...prev, isLoading: true }));
              try {
                console.log('Calling API to cancel item:', { orderId, itemId });
                const response = await orderAPI.updateItemStatus(orderId, itemId, newStatus);
                console.log('Cancel item response:', response);
                if (response.success) {
                  hideConfirmModal();
                  await loadOrders();
                  showToast('Item cancelled', 'success');
                }
              } catch (error: any) {
                console.error('Cancel item error:', error);
                console.error('Error response:', error.response?.data);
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
          // If user cancels the modal, reset updating state
          setUpdatingItemId(null);
        });
      }
      
      // For non-cancel status updates, proceed directly
      console.log('Calling API to update item status:', { orderId, itemId, newStatus });
      const response = await orderAPI.updateItemStatus(orderId, itemId, newStatus);
      console.log('Update item response:', response);
      
      if (response.success) {
        // Reload orders from backend to ensure we have the correct state
        await loadOrders();
        showToast(`Item marked as ${newStatus}`, 'success');
      }
      
    } catch (error: any) {
      console.error('Update item status error:', error);
      console.error('Error response:', error.response?.data);
      showToast(error.response?.data?.detail || 'Failed to update item status', 'error');
      // Reload to get correct state from backend
      await loadOrders();
    } finally {
      setUpdatingItemId(null);
    }
  }, [showToast, loadOrders, showConfirmModal, hideConfirmModal]);

  // Update entire order status
  const updateOrderStatus = async (orderId: string, newStatus: string, order?: Order) => {
    try {
      setUpdatingOrderId(orderId);
      await orderAPI.updateOrderStatus(orderId, newStatus);
      
      // If order is marked as completed and it's a dine-in order with table number
      if (newStatus === 'completed' && order?.order_type === 'dine_in' && order?.table_number) {
        try {
          const tablesRes = await tableAPI.getTables(restaurantId || '', {});
          const tables = tablesRes.data || [];
          const table = tables.find((t: any) => {
            const tableNum = t.number?.replace(/[^0-9]/g, '');
            return tableNum === order.table_number?.replace(/[^0-9]/g, '');
          });

          if (table) {
            const sessionsRes = await tableAPI.getActiveSessions(restaurantId || '');
            const sessions = sessionsRes.data || [];
            const session = sessions.find((s: any) => s.table_id === table.id);

            if (session) {
              await tableAPI.completeSession(session.id, {
                total_amount: order.total_amount,
                payment_status: 'paid',
              });
            }

            await tableAPI.updateTableStatus(table.id, { status: 'cleaning' });
            
            setTimeout(async () => {
              try {
                await tableAPI.updateTableStatus(table.id, { status: 'available' });
              } catch (error) {
                console.error('Error updating table to available:', error);
              }
            }, 2000);
          }
        } catch (error) {
          console.error('Error updating table status:', error);
        }
      }

      loadOrders();
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to update order');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  // Accept all items in order (for takeaway)
  const acceptAllItems = useCallback(async (orderId: string) => {
    try {
      setUpdatingOrderId(orderId);
      
      // Call backend bulk update API
      const response = await orderAPI.bulkUpdateItemsStatus(orderId, 'accepted');
      
      // Reload orders from backend to ensure we have the correct state
      await loadOrders();
      showToast('Order accepted successfully!', 'success');
    } catch (error: any) {
      console.error('Accept all items error:', error);
      showToast(error.response?.data?.detail || 'Failed to accept order', 'error');
      // Reload to get correct state
      await loadOrders();
    } finally {
      setUpdatingOrderId(null);
    }
  }, [showToast, loadOrders]);

  // Reject all items in order (for takeaway)
  const rejectAllItems = useCallback((orderId: string, order: Order) => {
    showConfirmModal(
      'Reject Order',
      `Are you sure you want to reject order #${order.order_number}? This action cannot be undone.`,
      async () => {
        setConfirmModal(prev => ({ ...prev, isLoading: true }));
        try {
          await orderAPI.bulkUpdateItemsStatus(orderId, 'cancelled');
          hideConfirmModal();
          // Reload orders from backend to ensure we have the correct state
          await loadOrders();
          showToast('Order rejected successfully', 'success');
        } catch (error: any) {
          console.error('Reject order error:', error);
          hideConfirmModal();
          showToast(error.response?.data?.detail || 'Failed to reject order', 'error');
          // Reload to get correct state
          await loadOrders();
        }
      },
      'Reject Order',
      '#EF4444'
    );
  }, [showConfirmModal, hideConfirmModal, showToast, loadOrders]);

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

  // Render single item row with status controls
  const renderItemRow = (item: any, orderId: string, orderType: string) => {
    const status = (item.status || 'pending') as ItemStatus;
    const statusConfig = ITEM_STATUS_CONFIG[status];
    const isUpdating = updatingItemId === item.id;
    const isDineIn = orderType === 'dine_in';
    const isCancelled = status === 'cancelled';

    return (
      <View key={item.id} style={[styles.itemRow, isCancelled && styles.itemRowCancelled]}>
        {/* Item Info */}
        <View style={styles.itemInfo}>
          <View style={styles.itemNameRow}>
            <Text style={[styles.itemQuantity, isCancelled && styles.itemTextCancelled]}>{item.quantity}x</Text>
            <Text style={[styles.itemName, isCancelled && styles.itemTextCancelled]} numberOfLines={1}>{item.item_name}</Text>
          </View>
          <Text style={[styles.itemPrice, isCancelled && styles.itemTextCancelled]}>
            {isCancelled ? '—' : `₹${(item.total_price || (item.unit_price || 0) * (item.quantity || 1)).toFixed(0)}`}
          </Text>
        </View>

        {/* Item Status Badge */}
        <View style={[styles.itemStatusBadge, { backgroundColor: statusConfig.bgColor }]}>
          <Ionicons name={statusConfig.icon} size={12} color={statusConfig.color} />
          <Text style={[styles.itemStatusText, { color: statusConfig.color }]}>{statusConfig.label}</Text>
        </View>

        {/* Item Action Buttons */}
        {status !== 'cancelled' && status !== 'served' && (
          <View style={styles.itemActions}>
            {/* For pending items - Accept/Reject */}
            {status === 'pending' && (
              <>
                <TouchableOpacity
                  style={[styles.itemActionBtn, styles.itemRejectBtn]}
                  onPress={() => updateItemStatus(orderId, item.id, 'cancelled')}
                  disabled={isUpdating}
                >
                  <Ionicons name="close" size={14} color="#EF4444" />
                </TouchableOpacity>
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

            {/* For accepted items - Start Preparing */}
            {status === 'accepted' && (
              <TouchableOpacity
                style={[styles.itemActionBtn, styles.itemPreparingBtn]}
                onPress={() => updateItemStatus(orderId, item.id, 'preparing')}
                disabled={isUpdating}
              >
                {isUpdating ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Ionicons name="flame" size={14} color="#fff" />
                )}
              </TouchableOpacity>
            )}

            {/* For preparing items - Mark Ready */}
            {status === 'preparing' && (
              <TouchableOpacity
                style={[styles.itemActionBtn, styles.itemReadyBtn]}
                onPress={() => updateItemStatus(orderId, item.id, 'ready')}
                disabled={isUpdating}
              >
                {isUpdating ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Ionicons name="checkmark-done" size={14} color="#fff" />
                )}
              </TouchableOpacity>
            )}

            {/* For ready items - Mark Served (dine-in only) */}
            {status === 'ready' && isDineIn && (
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

        {/* Cancelled indicator */}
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
    const isUpdating = updatingOrderId === order.id;
    const isExpanded = expandedOrders.has(order.id);
    
    // Determine order type
    const isTakeaway = order.order_type === 'takeaway' || order.order_type === 'delivery';
    const isDineIn = order.order_type === 'dine_in';
    
    // Calculate item counts by status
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

    return (
      <View
        key={order.id}
        style={[
          styles.orderCard,
          order.status === 'pending' && styles.orderCardPending,
        ]}
      >
        {/* Card Header - Clickable to expand */}
        <TouchableOpacity 
          style={styles.cardHeader}
          onPress={() => toggleOrderExpanded(order.id)}
          activeOpacity={0.7}
        >
          <View style={styles.orderNumberContainer}>
            <View style={styles.orderNumberRow}>
              <Text style={styles.orderNumber}>#{order.order_number}</Text>
              <Ionicons 
                name={isExpanded ? 'chevron-up' : 'chevron-down'} 
                size={18} 
                color={colors.blackLight} 
              />
            </View>
            <View style={styles.orderMeta}>
              <Text style={styles.orderTime}>{formatTime(order.created_at)}</Text>
              <Text style={styles.orderDate}>{formatDate(order.created_at)}</Text>
            </View>
          </View>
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
              <View style={styles.tableBadge}>
                <Ionicons name="grid" size={12} color={colors.black} />
                <Text style={styles.tableText}>Table {order.table_number}</Text>
              </View>
            )}
          </View>
          <Text style={styles.orderAmount}>₹{calculateOrderTotal(order).toFixed(2)}</Text>
        </View>

        {/* Customer Info */}
        {order.customer_name && (
          <View style={styles.customerRow}>
            <Ionicons name="person" size={14} color={colors.blackLight} />
            <Text style={styles.customerName}>{order.customer_name}</Text>
            {order.customer_phone && (
              <Text style={styles.customerPhone}>{order.customer_phone}</Text>
            )}
          </View>
        )}

        {/* Items Summary (collapsed view) */}
        {!isExpanded && (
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

        {/* Expanded Items List with Per-Item Controls */}
        {isExpanded && (
          <View style={styles.expandedItemsContainer}>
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
            {order.items?.map((item: any) => renderItemRow(item, order.id, order.order_type))}
          </View>
        )}

        {/* Payment Status */}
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

        {/* TAKEAWAY/DELIVERY ONLY: Order-level Accept/Reject buttons */}
        {isTakeaway && order.status === 'pending' && (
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

        {/* Ready for Payment Indicator */}
        {order.status === 'ready' && (
          <View style={styles.readyBanner}>
            <Ionicons name="checkmark-done-circle" size={16} color="#10B981" />
            <Text style={styles.readyText}>
              {isDineIn ? 'Ready to Serve - Proceed to Payment' : 'Ready for Pickup'}
            </Text>
          </View>
        )}

        {/* Cancelled/Completed Indicator */}
        {order.status === 'cancelled' && (
          <View style={styles.cancelledBanner}>
            <Ionicons name="close-circle" size={16} color="#EF4444" />
            <Text style={styles.cancelledText}>Order Cancelled</Text>
          </View>
        )}

        {/* View Details Button */}
        <TouchableOpacity
          style={styles.viewDetailsBtn}
          onPress={() => navigation.navigate('OrderDetail', { orderId: order.id })}
        >
          <Text style={styles.viewDetailsText}>View Full Details</Text>
          <Ionicons name="arrow-forward" size={14} color={colors.blue} />
        </TouchableOpacity>
      </View>
    );
  }, [styles, updatingOrderId, updatingItemId, expandedOrders, navigation, formatTime, formatDate, getStatusColor, getStatusIcon, getOrderTypeIcon, acceptAllItems, rejectAllItems, updateItemStatus, toggleOrderExpanded]);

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
    const counts = { all: orders.length, live: 0, today: 0, completed: 0 };
    const today = new Date().toISOString().split('T')[0];
    
    orders.forEach(order => {
      if (['pending', 'accepted', 'preparing', 'ready'].includes(order.status)) {
        counts.live++;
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
    <SafeAreaView style={styles.container} edges={['top']}>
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
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Orders</Text>
        <TouchableOpacity 
          style={styles.refreshButton}
          onPress={onRefresh}
          disabled={refreshing}
        >
          <Ionicons 
            name="refresh" 
            size={22} 
            color={refreshing ? colors.blackLight : colors.black} 
          />
        </TouchableOpacity>
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterContainer}>
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          {FILTER_OPTIONS.map((f) => {
            const count = orderCounts[f.key];
            const isActive = filter === f.key;
            
            return (
              <TouchableOpacity
                key={f.key}
                style={[
                  styles.filterButton,
                  isActive && styles.filterButtonActive,
                ]}
                onPress={() => setFilter(f.key)}
              >
                <Ionicons 
                  name={f.icon} 
                  size={16} 
                  color={isActive ? colors.white : colors.blackLight} 
                />
                <Text style={[styles.filterText, isActive && styles.filterTextActive]}>
                  {f.label}
                </Text>
                {f.key === 'live' && count > 0 && (
                  <View style={[styles.filterBadge, isActive && styles.filterBadgeActive]}>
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
      {loading && !refreshing ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.blue} />
          <Text style={styles.loadingText}>Loading orders...</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl 
              refreshing={refreshing} 
              onRefresh={onRefresh}
              colors={[colors.blue]}
              tintColor={colors.blue}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          {orders.length === 0 ? (
            <View style={styles.emptyState}>
              <View style={styles.emptyIconContainer}>
                <Ionicons name="receipt-outline" size={64} color={colors.blackLight} />
              </View>
              <Text style={styles.emptyStateTitle}>No orders found</Text>
              <Text style={styles.emptyStateText}>
                {filter === 'live' 
                  ? 'No active orders at the moment'
                  : filter === 'today'
                  ? 'No orders placed today yet'
                  : filter === 'completed'
                  ? 'No completed orders'
                  : 'Orders will appear here'}
              </Text>
              <TouchableOpacity style={styles.refreshEmptyButton} onPress={onRefresh}>
                <Ionicons name="refresh" size={18} color={colors.blue} />
                <Text style={styles.refreshEmptyText}>Refresh</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              {/* Results count */}
              <Text style={styles.resultsCount}>
                {orders.length} order{orders.length !== 1 ? 's' : ''}
                {filter !== 'all' && ` (${filter})`}
              </Text>
              
              {/* Grid/List of orders */}
              {numColumns === 1 ? (
                // Single column (mobile)
                orders.map((order, index) => renderOrderCard(order, index))
              ) : (
                // Multi-column grid (tablet/desktop)
                orderRows.map((row, rowIndex) => (
                  <View key={rowIndex} style={styles.gridRow}>
                    {row.map((order, colIndex) => (
                      <View key={order.id} style={styles.gridItem}>
                        {renderOrderCard(order, rowIndex * numColumns + colIndex)}
                      </View>
                    ))}
                    {/* Fill empty cells to maintain grid alignment */}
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

// Create responsive styles
const createStyles = (
  screenWidth: number,
  isMobile: boolean,
  isTablet: boolean,
  isDesktop: boolean,
  numColumns: number
) => {
  const cardPadding = isMobile ? spacing.md : spacing.lg;
  const gridGap = isMobile ? spacing.md : spacing.lg;

  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: '#f5f5f5',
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
    headerTitle: {
      fontSize: isMobile ? 24 : 28,
      fontWeight: '700',
      color: colors.black,
    },
    refreshButton: {
      padding: spacing.sm,
      borderRadius: borderRadius.round,
    },

    // Filters
    filterContainer: {
      backgroundColor: colors.white,
      borderBottomWidth: 1,
      borderBottomColor: '#e0e0e0',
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
      padding: isMobile ? spacing.md : spacing.lg,
      paddingBottom: spacing.xxl + 60,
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

    // Card Header
    cardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: spacing.sm,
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
    tableText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.black,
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
      color: colors.blue,
    },
    itemName: {
      fontSize: 13,
      fontWeight: '500',
      color: colors.black,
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
    nextActionButton: {
      paddingVertical: spacing.md,
    },
    nextActionButtonText: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.white,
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
    emptyStateTitle: {
      fontSize: 20,
      fontWeight: '700',
      color: colors.black,
      marginBottom: spacing.xs,
    },
    emptyStateText: {
      fontSize: 14,
      color: colors.blackLight,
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