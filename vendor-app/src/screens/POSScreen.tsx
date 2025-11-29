/**
 * POS (Point of Sale) Screen
 * Two-panel layout: Order list on left, Order details on right
 * Matches the tablet POS interface design
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Alert,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../styles/theme';
import { commonStyles } from '../styles/common';
import { orderAPI, restaurantAPI } from '../services/api';
import { Order } from '../types';

type OrderTab = 'open' | 'closed' | 'voided';

export default function POSScreen({ navigation }: any) {
  const [activeTab, setActiveTab] = useState<OrderTab>('open');
  const [orders, setOrders] = useState<Order[]>([]);
  const [filteredOrders, setFilteredOrders] = useState<Order[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    React.useCallback(() => {
      loadRestaurantAndOrders();
    }, [])
  );

  useEffect(() => {
    filterOrders();
  }, [orders, activeTab, searchQuery]);

  const loadRestaurantAndOrders = async () => {
    try {
      const restaurantRes = await restaurantAPI.getMyRestaurants();
      if (restaurantRes.data && restaurantRes.data.length > 0) {
        const rest = restaurantRes.data[0];
        setRestaurantId(rest.id);
        await loadOrders(rest.id);
      }
    } catch (error) {
      console.error('Load error:', error);
      Alert.alert('Error', 'Failed to load restaurant data');
    } finally {
      setLoading(false);
    }
  };

  const loadOrders = async (restId: string) => {
    try {
      const ordersRes = await orderAPI.getRestaurantOrders(restId);
      const allOrders = ordersRes.data || [];
      setOrders(allOrders);
      
      // Select first order if available
      if (allOrders.length > 0 && !selectedOrder) {
        setSelectedOrder(allOrders[0]);
      }
    } catch (error) {
      console.error('Orders load error:', error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    if (restaurantId) {
      await loadOrders(restaurantId);
    }
    setRefreshing(false);
  };

  const filterOrders = () => {
    let filtered = [...orders];

    // Filter by tab
    if (activeTab === 'open') {
      filtered = filtered.filter(
        (o) => !['completed', 'cancelled'].includes(o.status)
      );
    } else if (activeTab === 'closed') {
      filtered = filtered.filter((o) => o.status === 'completed');
    } else if (activeTab === 'voided') {
      filtered = filtered.filter((o) => o.status === 'cancelled');
    }

    // Filter by search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (o) =>
          o.order_number.toLowerCase().includes(query) ||
          (o.customer_phone && o.customer_phone.includes(query)) ||
          (o.table_number && o.table_number.toLowerCase().includes(query))
      );
    }

    // Sort by most recent
    filtered.sort((a, b) => {
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

    setFilteredOrders(filtered);
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const orderDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());

    if (orderDate.getTime() === today.getTime()) {
      return `Today at ${date.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      })}`;
    } else if (orderDate.getTime() === today.getTime() - 86400000) {
      return `Yesterday at ${date.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      })}`;
    } else {
      return date.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });
    }
  };

  const getOrderDescription = (order: Order) => {
    if (order.order_type === 'dine_in' && order.table_number) {
      return `Table ${order.table_number}`;
    } else if (order.order_type === 'takeaway') {
      return 'Takeaway';
    } else if (order.order_type === 'delivery') {
      return 'Delivery';
    }
    return 'Quick Serve';
  };

  const handleOrderSelect = (order: Order) => {
    setSelectedOrder(order);
  };

  const updateOrderStatus = async (orderId: string, newStatus: string) => {
    try {
      await orderAPI.updateOrderStatus(orderId, newStatus);
      if (restaurantId) {
        await loadOrders(restaurantId);
      }
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to update order');
    }
  };

  // Group order items by check (for now, single check per order)
  const getChecks = (order: Order) => {
    // For now, return single check with all items
    // In future, can split by customer or table section
    return [
      {
        id: '1',
        items: order.items || [],
        subtotal: order.subtotal,
        total: order.total_amount,
        amountDue: order.total_amount - (order.discount_amount || 0),
      },
    ];
  };

  if (loading) {
    return (
      <View style={[commonStyles.centered, { backgroundColor: colors.white }]}>
        <Text>Loading...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.content}>
        {/* Left Panel - Order List */}
        <View style={styles.leftPanel}>
          {/* Tabs */}
          <View style={styles.tabsContainer}>
        <TouchableOpacity
              style={[styles.tab, activeTab === 'open' && styles.tabActive]}
              onPress={() => setActiveTab('open')}
            >
          <Text
                style={[styles.tabText, activeTab === 'open' && styles.tabTextActive]}
          >
                Open
          </Text>
              {activeTab === 'open' && <View style={styles.tabIndicator} />}
        </TouchableOpacity>
        <TouchableOpacity
              style={[styles.tab, activeTab === 'closed' && styles.tabActive]}
              onPress={() => setActiveTab('closed')}
            >
          <Text
                style={[styles.tabText, activeTab === 'closed' && styles.tabTextActive]}
          >
                Closed
          </Text>
              {activeTab === 'closed' && <View style={styles.tabIndicator} />}
        </TouchableOpacity>
        <TouchableOpacity
              style={[styles.tab, activeTab === 'voided' && styles.tabActive]}
              onPress={() => setActiveTab('voided')}
            >
          <Text
                style={[styles.tabText, activeTab === 'voided' && styles.tabTextActive]}
          >
                Voided
          </Text>
              {activeTab === 'voided' && <View style={styles.tabIndicator} />}
        </TouchableOpacity>
      </View>

          {/* Search Bar */}
          <View style={styles.searchContainer}>
            <Ionicons name="search" size={20} color={colors.blackLight} />
          <TextInput
              style={styles.searchInput}
              placeholder="Search by order # or card last four"
              placeholderTextColor={colors.blackLight}
              value={searchQuery}
              onChangeText={setSearchQuery}
          />
        </View>

          {/* Order List */}
          <ScrollView
            style={styles.ordersList}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          >
            {filteredOrders.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyStateText}>No orders found</Text>
              </View>
            ) : (
              filteredOrders.map((order) => (
              <TouchableOpacity
                  key={order.id}
                  style={[
                    styles.orderItem,
                    selectedOrder?.id === order.id && styles.orderItemSelected,
                  ]}
                  onPress={() => handleOrderSelect(order)}
                >
                  <View style={styles.orderItemHeader}>
                    <Text style={styles.orderItemNumber}>{order.order_number}</Text>
                    <Text style={styles.orderItemAmount}>₹{order.total_amount}</Text>
                  </View>
                  <Text style={styles.orderItemDescription}>
                    {getOrderDescription(order)}
                  </Text>
                  <Text style={styles.orderItemTime}>
                    Opened {formatTime(order.created_at)}
                  </Text>
                  {order.customer_name && (
                    <Text style={styles.orderItemServer}>{order.customer_name}</Text>
                  )}
                </TouchableOpacity>
              ))
            )}
          </ScrollView>

          {/* Footer */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>
              {filteredOrders.length} order{filteredOrders.length !== 1 ? 's' : ''}
            </Text>
            <View style={styles.footerActions}>
              <Text style={styles.footerText}>Sort by: Most Recent</Text>
              <TouchableOpacity>
                <Text style={styles.footerLink}>Filters &gt;</Text>
              </TouchableOpacity>
                </View>
                </View>
              </View>

        {/* Right Panel - Order Details */}
        <View style={styles.rightPanel}>
          {/* Top Bar with New Order Button */}
          <View style={styles.detailsTopBar}>
            <TouchableOpacity
              style={styles.newOrderButton}
              onPress={() => navigation.navigate('NewOrder')}
            >
              <Ionicons name="add-circle" size={20} color={colors.white} />
              <Text style={styles.newOrderButtonText}>New Order</Text>
            </TouchableOpacity>
            {selectedOrder && (
              <View style={styles.topBarIcons}>
                <TouchableOpacity style={styles.iconButton}>
                  <Ionicons name="person-outline" size={24} color={colors.black} />
                </TouchableOpacity>
                <TouchableOpacity style={styles.iconButton}>
                  <Ionicons name="mail-outline" size={24} color={colors.black} />
                </TouchableOpacity>
                <TouchableOpacity style={styles.iconButton}>
                  <Ionicons name="print-outline" size={24} color={colors.black} />
                </TouchableOpacity>
              </View>
            )}
          </View>

          {selectedOrder ? (
            <>

              <ScrollView style={styles.detailsContent}>
                {/* Order Header */}
                <View style={styles.orderHeader}>
                  <View>
                    <Text style={styles.orderHeaderNumber}>
                      Order {selectedOrder.order_number}
                    </Text>
                    <Text style={styles.orderHeaderType}>
                      {selectedOrder.order_type === 'dine_in'
                        ? `Dine In${selectedOrder.table_number ? ` - Table ${selectedOrder.table_number}` : ''}`
                        : selectedOrder.order_type === 'takeaway'
                        ? 'Takeaway'
                        : 'Delivery'}
                    </Text>
                  </View>
                  <View style={styles.orderHeaderAmount}>
                    <Text style={styles.orderHeaderAmountValue}>
                      ₹{selectedOrder.total_amount}
                    </Text>
                    <Text style={styles.orderHeaderAmountDue}>
                      ₹{selectedOrder.total_amount} Due
                    </Text>
        </View>
      </View>

                {/* Order Information */}
                <View style={styles.orderInfo}>
                  <View style={styles.orderInfoRow}>
                    <Text style={styles.orderInfoLabel}>Opened:</Text>
                    <Text style={styles.orderInfoValue}>
                      {formatTime(selectedOrder.created_at)}
                    </Text>
                  </View>
                  <View style={styles.orderInfoRow}>
                    <Text style={styles.orderInfoLabel}>Last Modified:</Text>
                    <TouchableOpacity>
                      <Text style={styles.orderInfoLink}>Just now &gt;</Text>
                    </TouchableOpacity>
                  </View>
                  {selectedOrder.table_number && (
                    <View style={styles.orderInfoRow}>
                      <Text style={styles.orderInfoLabel}>Table:</Text>
                      <Text style={styles.orderInfoValue}>
                        Table {selectedOrder.table_number}
                      </Text>
                    </View>
                  )}
                  {selectedOrder.customer_name && (
                    <View style={styles.orderInfoRow}>
                      <Text style={styles.orderInfoLabel}>Server:</Text>
                      <Text style={styles.orderInfoValue}>
                        {selectedOrder.customer_name}
                      </Text>
                    </View>
                  )}
                </View>

                {/* Checks */}
                {getChecks(selectedOrder).map((check, index) => (
                  <View key={check.id} style={styles.checkContainer}>
                    <Text style={styles.checkTitle}>Check {index + 1}</Text>
                    {check.items.map((item, itemIndex) => (
                      <View key={itemIndex} style={styles.checkItem}>
                        <View style={styles.checkItemLeft}>
                          <Text style={styles.checkItemName}>{item.item_name}</Text>
                          {item.variant && (
                            <Text style={styles.checkItemVariant}>- {item.variant}</Text>
                          )}
                          {item.customizations && item.customizations.length > 0 && (
                            <Text style={styles.checkItemCustomizations}>
                              {item.customizations.join(', ')}
                            </Text>
                          )}
                        </View>
                        <Text style={styles.checkItemPrice}>
                          {item.quantity} {item.variant ? `x ${item.unit_price}` : `x ${item.unit_price}`}
                        </Text>
                      </View>
                    ))}
                    <View style={styles.checkSummary}>
                      <View style={styles.checkSummaryRow}>
                        <Text style={styles.checkSummaryLabel}>Subtotal:</Text>
                        <Text style={styles.checkSummaryValue}>₹{check.subtotal}</Text>
                      </View>
                      {selectedOrder.discount_amount > 0 && (
                        <View style={styles.checkSummaryRow}>
                          <Text style={styles.checkSummaryLabel}>Discount:</Text>
                          <Text style={[styles.checkSummaryValue, { color: '#10B981' }]}>
                            -₹{selectedOrder.discount_amount}
                </Text>
                        </View>
                      )}
                      {selectedOrder.tax_amount > 0 && (
                        <View style={styles.checkSummaryRow}>
                          <Text style={styles.checkSummaryLabel}>Tax:</Text>
                          <Text style={styles.checkSummaryValue}>₹{selectedOrder.tax_amount}</Text>
                        </View>
                      )}
                      <View style={[styles.checkSummaryRow, styles.checkTotalRow]}>
                        <Text style={styles.checkTotalLabel}>Total:</Text>
                        <Text style={styles.checkTotalValue}>₹{check.total}</Text>
                      </View>
                      <View style={styles.checkSummaryRow}>
                        <Text style={styles.checkAmountDueLabel}>Amount Due:</Text>
                        <Text style={styles.checkAmountDueValue}>₹{check.amountDue}</Text>
                      </View>
                    </View>
                  </View>
                ))}

                {/* Action Buttons */}
                {selectedOrder.status === 'pending' && (
                  <View style={styles.actionButtons}>
              <TouchableOpacity
                      style={[styles.actionButton, styles.acceptButton]}
                      onPress={() => updateOrderStatus(selectedOrder.id, 'accepted')}
              >
                      <Text style={styles.actionButtonText}>Accept Order</Text>
              </TouchableOpacity>
              <TouchableOpacity
                      style={[styles.actionButton, styles.cancelButton]}
                      onPress={() => updateOrderStatus(selectedOrder.id, 'cancelled')}
              >
                      <Text style={[styles.actionButtonText, { color: '#EF4444' }]}>
                        Cancel Order
                      </Text>
              </TouchableOpacity>
                  </View>
                )}
              </ScrollView>
            </>
          ) : (
            <View style={styles.noOrderSelected}>
              <Ionicons name="receipt-outline" size={64} color={colors.blackLight} />
              <Text style={styles.noOrderSelectedText}>Select an order to view details</Text>
            </View>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.white,
  },
  content: {
    flex: 1,
    flexDirection: 'row',
  },
  // Left Panel Styles
  leftPanel: {
    width: 400,
    borderRightWidth: 1,
    borderRightColor: colors.blackLighter,
    backgroundColor: colors.white,
  },
  tabsContainer: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: colors.blackLighter,
  },
  tab: {
    flex: 1,
    paddingVertical: spacing.md,
    alignItems: 'center',
    position: 'relative',
  },
  tabActive: {},
  tabText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.blackLight,
  },
  tabTextActive: {
    color: colors.black,
  },
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: '#10B981',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.blackLighter,
    gap: spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: colors.black,
  },
  ordersList: {
    flex: 1,
  },
  orderItem: {
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.blackLighter,
    backgroundColor: colors.white,
  },
  orderItemSelected: {
    backgroundColor: colors.blueLight,
  },
  orderItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  orderItemNumber: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.black,
  },
  orderItemAmount: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.blue,
  },
  orderItemDescription: {
    fontSize: 14,
    color: colors.black,
    marginBottom: spacing.xs,
  },
  orderItemTime: {
    fontSize: 14,
    color: colors.blackLight,
    marginBottom: spacing.xs,
  },
  orderItemServer: {
    fontSize: 14,
    color: colors.blackLight,
  },
  footer: {
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.blackLighter,
  },
  footerText: {
    fontSize: 14,
    color: colors.blackLight,
    marginBottom: spacing.xs,
  },
  footerActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  footerLink: {
    fontSize: 14,
    color: colors.blue,
    fontWeight: '600',
  },
  emptyState: {
    padding: spacing.xl,
    alignItems: 'center',
  },
  emptyStateText: {
    fontSize: 16,
    color: colors.blackLight,
  },
  // Right Panel Styles
  rightPanel: {
    flex: 1,
    backgroundColor: colors.white,
  },
  detailsTopBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.blackLighter,
  },
  newOrderButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.blue,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
  },
  newOrderButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.white,
  },
  topBarButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  topBarButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.black,
  },
  topBarIcons: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  iconButton: {
    padding: spacing.xs,
  },
  detailsContent: {
    flex: 1,
    padding: spacing.lg,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.lg,
  },
  orderHeaderNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.black,
    marginBottom: spacing.xs,
  },
  orderHeaderType: {
    fontSize: 16,
    color: colors.blackLight,
  },
  orderHeaderAmount: {
    alignItems: 'flex-end',
  },
  orderHeaderAmountValue: {
    fontSize: 32,
    fontWeight: 'bold',
    color: colors.black,
  },
  orderHeaderAmountDue: {
    fontSize: 14,
    color: colors.blackLight,
    marginTop: spacing.xs,
  },
  orderInfo: {
    marginBottom: spacing.lg,
    paddingBottom: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.blackLighter,
  },
  orderInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  orderInfoLabel: {
    fontSize: 14,
    color: colors.blackLight,
  },
  orderInfoValue: {
    fontSize: 14,
    color: colors.black,
    fontWeight: '600',
  },
  orderInfoLink: {
    fontSize: 14,
    color: colors.blue,
    fontWeight: '600',
  },
  checkContainer: {
    marginBottom: spacing.xl,
  },
  checkTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.black,
    marginBottom: spacing.md,
  },
  checkItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  checkItemLeft: {
    flex: 1,
    marginRight: spacing.md,
  },
  checkItemName: {
    fontSize: 16,
    color: colors.black,
    fontWeight: '600',
  },
  checkItemVariant: {
    fontSize: 14,
    color: colors.blackLight,
  },
  checkItemCustomizations: {
    fontSize: 14,
    color: colors.blackLight,
    fontStyle: 'italic',
  },
  checkItemPrice: {
    fontSize: 16,
    color: colors.black,
    fontWeight: '600',
  },
  checkSummary: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.blackLighter,
  },
  checkSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  checkSummaryLabel: {
    fontSize: 16,
    color: colors.blackLight,
  },
  checkSummaryValue: {
    fontSize: 16,
    color: colors.black,
    fontWeight: '600',
  },
  checkTotalRow: {
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.blackLighter,
  },
  checkTotalLabel: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.black,
  },
  checkTotalValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.black,
  },
  checkAmountDueLabel: {
    fontSize: 16,
    color: colors.blackLight,
  },
  checkAmountDueValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.blue,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.lg,
  },
  actionButton: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptButton: {
    backgroundColor: colors.blue,
  },
  cancelButton: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#EF4444',
  },
  actionButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.white,
  },
  noOrderSelected: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  noOrderSelectedText: {
    fontSize: 18,
    color: colors.blackLight,
    marginTop: spacing.md,
  },
});

