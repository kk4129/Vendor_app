/**
 * AdminPortal.tsx
 * 
 * WHAT: Main entry point for Admin section
 * 
 * RESPONSIVE BEHAVIOR:
 * - Mobile (≤640px): Full-screen menu → tap item → shows content
 * - Tablet/Desktop (>640px): Sidebar + Content layout
 */

import React, { useState, useLayoutEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  useWindowDimensions,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../../styles/theme';

// Import components
import AdminSidebar from './AdminSidebar';
import AdminDashboardContent from './AdminDashboardContent';

// Menu items configuration
const ADMIN_MENU_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: 'grid-outline', description: 'Overview & KPIs' },
  { id: 'reports', label: 'Reports', icon: 'bar-chart-outline', description: 'Sales & Analytics' },
  { id: 'customers', label: 'Customers', icon: 'people-outline', description: 'Customer Management' },
  { id: 'loyalty', label: 'Loyalty Program', icon: 'gift-outline', description: 'Points & Rewards' },
  { id: 'menu', label: 'Menu Management', icon: 'restaurant-outline', description: 'Items & Categories' },
  { id: 'inventory', label: 'Inventory', icon: 'cube-outline', description: 'Stock & Vendors' },
  { id: 'ai-insights', label: 'AI Insights', icon: 'sparkles-outline', description: 'Smart Suggestions' },
  { id: 'settings', label: 'Settings', icon: 'settings-outline', description: 'Restaurant Config' },
];

export default function AdminPortal({ navigation }: any) {
  const { width } = useWindowDimensions();
  
  // null = show menu list, string = show that screen's content
  const [activeScreen, setActiveScreen] = useState<string | null>(null);
  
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
    setActiveScreen(screenId);
  };

  // Go back to menu list (mobile) or POS (tablet/desktop)
  const handleBack = () => {
    if (isMobile && activeScreen) {
      // On mobile, go back to menu list
      setActiveScreen(null);
    } else {
      // On tablet/desktop, go back to POS
      navigation.navigate('Dashboard');
    }
  };

  // Go back to POS from menu list
  const handleBackToPOS = () => {
    navigation.navigate('Dashboard');
  };

  // Render content based on active screen
  const renderContent = () => {
    switch (activeScreen) {
      case 'dashboard':
        return <AdminDashboardContent />;
      default:
        return (
          <View style={styles.placeholderContainer}>
            <View style={styles.placeholderCard}>
              <Ionicons
                name={ADMIN_MENU_ITEMS.find(item => item.id === activeScreen)?.icon as any || 'grid-outline'}
                size={64}
                color={colors.blue}
              />
              <Text style={styles.placeholderTitle}>
                {ADMIN_MENU_ITEMS.find(item => item.id === activeScreen)?.label || 'Dashboard'}
              </Text>
              <Text style={styles.placeholderText}>Coming soon</Text>
            </View>
          </View>
        );
    }
  };

  // ============================================
  // MOBILE VIEW
  // ============================================
  if (isMobile) {
    // If a screen is selected, show that screen's content
    if (activeScreen) {
      return (
        <SafeAreaView style={styles.container} edges={['top']}>
          {/* Header with Back Button */}
          <View style={styles.mobileHeader}>
            <TouchableOpacity style={styles.backButtonHeader} onPress={handleBack}>
              <Ionicons name="arrow-back" size={24} color={colors.black} />
            </TouchableOpacity>
            <Text style={styles.mobileHeaderTitle}>
              {ADMIN_MENU_ITEMS.find(item => item.id === activeScreen)?.label || 'Admin'}
            </Text>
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
        <AdminSidebar
          activeScreen={activeScreen || 'dashboard'}
          onNavigate={handleNavigate}
          onBackToPOS={handleBackToPOS}
        />

        {/* Main Content Area */}
        <View style={styles.contentArea}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>
              {ADMIN_MENU_ITEMS.find(item => item.id === (activeScreen || 'dashboard'))?.label || 'Dashboard'}
            </Text>
            <Text style={styles.headerSubtitle}>
              {ADMIN_MENU_ITEMS.find(item => item.id === (activeScreen || 'dashboard'))?.description || ''}
            </Text>
          </View>

          {/* Content */}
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

  // Tablet/Desktop Styles
  layout: {
    flex: 1,
    flexDirection: 'row',
  },
  contentArea: {
    flex: 1,
    backgroundColor: '#F9FAFB',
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
});