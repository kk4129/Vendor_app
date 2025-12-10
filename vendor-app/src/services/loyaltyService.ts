/**
 * =============================================================================
 * FILE 1: loyaltyService.ts
 * =============================================================================
 * 
 * WHAT IS THIS FILE?
 * ------------------
 * This is a service file that contains ALL API calls related to the Loyalty
 * Program feature. It acts as a bridge between your React Native screens
 * and the FastAPI backend.
 * 
 * WHY DO WE NEED IT?
 * ------------------
 * 1. SEPARATION OF CONCERNS
 *    - UI components should only handle displaying data
 *    - API logic stays in one place, not scattered across screens
 * 
 * 2. REUSABILITY
 *    - Multiple screens can use the same API functions
 *    - Example: Both Dashboard and CustomerDetail need getCustomerBalance()
 * 
 * 3. SINGLE SOURCE OF TRUTH
 *    - If API endpoint changes, update only here
 *    - All screens automatically get the fix
 * 
 * 4. TYPE SAFETY
 *    - TypeScript interfaces ensure correct data shapes
 *    - IDE autocomplete shows available fields
 * 
 * 5. ERROR HANDLING
 *    - Centralized error handling for all API calls
 *    - Consistent error messages across the app
 * 
 * HOW TO USE?
 * -----------
 * import { loyaltyAPI } from '@/services/loyaltyService';
 * 
 * // In your screen:
 * const dashboard = await loyaltyAPI.getDashboard(restaurantId);
 * const customers = await loyaltyAPI.getCustomers(restaurantId, { status: 'active' });
 * 
 * =============================================================================
 */


import api from './api';

// =============================================================================
// TYPE DEFINITIONS
// =============================================================================
// These interfaces define the SHAPE of data we send/receive from the API
// TypeScript will warn you if you try to use wrong field names

/**
 * Configuration for the loyalty program
 * Controls earning rates, redemption rates, etc.
 */
export interface LoyaltyConfig {
  restaurant_id: string;
  loyalty_enabled: boolean;
  program_name: string;
  earning_rate_rupees: number;      // Spend this amount...
  earning_rate_points: number;       // ...to earn these points
  redemption_points: number;         // Redeem this many points...
  redemption_rupees: number;         // ...to get this discount
  min_redemption_points: number;     // Minimum points to redeem
  points_expiry_days: number | null; // Points expire after X days (null = never)
  max_redemption_percent: number;    // Max % of order payable by points
}

/**
 * Request body for updating loyalty configuration
 */
export interface UpdateLoyaltyConfigRequest {
  loyalty_enabled?: boolean;
  program_name?: string;
  earning_rate_rupees?: number;
  earning_rate_points?: number;
  redemption_points?: number;
  redemption_rupees?: number;
  min_redemption_points?: number;
  points_expiry_days?: number | null;
  max_redemption_percent?: number;
}

/**
 * A reward that customers can redeem points for
 */
