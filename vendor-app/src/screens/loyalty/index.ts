/**
 * =============================================================================
 * FILE: screens/loyalty/index.ts
 * =============================================================================
 * 
 * Barrel export file for loyalty screens ONLY.
 * 
 * FIXED: Removed LoyaltyNavigator export to break circular dependency.
 * LoyaltyNavigator should be imported directly from '../navigation/LoyaltyNavigator'
 * 
 * =============================================================================
 */

// =============================================================================
// SCREENS ONLY - No navigator here to avoid circular imports
// =============================================================================

// Dashboard Screen
export { default as LoyaltyDashboardScreen } from './LoyaltyDashboardScreen';
export type { LoyaltyDashboardScreenProps } from './LoyaltyDashboardScreen';

// Customers Screen
export { default as LoyaltyCustomersScreen } from './LoyaltyCustomersScreen';
export type { LoyaltyCustomersScreenProps } from './LoyaltyCustomersScreen';

// Rewards Screen
export { default as LoyaltyRewardsScreen } from './LoyaltyRewardsScreen';
export type { LoyaltyRewardsScreenProps } from './LoyaltyRewardsScreen';

// Settings Screen
export { default as LoyaltySettingsScreen } from './LoyaltySettingsScreen';
export type { LoyaltySettingsScreenProps } from './LoyaltySettingsScreen';

// =============================================================================
// NOTE: LoyaltyNavigator is NOT exported from here
// =============================================================================
// Import it directly:
// import LoyaltyNavigator from '../navigation/LoyaltyNavigator';
// OR
// import { LoyaltyNavigator } from '../navigation/LoyaltyNavigator';
// =============================================================================