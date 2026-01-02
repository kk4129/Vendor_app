/**
 * Order Detail Screen
 * Displays comprehensive order information
 * 
 * API Endpoint: GET /api/v1/orders/{order_id}
 * Public endpoint - no auth required
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius, shadows } from '../../styles/theme';
import api from '../../services/api';

// ============================================
// TYPES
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

type RouteParams = {
  OrderDetail: {
    orderId: string;
  };
};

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

const ORDER_TYPE_CONFIG: Record<string, { 
  label: string; 
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
}> = {
  dine_in: { label: 'Dine In', icon: 'restaurant', color: '#8B5CF6' },
  takeaway: { label: 'Takeaway', icon: 'bag-handle', color: '#F59E0B' },
  delivery: { label: 'Delivery', icon: 'bicycle', color: '#3B82F6' },
};

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash: 'Cash',
  upi: 'UPI',
  card: 'Card',
  online: 'Online Payment',
};

const PAYMENT_STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  pending: { label: 'Pending', color: '#F59E0B' },
  paid: { label: 'Paid', color: '#059669' },
  refunded: { label: 'Refunded', color: '#EF4444' },
};

// ============================================
// HELPER FUNCTIONS
// ============================================

function formatDateTime(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatTime(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function formatCurrency(amount: string | number): string {
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  return `₹${num.toFixed(2)}`;
}

// ============================================
// SECTION COMPONENTS
// ============================================

interface SectionProps {
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  children: React.ReactNode;
}

function Section({ title, icon, children }: SectionProps) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Ionicons name={icon} size={18} color={colors.textSecondary} />
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

// ============================================
// ORDER ITEM COMPONENT
// ============================================

interface OrderItemRowProps {
  item: OrderItem;
}

function OrderItemRow({ item }: OrderItemRowProps) {
  return (
    <View style={styles.orderItem}>
      <View style={styles.orderItemLeft}>
        <View style={styles.quantityBadge}>
          <Text style={styles.quantityText}>{item.quantity}x</Text>
        </View>
        <View style={styles.orderItemInfo}>
          <Text style={styles.itemName}>{item.item_name}</Text>
          {item.variant && (
            <Text style={styles.itemVariant}>{item.variant}</Text>
          )}
          {item.customizations && item.customizations.length > 0 && (
            <Text style={styles.itemCustomizations}>
              {item.customizations.join(', ')}
            </Text>
          )}
        </View>
      </View>
      <Text style={styles.itemPrice}>{formatCurrency(item.total_price)}</Text>
    </View>
  );
}

// ============================================
// TIMELINE COMPONENT
// ============================================

interface TimelineProps {
  order: Order;
}

function Timeline({ order }: TimelineProps) {
  const steps = [
    { 
      label: 'Order Placed', 
      time: order.created_at, 
      completed: true,
      icon: 'cart-outline' as keyof typeof Ionicons.glyphMap,
    },
    { 
      label: 'Accepted', 
      time: order.accepted_at, 
      completed: !!order.accepted_at,
      icon: 'checkmark-circle-outline' as keyof typeof Ionicons.glyphMap,
    },
    { 
      label: 'Completed', 
      time: order.completed_at, 
      completed: !!order.completed_at,
      icon: 'checkmark-done-circle-outline' as keyof typeof Ionicons.glyphMap,
    },
  ];

  // Filter out cancelled orders timeline
  if (order.status === 'cancelled') {
    return (
      <View style={styles.cancelledBanner}>
        <Ionicons name="close-circle" size={20} color={colors.red} />
        <Text style={styles.cancelledText}>This order was cancelled</Text>
      </View>
    );
  }

  return (
    <View style={styles.timeline}>
      {steps.map((step, index) => (
        <View key={step.label} style={styles.timelineStep}>
          <View style={styles.timelineLeft}>
            <View style={[
              styles.timelineDot,
              step.completed && styles.timelineDotCompleted,
            ]}>
              <Ionicons 
                name={step.icon} 
                size={14} 
                color={step.completed ? colors.white : colors.gray400} 
              />
            </View>
            {index < steps.length - 1 && (
              <View style={[
                styles.timelineLine,
                step.completed && steps[index + 1].completed && styles.timelineLineCompleted,
              ]} />
            )}
          </View>
          <View style={styles.timelineContent}>
            <Text style={[
              styles.timelineLabel,
              step.completed && styles.timelineLabelCompleted,
            ]}>
              {step.label}
            </Text>
            {step.time && (
              <Text style={styles.timelineTime}>{formatTime(step.time)}</Text>
            )}
          </View>
        </View>
      ))}
    </View>
  );
}

// ============================================
// MAIN SCREEN COMPONENT
// ============================================

export default function OrderDetailScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<any>>();
  const route = useRoute<RouteProp<RouteParams, 'OrderDetail'>>();
  const { orderId } = route.params;

  const [order, setOrder] = useState<Order | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchOrder();
  }, [orderId]);

  const fetchOrder = async () => {
    try {
      setError(null);
      const data = await api.getOrderById(orderId);
      setOrder(data);
    } catch (err: any) {
      console.error('Failed to fetch order:', err);
      setError(err.message || 'Failed to load order details');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchOrder();
  };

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
          <Text style={styles.headerTitle}>Order Details</Text>
          <View style={styles.headerRight} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading order...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // Error state
  if (error || !order) {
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
          <Text style={styles.headerTitle}>Order Details</Text>
          <View style={styles.headerRight} />
        </View>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.gray400} />
          <Text style={styles.errorTitle}>Couldn't load order</Text>
          <Text style={styles.errorMessage}>{error || 'Order not found'}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={fetchOrder}>
            <Ionicons name="refresh" size={18} color={colors.white} />
            <Text style={styles.retryButtonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const statusConfig = ORDER_STATUS_CONFIG[order.status];
  const typeConfig = ORDER_TYPE_CONFIG[order.order_type] || { 
    label: order.order_type, 
    icon: 'receipt', 
    color: colors.textSecondary 
  };
  const paymentStatusConfig = PAYMENT_STATUS_CONFIG[order.payment_status];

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
        <Text style={styles.headerTitle}>Order Details</Text>
        <View style={styles.headerRight} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
      >
        {/* Order Header Card */}
        <View style={styles.orderHeaderCard}>
          <View style={styles.orderHeaderTop}>
            <View>
              <Text style={styles.orderNumber}>{order.order_number}</Text>
              <Text style={styles.orderDate}>{formatDateTime(order.created_at)}</Text>
            </View>
            <View style={[styles.statusBadgeLarge, { backgroundColor: statusConfig.bgColor }]}>
              <Ionicons name={statusConfig.icon} size={16} color={statusConfig.color} />
              <Text style={[styles.statusTextLarge, { color: statusConfig.color }]}>
                {statusConfig.label}
              </Text>
            </View>
          </View>

          {/* Order Type & Source */}
          <View style={styles.orderMeta}>
            <View style={[styles.orderTypeBadgeLarge, { backgroundColor: typeConfig.color + '15' }]}>
              <Ionicons name={typeConfig.icon} size={16} color={typeConfig.color} />
              <Text style={[styles.orderTypeTextLarge, { color: typeConfig.color }]}>
                {typeConfig.label}
              </Text>
            </View>
            <Text style={styles.orderSource}>
              via {order.order_source.toUpperCase()}
            </Text>
          </View>

          {/* Table Number for Dine In */}
          {order.table_number && (
            <View style={styles.tableInfo}>
              <Ionicons name="grid-outline" size={16} color={colors.primary} />
              <Text style={styles.tableText}>Table {order.table_number}</Text>
            </View>
          )}
        </View>

        {/* Timeline */}
        <Section title="Order Timeline" icon="time-outline">
          <Timeline order={order} />
        </Section>

        {/* Order Items */}
        <Section title="Items" icon="fast-food-outline">
          <View style={styles.itemsList}>
            {order.items.map((item) => (
              <OrderItemRow key={item.id} item={item} />
            ))}
          </View>
        </Section>

        {/* Special Instructions */}
        {order.special_instructions && (
          <Section title="Special Instructions" icon="document-text-outline">
            <View style={styles.instructionsBox}>
              <Text style={styles.instructionsText}>{order.special_instructions}</Text>
            </View>
          </Section>
        )}

        {/* Price Breakdown */}
        <Section title="Payment Summary" icon="receipt-outline">
          <View style={styles.priceBreakdown}>
            <View style={styles.priceRow}>
              <Text style={styles.priceLabel}>Subtotal</Text>
              <Text style={styles.priceValue}>{formatCurrency(order.subtotal)}</Text>
            </View>

            {parseFloat(order.discount_amount) > 0 && (
              <View style={styles.priceRow}>
                <Text style={styles.priceLabelDiscount}>Discount</Text>
                <Text style={styles.priceValueDiscount}>
                  -{formatCurrency(order.discount_amount)}
                </Text>
              </View>
            )}

            {parseFloat(order.tax_amount) > 0 && (
              <View style={styles.priceRow}>
                <Text style={styles.priceLabel}>Tax (GST)</Text>
                <Text style={styles.priceValue}>{formatCurrency(order.tax_amount)}</Text>
              </View>
            )}

            {parseFloat(order.delivery_charges) > 0 && (
              <View style={styles.priceRow}>
                <Text style={styles.priceLabel}>Delivery Charges</Text>
                <Text style={styles.priceValue}>{formatCurrency(order.delivery_charges)}</Text>
              </View>
            )}

            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.totalValue}>{formatCurrency(order.total_amount)}</Text>
            </View>
          </View>

          {/* Payment Info */}
          <View style={styles.paymentInfo}>
            <View style={styles.paymentRow}>
              <Text style={styles.paymentLabel}>Payment Method</Text>
              <Text style={styles.paymentValue}>
                {order.payment_method 
                  ? PAYMENT_METHOD_LABELS[order.payment_method] || order.payment_method
                  : 'Not specified'}
              </Text>
            </View>
            <View style={styles.paymentRow}>
              <Text style={styles.paymentLabel}>Payment Status</Text>
              <View style={styles.paymentStatusBadge}>
                <View style={[
                  styles.paymentStatusDot, 
                  { backgroundColor: paymentStatusConfig.color }
                ]} />
                <Text style={[
                  styles.paymentStatusText, 
                  { color: paymentStatusConfig.color }
                ]}>
                  {paymentStatusConfig.label}
                </Text>
              </View>
            </View>
          </View>
        </Section>

        {/* Delivery Address (for delivery orders) */}
        {order.order_type === 'delivery' && order.delivery_address && (
          <Section title="Delivery Address" icon="location-outline">
            <View style={styles.addressBox}>
              <Text style={styles.addressText}>{order.delivery_address}</Text>
            </View>
          </Section>
        )}

        {/* Customer Info */}
        {(order.customer_name || order.customer_phone) && (
          <Section title="Customer Details" icon="person-outline">
            <View style={styles.customerInfo}>
              {order.customer_name && (
                <View style={styles.customerRow}>
                  <Ionicons name="person" size={16} color={colors.gray400} />
                  <Text style={styles.customerText}>{order.customer_name}</Text>
                </View>
              )}
              {order.customer_phone && (
                <View style={styles.customerRow}>
                  <Ionicons name="call" size={16} color={colors.gray400} />
                  <Text style={styles.customerText}>{order.customer_phone}</Text>
                </View>
              )}
            </View>
          </Section>
        )}

        {/* Bottom Spacing */}
        <View style={styles.bottomSpacing} />
      </ScrollView>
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

  // Scroll
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.md,
  },

  // Order Header Card
  orderHeaderCard: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  orderHeaderTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  orderNumber: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  orderDate: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  statusBadgeLarge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
  },
  statusTextLarge: {
    fontSize: 13,
    fontWeight: '600',
  },
  orderMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  orderTypeBadgeLarge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.md,
  },
  orderTypeTextLarge: {
    fontSize: 12,
    fontWeight: '600',
  },
  orderSource: {
    fontSize: 12,
    color: colors.gray400,
  },
  tableInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.gray100,
  },
  tableText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },

  // Section
  section: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.gray100,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
  },

  // Timeline
  timeline: {
    paddingLeft: spacing.xs,
  },
  timelineStep: {
    flexDirection: 'row',
    minHeight: 50,
  },
  timelineLeft: {
    alignItems: 'center',
    width: 30,
  },
  timelineDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.gray200,
    justifyContent: 'center',
    alignItems: 'center',
  },
  timelineDotCompleted: {
    backgroundColor: colors.primary,
  },
  timelineLine: {
    width: 2,
    flex: 1,
    backgroundColor: colors.gray200,
    marginVertical: 4,
  },
  timelineLineCompleted: {
    backgroundColor: colors.primary,
  },
  timelineContent: {
    flex: 1,
    paddingLeft: spacing.md,
    paddingBottom: spacing.md,
  },
  timelineLabel: {
    fontSize: 14,
    color: colors.gray400,
    fontWeight: '500',
  },
  timelineLabelCompleted: {
    color: colors.textPrimary,
  },
  timelineTime: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  cancelledBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.red + '10',
    padding: spacing.md,
    borderRadius: borderRadius.md,
  },
  cancelledText: {
    fontSize: 14,
    color: colors.red,
    fontWeight: '500',
  },

  // Order Items
  itemsList: {
    gap: spacing.sm,
  },
  orderItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.gray100,
  },
  orderItemLeft: {
    flex: 1,
    flexDirection: 'row',
    gap: spacing.sm,
  },
  quantityBadge: {
    width: 28,
    height: 28,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.primary + '15',
    justifyContent: 'center',
    alignItems: 'center',
  },
  quantityText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  orderItemInfo: {
    flex: 1,
  },
  itemName: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  itemVariant: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  itemCustomizations: {
    fontSize: 11,
    color: colors.gray400,
    marginTop: 2,
    fontStyle: 'italic',
  },
  itemPrice: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },

  // Special Instructions
  instructionsBox: {
    backgroundColor: colors.gray50,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
  },
  instructionsText: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
  },

  // Price Breakdown
  priceBreakdown: {
    gap: spacing.sm,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.gray100,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  priceLabel: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  priceValue: {
    fontSize: 14,
    color: colors.textPrimary,
  },
  priceLabelDiscount: {
    fontSize: 14,
    color: colors.green,
  },
  priceValueDiscount: {
    fontSize: 14,
    color: colors.green,
    fontWeight: '500',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: spacing.sm,
    marginTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.gray200,
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  totalValue: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.primary,
  },

  // Payment Info
  paymentInfo: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  paymentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  paymentLabel: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  paymentValue: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  paymentStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  paymentStatusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  paymentStatusText: {
    fontSize: 14,
    fontWeight: '600',
  },

  // Address
  addressBox: {
    backgroundColor: colors.gray50,
    borderRadius: borderRadius.md,
    padding: spacing.md,
  },
  addressText: {
    fontSize: 14,
    color: colors.textPrimary,
    lineHeight: 20,
  },

  // Customer Info
  customerInfo: {
    gap: spacing.sm,
  },
  customerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  customerText: {
    fontSize: 14,
    color: colors.textPrimary,
  },

  // Bottom Spacing
  bottomSpacing: {
    height: 80,
  },
});