/**
 * AdminPortal.tsx
 *
 * 📁 FILE PATH: src/screens/admin/AdminPortal.tsx
 * 
 * WHAT: Main entry point for Admin section
 *
 * RESPONSIVE BEHAVIOR:
 * - Mobile (≤640px): Full-screen menu → tap item → shows content
 * - Tablet/Desktop (>640px): Sidebar + Content layout
 *
 * CUSTOMER TAB INTEGRATION:
 * - Renders AdminCustomersContent for customer list
 * - Renders CustomerDetailScreen when a customer is selected
 * - Manages selectedCustomerId state for navigation
 * 
 * LOYALTY PROGRAM INTEGRATION:
 * - Renders LoyaltyNavigator for all loyalty sub-screens
 * - LoyaltyNavigator manages its own internal navigation
 * 
 * TABLE MANAGEMENT INTEGRATION (NEW):
 * - Renders TableManagementScreen for table configuration
 * - Allows restaurant owners to setup tables before using POS
 */
import * as Updates from 'expo-updates';
import React, { useState, useLayoutEffect, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  useWindowDimensions,
  ScrollView,
  TouchableOpacity,
  Platform,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors, spacing, borderRadius } from '../../styles/theme';

// Import components
import AdminSidebar from './AdminSidebar';
import AdminDashboardContent from './AdminDashboardContent';
import MenuManagement from './MenuManagement';
import { useAuth } from '../../context/AuthContext';

// =============================================================================
// CUSTOMER TAB IMPORTS (Step 7 Integration)
// =============================================================================
import { AdminCustomersContent } from './AdminCustomersContent';
import { CustomerDetailScreen } from './CustomerDetailScreen';

// =============================================================================
// LOYALTY PROGRAM IMPORT
// =============================================================================
import LoyaltyProgram from '../loyalty/tabs/LoyaltyProgram';

// =============================================================================
// TABLE MANAGEMENT IMPORT (NEW)
// =============================================================================
import { TableManagementScreen } from './tablemanagement';

// Menu items configuration
const ADMIN_MENU_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: 'grid-outline', description: 'Overview & KPIs' },
  { id: 'reports', label: 'Reports', icon: 'bar-chart-outline', description: 'Sales & Analytics' },
  { id: 'customers', label: 'Customers', icon: 'people-outline', description: 'Customer Management' },
  { id: 'loyalty', label: 'Loyalty Program', icon: 'gift-outline', description: 'Points & Rewards' },
  { id: 'menu', label: 'Menu Management', icon: 'restaurant-outline', description: 'Items & Categories' },
  { id: 'tables', label: 'Table Management', icon: 'grid', description: 'Tables & Floors' },  // NEW
  { id: 'inventory', label: 'Inventory', icon: 'cube-outline', description: 'Stock & Vendors' },
  { id: 'ai-insights', label: 'AI Insights', icon: 'sparkles-outline', description: 'Smart Suggestions' },
  { id: 'settings', label: 'Settings', icon: 'settings-outline', description: 'Restaurant Config' },
];

