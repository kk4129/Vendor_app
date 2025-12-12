/**
 * =============================================================================
 * LoyaltyProgram.tsx - Main Loyalty Program Container
 * =============================================================================
 * 
 * Location: src/screens/loyalty/LoyaltyProgram.tsx
 * 
 * Features:
 * - Horizontal tab navigation (Dashboard, Customers, Transactions, Settings)
 * - Header with back button and program name
 * - Settings shortcut in header
 * - Manages shared state (config, adjust modal)
 * - Responsive tab bar
 * 
 * Updated: Removed Rewards tab
 * 
 * =============================================================================
 */

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  SafeAreaView,
  Platform,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// Tab Components
import {
  LoyaltyDashboardTab,
  LoyaltyCustomersTab,
  LoyaltyTransactionsTab,
  LoyaltySettingsTab,
} from '../tabs';

// Components - adjust path based on your structure
import { AdjustPointsModal } from '../../../components/loyalty';

// Types - adjust path based on your structure
import type { LoyaltyConfig, LoyaltyCustomer } from '../../../types/loyalty';
import loyaltyAPI from '../../../services/loyaltyService';

// =============================================================================
// DESIGN TOKENS
// =============================================================================

const COLORS = {
  blue: '#2563eb',
  blueLight: '#eff6ff',
  white: '#ffffff',
  gray50: '#f9fafb',
  gray100: '#f3f4f6',
  gray200: '#e5e7eb',
  gray400: '#9ca3af',
  gray500: '#6b7280',
  gray600: '#4b5563',
  gray700: '#374151',
  gray900: '#111827',
};

// =============================================================================
// TYPES
// =============================================================================

interface LoyaltyProgramProps {
  restaurantId: string;
  onBack: () => void;
}

type TabId = 'dashboard' | 'customers' | 'transactions' | 'settings';

interface Tab {
  id: TabId;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}

// =============================================================================
// CONSTANTS
// =============================================================================

const TABS: Tab[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'grid-outline' },
  { id: 'customers', label: 'Customers', icon: 'people-outline' },
  { id: 'transactions', label: 'History', icon: 'receipt-outline' },
  { id: 'settings', label: 'Settings', icon: 'settings-outline' },
];

// =============================================================================
// MAIN COMPONENT
// =============================================================================

const LoyaltyProgram: React.FC<LoyaltyProgramProps> = ({
  restaurantId,
  onBack,
}) => {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  
  // State
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [config, setConfig] = useState<LoyaltyConfig | null>(null);
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<LoyaltyCustomer | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  // Handle config update from settings or dashboard
  const handleConfigUpdate = useCallback((newConfig: LoyaltyConfig) => {
    setConfig(newConfig);
  }, []);

  // Handle opening adjust modal
  const handleOpenAdjust = useCallback((customer?: LoyaltyCustomer) => {
    if (customer) {
      setSelectedCustomer(customer);
    }
    setShowAdjustModal(true);
  }, []);

  // Handle closing adjust modal
  const handleCloseAdjust = useCallback(() => {
    setShowAdjustModal(false);
    setSelectedCustomer(null);
  }, []);

  const handleRefreshNeeded = useCallback(() => {
    setRefreshKey(prev => prev + 1);
  }, []);

  // Handle tab navigation from child components
  const handleNavigateToTab = useCallback((tab: string) => {
    if (TABS.find(t => t.id === tab)) {
      setActiveTab(tab as TabId);
    }
  }, []);

  // Render active tab content
  const renderTabContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <LoyaltyDashboardTab
            restaurantId={restaurantId}
            config={config}
            onConfigLoaded={handleConfigUpdate}
            onOpenAdjust={handleOpenAdjust}
            onNavigateToTab={handleNavigateToTab}
            refreshKey={refreshKey}
          />
        );
      case 'customers':
        return (
          <LoyaltyCustomersTab
            restaurantId={restaurantId}
            onOpenAdjust={handleOpenAdjust}
            refreshKey={refreshKey}
          />
        );
      case 'transactions':
        return (
          <LoyaltyTransactionsTab
            restaurantId={restaurantId}
          />
        );
      case 'settings':
        return (
          <LoyaltySettingsTab
            restaurantId={restaurantId}
            onConfigUpdate={handleConfigUpdate}
          />
        );
      default:
        return null;
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={onBack}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="arrow-back" size={24} color={COLORS.gray900} />
            </TouchableOpacity>
            <View style={styles.headerTitleContainer}>
              <Text style={styles.headerTitle}>
                {config?.program_name || 'Loyalty Program'}
              </Text>
              {config && (
                <View style={styles.headerBadge}>
                  <View style={styles.headerBadgeDot} />
                  <Text style={styles.headerBadgeText}>Active</Text>
                </View>
              )}
            </View>
          </View>
          
          {/* Settings shortcut (only show if not on settings tab) */}
          {activeTab !== 'settings' && (
            <TouchableOpacity
              style={styles.settingsButton}
              onPress={() => setActiveTab('settings')}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="settings-outline" size={22} color={COLORS.blue} />
            </TouchableOpacity>
          )}
        </View>

        {/* Tab Bar */}
        <View style={styles.tabBar}>
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[styles.tab, isActive && styles.tabActive]}
                onPress={() => setActiveTab(tab.id)}
                activeOpacity={0.7}
              >
                <Ionicons
                  name={isActive ? tab.icon.replace('-outline', '') as any : tab.icon}
                  size={isMobile ? 20 : 18}
                  color={isActive ? COLORS.blue : COLORS.gray500}
                />
                <Text
                  style={[styles.tabLabel, isActive && styles.tabLabelActive]}
                  numberOfLines={1}
                >
                  {tab.label}
                </Text>
                {isActive && <View style={styles.tabIndicator} />}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Tab Content */}
        <View style={styles.content}>
          {renderTabContent()}
        </View>

        <AdjustPointsModal
          visible={showAdjustModal}
          onClose={handleCloseAdjust}
          onSuccess={handleRefreshNeeded}
          customer={selectedCustomer}
          restaurantId={restaurantId}
        />
      </View>
    </SafeAreaView>
  );
};

// =============================================================================
// STYLES
// =============================================================================

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.white,
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
  },
  
  container: {
    flex: 1,
    backgroundColor: COLORS.gray50,
  },
  
  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gray100,
  },
  
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  
  backButton: {
    padding: 4,
    marginRight: 12,
  },
  
  headerTitleContainer: {
    flex: 1,
  },
  
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.gray900,
  },
  
  headerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  
  headerBadgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#22c55e',
    marginRight: 4,
  },
  
  headerBadgeText: {
    fontSize: 11,
    fontWeight: '500',
    color: '#22c55e',
  },
  
  settingsButton: {
    padding: 8,
    backgroundColor: COLORS.blueLight,
    borderRadius: 8,
  },
  
  // Tab Bar
  tabBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gray200,
  },
  
  tab: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 4,
    position: 'relative',
  },
  
  tabActive: {
    // Active styles handled by children
  },
  
  tabLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: COLORS.gray500,
    marginTop: 4,
    textAlign: 'center',
  },
  
  tabLabelActive: {
    color: COLORS.blue,
    fontWeight: '600',
  },
  
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    left: '20%',
    right: '20%',
    height: 2,
    backgroundColor: COLORS.blue,
    borderRadius: 1,
  },
  
  // Content
  content: {
    flex: 1,
  },
});

export default LoyaltyProgram;