/**
 * =============================================================================
 * FILE 2: types/loyalty.ts
 * =============================================================================
 * 
 * WHAT IS THIS FILE?
 * ------------------
 * TypeScript type definitions for all loyalty program data structures.
 * These interfaces define the SHAPE of data throughout the app.
 * 
 * WHY SEPARATE FROM SERVICE?
 * --------------------------
 * 1. Components can import ONLY types (no API logic)
 * 2. Cleaner imports: import { LoyaltyCustomer } from '@/types/loyalty'
 * 3. Avoid circular dependencies
 * 4. Types serve as documentation
 * 
 * HOW TO USE?
 * -----------
 * // In any component or screen:
 * import { LoyaltyCustomer, LoyaltyReward } from '@/types/loyalty';
 * 
 * const [customer, setCustomer] = useState<LoyaltyCustomer | null>(null);
 * 
 * =============================================================================
 */

// =============================================================================
// ENUMS & CONSTANTS
// =============================================================================

/**
 * Types of rewards customers can redeem
 */
export type RewardType = 
  | 'free_item'        // Get a menu item free
  | 'discount_flat'    // ₹X off the order
  | 'discount_percent' // X% off the order
  | 'free_delivery'    // Free delivery charge
  | 'upgrade';         // Upgrade item (e.g., small → large)

/**
 * Types of loyalty transactions
 */
export type TransactionType = 
  | 'earn'    // Points earned from order
  | 'redeem'  // Points redeemed for reward
  | 'adjust'  // Manual adjustment (add/deduct)
  | 'expire'  // Points expired
  | 'bonus'   // Bonus points (promotion, referral)
  | 'refund'; // Points refunded (order cancelled)

/**
 * Customer activity status based on last order
 */
export type CustomerStatus = 
  | 'active'    // Ordered within 30 days
  | 'inactive'  // 31-60 days since last order
  | 'at_risk';  // 60+ days since last order

/**
 * Adjustment type for manual point changes
 */
export type AdjustmentType = 'add' | 'deduct';

/**
 * Predefined reasons for manual adjustments
 */
export type AdjustmentReason = 
  | 'customer_complaint'  // Compensation for complaint
  | 'order_issue'         // Apology for order problem
  | 'special_occasion'    // Birthday, anniversary bonus
  | 'referral_bonus'      // Referred a new customer
  | 'promotional_bonus'   // Marketing campaign
  | 'manual_correction'   // Fix incorrect points
  | 'goodwill_gesture'    // General goodwill
  | 'system_error_fix'    // Technical issue compensation
  | 'other';              // Other reason

/**
 * Time periods for analytics
 */
export type AnalyticsPeriod = 'week' | 'month' | 'quarter';

/**
 * Sort options for top customers
 */
export type TopCustomerSortBy = 'points' | 'spent' | 'orders';

// =============================================================================
// CONFIGURATION
// =============================================================================

/**
 * Loyalty program configuration for a restaurant
 * 
 * @example
 * {
 *   loyalty_enabled: true,
 *   program_name: "Paradise Rewards",
 *   earning_rate_rupees: 100,    // Spend ₹100...
 *   earning_rate_points: 10,     // ...earn 10 points
 *   redemption_points: 100,      // Use 100 points...
 *   redemption_rupees: 50,       // ...get ₹50 off
 * }
 */
export interface LoyaltyConfig {
  /** Restaurant ID */
  restaurant_id: string;
  
  /** Is loyalty program active? */
  loyalty_enabled: boolean;
  
  /** Display name (e.g., "Paradise Rewards") */
  program_name: string;
  
  /** Spend this amount in rupees... */
  earning_rate_rupees: number;
  
  /** ...to earn this many points */
  earning_rate_points: number;
  
  /** Redeem this many points... */
  redemption_points: number;
  
  /** ...to get this discount in rupees */
  redemption_rupees: number;
  
  /** Minimum points required to redeem */
  min_redemption_points: number;
  
  /** Points expire after X days (null = never) */
  points_expiry_days: number | null;
  
  /** Maximum % of order that can be paid with points (e.g., 50) */
  max_redemption_percent: number;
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

// =============================================================================
// REWARDS
// =============================================================================

/**
 * A reward that customers can redeem points for
 * 
 * @example Free Item Reward
 * {
 *   name: "Free Lassi",
 *   points_required: 50,
 *   reward_type: "free_item",
 *   reward_value: { menu_item_name: "LASSI" }
 * }
 * 
 * @example Flat Discount Reward
 * {
 *   name: "₹50 Off",
 *   points_required: 100,
 *   reward_type: "discount_flat",
 *   reward_value: { amount: 50 }
 * }
 */
export interface LoyaltyReward {
  /** Unique identifier */
  id: string;
  
