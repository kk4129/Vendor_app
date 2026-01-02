/**
 * Orders Screen
 * Displays user's order history sorted by date (newest first)
 * Shows order status with color-coded badges
 * 
 * API Endpoint: GET /api/v1/orders/my-orders
 * Requires: JWT Authentication
 */

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius, shadows } from '../../styles/theme';
import api from '../../services/api';

// ============================================
// TYPES - Matches backend OrderResponse schema
// ============================================

interface OrderItem {
  id: string;
  menu_item_id: string | null;
  item_name: string;
  quantity: number;
  unit_price: string;
  total_price: string;
  variant: string | null;
  customizations: string[] | null;
}

interface Order {
  id: string;
  restaurant_id: string;
  customer_id: string | null;
  customer_record_id: string | null;
  order_number: string;
  order_type: 'dine_in' | 'takeaway' | 'delivery';
  order_source: 'pos' | 'website' | 'app';
  customer_name: string | null;
  customer_phone: string | null;
  delivery_address: string | null;
  table_id: string | null;
  table_number: string | null;
  status: OrderStatus;
  subtotal: string;
  discount_amount: string;
  delivery_charges: string;
  tax_amount: string;
  total_amount: string;
  payment_method: string | null;
  payment_status: 'pending' | 'paid' | 'refunded';
  special_instructions: string | null;
  items: OrderItem[];
  created_at: string;
  accepted_at: string | null;
  completed_at: string | null;
}

type OrderStatus = 
  | 'pending' 
  | 'accepted' 
  | 'preparing' 
  | 'ready' 
  | 'completed' 
  | 'cancelled';

// ============================================
// STATUS CONFIGURATION
// ============================================

const ORDER_STATUS_CONFIG: Record<OrderStatus, {
  label: string;
  color: string;
  bgColor: string;
  icon: keyof typeof Ionicons.glyphMap;
}> = {
  pending: {
    label: 'Pending',
    color: '#F59E0B',
    bgColor: '#FEF3C7',
    icon: 'time-outline',
  },
  accepted: {
    label: 'Accepted',
    color: '#3B82F6',
    bgColor: '#DBEAFE',
    icon: 'checkmark-circle-outline',
  },
  preparing: {
    label: 'Preparing',
    color: '#8B5CF6',
    bgColor: '#EDE9FE',
    icon: 'restaurant-outline',
  },
  ready: {
    label: 'Ready',
    color: '#10B981',
    bgColor: '#D1FAE5',
    icon: 'checkmark-done-outline',
  },
  completed: {
    label: 'Completed',
    color: '#059669',
    bgColor: '#ECFDF5',
    icon: 'checkmark-done-circle-outline',
  },
  cancelled: {
    label: 'Cancelled',
    color: '#EF4444',
    bgColor: '#FEE2E2',
    icon: 'close-circle-outline',
  },
};

const ORDER_TYPE_LABELS: Record<string, { label: string; icon: keyof typeof Ionicons.glyphMap }> = {
  dine_in: { label: 'Dine In', icon: 'restaurant' },
  takeaway: { label: 'Takeaway', icon: 'bag-handle' },
  delivery: { label: 'Delivery', icon: 'bicycle' },
};

// ============================================
// ORDER CARD COMPONENT
// ============================================

interface OrderCardProps {
  order: Order;
  onPress: () => void;
}

function OrderCard({ order, onPress }: OrderCardProps) {
  const statusConfig = ORDER_STATUS_CONFIG[order.status];
  const typeConfig = ORDER_TYPE_LABELS[order.order_type] || { label: order.order_type, icon: 'receipt' };
  
  // Format date
  const orderDate = new Date(order.created_at);
  const formattedDate = orderDate.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const formattedTime = orderDate.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  
  // Calculate items count
  const itemsCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
  
  return (
    <TouchableOpacity
      style={styles.orderCard}
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={`Order ${order.order_number}, ${statusConfig.label}, ${order.total_amount} rupees`}
    >
      {/* Header Row */}
      <View style={styles.cardHeader}>
        <View style={styles.orderNumberContainer}>
          <Text style={styles.orderNumber}>{order.order_number}</Text>
          <View style={[styles.orderTypeBadge]}>
            <Ionicons name={typeConfig.icon} size={12} color={colors.textSecondary} />
            <Text style={styles.orderTypeText}>{typeConfig.label}</Text>
          </View>
        </View>
        
        {/* Status Badge */}
        <View style={[styles.statusBadge, { backgroundColor: statusConfig.bgColor }]}>
          <Ionicons name={statusConfig.icon} size={14} color={statusConfig.color} />
          <Text style={[styles.statusText, { color: statusConfig.color }]}>
            {statusConfig.label}
          </Text>
        </View>
      </View>
      
      {/* Date & Time */}
      <View style={styles.dateTimeRow}>
        <Ionicons name="calendar-outline" size={14} color={colors.gray400} />
        <Text style={styles.dateTimeText}>{formattedDate}</Text>
        <View style={styles.dateDivider} />
        <Ionicons name="time-outline" size={14} color={colors.gray400} />
        <Text style={styles.dateTimeText}>{formattedTime}</Text>
      </View>
      
      {/* Items Preview */}
      <View style={styles.itemsPreview}>
        <Text style={styles.itemsText} numberOfLines={2}>
          {order.items.slice(0, 3).map(item => 
            `${item.quantity}x ${item.item_name}${item.variant ? ` (${item.variant})` : ''}`
          ).join(', ')}
          {order.items.length > 3 && ` +${order.items.length - 3} more`}
        </Text>
      </View>
      
      {/* Footer */}
      <View style={styles.cardFooter}>
        <View style={styles.footerLeft}>
          <Text style={styles.itemsCountText}>{itemsCount} item{itemsCount !== 1 ? 's' : ''}</Text>
          {order.table_number && (
            <View style={styles.tableTag}>
              <Ionicons name="grid-outline" size={12} color={colors.primary} />
              <Text style={styles.tableText}>Table {order.table_number}</Text>
            </View>
          )}
        </View>
        
        <View style={styles.footerRight}>
          <Text style={styles.totalAmount}>₹{parseFloat(order.total_amount).toFixed(2)}</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.gray400} />
        </View>
      </View>
    </TouchableOpacity>
  );
}

