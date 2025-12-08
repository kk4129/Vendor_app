/**
 * useDashboardData Hook
 * Handles all dashboard data fetching and state management
 */

import { useState, useEffect, useCallback } from 'react';
import { restaurantAPI, inventoryAPI, customerAPI, tableAPI, analyticsAPI } from '../services/api';
import type { 
  KPIData, 
  Alert, 
  TopItem, 
  TableStats, 
  TableData, 
  CustomerSegments,
  HourlySales 
} from '../types/dashboard';

interface DashboardState {
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  restaurantId: string | null;
  kpis: KPIData;
  alerts: Alert[];
  topItems: TopItem[];
  tableStats: TableStats;
  tables: TableData[];
  customerSegments: CustomerSegments;
  salesTrend: HourlySales[];
}

const initialKPIs: KPIData = {
  revenue: 0,
  orders: 0,
  aov: 0,
  customers: 0,
  newCustomers: 0,
  revenueChange: 0,
  ordersChange: 0,
  aovChange: 0,
  customersChange: 0,
  compareTo: 'yesterday',
};

const initialTableStats: TableStats = {
  totalTables: 0,
  occupiedTables: 0,
  availableTables: 0,
  occupancyRate: 0,
};

const initialSegments: CustomerSegments = {
  vip: 0,
  regular: 0,
  atRisk: 0,
  new: 0,
  total: 0,
};

export function useDashboardData() {
  const [state, setState] = useState<DashboardState>({
    loading: true,
    refreshing: false,
    error: null,
    restaurantId: null,
    kpis: initialKPIs,
    alerts: [],
    topItems: [],
    tableStats: initialTableStats,
    tables: [],
    customerSegments: initialSegments,
    salesTrend: [],
  });

  // Load restaurant and data on mount
  useEffect(() => {
    loadRestaurantAndData();
  }, []);

  const loadRestaurantAndData = async () => {
    try {
      const restaurantRes = await restaurantAPI.getMyRestaurants();
      if (restaurantRes.data && restaurantRes.data.length > 0) {
        const restaurant = restaurantRes.data[0];
        setState(prev => ({ ...prev, restaurantId: restaurant.id }));
        await loadDashboardData(restaurant.id);
      }
    } catch (error) {
      console.error('Restaurant load error:', error);
      setState(prev => ({ 
        ...prev, 
        loading: false, 
        error: 'Failed to load restaurant data' 
      }));
    }
  };

  const loadDashboardData = async (resId: string) => {
    try {
      setState(prev => ({ ...prev, loading: true, error: null }));

      const [analyticsRes, inventoryRes, customerRes, tableRes] = await Promise.allSettled([
        analyticsAPI.getDashboard(resId),
        inventoryAPI.getDashboard(resId),
        customerAPI.getDashboard(resId),
        tableAPI.getTables(resId),
      ]);

      // Process Analytics
      let kpis = initialKPIs;
      let topItems: TopItem[] = [];
      let salesTrend: HourlySales[] = [];

      if (analyticsRes.status === 'fulfilled') {
        const analytics = analyticsRes.value.data;
        
        kpis = {
          revenue: parseFloat(analytics.kpis?.revenue) || 0,
          orders: analytics.kpis?.orders || 0,
          aov: parseFloat(analytics.kpis?.aov) || 0,
          customers: analytics.kpis?.customers || 0,
          newCustomers: analytics.kpis?.new_customers || 0,
          revenueChange: analytics.comparison?.revenue_change || 0,
          ordersChange: analytics.comparison?.orders_change || 0,
          aovChange: analytics.comparison?.aov_change || 0,
          customersChange: analytics.comparison?.customers_change || 0,
          compareTo: analytics.comparison?.compare_to || 'yesterday',
        };

        if (analytics.top_selling?.length > 0) {
          topItems = analytics.top_selling.map((item: any) => ({
            name: item.name,
            quantity: item.quantity,
            revenue: parseFloat(item.revenue) || 0,
            percentage: item.percentage || 0,
          }));
        }

        if (analytics.sales_trend?.data) {
          salesTrend = analytics.sales_trend.data;
        }
      }

      // Process Alerts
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

        inventory?.alerts?.slice(0, 3).forEach((alert: any, index: number) => {
          newAlerts.push({
            id: `inv-${index}`,
            type: alert.severity === 'high' ? 'danger' : 'warning',
            title: alert.item_name,
            description: alert.message,
            icon: alert.alert_type === 'low_stock' ? 'cube-outline' : 'time-outline',
          });
        });
      }

      // Process Customer Segments
      let customerSegments = initialSegments;
      
      if (customerRes.status === 'fulfilled') {
        const customers = customerRes.value.data;
        
        customerSegments = {
          vip: customers?.vip_customers || 0,
          regular: customers?.regular_customers || 0,
          atRisk: customers?.at_risk_customers || 0,
          new: customers?.new_customers || 0,
          total: customers?.total_customers || 0,
        };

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

      // Process Tables
      let tables: TableData[] = [];
      let tableStats = initialTableStats;

      if (tableRes.status === 'fulfilled') {
        tables = tableRes.value.data || [];
        const available = tables.filter(t => t.status === 'available').length;
        const occupied = tables.filter(t => t.status === 'occupied').length;
        const total = tables.length;
        
        tableStats = {
          totalTables: total,
          occupiedTables: occupied,
          availableTables: available,
          occupancyRate: total > 0 ? (occupied / total) * 100 : 0,
        };
      }

      // Default alert if none
      if (newAlerts.length === 0) {
        newAlerts.push({
          id: 'all-good',
          type: 'info',
          title: 'All Good!',
          description: 'No issues at this time',
          icon: 'checkmark-circle',
        });
      }

      setState(prev => ({
        ...prev,
        loading: false,
        refreshing: false,
        kpis,
        topItems,
        salesTrend,
        alerts: newAlerts,
        customerSegments,
        tables,
        tableStats,
      }));

    } catch (error) {
      console.error('Dashboard load error:', error);
      setState(prev => ({ 
        ...prev, 
        loading: false, 
        refreshing: false,
        error: 'Failed to load dashboard. Pull to refresh.' 
      }));
    }
  };

  const onRefresh = useCallback(() => {
    if (state.restaurantId) {
      setState(prev => ({ ...prev, refreshing: true }));
      loadDashboardData(state.restaurantId);
    }
  }, [state.restaurantId]);

  return {
    ...state,
    onRefresh,
  };
}