  /** Restaurant this reward belongs to */
  restaurant_id: string;
  
  /** Display name */
  name: string;
  
  /** Optional description */
  description: string | null;
  
  /** Points needed to redeem */
  points_required: number;
  
  /** Type of reward */
  reward_type: RewardType;
  
  /** Type-specific configuration */
  reward_value: RewardValue;
  
  /** For free_item type: linked menu item */
  menu_item_id: string | null;
  
  /** Optional image URL */
  image_url: string | null;
  
  /** Is this reward currently active? */
  is_active: boolean;
  
  /** Computed: active + not expired + not sold out */
  is_available: boolean;
  
  /** Maximum total redemptions (null = unlimited) */
  usage_limit: number | null;
  
  /** Current redemption count */
  usage_count: number;
  
  /** Computed: usage_limit - usage_count */
  remaining_redemptions: number | null;
  
  /** Max redemptions per customer (null = unlimited) */
  per_customer_limit: number | null;
  
  /** Start date (ISO string, null = immediate) */
  valid_from: string | null;
  
  /** End date (ISO string, null = forever) */
  valid_until: string | null;
  
  /** Computed: current date > valid_until */
  is_expired: boolean;
  
  /** Computed: usage_count >= usage_limit */
  is_sold_out: boolean;
  
  /** Sort order in catalog */
  display_order: number;
  
  /** Terms and conditions text */
  terms_conditions: string | null;
  
  /** Creation timestamp */
  created_at: string;
  
  /** Last update timestamp */
  updated_at: string;
}

/**
 * Reward value configuration based on reward type
 * 
 * Each reward type has different value structure:
 * - free_item: { menu_item_name, menu_item_id? }
 * - discount_flat: { amount }
 * - discount_percent: { percent, max_discount? }
 * - free_delivery: { max_distance_km? }
 * - upgrade: { from_item, to_item }
 * 
 * Using Record<string, any> for flexibility since backend returns JSON
 */
export type RewardValue = Record<string, any>;

/**
 * Type-safe reward value interfaces (for reference/documentation)
 */
export interface FreeItemValue {
  menu_item_name: string;
  menu_item_id?: string;
}

export interface DiscountFlatValue {
  amount: number;
}

export interface DiscountPercentValue {
  percent: number;
  max_discount?: number;
}

export interface FreeDeliveryValue {
  max_distance_km?: number;
}

export interface UpgradeValue {
  from_item: string;
  to_item: string;
}

/**
 * Request body for creating a reward
 */
export interface CreateRewardRequest {
  name: string;
  description?: string;
  points_required: number;
  reward_type: RewardType;
  reward_value: RewardValue;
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
  reward_type?: RewardType;
  reward_value?: RewardValue;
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

// =============================================================================
// TRANSACTIONS
// =============================================================================

/**
 * A single loyalty transaction (point movement)
 * 
 * @example Earn Transaction
 * {
 *   transaction_type: "earn",
 *   points: 125,           // Positive = earned
 *   description: "Earned 125 points on Order #1234"
 * }
 * 
 * @example Redeem Transaction
 * {
 *   transaction_type: "redeem",
 *   points: -100,          // Negative = spent
 *   description: "Redeemed 100 points for ₹50 Off"
 * }
 */
export interface LoyaltyTransaction {
  /** Unique identifier */
  id: string;
  
  /** Customer who owns this transaction */
  customer_id: string;
  
  /** Customer name (denormalized for display) */
  customer_name: string;
  
  /** Customer phone (denormalized for display) */
  customer_phone: string;
  
  /** Restaurant this transaction belongs to */
  restaurant_id: string;
  
  /** Type of transaction */
  transaction_type: TransactionType;
  
  /** Points moved (positive = in, negative = out) */
  points: number;
  
  /** Balance after this transaction */
  balance_after: number;
  
  /** Human-readable description */
  description: string;
  
  /** Related order (if earn/redeem) */
  order_id: string | null;
  
  /** Related reward (if redeem) */
  reward_id: string | null;
  
  /** When this transaction occurred */
  created_at: string;
}

// =============================================================================
// ADJUSTMENTS
// =============================================================================

/**
 * Manual point adjustment with audit trail
 * 
 * @example Add Points
 * {
 *   adjustment_type: "add",
 *   points: 100,
 *   reason: "promotional_bonus",
 *   notes: "Welcome bonus for new member"
 * }
 */
export interface LoyaltyAdjustment {
  /** Unique identifier */
  id: string;
  
  /** Customer receiving adjustment */
  customer_id: string;
  
  /** Customer name */
  customer_name: string;
  
  /** Customer phone */
  customer_phone: string;
  
