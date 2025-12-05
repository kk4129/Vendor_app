/**
 * Orders Screen
 * View and manage all orders
 * 
 * RESPONSIVE DESIGN:
 * - Mobile: Single column, compact cards
 * - Tablet: 2-column grid layout
 * - Desktop: 3-column grid layout with larger cards
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../styles/theme';
import { commonStyles } from '../styles/common';
import { orderAPI, restaurantAPI, tableAPI } from '../services/api';
import { Order } from '../types';

type FilterType = 'all' | 'live' | 'today' | 'completed';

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

  // Memoized styles
  const styles = useMemo(
    () => createStyles(screenWidth, isMobile, isTablet, isDesktop, numColumns),
    [screenWidth, isMobile, isTablet, isDesktop, numColumns]
  );

  useFocusEffect(
    useCallback(() => {
      loadOrders();
    }, [filter])
  );

  const loadOrders = async () => {
    try {
      if (!refreshing) setLoading(true);
      
      const restaurantRes = await restaurantAPI.getMyRestaurants();
      if (restaurantRes.data && restaurantRes.data.length > 0) {
        const rest = restaurantRes.data[0];
        setRestaurantId(rest.id);
        const ordersRes = await orderAPI.getRestaurantOrders(rest.id);
        let allOrders = ordersRes.data || [];
        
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
        
        setOrders(allOrders);
      }
    } catch (error) {
      console.error('Orders load error:', error);
      Alert.alert('Error', 'Failed to load orders');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadOrders();
  }, [filter]);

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

  const getNextStatusAction = useCallback((status: string): { label: string; nextStatus: string; color: string } | null => {
    switch (status) {
      case 'pending':
        return { label: 'Accept', nextStatus: 'accepted', color: '#3B82F6' };
      case 'accepted':
        return { label: 'Start Preparing', nextStatus: 'preparing', color: '#8B5CF6' };
      case 'preparing':
        return { label: 'Mark Ready', nextStatus: 'ready', color: '#10B981' };
      case 'ready':
        return { label: 'Complete', nextStatus: 'completed', color: '#10B981' };
      default:
        return null;
    }
  }, []);

  // Render individual order card
  const renderOrderCard = useCallback((order: Order, index: number) => {
    const statusColor = getStatusColor(order.status);
    const nextAction = getNextStatusAction(order.status);
    const isUpdating = updatingOrderId === order.id;

    return (
      <TouchableOpacity
        key={order.id}
        style={[
          styles.orderCard,
          order.status === 'pending' && styles.orderCardPending,
        ]}
        onPress={() => navigation.navigate('OrderDetail', { orderId: order.id })}
        activeOpacity={0.7}
      >
        {/* Card Header */}
        <View style={styles.cardHeader}>
          <View style={styles.orderNumberContainer}>
            <Text style={styles.orderNumber}>#{order.order_number}</Text>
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
        </View>

        {/* Order Type & Table */}
        <View style={styles.orderTypeRow}>
          <View style={styles.orderTypeContainer}>
            <View style={styles.orderTypeBadge}>
              <Ionicons
                name={getOrderTypeIcon(order.order_type)}
                size={16}
                color={colors.blue}
              />
              <Text style={styles.orderTypeText}>
                {order.order_type.replace('_', ' ')}
              </Text>
            </View>
            {order.table_number && (
              <View style={styles.tableBadge}>
                <Text style={styles.tableText}>Table {order.table_number}</Text>
              </View>
            )}
          </View>
          <Text style={styles.orderAmount}>₹{order.total_amount.toFixed(2)}</Text>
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

        {/* Items Summary */}
        <View style={styles.itemsSummary}>
          <Text style={styles.itemsCount}>
            {order.items?.length || 0} item{(order.items?.length || 0) !== 1 ? 's' : ''}
          </Text>
          <Text style={styles.itemsList} numberOfLines={1}>
            {order.items?.map(item => item.item_name).join(', ') || 'No items'}
          </Text>
        </View>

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

        {/* Action Buttons */}
        {order.status !== 'completed' && order.status !== 'cancelled' && (
          <View style={styles.actionContainer}>
            {order.status === 'pending' && (
              <View style={styles.pendingActions}>
                <TouchableOpacity
                  style={[styles.actionButton, styles.rejectButton]}
                  onPress={() => {
                    Alert.alert(
                      'Reject Order',
                      'Are you sure you want to reject this order?',
                      [
                        { text: 'Cancel', style: 'cancel' },
                        { 
                          text: 'Reject', 
                          style: 'destructive',
                          onPress: () => updateOrderStatus(order.id, 'cancelled', order)
                        },
                      ]
                    );
                  }}
                  disabled={isUpdating}
                >
                  <Ionicons name="close" size={18} color="#EF4444" />
                  <Text style={styles.rejectButtonText}>Reject</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionButton, styles.acceptButton]}
                  onPress={() => updateOrderStatus(order.id, 'accepted', order)}
                  disabled={isUpdating}
                >
                  {isUpdating ? (
                    <ActivityIndicator size="small" color={colors.white} />
                  ) : (
                    <>
                      <Ionicons name="checkmark" size={18} color={colors.white} />
                      <Text style={styles.acceptButtonText}>Accept</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}
            
            {nextAction && order.status !== 'pending' && (
              <TouchableOpacity
                style={[styles.actionButton, styles.nextActionButton, { backgroundColor: nextAction.color }]}
                onPress={() => updateOrderStatus(order.id, nextAction.nextStatus, order)}
                disabled={isUpdating}
              >
                {isUpdating ? (
                  <ActivityIndicator size="small" color={colors.white} />
                ) : (
                  <>
                    <Ionicons 
                      name={
                        nextAction.nextStatus === 'preparing' ? 'flame' :
                        nextAction.nextStatus === 'ready' ? 'checkmark-done' : 
                        'checkbox'
                      } 
                      size={18} 
                      color={colors.white} 
                    />
                    <Text style={styles.nextActionButtonText}>{nextAction.label}</Text>
                  </>
                )}
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Cancelled/Completed Indicator */}
        {order.status === 'cancelled' && (
          <View style={styles.cancelledBanner}>
            <Ionicons name="close-circle" size={16} color="#EF4444" />
            <Text style={styles.cancelledText}>Order Cancelled</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  }, [styles, updatingOrderId, navigation, formatTime, formatDate, getStatusColor, getStatusIcon, getOrderTypeIcon, getNextStatusAction, updateOrderStatus]);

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
      paddingBottom: spacing.xxl,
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
    orderTypeText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.blue,
      textTransform: 'capitalize',
    },
    tableBadge: {
      backgroundColor: '#f0f0f0',
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
      borderRadius: borderRadius.sm,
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

    // Items Summary
    itemsSummary: {
      backgroundColor: '#f8f9fa',
      borderRadius: borderRadius.sm,
      padding: spacing.sm,
      marginBottom: spacing.sm,
    },
    itemsCount: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.black,
      marginBottom: 2,
    },
    itemsList: {
      fontSize: 13,
      color: colors.blackLight,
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