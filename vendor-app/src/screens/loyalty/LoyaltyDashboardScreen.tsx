/**
 * =============================================================================
 * LoyaltyDashboardScreen.tsx - FIXED UI
 * =============================================================================
 * 
 * FIXES:
 * - Settings gear icon now uses brand blue color
 * - KPI grid is properly responsive (1/2/4 columns)
 * - No horizontal overflow
 * - Better spacing and touch targets
 * 
 * =============================================================================
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// Components
import LoyaltyKPICard from '../../components/loyalty/LoyaltyKPICard';

// Services & Types
import { loyaltyAPI } from '../../services/loyaltyService';
import {
  LoyaltyDashboard,
  LoyaltyTransaction,
  TopCustomer,
  LoyaltyConfig,
  TRANSACTION_TYPE_CONFIG,
} from '../../types/loyalty';

// =============================================================================
// CONSTANTS
// =============================================================================

const COLORS = {
  primary: '#1a73e8',
  primaryLight: '#e8f0fe',
  success: '#22c55e',
  successLight: '#dcfce7',
  warning: '#f59e0b',
  warningLight: '#fef3c7',
  error: '#ef4444',
  errorLight: '#fee2e2',
  purple: '#8b5cf6',
  purpleLight: '#ede9fe',
  gray50: '#f9fafb',
  gray100: '#f3f4f6',
  gray200: '#e5e7eb',
  gray400: '#9ca3af',
  gray500: '#6b7280',
  gray700: '#374151',
  gray900: '#111827',
  white: '#ffffff',
};

// =============================================================================
// TYPES
// =============================================================================

export interface LoyaltyDashboardScreenProps {
  restaurantId: string;
  navigation?: any;
  onNavigate?: (screen: string, params?: any) => void;
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

const formatPoints = (points: number): string => {
  return `${points.toLocaleString('en-IN')} pts`;
};

const formatCurrency = (amount: number): string => {
  return `₹${amount.toLocaleString('en-IN')}`;
};

const formatRelativeTime = (dateString: string): string => {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

// =============================================================================
// SUB-COMPONENTS
// =============================================================================

const SectionHeader: React.FC<{
  title: string;
  onViewAll?: () => void;
}> = ({ title, onViewAll }) => (
  <View style={styles.sectionHeader}>
    <Text style={styles.sectionTitle}>{title}</Text>
    {onViewAll && (
      <TouchableOpacity 
        onPress={onViewAll} 
        style={styles.viewAllButton}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        <Text style={styles.viewAllText}>View All</Text>
        <Ionicons name="chevron-forward" size={16} color={COLORS.primary} />
      </TouchableOpacity>
    )}
  </View>
);

const TransactionItem: React.FC<{
  transaction: LoyaltyTransaction;
  onPress?: () => void;
}> = ({ transaction, onPress }) => {
  const config = TRANSACTION_TYPE_CONFIG[transaction.transaction_type];
  const isPositive = transaction.points > 0;
  
  return (
    <TouchableOpacity 
      style={styles.transactionItem}
      onPress={onPress}
      activeOpacity={onPress ? 0.7 : 1}
    >
      <View style={[styles.transactionIcon, { backgroundColor: config.backgroundColor }]}>
        <Ionicons 
          name={isPositive ? 'add' : 'remove'} 
          size={16} 
          color={config.color} 
        />
      </View>
      
      <View style={styles.transactionInfo}>
        <Text style={styles.transactionName} numberOfLines={1}>
          {transaction.customer_name || 'Customer'}
        </Text>
        <Text style={styles.transactionDesc} numberOfLines={1}>
          {transaction.description}
        </Text>
      </View>
      
      <View style={styles.transactionPoints}>
        <Text style={[
          styles.transactionPointsValue,
          { color: isPositive ? COLORS.success : COLORS.error }
        ]}>
          {isPositive ? '+' : ''}{transaction.points.toLocaleString()}
        </Text>
        <Text style={styles.transactionTime}>
          {formatRelativeTime(transaction.created_at)}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

const TopCustomerItem: React.FC<{
  customer: TopCustomer;
  onPress?: () => void;
}> = ({ customer, onPress }) => {
  const getRankStyle = (rank: number) => {
    switch (rank) {
      case 1: return { bg: '#fef3c7', icon: '🥇' };
      case 2: return { bg: '#e5e7eb', icon: '🥈' };
      case 3: return { bg: '#fed7aa', icon: '🥉' };
      default: return { bg: '#f3f4f6', icon: `${rank}` };
    }
  };
  
  const rankStyle = getRankStyle(customer.rank);
  
  return (
    <TouchableOpacity 
      style={styles.topCustomerItem}
      onPress={onPress}
      activeOpacity={onPress ? 0.7 : 1}
    >
      <View style={[styles.rankBadge, { backgroundColor: rankStyle.bg }]}>
        <Text style={styles.rankIcon}>{rankStyle.icon}</Text>
      </View>
      
      <View style={styles.topCustomerInfo}>
        <Text style={styles.topCustomerName} numberOfLines={1}>
          {customer.name || 'Customer'}
        </Text>
        <Text style={styles.topCustomerPhone}>{customer.phone}</Text>
      </View>
      
      <Text style={styles.topCustomerPoints}>
        {customer.loyalty_points.toLocaleString()} pts
      </Text>
    </TouchableOpacity>
  );
};

const EmptyState: React.FC<{
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
}> = ({ icon, title, subtitle }) => (
  <View style={styles.emptyState}>
    <Ionicons name={icon} size={40} color={COLORS.gray400} />
    <Text style={styles.emptyTitle}>{title}</Text>
    <Text style={styles.emptySubtitle}>{subtitle}</Text>
  </View>
);

// =============================================================================
// MAIN COMPONENT
// =============================================================================

const LoyaltyDashboardScreen: React.FC<LoyaltyDashboardScreenProps> = ({
  restaurantId,
  navigation,
  onNavigate,
}) => {
  const { width } = useWindowDimensions();
  
  // Responsive breakpoints
  const isMobile = width < 640;
  const isTablet = width >= 640 && width < 1024;
  const isDesktop = width >= 1024;
  
  // Data state
  const [config, setConfig] = useState<LoyaltyConfig | null>(null);
  const [dashboard, setDashboard] = useState<LoyaltyDashboard | null>(null);
  const [transactions, setTransactions] = useState<LoyaltyTransaction[]>([]);
  const [topCustomers, setTopCustomers] = useState<TopCustomer[]>([]);
  
  // UI state
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load all data
  const loadData = useCallback(async (showLoading = true) => {
    if (!restaurantId) {
      console.warn('LoyaltyDashboard: restaurantId is empty');
      return;
    }
    
    if (showLoading) setIsLoading(true);
    setError(null);
    
    try {
      const [configRes, dashboardRes, transactionsRes, topCustomersRes] = await Promise.all([
        loyaltyAPI.getConfig(restaurantId),
        loyaltyAPI.getDashboard(restaurantId),
        loyaltyAPI.getTransactions(restaurantId, { limit: 5 }),
        loyaltyAPI.getTopCustomers(restaurantId, 'points', 5),
      ]);
      
      setConfig(configRes.data);
      setDashboard(dashboardRes.data);
      setTransactions(transactionsRes.data.transactions || transactionsRes.data || []);
      setTopCustomers(topCustomersRes.data || []);
    } catch (err: any) {
      console.error('Failed to load loyalty dashboard:', err);
      setError(err.message || 'Failed to load data');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    loadData(false);
  };

  const navigateTo = (screen: string, params?: any) => {
    if (onNavigate) {
      onNavigate(screen, params);
    } else if (navigation) {
      navigation.navigate(screen, params);
    }
  };

  // Loading state
  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading loyalty program...</Text>
      </View>
    );
  }

  // Error state
  if (error) {
    return (
      <View style={styles.centerContainer}>
        <Ionicons name="alert-circle-outline" size={48} color={COLORS.error} />
        <Text style={styles.errorTitle}>Failed to Load</Text>
        <Text style={styles.errorMessage}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => loadData()}>
          <Text style={styles.retryButtonText}>Try Again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Program disabled state
  if (config && !config.loyalty_enabled) {
    return (
      <View style={styles.centerContainer}>
        <Ionicons name="gift-outline" size={64} color={COLORS.gray400} />
        <Text style={styles.disabledTitle}>Loyalty Program Disabled</Text>
        <Text style={styles.disabledMessage}>
          Enable the loyalty program to start rewarding your customers.
        </Text>
        <TouchableOpacity 
          style={styles.enableButton} 
          onPress={() => navigateTo('LoyaltySettings')}
        >
          <Ionicons name="settings-outline" size={20} color={COLORS.white} />
          <Text style={styles.enableButtonText}>Go to Settings</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Calculate KPI card width based on screen size
  const getKPICardStyle = () => {
    if (isMobile) {
      return { width: '100%' as const, marginBottom: 12 };
    }
    if (isTablet) {
      return { width: '48%' as const, marginBottom: 12 };
    }
    // Desktop: 4 cards in a row
    return { width: '24%' as const, marginBottom: 12 };
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      refreshControl={
        <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />
      }
      showsVerticalScrollIndicator={false}
    >
      {/* ============================================================= */}
      {/* HEADER - Fixed settings icon color */}
      {/* ============================================================= */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.headerTitle}>Loyalty Program</Text>
          <Text style={styles.headerSubtitle}>{config?.program_name || 'Rewards'}</Text>
        </View>
        <TouchableOpacity 
          style={styles.settingsButton} 
          onPress={() => navigateTo('LoyaltySettings')}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          {/* FIXED: Changed from gray to brand blue */}
          <Ionicons name="settings-outline" size={24} color={COLORS.primary} />
        </TouchableOpacity>
      </View>

      {/* ============================================================= */}
      {/* KPI CARDS - Responsive grid */}
      {/* ============================================================= */}
      <View style={[
        styles.kpiGrid,
        isMobile && styles.kpiGridMobile,
        isTablet && styles.kpiGridTablet,
        isDesktop && styles.kpiGridDesktop,
      ]}>
        <View style={[styles.kpiCardWrapper, getKPICardStyle()]}>
          <LoyaltyKPICard
            title="Total Members"
            value={dashboard?.total_members || 0}
            subtitle={`+${dashboard?.new_members_this_week || 0} this week`}
            icon="people-outline"
            iconColor={COLORS.primary}
            trend={dashboard?.new_members_change_percent}
            trendLabel="vs last week"
          />
        </View>
        
        <View style={[styles.kpiCardWrapper, getKPICardStyle()]}>
          <LoyaltyKPICard
            title="Points Outstanding"
            value={formatPoints(dashboard?.total_points_outstanding || 0)}
            subtitle={`${formatCurrency(dashboard?.points_outstanding_value || 0)} value`}
            icon="star-outline"
            iconColor={COLORS.warning}
          />
        </View>
        
        <View style={[styles.kpiCardWrapper, getKPICardStyle()]}>
          <LoyaltyKPICard
            title="Redeemed This Month"
            value={formatPoints(dashboard?.total_redeemed_this_month || 0)}
            subtitle={`${dashboard?.redemption_count_this_month || 0} redemptions`}
            icon="gift-outline"
            iconColor={COLORS.purple}
          />
        </View>
        
        <View style={[styles.kpiCardWrapper, getKPICardStyle()]}>
          <LoyaltyKPICard
            title="Active Rate"
            value={`${(dashboard?.active_rate || 0).toFixed(1)}%`}
            subtitle="Last 30 days"
            icon="trending-up-outline"
            iconColor={COLORS.success}
          />
        </View>
      </View>

      {/* ============================================================= */}
      {/* TODAY'S ACTIVITY */}
      {/* ============================================================= */}
      <View style={styles.todaySummary}>
        <View style={styles.todayItem}>
          <Text style={styles.todayValue}>{dashboard?.points_earned_today || 0}</Text>
          <Text style={styles.todayLabel}>Earned Today</Text>
        </View>
        <View style={styles.todayDivider} />
        <View style={styles.todayItem}>
          <Text style={styles.todayValue}>{dashboard?.points_redeemed_today || 0}</Text>
          <Text style={styles.todayLabel}>Redeemed Today</Text>
        </View>
        <View style={styles.todayDivider} />
        <View style={styles.todayItem}>
          <Text style={styles.todayValue}>{dashboard?.transactions_today || 0}</Text>
          <Text style={styles.todayLabel}>Transactions</Text>
        </View>
      </View>

      {/* ============================================================= */}
      {/* QUICK ACTIONS */}
      {/* ============================================================= */}
      <View style={[
        styles.quickActions,
        isMobile && styles.quickActionsMobile,
      ]}>
        <TouchableOpacity 
          style={styles.quickActionButton}
          onPress={() => navigateTo('LoyaltyCustomers')}
        >
          <Ionicons name="people-outline" size={22} color={COLORS.primary} />
          <Text style={styles.quickActionText}>Customers</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={styles.quickActionButton}
          onPress={() => navigateTo('LoyaltyRewards')}
        >
          <Ionicons name="gift-outline" size={22} color={COLORS.primary} />
          <Text style={styles.quickActionText}>Rewards</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={styles.quickActionButton}
          onPress={() => navigateTo('LoyaltyTransactions')}
        >
          <Ionicons name="list-outline" size={22} color={COLORS.primary} />
          <Text style={styles.quickActionText}>History</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={styles.quickActionButton}
          onPress={() => navigateTo('LoyaltyAdjust')}
        >
          <Ionicons name="add-circle-outline" size={22} color={COLORS.primary} />
          <Text style={styles.quickActionText}>Adjust</Text>
        </TouchableOpacity>
      </View>

      {/* ============================================================= */}
      {/* RECENT TRANSACTIONS */}
      {/* ============================================================= */}
      <View style={styles.section}>
        <SectionHeader 
          title="Recent Transactions" 
          onViewAll={() => navigateTo('LoyaltyTransactions')}
        />
        
        {transactions.length === 0 ? (
          <EmptyState
            icon="receipt-outline"
            title="No transactions yet"
            subtitle="Transactions will appear here when customers earn or redeem points"
          />
        ) : (
          <View style={styles.card}>
            {transactions.map((transaction, index) => (
              <React.Fragment key={transaction.id}>
                <TransactionItem
                  transaction={transaction}
                  onPress={() => navigateTo('LoyaltyTransactions', { highlight: transaction.id })}
                />
                {index < transactions.length - 1 && <View style={styles.divider} />}
              </React.Fragment>
            ))}
          </View>
        )}
      </View>

      {/* ============================================================= */}
      {/* TOP CUSTOMERS */}
      {/* ============================================================= */}
      <View style={styles.section}>
        <SectionHeader 
          title="Top Customers" 
          onViewAll={() => navigateTo('LoyaltyCustomers', { sort: 'points' })}
        />
        
        {topCustomers.length === 0 ? (
          <EmptyState
            icon="trophy-outline"
            title="No customers yet"
            subtitle="Your top loyalty members will appear here"
          />
        ) : (
          <View style={styles.card}>
            {topCustomers.map((customer, index) => (
              <React.Fragment key={customer.customer_id}>
                <TopCustomerItem
                  customer={customer}
                  onPress={() => navigateTo('CustomerDetail', { customerId: customer.customer_id })}
                />
                {index < topCustomers.length - 1 && <View style={styles.divider} />}
              </React.Fragment>
            ))}
          </View>
        )}
      </View>

      {/* ============================================================= */}
      {/* PROGRAM RULES */}
      {/* ============================================================= */}
      <View style={styles.programInfo}>
        <Text style={styles.programInfoTitle}>Program Rules</Text>
        <View style={styles.programInfoRow}>
          <Text style={styles.programInfoLabel}>Earn Rate</Text>
          <Text style={styles.programInfoValue}>
            {config?.earning_rate_points || 10} pts per ₹{config?.earning_rate_rupees || 100}
          </Text>
        </View>
        <View style={styles.programInfoRow}>
          <Text style={styles.programInfoLabel}>Redeem Rate</Text>
          <Text style={styles.programInfoValue}>
            {config?.redemption_points || 100} pts = ₹{config?.redemption_rupees || 50} off
          </Text>
        </View>
        <View style={[styles.programInfoRow, { marginBottom: 0 }]}>
          <Text style={styles.programInfoLabel}>Minimum Redeem</Text>
          <Text style={styles.programInfoValue}>
            {config?.min_redemption_points || 100} pts
          </Text>
        </View>
      </View>

      <View style={styles.bottomSpacer} />
    </ScrollView>
  );
};