  /** Restaurant */
  restaurant_id: string;
  
  /** Add or deduct */
  adjustment_type: AdjustmentType;
  
  /** Number of points (always positive) */
  points: number;
  
  /** Reason code */
  reason: AdjustmentReason;
  
  /** Human-readable reason */
  reason_display: string;
  
  /** Optional additional notes */
  notes: string | null;
  
  /** Balance before adjustment */
  balance_before: number;
  
  /** Balance after adjustment */
  balance_after: number;
  
  /** Staff member who made adjustment */
  adjusted_by_id: string;
  
  /** Staff member name */
  adjusted_by_name: string;
  
  /** When adjustment was made */
  created_at: string;
}

/**
 * Request body for creating an adjustment
 */
export interface CreateAdjustmentRequest {
  customer_id: string;
  adjustment_type: AdjustmentType;
  points: number;
  reason: AdjustmentReason;
  notes?: string;
}

// =============================================================================
// CUSTOMERS
// =============================================================================

/**
 * Customer with loyalty information
 */
export interface LoyaltyCustomer {
  /** Unique identifier */
  id: string;
  
  /** Customer name */
  name: string;
  
  /** Phone number */
  phone: string;
  
  /** Email (optional) */
  email: string | null;
  
  /** Current point balance */
  loyalty_points: number;
  
  /** Total points ever earned */
  total_loyalty_earned: number;
  
  /** Total points ever redeemed */
  total_loyalty_redeemed: number;
  
  /** Total orders placed */
  total_orders: number;
  
  /** Total amount spent (in rupees) */
  total_spent: number;
  
  /** Last order date (ISO string) */
  last_order_date: string | null;
  
  /** Activity status */
  status: CustomerStatus;
  
  /** Customer segment (vip, regular, new, etc.) */
  segment: string;
  
  /** When customer was created */
  created_at: string;
}

/**
 * Detailed customer view with activity
 */
export interface LoyaltyCustomerDetail extends LoyaltyCustomer {
  /** Recent transactions (last 10) */
  recent_transactions: LoyaltyTransaction[];
  
  /** Rewards customer can redeem */
  available_rewards: LoyaltyReward[];
}

/**
 * Filter options for customer list
 */
export interface CustomerFilters {
  /** Search by name or phone */
  search?: string;
  
  /** Filter by activity status */
  status?: CustomerStatus;
  
  /** Sort field */
  sort_by?: 'points' | 'spent' | 'orders' | 'last_order';
  
  /** Sort direction */
  sort_order?: 'asc' | 'desc';
  
  /** Results per page */
  limit?: number;
  
  /** Offset for pagination */
  offset?: number;
}

/**
 * Paginated customer list response
 */
export interface CustomerListResponse {
  customers: LoyaltyCustomer[];
  total: number;
  limit: number;
  offset: number;
}

// =============================================================================
// ANALYTICS
// =============================================================================

/**
 * Dashboard KPIs for loyalty program
 */
export interface LoyaltyDashboard {
  /** Total loyalty members */
  total_members: number;
  
  /** New members this week */
  new_members_this_week: number;
  
  /** % change vs last week */
  new_members_change_percent: number;
  
  /** Total points not yet redeemed */
  total_points_outstanding: number;
  
  /** Rupee value of outstanding points */
  points_outstanding_value: number;
  
  /** Points redeemed this month */
  total_redeemed_this_month: number;
  
  /** Rupee value redeemed this month */
  redemption_value_this_month: number;
  
  /** Number of redemptions this month */
  redemption_count_this_month: number;
  
  /** Points earned today */
  points_earned_today: number;
  
  /** Points redeemed today */
  points_redeemed_today: number;
  
  /** Total transactions today */
  transactions_today: number;
  
  /** % of members active in last 30 days */
  active_rate: number;
  
  /** % of members who have redeemed */
  redemption_rate: number;
}

/**
 * Single data point for trend charts
 */
export interface TrendDataPoint {
  /** Date (ISO string) */
  date: string;
  
  /** Points earned on this day */
  earned: number;
  
  /** Points redeemed on this day */
  redeemed: number;
  
  /** Net points (earned - redeemed) */
  net: number;
}

/**
 * Top customer entry for leaderboard
 */
export interface TopCustomer {
  /** Rank position (1, 2, 3...) */
  rank: number;
  
  /** Customer ID */
  customer_id: string;
  
  /** Customer name */
  name: string;
  
  /** Customer phone */
  phone: string;
  
  /** Primary value (based on sort: points/spent/orders) */
  value: number;
  
  /** Current points balance */
  loyalty_points: number;
  
  /** Total spent */
  total_spent: number;
  