export default function AdminPortal({ navigation }: any) {
  const { width } = useWindowDimensions();
  
  // =============================================================================
  // AUTH CONTEXT - Get restaurantId directly from context
  // =============================================================================
  const { logout, restaurantId } = useAuth();

  // null = show menu list, string = show that screen's content
  const [activeScreen, setActiveScreen] = useState<string | null>(null);

  // =============================================================================
  // CUSTOMER TAB STATE (Step 7 Integration)
  // =============================================================================
  /**
   * Selected customer ID for detail view
   * - null: Show customer list (AdminCustomersContent)
   * - string: Show customer detail (CustomerDetailScreen)
   */
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);

  const isMobile = width < 640;

  // Hide bottom tabs on mobile
  useLayoutEffect(() => {
    if (isMobile) {
      navigation.setOptions({ tabBarStyle: { display: 'none' } });
    } else {
      navigation.setOptions({
        tabBarStyle: {
          borderTopWidth: 1,
          borderTopColor: colors.blackLighter,
          paddingBottom: 8,
          paddingTop: 8,
          height: 70,
        },
      });
    }

    return () => {
      navigation.setOptions({
        tabBarStyle: {
          borderTopWidth: 1,
          borderTopColor: colors.blackLighter,
          paddingBottom: 8,
          paddingTop: 8,
          height: 70,
        },
      });
    };
  }, [isMobile, navigation]);

  // Navigate to a screen
  const handleNavigate = (screenId: string) => {
    // =============================================================================
    // RESET CUSTOMER SELECTION WHEN CHANGING SCREENS (Step 7 Integration)
    // =============================================================================
    // Clear selected customer when navigating to a different screen
    if (screenId !== 'customers') {
      setSelectedCustomerId(null);
    }

    setActiveScreen(screenId);
  };

  // Go back to menu list (mobile) or POS (tablet/desktop)
  const handleBack = () => {
    // =============================================================================
    // HANDLE CUSTOMER DETAIL BACK NAVIGATION (Step 7 Integration)
    // =============================================================================
    // If viewing customer detail, go back to customer list first
    if (activeScreen === 'customers' && selectedCustomerId) {
      setSelectedCustomerId(null);
      return;
    }

    // =============================================================================
    // LOYALTY: Let LoyaltyNavigator handle its own back navigation
    // On mobile, just go back to menu list
    // =============================================================================
    if (isMobile && activeScreen) {
      setActiveScreen(null);
    } else {
      navigation.navigate('Dashboard');
    }
  };

  // Go back to POS from menu list
  const handleBackToPOS = () => {
    navigation.navigate('Dashboard');
  };

  // Logout handler
  const handleLogout = () => {
    if (Platform.OS === 'web') {
      const confirmed = window.confirm('Are you sure you want to logout?');
      if (confirmed) {
        logout();
      }
    } else {
      Alert.alert('Logout', 'Are you sure you want to logout?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Logout', style: 'destructive', onPress: () => logout() },
      ]);
    }
  };

  // =============================================================================
  // RENDER CONTENT (Modified for Customer Tab, Loyalty Program & Table Management)
  // =============================================================================
  /**
   * Render content based on active screen
   * Customer tab has two views:
   * 1. Customer List (AdminCustomersContent) - when selectedCustomerId is null
   * 2. Customer Detail (CustomerDetailScreen) - when selectedCustomerId is set
   * 
   * Loyalty tab:
   * - LoyaltyNavigator manages its own internal navigation
   * 
   * Table Management tab (NEW):
   * - TableManagementScreen for configuring tables
   */
  const renderContent = () => {
    switch (activeScreen) {
      case 'dashboard':
        return <AdminDashboardContent />;

      case 'menu':
        return <MenuManagement />;

      // =============================================================================
      // CUSTOMER TAB CASE (Step 7 Integration)
      // =============================================================================
      case 'customers':
        // If a customer is selected, show detail screen
        if (selectedCustomerId) {
          return (
            <CustomerDetailScreen
              customerId={selectedCustomerId}
              onBack={() => setSelectedCustomerId(null)}
            />
          );
        }
        // Otherwise, show customer list
        return (
          <AdminCustomersContent
            onCustomerSelect={(customerId: string) => setSelectedCustomerId(customerId)}
          />
        );

      // =============================================================================
      // LOYALTY PROGRAM CASE
      // =============================================================================
      case 'loyalty':
  // Check if user has a restaurant
  if (!restaurantId) {
    return (
      <View style={styles.placeholderContainer}>
        <View style={styles.placeholderCard}>
          <Ionicons name="business-outline" size={64} color={colors.blue} />
          <Text style={styles.placeholderTitle}>No Restaurant Found</Text>
          <Text style={styles.placeholderText}>
            Please create a restaurant first to use the Loyalty Program.
          </Text>
        </View>
      </View>
    );
  }
  return (
    <LoyaltyProgram
      restaurantId={restaurantId}
      onBack={() => {
        if (isMobile) {
          setActiveScreen(null);
        } else {
          handleBackToPOS();
        }
      }}
    />
  );
      // =============================================================================
      // TABLE MANAGEMENT CASE (NEW)
      // =============================================================================
      case 'tables':
        // Check if user has a restaurant
        if (!restaurantId) {
          return (
            <View style={styles.placeholderContainer}>
              <View style={styles.placeholderCard}>
                <Ionicons name="business-outline" size={64} color={colors.blue} />
                <Text style={styles.placeholderTitle}>No Restaurant Found</Text>
                <Text style={styles.placeholderText}>
                  Please create a restaurant first to manage tables.
                </Text>
              </View>
            </View>
          );
        }
        return (
          <TableManagementScreen
            restaurantId={restaurantId}
            onBack={() => {
              if (isMobile) {
                setActiveScreen(null);
              }
            }}
            isMobile={isMobile}
          />
        );

      default:
        return (
          <View style={styles.placeholderContainer}>
            <View style={styles.placeholderCard}>
              <Ionicons
                name={
                  (ADMIN_MENU_ITEMS.find((item) => item.id === activeScreen)
                    ?.icon as any) || 'grid-outline'
                }
                size={64}
                color={colors.blue}
              />
              <Text style={styles.placeholderTitle}>
                {ADMIN_MENU_ITEMS.find((item) => item.id === activeScreen)?.label ||
                  'Dashboard'}
              </Text>
              <Text style={styles.placeholderText}>Coming soon</Text>
            </View>
          </View>
        );
    }
  };

  // =============================================================================
  // GET HEADER TITLE (Modified for Customer Detail, Loyalty & Tables)
  // =============================================================================
  /**
   * Get the header title for mobile view
   * Shows "Customer Detail" when viewing a customer
   * Shows "Loyalty Program" when in loyalty section (but LoyaltyNavigator has its own header)
   * Shows "Table Management" when in tables section
   */
  const getHeaderTitle = (): string => {
    if (activeScreen === 'customers' && selectedCustomerId) {
      return 'Customer Detail';
    }
    // Note: Loyalty screens have their own headers, this is just a fallback
    if (activeScreen === 'loyalty') {
      return 'Loyalty Program';
    }
    // Table Management has its own header
    if (activeScreen === 'tables') {
      return 'Table Management';
    }
    return ADMIN_MENU_ITEMS.find((item) => item.id === activeScreen)?.label || 'Admin';
  };

  // =============================================================================
  // CHECK IF SCREEN HAS ITS OWN HEADER (Modified for Table Management)
  // =============================================================================
  /**
   * Some screens (like Loyalty, Tables) have their own headers
   * Don't show the AdminPortal header for these screens on mobile
   */
  const screenHasOwnHeader = (): boolean => {
    return activeScreen === 'loyalty' || activeScreen === 'tables';
  };

  // ============================================
  // MOBILE VIEW
  // ============================================
  if (isMobile) {
    // If a screen is selected, show that screen's content
    if (activeScreen) {
      // =============================================================================
      // LOYALTY & TABLES: Don't show AdminPortal header, they have their own
      // =============================================================================
      if (screenHasOwnHeader()) {
        return (
          <SafeAreaView style={styles.container} edges={['top']}>
            {renderContent()}
          </SafeAreaView>
        );
      }

      return (
        <SafeAreaView style={styles.container} edges={['top']}>
          {/* Header with Back Button */}
          <View style={styles.mobileHeader}>
            <TouchableOpacity style={styles.backButtonHeader} onPress={handleBack}>
              <Ionicons name="arrow-back" size={24} color={colors.black} />
            </TouchableOpacity>
            <Text style={styles.mobileHeaderTitle}>{getHeaderTitle()}</Text>
            <View style={styles.headerSpacer} />
          </View>

          {/* Content */}
          {renderContent()}
        </SafeAreaView>
      );
    }

    // Show menu list
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        {/* Header */}
        <View style={styles.mobileHeader}>
          <TouchableOpacity style={styles.backButtonHeader} onPress={handleBackToPOS}>
            <Ionicons name="arrow-back" size={24} color={colors.black} />
          </TouchableOpacity>
          <Text style={styles.mobileHeaderTitle}>Admin Panel</Text>
          <View style={styles.headerSpacer} />
        </View>

        {/* Menu List */}
        <ScrollView style={styles.mobileMenuList} showsVerticalScrollIndicator={false}>
          {ADMIN_MENU_ITEMS.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={styles.mobileMenuItem}
              onPress={() => handleNavigate(item.id)}
              activeOpacity={0.7}
            >
              <View style={styles.mobileMenuIcon}>
                <Ionicons name={item.icon as any} size={24} color={colors.blue} />
              </View>
              <View style={styles.mobileMenuText}>
                <Text style={styles.mobileMenuLabel}>{item.label}</Text>
                <Text style={styles.mobileMenuDescription}>{item.description}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.blackLight} />
            </TouchableOpacity>
          ))}

          {/* Logout Button - Mobile */}
          <TouchableOpacity
            style={styles.mobileLogoutButton}
            onPress={handleLogout}
            activeOpacity={0.7}
          >
            <View style={styles.mobileLogoutIcon}>
              <Ionicons name="log-out-outline" size={24} color="#EF4444" />
            </View>
            <View style={styles.mobileMenuText}>
              <Text style={styles.mobileLogoutLabel}>Logout</Text>
              <Text style={styles.mobileMenuDescription}>Sign out of your account</Text>
            </View>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ============================================
  // TABLET/DESKTOP VIEW: Sidebar + Content
  // ============================================
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.layout}>
        {/* Sidebar */}
        {/* Sidebar */}
        <View style={styles.sidebarWrapper}>
          {/* Scrollable Sidebar Content */}
          <ScrollView style={styles.sidebarScroll} showsVerticalScrollIndicator={false}>
            <AdminSidebar
              activeScreen={activeScreen || 'dashboard'}
              onNavigate={handleNavigate}
              onBackToPOS={handleBackToPOS}
            />
          </ScrollView>

          {/* Logout Button - Fixed at Bottom */}
          <View style={styles.sidebarFooter}>
            <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
              <Ionicons name="log-out-outline" size={20} color="#EF4444" />
              <Text style={styles.logoutText}>Logout</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Main Content Area */}
        <View style={styles.contentArea}>
          {/* Content - No header here, each screen has its own */}
          {activeScreen ? renderContent() : <AdminDashboardContent />}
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

  // Mobile Styles
  mobileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.blackLighter,
    backgroundColor: colors.white,
  },
  backButtonHeader: {
    padding: spacing.sm,
    marginLeft: -spacing.sm,
  },
  mobileHeaderTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.black,
  },
  headerSpacer: {
    width: 40,
  },
  mobileMenuList: {
    flex: 1,
  },
  mobileMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.blackLighter,
  },
  mobileMenuIcon: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.md,
    backgroundColor: colors.blueLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  mobileMenuText: {
    flex: 1,
  },
  mobileMenuLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.black,
    marginBottom: 2,
  },
  mobileMenuDescription: {
    fontSize: 14,
    color: colors.blackLight,
  },

  // Mobile Logout Button
  mobileLogoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
    marginTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.blackLighter,
  },
  mobileLogoutIcon: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.md,
    backgroundColor: '#FEE2E2',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  mobileLogoutLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#EF4444',
    marginBottom: 2,
  },

  // Tablet/Desktop Styles
  layout: {
    flex: 1,
    flexDirection: 'row',
  },
  sidebarWrapper: {
    width: 250,
    backgroundColor: colors.white,
    borderRightWidth: 1,
    borderRightColor: colors.blackLighter,
    flexDirection: 'column',
  },
  contentArea: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    overflow: 'scroll',
  },
  header: {
    padding: spacing.lg,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.blackLighter,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.black,
  },
  headerSubtitle: {
    fontSize: 14,
    color: colors.blackLight,
    marginTop: spacing.xs,
  },

  // Placeholder
  placeholderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  placeholderCard: {
    alignItems: 'center',
    padding: spacing.xl,
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.blackLighter,
  },
  placeholderTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.black,
    marginTop: spacing.md,
  },
  placeholderText: {
    fontSize: 14,
    color: colors.blackLight,
    marginTop: spacing.sm,
  },

  // Sidebar Footer (Desktop/Tablet)
  sidebarFooter: {
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.blackLighter,
    backgroundColor: colors.white, // Ensure solid background
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: borderRadius.md,
    gap: 12,
  },
  logoutText: {
    fontSize: 14,
    color: '#EF4444',
    fontWeight: '500',
  },

  sidebarScroll: {
    flex: 1,
  },
});