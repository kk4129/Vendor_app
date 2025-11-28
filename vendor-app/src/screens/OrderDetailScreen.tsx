/**
 * Order Detail Screen
 * View detailed order information
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../styles/theme';
import { commonStyles } from '../styles/common';
import { orderAPI } from '../services/api';
import { Order } from '../types';

export default function OrderDetailScreen({ route, navigation }: any) {
  const { orderId } = route.params;
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadOrder();
  }, [orderId]);

  const loadOrder = async () => {
    try {
      const res = await orderAPI.getOrderById(orderId);
      setOrder(res.data);
    } catch (error) {
      Alert.alert('Error', 'Failed to load order details');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={[commonStyles.centered, { backgroundColor: colors.white }]}>
        <ActivityIndicator size="large" color={colors.blue} />
      </View>
    );
  }

  if (!order) {
    return (
      <View style={[commonStyles.centered, { backgroundColor: colors.white }]}>
        <Text>Order not found</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={commonStyles.container} edges={['top']}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {/* Order Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.orderNumber}>Order #{order.order_number}</Text>
            <Text style={styles.orderDate}>
              {new Date(order.created_at).toLocaleString('en-IN')}
            </Text>
          </View>
          <View
            style={[
              styles.statusBadge,
              {
                backgroundColor:
                  order.status === 'completed'
                    ? '#10B98120'
                    : order.status === 'cancelled'
                    ? '#EF444420'
                    : colors.blue + '20',
              },
            ]}
          >
            <Text
              style={[
                styles.statusText,
                {
                  color:
                    order.status === 'completed'
                      ? '#10B981'
                      : order.status === 'cancelled'
                      ? '#EF4444'
                      : colors.blue,
                },
              ]}
            >
              {order.status.toUpperCase()}
            </Text>
          </View>
        </View>

        {/* Customer Info */}
        {(order.customer_name || order.customer_phone) && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Customer</Text>
            {order.customer_name && (
              <Text style={styles.sectionText}>{order.customer_name}</Text>
            )}
            {order.customer_phone && (
              <Text style={styles.sectionText}>{order.customer_phone}</Text>
            )}
          </View>
        )}

        {/* Order Items */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Items</Text>
          {order.items?.map((item, index) => (
            <View key={index} style={styles.itemRow}>
              <View style={styles.itemLeft}>
                <Text style={styles.itemName}>{item.item_name}</Text>
                {item.variant && (
                  <Text style={styles.itemVariant}>Variant: {item.variant}</Text>
                )}
                {item.customizations && item.customizations.length > 0 && (
                  <Text style={styles.itemCustomizations}>
                    {item.customizations.join(', ')}
                  </Text>
                )}
              </View>
              <View style={styles.itemRight}>
                <Text style={styles.itemQuantity}>×{item.quantity}</Text>
                <Text style={styles.itemPrice}>₹{item.total_price}</Text>
              </View>
            </View>
          ))}
        </View>

        {/* Order Summary */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Summary</Text>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Subtotal:</Text>
            <Text style={styles.summaryValue}>₹{order.subtotal}</Text>
          </View>
          {order.discount_amount > 0 && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Discount:</Text>
              <Text style={[styles.summaryValue, { color: '#10B981' }]}>
                -₹{order.discount_amount}
              </Text>
            </View>
          )}
          {order.delivery_charges > 0 && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Delivery:</Text>
              <Text style={styles.summaryValue}>₹{order.delivery_charges}</Text>
            </View>
          )}
          {order.tax_amount > 0 && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Tax:</Text>
              <Text style={styles.summaryValue}>₹{order.tax_amount}</Text>
            </View>
          )}
          <View style={[styles.summaryRow, styles.totalRow]}>
            <Text style={styles.totalLabel}>Total:</Text>
            <Text style={styles.totalValue}>₹{order.total_amount}</Text>
          </View>
        </View>

        {/* Payment Info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Payment</Text>
          <Text style={styles.sectionText}>
            Method: {order.payment_method || 'N/A'}
          </Text>
          <Text style={styles.sectionText}>
            Status: {order.payment_status || 'Pending'}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.lg,
  },
  orderNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.black,
    marginBottom: 4,
  },
  orderDate: {
    fontSize: 14,
    color: colors.blackLight,
  },
  statusBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.round,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
  },
  section: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.blackLighter,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.black,
    marginBottom: spacing.sm,
  },
  sectionText: {
    fontSize: 16,
    color: colors.black,
    marginBottom: spacing.xs,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.blackLighter,
  },
  itemLeft: {
    flex: 1,
  },
  itemName: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.black,
    marginBottom: 4,
  },
  itemVariant: {
    fontSize: 14,
    color: colors.blackLight,
    marginBottom: 2,
  },
  itemCustomizations: {
    fontSize: 14,
    color: colors.blackLight,
    fontStyle: 'italic',
  },
  itemRight: {
    alignItems: 'flex-end',
  },
  itemQuantity: {
    fontSize: 16,
    color: colors.blackLight,
    marginBottom: 4,
  },
  itemPrice: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.blue,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  summaryLabel: {
    fontSize: 16,
    color: colors.blackLight,
  },
  summaryValue: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.black,
  },
  totalRow: {
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 2,
    borderTopColor: colors.blackLighter,
  },
  totalLabel: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.black,
  },
  totalValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.blue,
  },
});