  /** Total orders */
  total_orders: number;
}

// =============================================================================
// FILTER TYPES
// =============================================================================

/**
 * Filter options for transaction list
 */
export interface TransactionFilters {
  /** Filter by transaction type */
  transaction_type?: TransactionType;
  
  /** Filter by customer */
  customer_id?: string;
  
  /** Start date (ISO string) */
  start_date?: string;
  
  /** End date (ISO string) */
  end_date?: string;
  
  /** Results per page */
  limit?: number;
  
  /** Offset for pagination */
  offset?: number;
}

/**
 * Filter options for adjustment list
 */
export interface AdjustmentFilters {
  /** Filter by type (add/deduct) */
  adjustment_type?: AdjustmentType;
  
  /** Filter by reason */
  reason?: AdjustmentReason;
  
  /** Filter by customer */
  customer_id?: string;
  
  /** Start date */
  start_date?: string;
  
  /** End date */
  end_date?: string;
  
  /** Results per page */
  limit?: number;
  
  /** Offset for pagination */
  offset?: number;
}

// =============================================================================
// BALANCE & REDEMPTION
// =============================================================================

/**
 * Customer balance response
 */
export interface CustomerBalance {
  /** Customer ID */
  customer_id: string;
  
  /** Current points balance */
  loyalty_points: number;
  
  /** Rupee value of points */
  discount_value: number;
}

/**
 * Request body for earning points
 */
export interface EarnPointsRequest {
  customer_id: string;
  restaurant_id: string;
  order_id: string;
  order_amount: number;
}

/**
 * Request body for redeeming points
 */
export interface RedeemPointsRequest {
  customer_id: string;
  restaurant_id: string;
  order_id: string;
  points_to_redeem: number;
  order_total: number;
}

/**
 * Response from redeem points API
 */
export interface RedeemPointsResponse {
  /** Whether redemption succeeded */
  success: boolean;
  
  /** Points that were redeemed */
  points_redeemed: number;
  
  /** Discount amount in rupees */
  discount_value: number;
  
  /** Remaining points after redemption */
  remaining_points: number;
  
  /** Transaction ID for the redemption */
  transaction_id: string;
}

// =============================================================================
// UI HELPER TYPES
// =============================================================================

/**
 * Status badge configuration
 */
export interface StatusConfig {
  label: string;
  color: string;
  backgroundColor: string;
}

/**
 * Map of customer status to UI configuration
 */
export const CUSTOMER_STATUS_CONFIG: Record<CustomerStatus, StatusConfig> = {
  active: {
    label: 'Active',
    color: '#15803d',        // Green text
    backgroundColor: '#dcfce7', // Light green bg
  },
  inactive: {
    label: 'Inactive',
    color: '#a16207',        // Yellow text
    backgroundColor: '#fef9c3', // Light yellow bg
  },
  at_risk: {
    label: 'At Risk',
    color: '#b91c1c',        // Red text
    backgroundColor: '#fee2e2', // Light red bg
  },
};

/**
 * Map of transaction type to UI configuration
 */
export const TRANSACTION_TYPE_CONFIG: Record<TransactionType, StatusConfig> = {
  earn: {
    label: 'Earned',
    color: '#15803d',
    backgroundColor: '#dcfce7',
  },
  redeem: {
    label: 'Redeemed',
    color: '#1d4ed8',
    backgroundColor: '#dbeafe',
  },
  adjust: {
    label: 'Adjusted',
    color: '#a16207',
    backgroundColor: '#fef9c3',
  },
  expire: {
    label: 'Expired',
    color: '#6b7280',
    backgroundColor: '#f3f4f6',
  },
  bonus: {
    label: 'Bonus',
    color: '#7c3aed',
    backgroundColor: '#ede9fe',
  },
  refund: {
    label: 'Refunded',
    color: '#c2410c',
    backgroundColor: '#ffedd5',
  },
};

/**
 * Map of reward type to display label
 */
export const REWARD_TYPE_LABELS: Record<RewardType, string> = {
  free_item: 'Free Item',
  discount_flat: 'Flat Discount',
  discount_percent: 'Percentage Discount',
  free_delivery: 'Free Delivery',
  upgrade: 'Item Upgrade',
};

/**
 * Map of adjustment reason to display label
 */
export const ADJUSTMENT_REASON_LABELS: Record<AdjustmentReason, string> = {
  customer_complaint: 'Customer Complaint Compensation',
  order_issue: 'Order Issue Apology',
  special_occasion: 'Special Occasion Bonus',
  referral_bonus: 'Referral Reward',
  promotional_bonus: 'Promotional Bonus',
  manual_correction: 'Manual Correction',
  goodwill_gesture: 'Goodwill Gesture',
  system_error_fix: 'System Error Fix',
  other: 'Other',
};