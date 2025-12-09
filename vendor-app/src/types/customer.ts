/**
 * Customer Types - TypeScript Interfaces
 * 
 * File: src/types/customer.ts
 * Purpose: Define the shape of all customer-related data
 * Used by: AdminCustomersContent, CustomerDetailScreen, CustomerCard, api.ts
 * 
 * These interfaces mirror the backend API response schemas from:
 * - GET /api/v1/customers/{restaurant_id}
 * - GET /api/v1/customers/detail/{customer_id}
 * - GET /api/v1/customers/dashboard/{restaurant_id}
 */

// =============================================================================
// CUSTOMER SEGMENT TYPE
// =============================================================================
/**
 * Customer segment classification based on behavior and spending.
 * 
 * Segments are calculated by the backend based on:
 * - vip: Spent more than ₹10,000
 * - regular: 5 or more orders
 * - new: Less than 3 orders
 * - at_risk: No order in 30-60 days
 * - casual: All others (default)
 * - churned: No order in 60+ days
 */
export type CustomerSegment = 'vip' | 'regular' | 'new' | 'at_risk' | 'casual' | 'churned';


// =============================================================================
// FAVORITE ITEM
// =============================================================================
/**
 * Represents an item frequently ordered by the customer.
 * Updated automatically when orders are completed.
 * 
 * Example:
 * {
 *   name: "Chicken Biryani",
 *   count: 8,
 *   first_ordered: "2024-01-15T10:30:00"
 * }
 */
export interface FavoriteItem {
  /** Name of the menu item */
  name: string;
  
  /** Number of times this item was ordered */
  count: number;
  
  /** ISO date string of when this item was first ordered (optional) */
  first_ordered?: string;
}


// =============================================================================
// DELIVERY ADDRESS
// =============================================================================
/**
 * Saved delivery address for the customer.
 * Automatically captured from delivery orders.
 * 
 * Example:
 * {
 *   address: "123 Main St, Hyderabad",
 *   added_at: "2024-01-15T10:30:00"
 * }
 */
export interface DeliveryAddress {
  /** Full delivery address string */
  address: string;
  
  /** ISO date string of when this address was added */
  added_at: string;
}


// =============================================================================
// CUSTOMER (LIST VIEW)
// =============================================================================
/**
 * Customer data as returned in list view.
 * Used by: GET /api/v1/customers/{restaurant_id}
 * 
 * This is the "light" version without favorite items and addresses,
 * optimized for displaying in a list/table.
 */
export interface Customer {
  /** Unique customer ID (UUID) */
  id: string;
  
  /** Customer phone number (10 digits, primary identifier) */
  phone: string;
  
  /** Customer name (captured from orders, may be null for guest orders) */
  name: string | null;
  
  /** Customer email (optional) */
  email: string | null;
  
  /** Total number of orders placed */
  total_orders: number;
  
  /** Total amount spent across all orders (in INR) */
  total_spent: number;
  
  /** Average order value = total_spent / total_orders */
  average_order_value: number;
  
  /** ISO date string of first order */
  first_order_date: string | null;
  
  /** ISO date string of most recent order */
  last_order_date: string | null;
  
  /** Customer segment classification */
  segment: CustomerSegment;
  
  /** Number of days since last order (0 = ordered today) */
  days_since_last_order: number;
  
  /** true if ordered within last 30 days */
  is_active: boolean;
  
  /** true if total_spent >= ₹10,000 */
  is_vip: boolean;
  
  /** true if total_orders < 3 */
  is_new: boolean;
  
  /** true if total_orders >= 5 */
  is_regular: boolean;
}


// =============================================================================
// CUSTOMER DETAIL (FULL PROFILE)
// =============================================================================
/**
 * Complete customer profile with all details.
 * Used by: GET /api/v1/customers/detail/{customer_id}
 * 
 * Extends Customer with additional fields for the detail view:
 * - Favorite items
 * - Delivery addresses
 * - At-risk and churned flags
 * - Timestamps
 */
export interface CustomerDetail extends Customer {
  /** Restaurant this customer belongs to (UUID) */
  restaurant_id: string;
  
  /** List of frequently ordered items with counts */
  favorite_items: FavoriteItem[];
  
  /** List of saved delivery addresses */
  delivery_addresses: DeliveryAddress[];
  
  /** true if no order in 30-60 days (needs re-engagement) */
  is_at_risk: boolean;
  
  /** true if no order in 60+ days (likely lost) */
  is_churned: boolean;
  
  /** ISO date string when customer record was created */
  created_at: string;
  
  /** ISO date string when customer record was last updated */
  updated_at: string;
}


// =============================================================================
// CUSTOMER FILTERS (API QUERY PARAMS)
// =============================================================================
/**
 * Query parameters for filtering customer list.
 * Used when calling: GET /api/v1/customers/{restaurant_id}?search=...&segment=...
 */
export interface CustomerFilters {
  /** Search by phone number or name (partial match) */
  search?: string;
  
  /** Filter by customer segment, 'all' shows all customers */
  segment?: CustomerSegment | 'all';
  
  /** Sort field */
  sort_by?: 'last_order_date' | 'total_spent' | 'total_orders';
  
  /** Maximum number of results (1-200, default 50) */
  limit?: number;
}


// =============================================================================
// CUSTOMER DASHBOARD (ANALYTICS)
// =============================================================================
/**
 * Aggregate customer statistics for dashboard.
 * Used by: GET /api/v1/customers/dashboard/{restaurant_id}
 * 
 * Provides counts for each segment to display in filter tabs
 * and summary cards.
 */
export interface CustomerDashboard {
  /** Total number of customers for this restaurant */
  total_customers: number;
  
  /** Customers with < 3 orders */
  new_customers: number;
  
  /** Customers with total_spent >= ₹10,000 */
  vip_customers: number;
  
  /** Customers with >= 5 orders */
  regular_customers: number;
  
  /** Customers with no order in 30-60 days */
  at_risk_customers: number;
  
  /** Customers not in other segments */
  casual_customers: number;
  
  /** Total revenue from all customers */
  total_revenue: number;
  
  /** Average lifetime value per customer */
  average_customer_value: number;
}


// =============================================================================
// CUSTOMER SEARCH RESPONSE
// =============================================================================
/**
 * Response from phone search endpoint.
 * Used by: GET /api/v1/customers/search?phone=...
 * 
 * Used in POS for quick customer lookup during order creation.
 */
export interface CustomerSearchResponse {
  /** Whether a customer was found */
  found: boolean;
  
  /** Customer data if found, null otherwise */
  customer: Customer | null;
  
  /** Human-readable message */
  message: string;
}


// =============================================================================
// CUSTOMER SYNC RESPONSE
// =============================================================================
/**
 * Response when customer is synced from order creation.
 * This happens automatically in the backend when orders are placed.
 */
export interface CustomerSyncResponse {
  /** Whether sync was successful */
  success: boolean;
  
  /** Customer ID (UUID) if successful */
  customer_id: string | null;
  
  /** Whether this was a new customer or existing */
  is_new_customer: boolean;
  
  /** Human-readable message */
  message: string;
}