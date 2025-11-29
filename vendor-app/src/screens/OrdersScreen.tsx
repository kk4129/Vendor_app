/**
 * Orders Screen
 * View and manage all orders
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../styles/theme';
import { commonStyles } from '../styles/common';
import { orderAPI, restaurantAPI, tableAPI } from '../services/api';
import { Order } from '../types';

export default function OrdersScreen({ navigation }: any) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState<'all' | 'live' | 'today' | 'completed'>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [restaurantId, setRestaurantId] = useState<string | null>(null);

  useFocusEffect(
    React.useCallback(() => {
      loadOrders();
    }, [filter])
  );

  const loadOrders = async () => {
    try {
      const restaurantRes = await restaurantAPI.getMyRestaurants();
      if (restaurantRes.data && restaurantRes.data.length > 0) {
        const rest = restaurantRes.data[0];
        setRestaurantId(rest.id);
        const ordersRes = await orderAPI.getRestaurantOrders(rest.id);
        let allOrders = ordersRes.data || [];
        
        // Apply filter
        if (filter === 'live') {
          allOrders = allOrders.filter((o: Order) =>
            ['pending', 'accepted', 'preparing'].includes(o.status)
          );
        } else if (filter === 'today') {
          const today = new Date().toISOString().split('T')[0];
          allOrders = allOrders.filter((o: Order) =>
            o.created_at?.startsWith(today)
          );
        } else if (filter === 'completed') {
          allOrders = allOrders.filter((o: Order) => o.status === 'completed');
        }
        
        setOrders(allOrders);
      }
    } catch (error) {
      console.error('Orders load error:', error);
    } finally {
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadOrders();
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending':
        return '#F59E0B';
      case 'accepted':
      case 'preparing':
        return colors.blue;
      case 'ready':
        return '#10B981';
      case 'completed':
        return colors.blackLight;
      case 'cancelled':
        return '#EF4444';
      default:
        return colors.blackLight;
    }
  };

  const updateOrderStatus = async (orderId: string, newStatus: string, order?: Order) => {
    try {
      await orderAPI.updateOrderStatus(orderId, newStatus);
      
      // If order is marked as completed and it's a dine-in order with table number
      if (newStatus === 'completed' && order?.order_type === 'dine_in' && order?.table_number) {
        try {
          // Get table ID from table number
          const tablesRes = await tableAPI.getTables(restaurantId || '', {});
          const tables = tablesRes.data || [];
          const table = tables.find((t: any) => {
            const tableNum = t.number?.replace(/[^0-9]/g, '');
            return tableNum === order.table_number?.replace(/[^0-9]/g, '');
          });

          if (table) {
            // Get active session for this table
            const sessionsRes = await tableAPI.getActiveSessions(restaurantId || '');
            const sessions = sessionsRes.data || [];
            const session = sessions.find((s: any) => s.table_id === table.id);

            if (session) {
              // Complete the session
              await tableAPI.completeSession(session.id, {
                total_amount: order.total_amount,
                payment_status: 'paid',
              });
            }

            // Update table status to cleaning, then to available
            await tableAPI.updateTableStatus(table.id, { status: 'cleaning' });
            
            // After a short delay, mark table as available (cleaning done)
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
          // Don't show error to user, just log it
        }
      }

      loadOrders();
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to update order');
    }
  };

  return (
    <SafeAreaView style={commonStyles.container} edges={['top']}>
      {/* Filter Tabs */}
      <View style={styles.filterContainer}>
        {(['all', 'live', 'today', 'completed'] as const).map((f) => (
          <TouchableOpacity
            key={f}
            style={[styles.filterButton, filter === f && styles.filterButtonActive]}
            onPress={() => setFilter(f)}
          >
            <Text
              style={[
                styles.filterText,
                filter === f && styles.filterTextActive,
              ]}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {orders.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="receipt-outline" size={64} color={colors.blackLight} />
            <Text style={styles.emptyStateText}>No orders found</Text>
          </View>
        ) : (
          orders.map((order) => (
            <TouchableOpacity
              key={order.id}
              style={styles.orderCard}
              onPress={() => navigation.navigate('OrderDetail', { orderId: order.id })}
              activeOpacity={0.7}
            >
              <View style={styles.orderHeader}>
                <View style={styles.orderHeaderLeft}>
                  <Text style={styles.orderNumber}>#{order.order_number}</Text>
                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: getStatusColor(order.status) + '20' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        { color: getStatusColor(order.status) },
                      ]}
                    >
                      {order.status.toUpperCase()}
                    </Text>
                  </View>
                </View>
                <Text style={styles.orderAmount}>₹{order.total_amount}</Text>
              </View>

              <View style={styles.orderInfo}>
                <View style={styles.orderInfoRow}>
                  <Ionicons name="time-outline" size={16} color={colors.blackLight} />
                  <Text style={styles.orderInfoText}>
                    {new Date(order.created_at).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                </View>
                <View style={styles.orderInfoRow}>
                  <Ionicons
                    name={
                      order.order_type === 'dine_in'
                        ? 'restaurant'
                        : order.order_type === 'takeaway'
                        ? 'bag'
                        : 'bicycle'
                    }
                    size={16}
                    color={colors.blackLight}
                  />
                  <Text style={styles.orderInfoText}>
                    {order.order_type.replace('_', ' ').toUpperCase()}
                  </Text>
                  {order.table_number && (
                    <Text style={styles.orderInfoText}> • Table {order.table_number}</Text>
                  )}
                </View>
                {order.customer_name && (
                  <View style={styles.orderInfoRow}>
                    <Ionicons name="person-outline" size={16} color={colors.blackLight} />
                    <Text style={styles.orderInfoText}>{order.customer_name}</Text>
                  </View>
                )}
              </View>

              <View style={styles.orderItems}>
                <Text style={styles.orderItemsText}>
                  {order.items?.length || 0} item{order.items?.length !== 1 ? 's' : ''}
                </Text>
              </View>

              {/* Quick Actions */}
              {order.status === 'pending' && (
                <View style={styles.quickActions}>
                  <TouchableOpacity
                    style={[styles.actionButton, styles.acceptButton]}
                    onPress={() => updateOrderStatus(order.id, 'accepted', order)}
                  >
                    <Text style={styles.actionButtonText}>Accept</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionButton, styles.rejectButton]}
                    onPress={() => updateOrderStatus(order.id, 'cancelled', order)}
                  >
                    <Text style={[styles.actionButtonText, { color: '#EF4444' }]}>
                      Reject
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
              {order.status === 'accepted' && (
                <TouchableOpacity
                  style={[styles.actionButton, styles.prepareButton]}
                  onPress={() => updateOrderStatus(order.id, 'preparing', order)}
                >
                  <Text style={styles.actionButtonText}>Mark as Preparing</Text>
                </TouchableOpacity>
              )}
              {order.status === 'preparing' && (
                <TouchableOpacity
                  style={[styles.actionButton, styles.readyButton]}
                  onPress={() => updateOrderStatus(order.id, 'ready', order)}
                >
                  <Text style={styles.actionButtonText}>Mark as Ready</Text>
                </TouchableOpacity>
              )}
              {order.status === 'ready' && (
                <TouchableOpacity
                  style={[styles.actionButton, styles.fullWidthButton, styles.completeButton]}
                  onPress={() => updateOrderStatus(order.id, 'completed', order)}
                >
                  <Text style={styles.actionButtonText}>Mark as Completed</Text>
                </TouchableOpacity>
              )}

            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.blackLighter,
    gap: spacing.sm,
  },
  filterButton: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.round,
    borderWidth: 1,
    borderColor: colors.blackLighter,
    alignItems: 'center',
  },
  filterButtonActive: {
    backgroundColor: colors.blue,
    borderColor: colors.blue,
  },
  filterText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.black,
  },
  filterTextActive: {
    color: colors.white,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
  },
  orderCard: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.blackLighter,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  orderHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  orderNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.black,
  },
  statusBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.sm,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  orderAmount: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.blue,
  },
  orderInfo: {
    marginBottom: spacing.sm,
  },
  orderInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: 4,
  },
  orderInfoText: {
    fontSize: 14,
    color: colors.blackLight,
  },
  orderItems: {
    marginTop: spacing.xs,
  },
  orderItemsText: {
    fontSize: 14,
    color: colors.blackLight,
  },
  quickActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  actionButton: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.round,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
  acceptButton: {
    backgroundColor: colors.blue,
  },
  rejectButton: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#EF4444',
  },
  fullWidthButton: {
    marginTop: spacing.md,
  },
  prepareButton: {
  backgroundColor: colors.blue,
},
readyButton: {
  backgroundColor: '#10B981',  // green
},
completeButton: {
  backgroundColor: '#10B981',
},

  actionButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.white,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
  },
  emptyStateText: {
    fontSize: 18,
    color: colors.blackLight,
    marginTop: spacing.md,
  },
});