export interface LoyaltyReward {
  id: string;
  restaurant_id: string;
  name: string;
  description: string | null;
  points_required: number;
  reward_type: 'free_item' | 'discount_flat' | 'discount_percent' | 'free_delivery' | 'upgrade';
  reward_value: Record<string, any>; // Type-specific config
  menu_item_id: string | null;
  image_url: string | null;
  is_active: boolean;
  is_available: boolean;           // Computed: active + not expired + not sold out
  usage_limit: number | null;      // Max total redemptions
  usage_count: number;             // Current redemption count
  remaining_redemptions: number | null;
  per_customer_limit: number | null;
  valid_from: string | null;       // ISO date string
  valid_until: string | null;
  is_expired: boolean;
  is_sold_out: boolean;
  display_order: number;
  terms_conditions: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Request body for creating a new reward
 */
export interface CreateRewardRequest {
  name: string;
  description?: string;
  points_required: number;
  reward_type: 'free_item' | 'discount_flat' | 'discount_percent' | 'free_delivery' | 'upgrade';
  reward_value: Record<string, any>;
  menu_item_id?: string;
  image_url?: string;
  is_active?: boolean;
  usage_limit?: number;
  per_customer_limit?: number;
  valid_from?: string;
  valid_until?: string;
  display_order?: number;
  terms_conditions?: string;
}

/**
 * Request body for updating a reward
 */
export interface UpdateRewardRequest {
  name?: string;
  description?: string;
  points_required?: number;
  reward_type?: 'free_item' | 'discount_flat' | 'discount_percent' | 'free_delivery' | 'upgrade';
  reward_value?: Record<string, any>;
  menu_item_id?: string;
  image_url?: string;
  is_active?: boolean;
  usage_limit?: number;
  per_customer_limit?: number;
  valid_from?: string;
  valid_until?: string;
  display_order?: number;
  terms_conditions?: string;
}

/**
 * Manual point adjustment (add/deduct)
 */
export interface LoyaltyAdjustment {
  id: string;
  customer_id: string;
  customer_name: string;
  customer_phone: string;
  restaurant_id: string;
  adjustment_type: 'add' | 'deduct';
  points: number;
  reason: string;
  reason_display: string;
  notes: string | null;
  balance_before: number;
  balance_after: number;
  adjusted_by_id: string;
  adjusted_by_name: string;
  created_at: string;
}

/**
 * Request body for creating an adjustment
 */
export interface CreateAdjustmentRequest {
  customer_id: string;
  adjustment_type: 'add' | 'deduct';
  points: number;
  reason: 'customer_complaint' | 'order_issue' | 'special_occasion' | 'referral_bonus' | 
          'promotional_bonus' | 'manual_correction' | 'goodwill_gesture' | 'system_error_fix' | 'other';
  notes?: string;
}

/**
 * A single loyalty transaction (earn, redeem, adjust, etc.)
 */
export interface LoyaltyTransaction {
  id: string;
  customer_id: string;
  customer_name: string;
  customer_phone: string;
  restaurant_id: string;
  transaction_type: 'earn' | 'redeem' | 'adjust' | 'expire' | 'bonus' | 'refund';
  points: number;                  // Positive for earn, negative for redeem
  balance_after: number;
  description: string;
  order_id: string | null;
  reward_id: string | null;
  created_at: string;
}

/**
 * Customer with loyalty info
 */
export interface LoyaltyCustomer {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  loyalty_points: number;
  total_loyalty_earned: number;
  total_loyalty_redeemed: number;
  total_orders: number;
  total_spent: number;
  last_order_date: string | null;
  status: 'active' | 'inactive' | 'at_risk';
  segment: string;
  created_at: string;
}

/**
 * Detailed customer view with recent transactions
 */
export interface LoyaltyCustomerDetail extends LoyaltyCustomer {
  recent_transactions: LoyaltyTransaction[];
  available_rewards: LoyaltyReward[];
}

/**
 * Dashboard KPIs
 */
export interface LoyaltyDashboard {
  total_members: number;
  new_members_this_week: number;
  new_members_change_percent: number;
  total_points_outstanding: number;
  points_outstanding_value: number;
  total_redeemed_this_month: number;
  redemption_value_this_month: number;
  redemption_count_this_month: number;
  points_earned_today: number;
  points_redeemed_today: number;
  transactions_today: number;
  active_rate: number;
  redemption_rate: number;
}

/**
 * Trend data point for charts
 */
export interface TrendDataPoint {
  date: string;
  earned: number;
  redeemed: number;
  net: number;
}

/**
 * Top customer entry
 */
export interface TopCustomer {
  rank: number;
  customer_id: string;
  name: string;
  phone: string;
  value: number;          // Points, spent, or orders based on sort
  loyalty_points: number;
  total_spent: number;
  total_orders: number;
}

/**
 * Filter options for customer list
 */
export interface CustomerFilters {
  search?: string;        // Search by name or phone
  status?: 'active' | 'inactive' | 'at_risk';
  sort_by?: 'points' | 'spent' | 'orders' | 'last_order';
  sort_order?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
}

/**
 * Filter options for transaction list
 */
export interface TransactionFilters {
  transaction_type?: 'earn' | 'redeem' | 'adjust' | 'expire' | 'bonus' | 'refund';
  customer_id?: string;
  start_date?: string;
  end_date?: string;
  limit?: number;
  offset?: number;
}

/**
 * Filter options for adjustment list
 */
export interface AdjustmentFilters {
  adjustment_type?: 'add' | 'deduct';
  reason?: string;
  customer_id?: string;
  start_date?: string;
  end_date?: string;
  limit?: number;
  offset?: number;
}

// =============================================================================
// API SERVICE
// =============================================================================
// Each function maps to one backend API endpoint
// Organized by feature area for easy navigation

export const loyaltyAPI = {
  // ===========================================================================
  // CONFIGURATION
  // ===========================================================================
  // These endpoints manage the loyalty program settings
  
  /**
   * Get loyalty program configuration for a restaurant
   * 
   * @param restaurantId - UUID of the restaurant
   * @returns Loyalty config or null if not configured
   * 
   * @example
   * const config = await loyaltyAPI.getConfig(restaurantId);
   * if (config.data.loyalty_enabled) {
   *   // Show loyalty features
   * }
   */
  getConfig: (restaurantId: string) =>
    api.get<LoyaltyConfig>(`/loyalty/config/${restaurantId}`),

  /**
   * Update or enable loyalty program configuration
   * 
   * @param restaurantId - UUID of the restaurant
   * @param data - Configuration values to update
   * 
   * @example
   * await loyaltyAPI.updateConfig(restaurantId, {
   *   loyalty_enabled: true,
   *   program_name: 'Paradise Rewards',
   *   earning_rate_rupees: 100,
   *   earning_rate_points: 10,
   * });
   */
  updateConfig: (restaurantId: string, data: UpdateLoyaltyConfigRequest) =>
    api.put<LoyaltyConfig>(`/loyalty/config/${restaurantId}`, data),

  /**
   * Disable the loyalty program for a restaurant
   * Note: This doesn't delete data, just sets loyalty_enabled = false
   * 
   * @param restaurantId - UUID of the restaurant
   */
  disableProgram: (restaurantId: string) =>
    api.delete(`/loyalty/config/${restaurantId}`),

  // ===========================================================================
  // REWARDS MANAGEMENT
  // ===========================================================================
  // CRUD operations for the rewards catalog

  /**
   * Get all rewards for a restaurant
   * 
   * @param restaurantId - UUID of the restaurant
   * @param activeOnly - If true, only return active rewards (default: false)
   * 
   * @example
   * // Get all rewards (for admin)
   * const allRewards = await loyaltyAPI.getRewards(restaurantId);
   * 
   * // Get only active rewards (for customer view)
   * const activeRewards = await loyaltyAPI.getRewards(restaurantId, true);
   */
  getRewards: (restaurantId: string, activeOnly: boolean = false) =>
    api.get<LoyaltyReward[]>(`/loyalty/rewards/${restaurantId}`, {
      params: { active_only: activeOnly }
    }),

  /**
   * Get a single reward by ID
   * 
   * @param restaurantId - UUID of the restaurant
   * @param rewardId - UUID of the reward
   */
  getReward: (restaurantId: string, rewardId: string) =>
    api.get<LoyaltyReward>(`/loyalty/rewards/${restaurantId}/${rewardId}`),

  /**
   * Create a new reward
   * 
   * @param restaurantId - UUID of the restaurant
   * @param data - Reward details
   * 
   * @example
   * await loyaltyAPI.createReward(restaurantId, {
   *   name: 'Free Lassi',
   *   description: 'Get a refreshing Lassi free!',
   *   points_required: 50,
   *   reward_type: 'free_item',
   *   reward_value: { menu_item_name: 'LASSI' },
   *   is_active: true,
   * });
   */
  createReward: (restaurantId: string, data: CreateRewardRequest) =>
    api.post<LoyaltyReward>(`/loyalty/rewards/${restaurantId}`, data),

  /**
   * Update an existing reward
   * 
   * @param restaurantId - UUID of the restaurant
   * @param rewardId - UUID of the reward
   * @param data - Fields to update
   */
  updateReward: (restaurantId: string, rewardId: string, data: UpdateRewardRequest) =>
    api.put<LoyaltyReward>(`/loyalty/rewards/${restaurantId}/${rewardId}`, data),

  /**
   * Deactivate a reward (soft delete)
   * Note: Sets is_active = false, doesn't delete from database
   * 
   * @param restaurantId - UUID of the restaurant
   * @param rewardId - UUID of the reward
   */
  deleteReward: (restaurantId: string, rewardId: string) =>
    api.delete(`/loyalty/rewards/${restaurantId}/${rewardId}`),

  // ===========================================================================
  // CUSTOMER MANAGEMENT
  // ===========================================================================
  // View customers and their loyalty status

  /**
   * Get list of customers with loyalty information
   * 
   * @param restaurantId - UUID of the restaurant
   * @param filters - Optional filters (search, status, sorting, pagination)
   * 
   * @example
   * // Get all customers sorted by points
   * const customers = await loyaltyAPI.getCustomers(restaurantId, {
   *   sort_by: 'points',
   *   sort_order: 'desc',
   *   limit: 20,
   * });
   * 
   * // Search for a customer
   * const results = await loyaltyAPI.getCustomers(restaurantId, {
   *   search: '9876543210',
   * });
   * 
   * // Get at-risk customers
   * const atRisk = await loyaltyAPI.getCustomers(restaurantId, {
   *   status: 'at_risk',
   * });
   */
  getCustomers: (restaurantId: string, filters?: CustomerFilters) =>
    api.get<{ customers: LoyaltyCustomer[]; total: number; limit: number; offset: number }>(
      `/loyalty/customers/${restaurantId}`,
      { params: filters }
    ),

  /**
   * Get detailed customer profile with recent transactions
   * 
   * @param restaurantId - UUID of the restaurant
   * @param customerId - UUID of the customer
   * 
   * @example
   * const detail = await loyaltyAPI.getCustomerDetail(restaurantId, customerId);
   * console.log(detail.data.loyalty_points);
   * console.log(detail.data.recent_transactions);
   */
  getCustomerDetail: (restaurantId: string, customerId: string) =>
    api.get<LoyaltyCustomerDetail>(`/loyalty/customers/${restaurantId}/${customerId}`),

  // ===========================================================================
  // MANUAL ADJUSTMENTS
  // ===========================================================================
  // Add or deduct points manually with audit trail

  /**
   * Create a manual point adjustment
   * Use this for: complaints, bonuses, corrections, promotions
   * 
   * @param restaurantId - UUID of the restaurant
   * @param data - Adjustment details
   * 
   * @example
   * // Add bonus points
   * await loyaltyAPI.createAdjustment(restaurantId, {
   *   customer_id: customerId,
   *   adjustment_type: 'add',
   *   points: 100,
   *   reason: 'promotional_bonus',
   *   notes: 'Welcome bonus for new loyalty member',
   * });
   * 
   * // Deduct points (e.g., fraud correction)
   * await loyaltyAPI.createAdjustment(restaurantId, {
   *   customer_id: customerId,
   *   adjustment_type: 'deduct',
   *   points: 50,
   *   reason: 'manual_correction',
   *   notes: 'Duplicate points correction',
   * });
   */
  createAdjustment: (restaurantId: string, data: CreateAdjustmentRequest) =>
    api.post<LoyaltyAdjustment>(`/loyalty/adjustments/${restaurantId}`, data),

  /**
   * Get list of manual adjustments (audit log)
   * 
   * @param restaurantId - UUID of the restaurant
   * @param filters - Optional filters
   */
  getAdjustments: (restaurantId: string, filters?: AdjustmentFilters) =>
    api.get<{ adjustments: LoyaltyAdjustment[]; total: number }>(
      `/loyalty/adjustments/${restaurantId}`,
      { params: filters }
    ),

  // ===========================================================================
  // TRANSACTIONS
  // ===========================================================================
  // View all point transactions

  /**
   * Get all transactions for a restaurant
   * 
   * @param restaurantId - UUID of the restaurant
   * @param filters - Optional filters
   * 
   * @example
   * // Get recent transactions
   * const transactions = await loyaltyAPI.getTransactions(restaurantId, {
   *   limit: 50,
   * });
   * 
   * // Get redemptions only
   * const redemptions = await loyaltyAPI.getTransactions(restaurantId, {
   *   transaction_type: 'redeem',
   * });
   */
  getTransactions: (restaurantId: string, filters?: TransactionFilters) =>
    api.get<{ transactions: LoyaltyTransaction[]; total: number }>(
      `/loyalty/transactions/${restaurantId}`,
      { params: filters }
    ),

  // ===========================================================================
  // ANALYTICS
  // ===========================================================================
  // Dashboard KPIs, trends, and leaderboards

  /**
   * Get dashboard KPIs
   * 
   * @param restaurantId - UUID of the restaurant
   * 
   * @example
   * const dashboard = await loyaltyAPI.getDashboard(restaurantId);
   * console.log(`Total members: ${dashboard.data.total_members}`);
   * console.log(`Active rate: ${dashboard.data.active_rate}%`);
   */
  getDashboard: (restaurantId: string) =>
    api.get<LoyaltyDashboard>(`/loyalty/analytics/${restaurantId}/dashboard`),

  /**
   * Get trend data for charts
   * 
   * @param restaurantId - UUID of the restaurant
   * @param period - Time period: 'week' | 'month' | 'quarter'
   * 
   * @example
   * const trends = await loyaltyAPI.getTrends(restaurantId, 'month');
   * // Use trends.data for line chart
   */
  getTrends: (restaurantId: string, period: 'week' | 'month' | 'quarter' = 'month') =>
    api.get<TrendDataPoint[]>(`/loyalty/analytics/${restaurantId}/trends`, {
      params: { period }
    }),

  /**
   * Get top customers leaderboard
   * 
   * @param restaurantId - UUID of the restaurant
   * @param by - Sort metric: 'points' | 'spent' | 'orders'
   * @param limit - Number of results (default: 10)
   * 
   * @example
   * // Top 10 by points
   * const topByPoints = await loyaltyAPI.getTopCustomers(restaurantId, 'points');
   * 
   * // Top 5 by total spent
   * const topSpenders = await loyaltyAPI.getTopCustomers(restaurantId, 'spent', 5);
   */
  getTopCustomers: (restaurantId: string, by: 'points' | 'spent' | 'orders' = 'points', limit: number = 10) =>
    api.get<TopCustomer[]>(`/loyalty/analytics/${restaurantId}/top-customers`, {
      params: { by, limit }
    }),

  // ===========================================================================
  // BALANCE & EARN/REDEEM (For POS Integration)
  // ===========================================================================
  // These are used during order flow

  /**
   * Get current user's loyalty balance
   * Used when customer is viewing their own points
   * 
   * @param restaurantId - UUID of the restaurant
   */
  getMyBalance: (restaurantId: string) =>
    api.get<{ customer_id: string; loyalty_points: number; discount_value: number }>(
      `/loyalty/balance/${restaurantId}`
    ),

  /**
   * Get a specific customer's balance (admin view)
   * 
   * @param restaurantId - UUID of the restaurant
   * @param customerId - UUID of the customer
   */
  getCustomerBalance: (restaurantId: string, customerId: string) =>
    api.get<{ customer_id: string; loyalty_points: number; discount_value: number }>(
      `/loyalty/balance/${restaurantId}/${customerId}`
    ),

  /**
   * Award points to a customer (triggered after order completion)
   * Usually called automatically by backend, but can be manual
   * 
   * @param data - Earn request data
   */
  earnPoints: (data: {
    customer_id: string;
    restaurant_id: string;
    order_id: string;
    order_amount: number;
  }) => api.post<LoyaltyTransaction>('/loyalty/earn', data),

  /**
   * Redeem points for discount (used at checkout)
   * 
   * @param data - Redeem request data
   * 
   * @example
   * const result = await loyaltyAPI.redeemPoints({
   *   customer_id: customerId,
   *   restaurant_id: restaurantId,
   *   order_id: orderId,
   *   points_to_redeem: 100,
   *   order_total: 500,
   * });
   * 
   * // Apply discount to order
   * applyDiscount(result.data.discount_value);
   */
  redeemPoints: (data: {
    customer_id: string;
    restaurant_id: string;
    order_id: string;
    points_to_redeem: number;
    order_total: number;
  }) => api.post<{
    success: boolean;
    points_redeemed: number;
    discount_value: number;
    remaining_points: number;
    transaction_id: string;
  }>('/loyalty/redeem', data),
};

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================
// Utility functions for common operations

/**
 * Format points with proper suffix
 * @example formatPoints(1500) → "1,500 pts"
 */
export const formatPoints = (points: number): string => {
  return `${points.toLocaleString()} pts`;
};

/**
 * Calculate discount value from points based on redemption rate
 * Default: 100 points = ₹50
 */
export const calculateDiscountValue = (
  points: number,
  redemptionPoints: number = 100,
  redemptionRupees: number = 50
): number => {
  return Math.floor((points / redemptionPoints) * redemptionRupees);
};

/**
 * Calculate max redeemable points for an order
 * Considers: available points, order total, max redemption percent
 */
export const calculateMaxRedeemablePoints = (
  availablePoints: number,
  orderTotal: number,
  redemptionPoints: number = 100,
  redemptionRupees: number = 50,
  maxRedemptionPercent: number = 50
): number => {
  // Max discount allowed (e.g., 50% of order)
  const maxDiscount = orderTotal * (maxRedemptionPercent / 100);
  
  // Points needed for max discount
  const pointsForMaxDiscount = Math.floor((maxDiscount / redemptionRupees) * redemptionPoints);
  
  // Return minimum of available points and points for max discount
  return Math.min(availablePoints, pointsForMaxDiscount);
};

/**
 * Get status color for UI
 */
export const getStatusColor = (status: 'active' | 'inactive' | 'at_risk'): string => {
  const colors = {
    active: '#22c55e',    // Green
    inactive: '#eab308',  // Yellow
    at_risk: '#ef4444',   // Red
  };
  return colors[status];
};

/**
 * Get transaction type color
 */
export const getTransactionColor = (type: string): string => {
  const colors: Record<string, string> = {
    earn: '#22c55e',      // Green
    redeem: '#3b82f6',    // Blue
    adjust: '#eab308',    // Yellow
    expire: '#9ca3af',    // Gray
    bonus: '#8b5cf6',     // Purple
    refund: '#f97316',    // Orange
  };
  return colors[type] || '#6b7280';
};

// Export default for convenient importing
export default loyaltyAPI;