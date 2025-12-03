/**
 * AdminDashboardContent.tsx
 * 
 * WHAT: Dashboard content with KPIs, alerts, and analytics
 * WHY: Gives admin/owner a quick overview of business health
 * 
 * USES REAL APIs:
 * - GET /orders/restaurant/{id} - Today's orders & revenue
 * - GET /inventory/dashboard/{id} - Low stock & expiring alerts
 * - GET /customers/dashboard/{id} - Customer stats
 * - GET /table-management/dashboard/{id} - Table stats
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  useWindowDimensions,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors, spacing, borderRadius } from '../../styles/theme';
import { restaurantAPI, orderAPI, inventoryAPI, tableAPI, customerAPI } from '../../services/api';

// Types
interface KPIData {
  todayRevenue: number;
  todayOrders: number;
  avgOrderValue: number;
  newCustomers: number;
  revenueChange: number;
  ordersChange: number;
}

interface Alert {
  id: string;
  type: 'warning' | 'danger' | 'info';
  title: string;
  description: string;
  icon: string;
}

interface TopItem {
  name: string;
  quantity: number;
  revenue: number;
}

interface TableStats {
  totalTables: number;
  occupiedTables: number;
  availableTables: number;
  occupancyRate: number;
}

export default function AdminDashboardContent() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;

  // State
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [kpis, setKpis] = useState<KPIData>({
    todayRevenue: 0,
    todayOrders: 0,
    avgOrderValue: 0,
    newCustomers: 0,
    revenueChange: 0,
    ordersChange: 0,
  });
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [topItems, setTopItems] = useState<TopItem[]>([]);
  const [tableStats, setTableStats] = useState<TableStats>({
    totalTables: 0,
    occupiedTables: 0,
    availableTables: 0,
    occupancyRate: 0,
  });

  // Load restaurant ID on mount
  useEffect(() => {
    loadRestaurantAndData();
  }, []);

  const loadRestaurantAndData = async () => {
    try {
      // Get restaurant from API
      const restaurantRes = await restaurantAPI.getMyRestaurants();
      if (restaurantRes.data && restaurantRes.data.length > 0) {
        const restaurant = restaurantRes.data[0];
        setRestaurantId(restaurant.id);
        await loadDashboardData(restaurant.id);
      }
    } catch (error) {
      console.error('Restaurant load error:', error);
      setLoading(false);
    }
  };

  const loadDashboardData = async (resId: string) => {
    try {
      setLoading(true);

      // Parallel API calls for better performance
      const [ordersRes, inventoryRes, customerRes, tableRes] = await Promise.allSettled([
        orderAPI.getRestaurantOrders(resId),
        inventoryAPI.getDashboard(resId),
        customerAPI.getDashboard(resId),
        tableAPI.getDashboard(resId),
      ]);

      // Process Orders
      if (ordersRes.status === 'fulfilled') {
        const orders = ordersRes.value.data || [];
        const today = new Date().toISOString().split('T')[0];
        const todayOrders = orders.filter((o: any) => o.created_at?.startsWith(today));
        
        const todayRevenue = todayOrders.reduce(
          (sum: number, o: any) => sum + (parseFloat(o.total_amount) || 0),
          0
        );
        const avgOrderValue = todayOrders.length > 0 ? todayRevenue / todayOrders.length : 0;

        // Calculate top items from orders
        const itemCounts: { [key: string]: { quantity: number; revenue: number } } = {};
        todayOrders.forEach((order: any) => {
          order.items?.forEach((item: any) => {
            const name = item.name || 'Unknown';
            if (!itemCounts[name]) {
              itemCounts[name] = { quantity: 0, revenue: 0 };
            }
            itemCounts[name].quantity += item.quantity || 1;
            itemCounts[name].revenue += (item.price || 0) * (item.quantity || 1);
          });
        });

        const sortedItems = Object.entries(itemCounts)
          .map(([name, data]) => ({ name, ...data }))
          .sort((a, b) => b.quantity - a.quantity)
          .slice(0, 5);

        setTopItems(sortedItems);
        setKpis(prev => ({
          ...prev,
          todayRevenue,
          todayOrders: todayOrders.length,
          avgOrderValue: Math.round(avgOrderValue),
        }));
      }

      // Process Inventory Alerts
      const newAlerts: Alert[] = [];
      if (inventoryRes.status === 'fulfilled') {
        const inventory = inventoryRes.value.data;
        
        if (inventory?.low_stock_count > 0) {
          newAlerts.push({
            id: 'low-stock',
            type: 'danger',
            title: `${inventory.low_stock_count} Low Stock Items`,
            description: 'Items need restocking soon',
            icon: 'warning',
          });
        }

        if (inventory?.expiring_soon_count > 0) {
          newAlerts.push({
            id: 'expiring',
            type: 'warning',
            title: `${inventory.expiring_soon_count} Items Expiring`,
            description: 'Check items expiring in 7 days',
            icon: 'time-outline',
          });
        }

        // Add specific alerts from inventory
        inventory?.alerts?.forEach((alert: any, index: number) => {
          if (index < 3) { // Limit to 3 inventory alerts
            newAlerts.push({
              id: `inv-${index}`,
              type: alert.severity === 'high' ? 'danger' : 'warning',
              title: alert.item_name,
              description: alert.message,
              icon: alert.alert_type === 'low_stock' ? 'cube-outline' : 'time-outline',
            });
          }
        });
      }

      // Process Customer Stats
      if (customerRes.status === 'fulfilled') {
        const customers = customerRes.value.data;
        setKpis(prev => ({
          ...prev,
          newCustomers: customers?.new_customers || 0,
        }));

        if (customers?.at_risk_customers > 0) {
          newAlerts.push({
            id: 'at-risk',
            type: 'warning',
            title: `${customers.at_risk_customers} At-Risk Customers`,
            description: 'No orders in 30+ days',
            icon: 'people-outline',
          });
        }
      }

      // Process Table Stats
      if (tableRes.status === 'fulfilled') {
        const tables = tableRes.value.data;
        setTableStats({
          totalTables: tables?.total_tables || 0,
          occupiedTables: tables?.occupied_tables || 0,
          availableTables: tables?.available_tables || 0,
          occupancyRate: tables?.current_occupancy_rate || 0,
        });
      }

      // Set alerts or show "all good"
      if (newAlerts.length === 0) {
        newAlerts.push({
          id: 'all-good',
          type: 'info',
          title: 'All Good!',
          description: 'No issues at this time',
          icon: 'checkmark-circle',
        });
      }
      setAlerts(newAlerts);

    } catch (error) {
      console.error('Dashboard load error:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = useCallback(() => {
    if (restaurantId) {
      setRefreshing(true);
      loadDashboardData(restaurantId);
    }
  }, [restaurantId]);

  // Format currency
  const formatCurrency = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;

  // KPI Card Component
  const KPICard = ({
    title,
    value,
    change,
    icon,
    color,
  }: {
    title: string;
    value: string;
    change?: number;
    icon: string;
    color: string;
  }) => (
    <View style={[styles.kpiCard, { borderLeftColor: color }]}>
      <View style={styles.kpiHeader}>
        <View style={[styles.kpiIconContainer, { backgroundColor: color + '20' }]}>
          <Ionicons name={icon as any} size={20} color={color} />
        </View>
        {change !== undefined && change !== 0 && (
          <View
            style={[
              styles.changeBadge,
              { backgroundColor: change >= 0 ? '#10B98120' : '#EF444420' },
            ]}
          >
            <Ionicons
              name={change >= 0 ? 'arrow-up' : 'arrow-down'}
              size={10}
              color={change >= 0 ? '#10B981' : '#EF4444'}
            />
            <Text style={[styles.changeText, { color: change >= 0 ? '#10B981' : '#EF4444' }]}>
              {Math.abs(change)}%
            </Text>
          </View>
        )}
      </View>
      <Text style={styles.kpiValue}>{value}</Text>
      <Text style={styles.kpiTitle}>{title}</Text>
    </View>
  );

  // Alert Card Component
  const AlertCard = ({ alert }: { alert: Alert }) => {
    const alertColors = { danger: '#EF4444', warning: '#F59E0B', info: '#3B82F6' };
    const color = alertColors[alert.type];

    return (
      <TouchableOpacity style={[styles.alertCard, { borderLeftColor: color }]} activeOpacity={0.7}>
        <Ionicons name={alert.icon as any} size={20} color={color} />
        <View style={styles.alertContent}>
          <Text style={styles.alertTitle}>{alert.title}</Text>
          <Text style={styles.alertDescription}>{alert.description}</Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={colors.blackLight} />
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.blue} />
        <Text style={styles.loadingText}>Loading dashboard...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {/* Time Period Selector */}
      <View style={styles.dateHeader}>
        <Text style={styles.dateText}>Today's Overview</Text>
        <TouchableOpacity style={styles.dateSelector}>
          <Text style={styles.dateSelectorText}>Today</Text>
          <Ionicons name="chevron-down" size={16} color={colors.blackLight} />
        </TouchableOpacity>
      </View>

      {/* KPI Cards - 4 columns on desktop, 2 on mobile */}
      <View style={[styles.kpiGrid, isDesktop && styles.kpiGridDesktop]}>
        <View style={[styles.kpiWrapper, isDesktop && styles.kpiWrapperDesktop]}>
          <KPICard
            title="Today's Revenue"
            value={formatCurrency(kpis.todayRevenue)}
            icon="cash-outline"
            color="#1DA1F2"
          />
        </View>
        <View style={[styles.kpiWrapper, isDesktop && styles.kpiWrapperDesktop]}>
          <KPICard
            title="Orders"
            value={kpis.todayOrders.toString()}
            icon="receipt-outline"
            color="#10B981"
          />
        </View>
        <View style={[styles.kpiWrapper, isDesktop && styles.kpiWrapperDesktop]}>
          <KPICard
            title="Avg Order Value"
            value={formatCurrency(kpis.avgOrderValue)}
            icon="trending-up-outline"
            color="#8B5CF6"
          />
        </View>
        <View style={[styles.kpiWrapper, isDesktop && styles.kpiWrapperDesktop]}>
          <KPICard
            title="New Customers"
            value={kpis.newCustomers.toString()}
            icon="people-outline"
            color="#F59E0B"
          />
        </View>
      </View>

      {/* Two Column Layout for Alerts + Table Stats */}
      <View style={[styles.twoColumnLayout, !isDesktop && styles.twoColumnLayoutMobile]}>
        {/* Alerts Section */}
        <View style={[styles.columnHalf, !isDesktop && styles.columnFull]}>
          <Text style={styles.sectionTitle}>Alerts</Text>
          {alerts.map((alert) => (
            <AlertCard key={alert.id} alert={alert} />
          ))}
        </View>

        {/* Table Stats */}
        <View style={[styles.columnHalf, !isDesktop && styles.columnFull]}>
          <Text style={styles.sectionTitle}>Tables</Text>
          <View style={styles.tableStatsCard}>
            <View style={styles.tableStatRow}>
              <Text style={styles.tableStatLabel}>Total Tables</Text>
              <Text style={styles.tableStatValue}>{tableStats.totalTables}</Text>
            </View>
            <View style={styles.tableStatRow}>
              <Text style={styles.tableStatLabel}>Occupied</Text>
              <Text style={[styles.tableStatValue, { color: '#EF4444' }]}>{tableStats.occupiedTables}</Text>
            </View>
            <View style={styles.tableStatRow}>
              <Text style={styles.tableStatLabel}>Available</Text>
              <Text style={[styles.tableStatValue, { color: '#10B981' }]}>{tableStats.availableTables}</Text>
            </View>
            <View style={[styles.tableStatRow, styles.tableStatRowLast]}>
              <Text style={styles.tableStatLabel}>Occupancy Rate</Text>
              <Text style={[styles.tableStatValue, { color: colors.blue }]}>{tableStats.occupancyRate.toFixed(0)}%</Text>
            </View>
          </View>
        </View>
      </View>

      {/* Top Selling Items */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Top Selling Items (Today)</Text>
        {topItems.length > 0 ? (
          <View style={styles.topItemsCard}>
            {topItems.map((item, index) => (
              <View key={item.name} style={[styles.topItem, index < topItems.length - 1 && styles.topItemBorder]}>
                <View style={styles.topItemRank}>
                  <Text style={styles.topItemRankText}>{index + 1}</Text>
                </View>
                <View style={styles.topItemInfo}>
                  <Text style={styles.topItemName}>{item.name}</Text>
                  <Text style={styles.topItemQuantity}>{item.quantity} sold</Text>
                </View>
                <Text style={styles.topItemRevenue}>{formatCurrency(item.revenue)}</Text>
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.emptyCard}>
            <Ionicons name="restaurant-outline" size={32} color={colors.blackLighter} />
            <Text style={styles.emptyText}>No orders yet today</Text>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: spacing.md,
    fontSize: 14,
    color: colors.blackLight,
  },

  // Date Header
  dateHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  dateText: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.black,
  },
  dateSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.white,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.blackLighter,
  },
  dateSelectorText: {
    fontSize: 14,
    color: colors.black,
  },

  // KPI Grid - Full Width
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -spacing.xs,
    marginBottom: spacing.lg,
  },
  kpiGridDesktop: {},
  kpiWrapper: {
    width: '50%',
    padding: spacing.xs,
  },
  kpiWrapperDesktop: {
    width: '25%',
  },
  kpiCard: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    borderLeftWidth: 4,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  kpiHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  kpiIconContainer: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  changeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 2,
    paddingHorizontal: spacing.xs,
    borderRadius: borderRadius.sm,
  },
  changeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  kpiValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.black,
    marginBottom: 4,
  },
  kpiTitle: {
    fontSize: 13,
    color: colors.blackLight,
  },

  // Two Column Layout
  twoColumnLayout: {
    flexDirection: 'row',
    gap: spacing.lg,
    marginBottom: spacing.lg,
  },
  twoColumnLayoutMobile: {
    flexDirection: 'column',
  },
  columnHalf: {
    flex: 1,
  },
  columnFull: {
    flex: undefined,
    width: '100%',
    marginBottom: spacing.lg,
  },

  // Section
  section: {
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.black,
    marginBottom: spacing.md,
  },

  // Alerts
  alertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderLeftWidth: 4,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  alertContent: {
    flex: 1,
    marginLeft: spacing.md,
  },
  alertTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.black,
  },
  alertDescription: {
    fontSize: 12,
    color: colors.blackLight,
    marginTop: 2,
  },

  // Table Stats
  tableStatsCard: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.md,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  tableStatRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.blackLighter,
  },
  tableStatRowLast: {
    borderBottomWidth: 0,
  },
  tableStatLabel: {
    fontSize: 14,
    color: colors.blackLight,
  },
  tableStatValue: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.black,
  },

  // Top Items
  topItemsCard: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.md,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  topItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
  },
  topItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.blackLighter,
  },
  topItemRank: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.blueLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  topItemRankText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: colors.blue,
  },
  topItemInfo: {
    flex: 1,
  },
  topItemName: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.black,
  },
  topItemQuantity: {
    fontSize: 12,
    color: colors.blackLight,
  },
  topItemRevenue: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.black,
  },

  // Empty State
  emptyCard: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.md,
    padding: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    marginTop: spacing.sm,
    fontSize: 14,
    color: colors.blackLight,
  },
});