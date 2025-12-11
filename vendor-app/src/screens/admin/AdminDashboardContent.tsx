/**
 * AdminDashboardContent.tsx
 * 
 * Main dashboard container - orchestrates layout and data flow
 * All heavy logic moved to useDashboardData hook
 * All UI components extracted to components/dashboard/
 */

import React from 'react';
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
import { colors, spacing, borderRadius } from '../../styles/theme';
import { useDashboardData } from '../../hooks/useDashboardData';
import {
  KPICard,
  AlertsSection,
  CustomerSegmentCard,
  TableGrid,
  TopSellingItems,
  SalesTrendChart,
} from '../../components/dashboard';

export default function AdminDashboardContent() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;

  const {
    loading,
    refreshing,
    error,
    kpis,
    alerts,
    topItems,
    tableStats,
    tables,
    customerSegments,
    salesTrend,
    onRefresh,
  } = useDashboardData();

  const formatCurrency = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;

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
      {/* Error Banner */}
      {error && (
        <View style={styles.errorBanner}>
          <Ionicons name="alert-circle" size={20} color="#EF4444" />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Today's Overview</Text>
        <TouchableOpacity style={styles.dateSelector}>
          <Text style={styles.dateSelectorText}>Today</Text>
          <Ionicons name="chevron-down" size={16} color={colors.blackLight} />
        </TouchableOpacity>
      </View>

      {/* KPI Cards */}
      <View style={[styles.kpiGrid, isDesktop && styles.kpiGridDesktop]}>
        <View style={[styles.kpiWrapper, isDesktop && styles.kpiWrapperDesktop]}>
          <KPICard
            title="Today's Revenue"
            value={formatCurrency(kpis.revenue)}
            change={kpis.revenueChange}
            icon="cash-outline"
            color="#10B981"
          />
        </View>
        <View style={[styles.kpiWrapper, isDesktop && styles.kpiWrapperDesktop]}>
          <KPICard
            title="Orders"
            value={kpis.orders.toString()}
            change={kpis.ordersChange}
            icon="receipt-outline"
            color="#3B82F6"
          />
        </View>
        <View style={[styles.kpiWrapper, isDesktop && styles.kpiWrapperDesktop]}>
          <KPICard
            title="Avg Order Value"
            value={formatCurrency(kpis.aov)}
            change={kpis.aovChange}
            icon="trending-up-outline"
            color="#8B5CF6"
          />
        </View>
        <View style={[styles.kpiWrapper, isDesktop && styles.kpiWrapperDesktop]}>
          <KPICard
            title="Table Occupancy"
            value={`${tableStats.occupancyRate.toFixed(0)}%`}
            subtitle={`${tableStats.occupiedTables}/${tableStats.totalTables}`}
            icon="grid-outline"
            color="#F59E0B"
          />
        </View>
        <View style={[styles.kpiWrapper, isDesktop && styles.kpiWrapperDesktop]}>
          <KPICard
            title="Customers"
            value={kpis.customers.toString()}
            change={kpis.customersChange}
            subtitle={`+${kpis.newCustomers} new`}
            icon="people-outline"
            color="#06B6D4"
          />
        </View>
      </View>

      {/* Sales Trend Chart */}
      <View style={styles.section}>
        <SalesTrendChart data={salesTrend} formatCurrency={formatCurrency} />
      </View>

      {/* Customers + Tables Row */}
      <View style={[styles.twoColumn, !isDesktop && styles.twoColumnMobile]}>
        <View style={[styles.columnHalf, !isDesktop && styles.columnFull]}>
          <CustomerSegmentCard segments={customerSegments} />
        </View>
        <View style={[styles.columnHalf, !isDesktop && styles.columnFull]}>
          <TableGrid tables={tables} stats={tableStats} />
        </View>
      </View>

      {/* Alerts */}
      <AlertsSection alerts={alerts} />

      {/* Top Selling */}
      <TopSellingItems items={topItems} formatCurrency={formatCurrency} />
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
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  errorText: {
    color: '#DC2626',
    fontSize: 14,
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  headerTitle: {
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
    width: '20%',
  },
  section: {
    marginBottom: spacing.lg,
  },
  twoColumn: {
    flexDirection: 'row',
    gap: spacing.lg,
    marginBottom: spacing.lg,
  },
  twoColumnMobile: {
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
});