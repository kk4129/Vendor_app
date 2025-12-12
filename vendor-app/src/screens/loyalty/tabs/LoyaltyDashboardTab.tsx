/**
 * =============================================================================
 * LoyaltyDashboardTab.tsx - Dashboard Tab with Auto-Refresh Support
 * =============================================================================
 * 
 * Location: src/screens/loyalty/tabs/LoyaltyDashboardTab.tsx
 * 
 * Updated: Removed "Manage Rewards" quick action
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

// Services & Types
import { loyaltyAPI } from '../../../services/loyaltyService';
import type { LoyaltyConfig, LoyaltyCustomer, LoyaltyDashboard } from '../../../types/loyalty';

// =============================================================================
// DESIGN TOKENS
// =============================================================================

const COLORS = {
  blue: '#2563eb',
  blueLight: '#eff6ff',
  green: '#22c55e',
  greenLight: '#dcfce7',
  yellow: '#eab308',
  yellowLight: '#fef9c3',
  orange: '#f97316',
  purple: '#8b5cf6',
  purpleLight: '#f3e8ff',
  red: '#ef4444',
  white: '#ffffff',
  gray50: '#f9fafb',
  gray100: '#f3f4f6',
  gray200: '#e5e7eb',
  gray300: '#d1d5db',
  gray400: '#9ca3af',
  gray500: '#6b7280',
  gray600: '#4b5563',
  gray700: '#374151',
  gray900: '#111827',
};

// =============================================================================
// TYPES
// =============================================================================


export interface LoyaltyDashboardTabProps {
  restaurantId: string;
  config: LoyaltyConfig | null;
  onConfigLoaded: (config: LoyaltyConfig) => void;
  onOpenAdjust: (customer?: LoyaltyCustomer) => void;
  onNavigateToTab: (tab: string) => void;
  refreshKey?: number;
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

const formatNumber = (num: number): string => {
  if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
  return num.toLocaleString('en-IN');
};

// =============================================================================
// MAIN COMPONENT
// =============================================================================

const LoyaltyDashboardTab: React.FC<LoyaltyDashboardTabProps> = ({
  restaurantId,
  config,
  onConfigLoaded,
  onOpenAdjust,
  onNavigateToTab,
  refreshKey = 0,
}) => {
  const { width } = useWindowDimensions();
  const isMobile = width < 640;

  // State
  const [dashboard, setDashboard] = useState<LoyaltyDashboard | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load dashboard data
  const loadDashboard = useCallback(async (showRefreshIndicator = false) => {
    if (!restaurantId) return;

    if (showRefreshIndicator) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setError(null);

    try {
      // Load config if not already loaded
      if (!config) {
        const configRes = await loyaltyAPI.getConfig(restaurantId);
        const configData = configRes.data || configRes;
        onConfigLoaded(configData);
      }

      // Load dashboard stats
      const dashboardRes = await loyaltyAPI.getDashboard(restaurantId);
      const dashboardData = dashboardRes.data || dashboardRes;
      setDashboard(dashboardData);

    } catch (err: any) {
      console.error('Failed to load dashboard:', err);
      setError('Failed to load dashboard data');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [restaurantId, config, onConfigLoaded]);

  // Initial load
  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  // Refresh when refreshKey changes
  useEffect(() => {
    if (refreshKey > 0) {
      loadDashboard(true);
    }
  }, [refreshKey]);

  // Pull to refresh
  const handleRefresh = () => {
    loadDashboard(true);
  };

  // Loading state
  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={COLORS.blue} />
        <Text style={styles.loadingText}>Loading dashboard...</Text>
      </View>
    );
  }

  // Error state
  if (error) {
    return (
      <View style={styles.centerContainer}>
        <Ionicons name="alert-circle-outline" size={48} color={COLORS.red} />
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => loadDashboard()}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={handleRefresh}
          colors={[COLORS.blue]}
          tintColor={COLORS.blue}
        />
      }
    >
      {/* KPI Cards */}
      <View style={[styles.kpiGrid, isMobile && styles.kpiGridMobile]}>
        {/* Total Members */}
        <View style={[styles.kpiCard, isMobile && styles.kpiCardMobile]}>
          <View style={[styles.kpiIcon, { backgroundColor: COLORS.blueLight }]}>
            <Ionicons name="people" size={20} color={COLORS.blue} />
          </View>
          <Text style={styles.kpiValue}>{formatNumber(dashboard?.total_members || 0)}</Text>
          <Text style={styles.kpiLabel}>Total Members</Text>
          {(dashboard?.new_members_this_week || 0) > 0 && (
            <View style={styles.kpiTrend}>
              <Ionicons name="arrow-up" size={12} color={COLORS.green} />
              <Text style={styles.kpiTrendText}>+{dashboard?.new_members_this_week} this week</Text>
            </View>
          )}
        </View>

        {/* Points Outstanding */}
        <View style={[styles.kpiCard, isMobile && styles.kpiCardMobile]}>
          <View style={[styles.kpiIcon, { backgroundColor: COLORS.yellowLight }]}>
            <Ionicons name="star" size={20} color={COLORS.yellow} />
          </View>
          <Text style={styles.kpiValue}>{formatNumber(dashboard?.total_points_outstanding || 0)}</Text>
          <Text style={styles.kpiLabel}>Points Outstanding</Text>
        </View>

       {/* Active Rate */}
        <View style={[styles.kpiCard, isMobile && styles.kpiCardMobile]}>
          <View style={[styles.kpiIcon, { backgroundColor: COLORS.greenLight }]}>
            <Ionicons name="pulse" size={20} color={COLORS.green} />
          </View>
          <Text style={styles.kpiValue}>{(dashboard?.active_rate || 0).toFixed(0)}%</Text>
          <Text style={styles.kpiLabel}>Active Rate</Text>
          <Text style={styles.kpiSubtext}>{(dashboard?.redemption_rate || 0).toFixed(0)}% redemption rate</Text>
        </View>

        {/* Redeemed This Month */}
        <View style={[styles.kpiCard, isMobile && styles.kpiCardMobile]}>
          <View style={[styles.kpiIcon, { backgroundColor: COLORS.purpleLight }]}>
            <Ionicons name="gift" size={20} color={COLORS.purple} />
          </View>
          <Text style={styles.kpiValue}>{formatNumber(dashboard?.total_redeemed_this_month || 0)}</Text>
          <Text style={styles.kpiLabel}>Redeemed (Month)</Text>
        </View>
      </View>

      {/* Today's Activity */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Today's Activity</Text>
        <View style={styles.todayCard}>
          <View style={styles.todayItem}>
            <Ionicons name="add-circle" size={24} color={COLORS.green} />
            <Text style={styles.todayValue}>{formatNumber(dashboard?.points_earned_today || 0)}</Text>
            <Text style={styles.todayLabel}>Points Earned</Text>
          </View>
          <View style={styles.todayDivider} />
          <View style={styles.todayItem}>
            <Ionicons name="remove-circle" size={24} color={COLORS.blue} />
            <Text style={styles.todayValue}>{formatNumber(dashboard?.points_redeemed_today || 0)}</Text>
            <Text style={styles.todayLabel}>Points Redeemed</Text>
          </View>
        </View>
      </View>

      {/* Quick Actions */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.quickActions}>
          <TouchableOpacity 
            style={styles.quickAction} 
            onPress={() => onNavigateToTab('customers')}
          >
            <View style={[styles.quickActionIcon, { backgroundColor: COLORS.blueLight }]}>
              <Ionicons name="people" size={22} color={COLORS.blue} />
            </View>
            <Text style={styles.quickActionText}>View Customers</Text>
            <Ionicons name="chevron-forward" size={18} color={COLORS.gray400} />
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.quickAction} 
            onPress={() => onOpenAdjust()}
          >
            <View style={[styles.quickActionIcon, { backgroundColor: COLORS.purpleLight }]}>
              <Ionicons name="create" size={22} color={COLORS.purple} />
            </View>
            <Text style={styles.quickActionText}>Adjust Points</Text>
            <Ionicons name="chevron-forward" size={18} color={COLORS.gray400} />
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.quickAction} 
            onPress={() => onNavigateToTab('transactions')}
          >
            <View style={[styles.quickActionIcon, { backgroundColor: COLORS.yellowLight }]}>
              <Ionicons name="receipt" size={22} color={COLORS.yellow} />
            </View>
            <Text style={styles.quickActionText}>View History</Text>
            <Ionicons name="chevron-forward" size={18} color={COLORS.gray400} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Program Rules */}
      {config && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Program Rules</Text>
          <View style={styles.rulesCard}>
            <View style={styles.ruleItem}>
              <Ionicons name="wallet-outline" size={18} color={COLORS.gray500} />
              <Text style={styles.ruleText}>
                Earn {config.earning_rate_points || 1} point per ₹{config.earning_rate_rupees || 100} spent
              </Text>
            </View>
            <View style={styles.ruleItem}>
              <Ionicons name="gift-outline" size={18} color={COLORS.gray500} />
              <Text style={styles.ruleText}>
                Redeem {config.redemption_points || 100} points for ₹{config.redemption_rupees || 10} off
              </Text>
            </View>
            <View style={styles.ruleItem}>
              <Ionicons name="flag-outline" size={18} color={COLORS.gray500} />
              <Text style={styles.ruleText}>
                Minimum {config.min_redemption_points || 100} points to redeem
              </Text>
            </View>
          </View>
        </View>
      )}

      <View style={{ height: 24 }} />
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
  scrollContent: {
    padding: 16,
  },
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
  errorText: {
    marginTop: 12,
    fontSize: 15,
    color: COLORS.gray700,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 16,
    paddingHorizontal: 24,
    paddingVertical: 10,
    backgroundColor: COLORS.blue,
    borderRadius: 8,
  },
  retryButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.white,
  },

  // KPI Grid
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  kpiGridMobile: {
    gap: 10,
  },
  kpiCard: {
    flex: 1,
    minWidth: '22%',
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.gray100,
  },
  kpiCardMobile: {
    minWidth: '46%',
  },
  kpiIcon: {
    width: 36,
    height: 36,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  kpiValue: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.gray900,
  },
  kpiLabel: {
    fontSize: 13,
    color: COLORS.gray500,
    marginTop: 2,
  },
  kpiSubtext: {
    fontSize: 11,
    color: COLORS.gray400,
    marginTop: 4,
  },
  kpiTrend: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    gap: 2,
  },
  kpiTrendText: {
    fontSize: 11,
    color: COLORS.green,
    fontWeight: '500',
  },

  // Sections
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.gray900,
    marginBottom: 12,
  },

  // Today's Activity
  todayCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.gray100,
  },
  todayItem: {
    flex: 1,
    alignItems: 'center',
  },
  todayValue: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.gray900,
    marginTop: 8,
  },
  todayLabel: {
    fontSize: 13,
    color: COLORS.gray500,
    marginTop: 4,
  },
  todayDivider: {
    width: 1,
    backgroundColor: COLORS.gray200,
    marginHorizontal: 16,
  },

  // Quick Actions
  quickActions: {
    gap: 10,
  },
  quickAction: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.gray100,
  },
  quickActionIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickActionText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
    color: COLORS.gray700,
    marginLeft: 12,
  },

  // Rules
  rulesCard: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.gray100,
    gap: 12,
  },
  ruleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  ruleText: {
    fontSize: 14,
    color: COLORS.gray700,
  },
});

export default LoyaltyDashboardTab;