/**
 * =============================================================================
 * FILE 11c: components/loyalty/index.ts
 * =============================================================================
 * 
 * WHAT IS THIS FILE?
 * ------------------
 * Barrel export file for all loyalty components.
 * 
 * USAGE:
 * ------
 * import { 
 *   LoyaltyKPICard,
 *   LoyaltyCustomerCard,
 *   LoyaltyRewardCard,
 *   AdjustPointsModal,
 * } from '@/components/loyalty';
 * 
 * =============================================================================
 */

// KPI Card
export { default as LoyaltyKPICard } from './LoyaltyKPICard';
export type { LoyaltyKPICardProps } from './LoyaltyKPICard';

// Customer Card
export { default as LoyaltyCustomerCard } from './LoyaltyCustomerCard';
export { StatusBadge, RankBadge } from './LoyaltyCustomerCard';
export type { LoyaltyCustomerCardProps } from './LoyaltyCustomerCard';

// Reward Card
export { default as LoyaltyRewardCard } from './LoyaltyRewardCard';
export type { LoyaltyRewardCardProps } from './LoyaltyRewardCard';

// Adjust Points Modal
export { default as AdjustPointsModal } from './AdjustPointsModal';
export type { AdjustPointsModalProps } from './AdjustPointsModal';