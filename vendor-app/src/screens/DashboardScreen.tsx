/**
 * Dashboard Screen
 * Main home screen with real-time metrics and quick actions
 * Designed for all ages - large buttons, clear text, simple layout
 * 
 * FIXED: Today's Sales now only counts COMPLETED orders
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
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, typography, borderRadius } from '../styles/theme';
import { commonStyles } from '../styles/common';
import { restaurantAPI, orderAPI } from '../services/api';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface DashboardStats {
  todaySales: number;
  todayOrders: number;
  completedOrders: number;
  liveOrders: number;
  lowStockAlerts: number;
  expiringItems: number;
}

export default function DashboardScreen({ navigation }: any) {
  const [stats, setStats] = useState<DashboardStats>({
    todaySales: 0,
    todayOrders: 0,
    completedOrders: 0,
    liveOrders: 0,
    lowStockAlerts: 0,
    expiringItems: 0,
  });
  const [restaurant, setRestaurant] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      // Get restaurant info
      const restaurantRes = await restaurantAPI.getMyRestaurants();
      if (restaurantRes.data && restaurantRes.data.length > 0) {
        const rest = restaurantRes.data[0];
        setRestaurant(rest);
        
        // Get today's orders
        const ordersRes = await orderAPI.getRestaurantOrders(rest.id);
        const orders = ordersRes.data || [];
        
        const today = new Date().toISOString().split('T')[0];
        
        // All orders created today
        const todayOrders = orders.filter((o: any) => 
          o.created_at?.startsWith(today)
        );
        
        // Only COMPLETED orders for sales calculation
        const completedTodayOrders = todayOrders.filter((o: any) => 
          o.status === 'completed'
        );
        
        // Live orders (pending, accepted, preparing) - not cancelled or completed
        const liveOrders = orders.filter((o: any) => 
          ['pending', 'accepted', 'preparing', 'confirmed', 'ready', 'served'].includes(o.status)
        );
        
        // Calculate sales ONLY from completed orders
        const todaySales = completedTodayOrders.reduce((sum: number, o: any) => 
          sum + (o.total_amount || 0), 0
        );
        
        setStats({
          todaySales,
          todayOrders: todayOrders.length,
          completedOrders: completedTodayOrders.length,
          liveOrders: liveOrders.length,
          lowStockAlerts: 0, // TODO: Get from inventory API
          expiringItems: 0, // TODO: Get from inventory API
        });
      }
    } catch (error: any) {
      console.error('Dashboard load error:', error);
      Alert.alert('Error', 'Failed to load dashboard data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadDashboardData();
  };

  const StatCard = ({ 
    title, 
    value, 
    subtitle,
    icon, 
    color = colors.blue,
    onPress 
  }: {
    title: string;
    value: string | number;
    subtitle?: string;
    icon: string;
    color?: string;
    onPress?: () => void;
  }) => (
    <TouchableOpacity
      style={[styles.statCard, { borderLeftColor: color }]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={styles.statCardContent}>
        <View style={styles.statCardLeft}>
          <Text style={styles.statCardTitle}>{title}</Text>
          <Text style={[styles.statCardValue, { color }]}>
            {typeof value === 'number' && title.includes('Sales') 
              ? `₹${value.toLocaleString('en-IN')}`
              : value}
          </Text>
          {subtitle ? (
            <Text style={styles.statCardSubtitle}>{subtitle}</Text>
          ) : null}
        </View>
        <View style={[styles.statCardIcon, { backgroundColor: color + '20' }]}>
          <Ionicons name={icon as any} size={32} color={color} />
        </View>
      </View>
    </TouchableOpacity>
  );

  const QuickActionButton = ({
    title,
    icon,
    onPress,
    color = colors.blue,
  }: {
    title: string;
    icon: string;
    onPress: () => void;
    color?: string;
  }) => (
    <TouchableOpacity
      style={[styles.quickActionButton, { borderColor: color }]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={[styles.quickActionIcon, { backgroundColor: color + '20' }]}>
        <Ionicons name={icon as any} size={28} color={color} />
      </View>
      <Text style={[styles.quickActionText, { color }]}>{title}</Text>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={commonStyles.container} edges={['top']}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Good {getTimeOfDay()}! 👋</Text>
            <Text style={styles.restaurantName}>
              {restaurant?.name || 'Your Restaurant'}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.notificationButton}
            onPress={() => navigation.navigate('Settings')}
          >
            <Ionicons name="notifications-outline" size={24} color={colors.black} />
            {stats.liveOrders > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{stats.liveOrders}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* Stats Cards */}
        <View style={styles.statsContainer}>
          <StatCard
            title="Today's Sales"
            value={stats.todaySales}
            subtitle={`${stats.completedOrders} completed order${stats.completedOrders !== 1 ? 's' : ''}`}
            icon="cash-outline"
            color={colors.blue}
            onPress={() => navigation.navigate('Orders')}
          />
          <StatCard
            title="Today's Orders"
            value={stats.todayOrders}
            subtitle={stats.liveOrders > 0 ? `${stats.liveOrders} active` : undefined}
            icon="receipt-outline"
            color="#10B981"
            onPress={() => navigation.navigate('Orders')}
          />
        </View>

        {/* Live Orders Alert */}
        {stats.liveOrders > 0 && (
          <TouchableOpacity
            style={styles.alertCard}
            onPress={() => navigation.navigate('Orders')}
            activeOpacity={0.7}
          >
            <Ionicons name="alert-circle" size={24} color="#F59E0B" />
            <View style={styles.alertContent}>
              <Text style={styles.alertTitle}>
                {stats.liveOrders} Live Order{stats.liveOrders > 1 ? 's' : ''}
              </Text>
              <Text style={styles.alertSubtitle}>Tap to view and manage</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.blackLight} />
          </TouchableOpacity>
        )}

        {/* Inventory Alerts */}
        {(stats.lowStockAlerts > 0 || stats.expiringItems > 0) && (
          <View style={styles.alertsContainer}>
            {stats.lowStockAlerts > 0 && (
              <TouchableOpacity
                style={[styles.alertBadge, { backgroundColor: '#EF4444' }]}
                onPress={() => navigation.navigate('Inventory')}
                activeOpacity={0.7}
              >
                <Ionicons name="warning" size={20} color={colors.white} />
                <Text style={styles.alertBadgeText}>
                  {stats.lowStockAlerts} Low Stock
                </Text>
              </TouchableOpacity>
            )}
            {stats.expiringItems > 0 && (
              <TouchableOpacity
                style={[styles.alertBadge, { backgroundColor: '#F59E0B' }]}
                onPress={() => navigation.navigate('Inventory')}
                activeOpacity={0.7}
              >
                <Ionicons name="time-outline" size={20} color={colors.white} />
                <Text style={styles.alertBadgeText}>
                  {stats.expiringItems} Expiring Soon
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Quick Actions */}
        <View style={styles.quickActionsContainer}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.quickActionsGrid}>
            <QuickActionButton
              title="New Order"
              icon="add-circle-outline"
              color={colors.blue}
              onPress={() => navigation.navigate('POS')}
            />
            <QuickActionButton
              title="View Orders"
              icon="receipt-outline"
              color="#10B981"
              onPress={() => navigation.navigate('Orders')}
            />
            <QuickActionButton
              title="Add Menu Item"
              icon="restaurant-outline"
              color="#8B5CF6"
              onPress={() => {
                // Navigate to Menu tab, then to AddItem screen
                navigation.navigate('Menu', { screen: 'AddItem' });
              }}
            />
            <QuickActionButton
              title="Check Stock"
              icon="cube-outline"
              color="#F59E0B"
              onPress={() => navigation.navigate('Inventory')}
            />
          </View>
        </View>

        {/* AI Suggestions Placeholder */}
        <View style={styles.aiSuggestionsContainer}>
          <View style={styles.aiHeader}>
            <Ionicons name="sparkles" size={20} color={colors.blue} />
            <Text style={styles.sectionTitle}>AI Suggestions</Text>
          </View>
          <View style={styles.aiCard}>
            <Text style={styles.aiText}>
              💡 Create an offer: 5kg tomatoes expire tomorrow
            </Text>
            <TouchableOpacity
              style={styles.aiButton}
              onPress={() => Alert.alert('Coming Soon', 'AI features coming soon!')}
            >
              <Text style={styles.aiButtonText}>View Suggestion</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function getTimeOfDay(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Morning';
  if (hour < 17) return 'Afternoon';
  return 'Evening';
}

const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xl,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  greeting: {
    fontSize: 16,
    color: colors.blackLight,
    marginBottom: 4,
  },
  restaurantName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.black,
  },
  notificationButton: {
    position: 'relative',
    padding: spacing.sm,
  },
  badge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: '#EF4444',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  badgeText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: 'bold',
  },
  statsContainer: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  statCard: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statCardContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statCardLeft: {
    flex: 1,
  },
  statCardTitle: {
    fontSize: 14,
    color: colors.blackLight,
    marginBottom: spacing.xs,
  },
  statCardValue: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  statCardSubtitle: {
    fontSize: 12,
    color: colors.blackLight,
    marginTop: 4,
  },
  statCardIcon: {
    width: 56,
    height: 56,
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  alertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: '#FCD34D',
  },
  alertContent: {
    flex: 1,
    marginLeft: spacing.md,
  },
  alertTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.black,
    marginBottom: 2,
  },
  alertSubtitle: {
    fontSize: 14,
    color: colors.blackLight,
  },
  alertsContainer: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.lg,
    flexWrap: 'wrap',
  },
  alertBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.round,
    gap: spacing.xs,
  },
  alertBadgeText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '600',
  },
  quickActionsContainer: {
    marginBottom: spacing.xl,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.black,
    marginBottom: spacing.md,
  },
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  quickActionButton: {
    width: '47%',
    backgroundColor: colors.white,
    borderRadius: borderRadius.md,
    padding: spacing.lg,
    alignItems: 'center',
    borderWidth: 2,
    minHeight: 120,
    justifyContent: 'center',
  },
  quickActionIcon: {
    width: 64,
    height: 64,
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  quickActionText: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  aiSuggestionsContainer: {
    marginTop: spacing.lg,
  },
  aiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  aiCard: {
    backgroundColor: colors.blueLight,
    borderRadius: borderRadius.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.blue + '40',
  },
  aiText: {
    fontSize: 16,
    color: colors.black,
    marginBottom: spacing.md,
    lineHeight: 24,
  },
  aiButton: {
    backgroundColor: colors.blue,
    borderRadius: borderRadius.round,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    alignSelf: 'flex-start',
  },
  aiButtonText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '600',
  },
});