/**
 * =============================================================================
 * FILE: navigation/LoyaltyNavigator.tsx
 * =============================================================================
 * 
 * FIXED: Changed imports from barrel (../screens/loyalty) to direct file imports
 * to break the circular dependency.
 * 
 * =============================================================================
 */

import React, { useState, useCallback } from 'react';
import { View, StyleSheet } from 'react-native';

// =============================================================================
// FIXED IMPORTS - Direct file imports instead of barrel imports
// =============================================================================
// OLD (circular): import { LoyaltyDashboardScreen } from '../screens/loyalty';
// NEW (fixed): import directly from each file

import LoyaltyDashboardScreen from '../screens/loyalty/LoyaltyDashboardScreen';
import LoyaltyCustomersScreen from '../screens/loyalty/LoyaltyCustomersScreen';
import LoyaltyRewardsScreen from '../screens/loyalty/LoyaltyRewardsScreen';
import LoyaltySettingsScreen from '../screens/loyalty/LoyaltySettingsScreen';

// Components - this barrel is safe (no circular ref)
import AdjustPointsModal from '../components/loyalty/AdjustPointsModal';

// Services & Types - direct imports
import { loyaltyAPI } from '../services/loyaltyService';
import type { LoyaltyCustomer, CreateAdjustmentRequest } from '../types/loyalty';

// =============================================================================
// TYPES
// =============================================================================

export interface LoyaltyNavigatorProps {
  /** Restaurant ID - passed to all child screens */
  restaurantId: string;
  
  /** Callback to exit loyalty and go back to POS/Home */
  onBackToPOS?: () => void;
}

type LoyaltyScreen = 
  | 'dashboard' 
  | 'customers' 
  | 'rewards' 
  | 'settings'
  | 'adjust';

interface NavigationParams {
  customerId?: string;
  sort?: string;
  highlight?: string;
}

// =============================================================================
// COMPONENT
// =============================================================================

const LoyaltyNavigator: React.FC<LoyaltyNavigatorProps> = ({
  restaurantId,
  onBackToPOS,
}) => {
  // Current screen state
  const [currentScreen, setCurrentScreen] = useState<LoyaltyScreen>('dashboard');
  const [navParams, setNavParams] = useState<NavigationParams>({});
  
  // Adjust modal state
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [customers, setCustomers] = useState<LoyaltyCustomer[]>([]);

  // Navigation handler - called by child screens
  const handleNavigate = useCallback((screen: string, params?: NavigationParams) => {
    // Special case: adjust opens modal instead of screen
    if (screen === 'LoyaltyAdjust' || screen === 'adjust') {
      loadCustomersForAdjust();
      setShowAdjustModal(true);
      return;
    }
    
    // Map screen names to internal screens
    const screenMap: Record<string, LoyaltyScreen> = {
      'LoyaltyDashboard': 'dashboard',
      'LoyaltyCustomers': 'customers',
      'LoyaltyRewards': 'rewards',
      'LoyaltySettings': 'settings',
      'LoyaltyTransactions': 'customers',
      'CustomerDetail': 'customers',
      'dashboard': 'dashboard',
      'customers': 'customers',
      'rewards': 'rewards',
      'settings': 'settings',
    };
    
    const targetScreen = screenMap[screen] || 'dashboard';
    setCurrentScreen(targetScreen);
    setNavParams(params || {});
  }, []);

  // Back handler - goes to dashboard or exits
  const handleBack = useCallback(() => {
    if (currentScreen === 'dashboard') {
      if (onBackToPOS) onBackToPOS();
    } else {
      setCurrentScreen('dashboard');
      setNavParams({});
    }
  }, [currentScreen, onBackToPOS]);

  // Load customers for adjust modal
  const loadCustomersForAdjust = async () => {
    try {
      const response = await loyaltyAPI.getCustomers(restaurantId, { limit: 100 });
      setCustomers(response.data.customers || response.data || []);
    } catch (error) {
      console.error('Failed to load customers for adjust:', error);
    }
  };

  // Handle adjustment submission
  const handleAdjustmentSubmit = async (data: CreateAdjustmentRequest) => {
    await loyaltyAPI.createAdjustment(restaurantId, data);
  };

  // Render current screen
  const renderScreen = () => {
    switch (currentScreen) {
      case 'dashboard':
        return (
          <LoyaltyDashboardScreen
            restaurantId={restaurantId}
            onNavigate={handleNavigate}
          />
        );
      
      case 'customers':
        return (
          <LoyaltyCustomersScreen
            restaurantId={restaurantId}
            onNavigate={handleNavigate}
            onBack={handleBack}
            initialSort={navParams.sort}
          />
        );
      
      case 'rewards':
        return (
          <LoyaltyRewardsScreen
            restaurantId={restaurantId}
            onNavigate={handleNavigate}
            onBack={handleBack}
          />
        );
      
      case 'settings':
        return (
          <LoyaltySettingsScreen
            restaurantId={restaurantId}
            onBack={handleBack}
            onSaved={() => {
              // Optionally refresh dashboard after settings change
            }}
          />
        );
      
      default:
        return (
          <LoyaltyDashboardScreen
            restaurantId={restaurantId}
            onNavigate={handleNavigate}
          />
        );
    }
  };

  return (
    <View style={styles.container}>
      {renderScreen()}
      
      {/* Adjust Points Modal - available from any screen */}
      <AdjustPointsModal
        visible={showAdjustModal}
        onClose={() => setShowAdjustModal(false)}
        onSubmit={handleAdjustmentSubmit}
        customers={customers}
        restaurantId={restaurantId}
      />
    </View>
  );
};

// =============================================================================
// STYLES
// =============================================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
});

// =============================================================================
// EXPORT
// =============================================================================

export default LoyaltyNavigator;
export { LoyaltyNavigator };