// ============================================
// EMPTY STATE COMPONENT
// ============================================

function EmptyState() {
  return (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIconContainer}>
        <Ionicons name="receipt-outline" size={48} color={colors.gray300} />
      </View>
      <Text style={styles.emptyTitle}>No Orders Yet</Text>
      <Text style={styles.emptySubtitle}>
        Your order history will appear here once you place an order.
      </Text>
    </View>
  );
}

// ============================================
// MAIN SCREEN COMPONENT
// ============================================

export default function OrdersScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<any>>();
  
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Fetch orders on mount and when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      fetchOrders();
    }, [])
  );
  
  const fetchOrders = async () => {
    try {
      setError(null);
      const data = await api.getMyOrders();
      
      // Orders are already sorted by created_at desc from backend
      setOrders(data);
    } catch (err: any) {
      console.error('Failed to fetch orders:', err);
      setError(err.message || 'Failed to load orders');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };
  
  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchOrders();
  };
  
  const handleOrderPress = (order: Order) => {
    // Navigate to order detail screen
    navigation.navigate('OrderDetail', { orderId: order.id });
  };
  
  const renderOrderCard = ({ item }: { item: Order }) => (
    <OrderCard order={item} onPress={() => handleOrderPress(item)} />
  );
  
  const renderSectionHeader = (date: string) => (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionHeaderText}>{date}</Text>
    </View>
  );
  
  // Group orders by date for section headers
  const groupedOrders = orders.reduce<{ date: string; data: Order[] }[]>((acc, order) => {
    const orderDate = new Date(order.created_at);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    
    let dateLabel: string;
    if (orderDate.toDateString() === today.toDateString()) {
      dateLabel = 'Today';
    } else if (orderDate.toDateString() === yesterday.toDateString()) {
      dateLabel = 'Yesterday';
    } else {
      dateLabel = orderDate.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    }
    
    const existingGroup = acc.find(group => group.date === dateLabel);
    if (existingGroup) {
      existingGroup.data.push(order);
    } else {
      acc.push({ date: dateLabel, data: [order] });
    }
    
    return acc;
  }, []);
  
  // Loading state
  if (isLoading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>My Orders</Text>
          <View style={styles.headerRight} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading orders...</Text>
        </View>
      </SafeAreaView>
    );
  }
  
  // Error state
  if (error) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>My Orders</Text>
          <View style={styles.headerRight} />
        </View>
        <View style={styles.errorContainer}>
          <Ionicons name="cloud-offline-outline" size={48} color={colors.gray400} />
          <Text style={styles.errorTitle}>Couldn't load orders</Text>
          <Text style={styles.errorMessage}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={fetchOrders}>
            <Ionicons name="refresh" size={18} color={colors.white} />
            <Text style={styles.retryButtonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }
  
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Orders</Text>
        <View style={styles.headerRight}>
          {orders.length > 0 && (
            <Text style={styles.orderCount}>{orders.length}</Text>
          )}
        </View>
      </View>
      
      {/* Orders List */}
      {orders.length === 0 ? (
        <EmptyState />
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => item.id}
          renderItem={renderOrderCard}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
          ItemSeparatorComponent={() => <View style={styles.separator} />}
        />
      )}
    </SafeAreaView>
  );
}

// ============================================
// STYLES
// ============================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.gray50,
  },
  
  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.white,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  headerRight: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  orderCount: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
    backgroundColor: colors.primaryLight + '20',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.full,
    overflow: 'hidden',
  },
  
  // Loading
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.md,
  },
  loadingText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  
  // Error
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
    marginTop: spacing.md,
  },
  errorMessage: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.lg,
    marginTop: spacing.md,
  },
  retryButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.white,
  },
  
  // Empty State
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
  },
  emptyIconContainer: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.gray100,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  emptySubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  
  // List
  listContent: {
    padding: spacing.md,
    paddingBottom: 100,
  },
  separator: {
    height: spacing.sm,
  },
  
  // Section Header
  sectionHeader: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  sectionHeaderText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  
  // Order Card
  orderCard: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    padding: spacing.md,
    ...shadows.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  orderNumberContainer: {
    flex: 1,
  },
  orderNumber: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  orderTypeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  orderTypeText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  
  // Date Time
  dateTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
    gap: 4,
  },
  dateTimeText: {
    fontSize: 12,
    color: colors.gray400,
  },
  dateDivider: {
    width: 1,
    height: 12,
    backgroundColor: colors.gray200,
    marginHorizontal: spacing.xs,
  },
  
  // Items Preview
  itemsPreview: {
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.gray100,
    borderBottomWidth: 1,
    borderBottomColor: colors.gray100,
    marginBottom: spacing.sm,
  },
  itemsText: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  
  // Footer
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  footerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  itemsCountText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  tableTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primaryLight + '15',
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  tableText: {
    fontSize: 11,
    fontWeight: '500',
    color: colors.primary,
  },
  footerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  totalAmount: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
});