// =============================================================================
// STYLES
// =============================================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.gray50,
  },
  
  contentContainer: {
    padding: 16,
    paddingBottom: 32,
  },
  
  // Center container for loading/error/disabled states
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.gray50,
    padding: 24,
  },
  
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: COLORS.gray500,
  },
  
  errorTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.gray900,
    marginTop: 12,
  },
  
  errorMessage: {
    fontSize: 14,
    color: COLORS.gray500,
    textAlign: 'center',
    marginTop: 8,
  },
  
  retryButton: {
    marginTop: 20,
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: COLORS.primary,
    borderRadius: 8,
  },
  
  retryButtonText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '600',
  },
  
  disabledTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.gray900,
    marginTop: 16,
  },
  
  disabledMessage: {
    fontSize: 14,
    color: COLORS.gray500,
    textAlign: 'center',
    marginTop: 8,
    maxWidth: 280,
  },
  
  enableButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 24,
    paddingHorizontal: 24,
    paddingVertical: 14,
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    gap: 8,
  },
  
  enableButtonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '600',
  },
  
  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  
  headerLeft: {
    flex: 1,
  },
  
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.gray900,
  },
  
  headerSubtitle: {
    fontSize: 14,
    color: COLORS.gray500,
    marginTop: 2,
  },
  
  // FIXED: Settings button with blue icon
  settingsButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.gray200,
  },
  
  // KPI Grid - Responsive
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -6,
    marginBottom: 8,
  },
  
  kpiGridMobile: {
    flexDirection: 'column',
  },
  
  kpiGridTablet: {
    justifyContent: 'space-between',
  },
  
  kpiGridDesktop: {
    justifyContent: 'space-between',
  },
  
  kpiCardWrapper: {
    paddingHorizontal: 6,
  },
  
  // Today Summary
  todaySummary: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.gray100,
  },
  
  todayItem: {
    flex: 1,
    alignItems: 'center',
  },
  
  todayValue: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.gray900,
  },
  
  todayLabel: {
    fontSize: 12,
    color: COLORS.gray500,
    marginTop: 4,
  },
  
  todayDivider: {
    width: 1,
    backgroundColor: COLORS.gray200,
    marginVertical: 4,
  },
  
  // Quick Actions
  quickActions: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  
  quickActionsMobile: {
    flexWrap: 'wrap',
  },
  
  quickActionButton: {
    flex: 1,
    minWidth: 70,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 8,
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.gray200,
    gap: 6,
  },
  
  quickActionText: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.gray700,
    textAlign: 'center',
  },
  
  // Section
  section: {
    marginBottom: 24,
  },
  
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.gray900,
  },
  
  viewAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
  },
  
  viewAllText: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: '500',
  },
  
  // Card container
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.gray100,
  },
  
  divider: {
    height: 1,
    backgroundColor: COLORS.gray100,
  },
  
  // Transaction Item
  transactionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
  },
  
  transactionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  transactionInfo: {
    flex: 1,
    marginLeft: 12,
  },
  
  transactionName: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.gray900,
  },
  
  transactionDesc: {
    fontSize: 12,
    color: COLORS.gray500,
    marginTop: 2,
  },
  
  transactionPoints: {
    alignItems: 'flex-end',
  },
  
  transactionPointsValue: {
    fontSize: 15,
    fontWeight: '700',
  },
  
  transactionTime: {
    fontSize: 11,
    color: COLORS.gray400,
    marginTop: 2,
  },
  
  // Top Customer Item
  topCustomerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
  },
  
  rankBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  rankIcon: {
    fontSize: 16,
  },
  
  topCustomerInfo: {
    flex: 1,
    marginLeft: 12,
  },
  
  topCustomerName: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.gray900,
  },
  
  topCustomerPhone: {
    fontSize: 12,
    color: COLORS.gray500,
    marginTop: 2,
  },
  
  topCustomerPoints: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primary,
  },
  
  // Empty State
  emptyState: {
    alignItems: 'center',
    padding: 32,
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.gray100,
  },
  
  emptyTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.gray500,
    marginTop: 12,
  },
  
  emptySubtitle: {
    fontSize: 12,
    color: COLORS.gray400,
    textAlign: 'center',
    marginTop: 4,
    maxWidth: 240,
  },
  
  // Program Info
  programInfo: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  
  programInfoTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.primary,
    marginBottom: 12,
  },
  
  programInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  
  programInfoLabel: {
    fontSize: 13,
    color: COLORS.gray500,
  },
  
  programInfoValue: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.gray900,
  },
  
  bottomSpacer: {
    height: 20,
  },
});

// =============================================================================
// EXPORT
// =============================================================================

export default LoyaltyDashboardScreen;
export { LoyaltyDashboardScreen };