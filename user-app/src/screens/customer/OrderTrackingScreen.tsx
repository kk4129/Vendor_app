/**
 * Order Tracking Screen
 * Track order status with timeline
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../../styles/theme';
import api from '../../services/api';
import { HomeStackParamList } from '../../navigation/CustomerNavigator';

// ============================================
// TYPES
// ============================================

type OrderTrackingRouteProp = RouteProp<HomeStackParamList, 'OrderTracking'>;
type OrderTrackingNavigationProp = NativeStackNavigationProp<HomeStackParamList, 'OrderTracking'>;

interface OrderStatus {
  key: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}

const ORDER_STATUSES: OrderStatus[] = [
  { key: 'pending', label: 'Order Placed', icon: 'receipt-outline' },
  { key: 'accepted', label: 'Order Accepted', icon: 'checkmark-circle-outline' },
  { key: 'preparing', label: 'Preparing', icon: 'restaurant-outline' },
  { key: 'ready', label: 'Ready', icon: 'bag-check-outline' },
  { key: 'completed', label: 'Delivered', icon: 'home-outline' },
];

// ============================================
// MAIN COMPONENT
// ============================================

export default function OrderTrackingScreen() {
  const navigation = useNavigation<OrderTrackingNavigationProp>();
  const route = useRoute<OrderTrackingRouteProp>();
  const { orderNumber } = route.params;

  const [order, setOrder] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadOrder();
  }, [orderNumber]);

  const loadOrder = async () => {
    try {
      setError(null);
      const data = await api.trackOrder(orderNumber);
      setOrder(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load order');
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadOrder();
  };

  const getStatusIndex = (status: string): number => {
    return ORDER_STATUSES.findIndex((s) => s.key === status);
  };

  const currentStatusIndex = order ? getStatusIndex(order.status) : -1;

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending':
        return colors.warning;
      case 'accepted':
      case 'preparing':
        return colors.primary;
      case 'ready':
      case 'completed':
        return colors.success;
      case 'cancelled':
        return colors.error;
      default:
        return colors.gray400;
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading order...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Track Order</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.error} />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={loadOrder}>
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
        >
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Track Order</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Order Info */}
        <View style={styles.orderInfoCard}>
          <View style={styles.orderInfoHeader}>
            <Text style={styles.orderNumber}>Order #{orderNumber}</Text>
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: getStatusColor(order?.status) + '20' },
              ]}
            >
              <Text
                style={[
                  styles.statusBadgeText,
                  { color: getStatusColor(order?.status) },
                ]}
              >
                {order?.status?.toUpperCase()}
              </Text>
            </View>
          </View>

          {order?.order_type && (
            <View style={styles.orderTypeRow}>
              <Ionicons
                name={order.order_type === 'delivery' ? 'bicycle' : 'bag-handle'}
                size={16}
                color={colors.textSecondary}
              />
              <Text style={styles.orderTypeText}>
                {order.order_type === 'delivery' ? 'Delivery' : 'Takeaway'}
              </Text>
            </View>
          )}
        </View>

        {/* Status Timeline */}
        <View style={styles.timelineCard}>
          <Text style={styles.sectionTitle}>Order Status</Text>

          {ORDER_STATUSES.map((status, index) => {
            const isPast = index <= currentStatusIndex;
            const isCurrent = index === currentStatusIndex;
            const isLast = index === ORDER_STATUSES.length - 1;

            return (
              <View key={status.key} style={styles.timelineItem}>
                {/* Line */}
                {!isLast && (
                  <View
                    style={[
                      styles.timelineLine,
                      isPast && styles.timelineLineActive,
                    ]}
                  />
                )}

                {/* Dot */}
                <View
                  style={[
                    styles.timelineDot,
                    isPast && styles.timelineDotActive,
                    isCurrent && styles.timelineDotCurrent,
                  ]}
                >
                  {isPast && (
                    <Ionicons
                      name={isCurrent ? status.icon : 'checkmark'}
                      size={isCurrent ? 16 : 12}
                      color={colors.white}
                    />
                  )}
                </View>

                {/* Content */}
                <View style={styles.timelineContent}>
                  <Text
                    style={[
                      styles.timelineLabel,
                      isPast && styles.timelineLabelActive,
                      isCurrent && styles.timelineLabelCurrent,
                    ]}
                  >
                    {status.label}
                  </Text>
                  {isCurrent && (
                    <Text style={styles.timelineTime}>Just now</Text>
                  )}
                </View>
              </View>
            );
          })}
        </View>

        {/* Order Details */}
        {order && (
          <View style={styles.detailsCard}>
            <Text style={styles.sectionTitle}>Order Details</Text>

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Items</Text>
              <Text style={styles.detailValue}>{order.items_count} items</Text>
            </View>

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Total Amount</Text>
              <Text style={styles.detailValueBold}>₹{order.total_amount}</Text>
            </View>

            {order.delivery_address && (
              <View style={styles.addressRow}>
                <Ionicons name="location" size={16} color={colors.primary} />
                <Text style={styles.addressText}>{order.delivery_address}</Text>
              </View>
            )}
          </View>
        )}

        {/* Help Section */}
        <View style={styles.helpCard}>
          <TouchableOpacity style={styles.helpButton}>
            <Ionicons name="call-outline" size={20} color={colors.primary} />
            <Text style={styles.helpButtonText}>Contact Restaurant</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.helpButton}>
            <Ionicons name="help-circle-outline" size={20} color={colors.primary} />
            <Text style={styles.helpButtonText}>Need Help?</Text>
          </TouchableOpacity>
        </View>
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
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  errorText: {
    fontSize: 16,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  retryButton: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    backgroundColor: colors.primary,
    borderRadius: borderRadius.lg,
  },
  retryButtonText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '600',
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
  },

  content: {
    flex: 1,
  },

  // Order Info Card
  orderInfoCard: {
    backgroundColor: colors.white,
    padding: spacing.lg,
    marginBottom: spacing.sm,
  },
  orderInfoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  orderNumber: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  statusBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.md,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  orderTypeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  orderTypeText: {
    fontSize: 14,
    color: colors.textSecondary,
  },

  // Timeline Card
  timelineCard: {
    backgroundColor: colors.white,
    padding: spacing.lg,
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.lg,
  },
  timelineItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.lg,
    position: 'relative',
  },
  timelineLine: {
    position: 'absolute',
    left: 11,
    top: 28,
    width: 2,
    height: 32,
    backgroundColor: colors.gray200,
  },
  timelineLineActive: {
    backgroundColor: colors.primary,
  },
  timelineDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.gray200,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  timelineDotActive: {
    backgroundColor: colors.primary,
  },
  timelineDotCurrent: {
    backgroundColor: colors.primary,
    borderWidth: 3,
    borderColor: colors.primaryLight,
  },
  timelineContent: {
    flex: 1,
  },
  timelineLabel: {
    fontSize: 14,
    color: colors.gray400,
  },
  timelineLabelActive: {
    color: colors.textPrimary,
  },
  timelineLabelCurrent: {
    fontWeight: '600',
    color: colors.primary,
  },
  timelineTime: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },

  // Details Card
  detailsCard: {
    backgroundColor: colors.white,
    padding: spacing.lg,
    marginBottom: spacing.sm,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
  detailLabel: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  detailValue: {
    fontSize: 14,
    color: colors.textPrimary,
  },
  detailValueBold: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.gray100,
    marginTop: spacing.sm,
  },
  addressText: {
    flex: 1,
    fontSize: 14,
    color: colors.textPrimary,
    lineHeight: 20,
  },

  // Help Card
  helpCard: {
    backgroundColor: colors.white,
    padding: spacing.lg,
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  helpButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.lg,
  },
  helpButtonText: {
    fontSize: 14,
    color: colors.primary,
    fontWeight: '500',
  },
});