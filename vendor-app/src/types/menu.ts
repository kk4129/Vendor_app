/**
 * Menu Management Types
 * 
 * TypeScript interfaces for menu categories, items, variants, and addons.
 * These types match the backend Pydantic schemas exactly.
 * 
 * Used by: Admin Portal → Menu Management Screen
 */

// =============================================================================
// Basic Types
// =============================================================================

/**
 * Variant model (e.g., Half/Full, Small/Medium/Large)
 * 
 * Used when an item has different sizes or portions at different prices.
 * Example: Biryani with "Half" at ₹120 and "Full" at ₹200
 */
export interface Variant {
  name: string;
  price: number;
}

/**
 * Addon model (e.g., Extra Cheese, Extra Spicy)
 * 
 * Used for optional additions that cost extra.
 * Example: "Extra Raita" for ₹30
 */
export interface Addon {
  name: string;
  price: number;
}

/**
 * Item type - Veg, Non-Veg, or Egg
 */
export type ItemType = 'veg' | 'non_veg' | 'egg';

/**
 * Spice level - 1 (mild) to 5 (very hot)
 */
export type SpiceLevel = 1 | 2 | 3 | 4 | 5;


// =============================================================================
// Category Types
// =============================================================================

/**
 * Menu Category (e.g., Starters, Main Course, Desserts)
 * 
 * Response from GET /menu/categories/{restaurant_id}
 */
export interface MenuCategory {
  id: string;
  restaurant_id: string;
  name: string;
  display_order: number;
  is_active: boolean;
  created_at: string;
}

/**
 * Request body for creating a category
 * 
 * POST /menu/categories
 */
export interface CreateCategoryRequest {
  restaurant_id: string;
  name: string;
  display_order?: number;
}

/**
 * Request body for updating a category
 * 
 * PUT /menu/categories/{category_id}
 * All fields optional - only provided fields are updated
 */
export interface UpdateCategoryRequest {
  name?: string;
  display_order?: number;
  is_active?: boolean;
}

/**
 * Response from DELETE /menu/categories/{category_id}
 */
export interface DeleteCategoryResponse {
  success: boolean;
  items_affected: number;
  message: string;
}


// =============================================================================
// Menu Item Types
// =============================================================================

/**
 * Menu Item (e.g., Paneer Tikka, Chicken Biryani)
 * 
 * Response from GET /menu/items/{restaurant_id}
 */
export interface MenuItem {
  id: string;
  restaurant_id: string;
  category_id: string | null;
  name: string;
  description: string | null;
  image_url: string | null;
  base_price: number | null;
  type: ItemType | null;
  spice_level: SpiceLevel | null;
  variants: Variant[] | null;
  addons: Addon[] | null;
  is_available: boolean;
  is_bestseller: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

/**
 * Request body for creating a menu item
 * 
 * POST /menu/items
 */
export interface CreateMenuItemRequest {
  restaurant_id: string;
  category_id?: string | null;
  name: string;
  description?: string | null;
  image_url?: string | null;
  base_price?: number | null;
  type?: ItemType | null;
  spice_level?: SpiceLevel | null;
  variants?: Variant[] | null;
  addons?: Addon[] | null;
  is_available?: boolean;
  is_bestseller?: boolean;
  display_order?: number;
}

/**
 * Request body for updating a menu item
 * 
 * PUT /menu/items/{item_id}
 * All fields optional - only provided fields are updated
 */
export interface UpdateMenuItemRequest {
  category_id?: string | null;
  name?: string;
  description?: string | null;
  image_url?: string | null;
  base_price?: number | null;
  type?: ItemType | null;
  spice_level?: SpiceLevel | null;
  variants?: Variant[] | null;
  addons?: Addon[] | null;
  is_available?: boolean;
  is_bestseller?: boolean;
  display_order?: number;
}

/**
 * Response from PUT /menu/items/{item_id}/toggle-availability
 */
export interface ToggleAvailabilityResponse {
  id: string;
  is_available: boolean;
  message: string;
}

/**
 * Response from POST /menu/items/{item_id}/duplicate
 */
export interface DuplicateItemResponse {
  item: MenuItem;
  message: string;
}


// =============================================================================
// Filter Types
// =============================================================================

/**
 * Query parameters for GET /menu/items/{restaurant_id}
 */
export interface GetMenuItemsParams {
  category_id?: string;
  is_available?: boolean;
  search?: string;
}


// =============================================================================
// UI State Types (Frontend Only)
// =============================================================================

/**
 * Menu Management screen state
 */
export interface MenuManagementState {
  // Data
  categories: MenuCategory[];
  items: MenuItem[];
  
  // Loading states
  isLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  
  // Filters
  selectedCategoryId: string | null;  // null = "All Items"
  searchQuery: string;
  
  // Form panel
  isPanelOpen: boolean;
  editingItem: MenuItem | null;  // null = Add mode, item = Edit mode
  
  // Category modal
  isCategoryModalOpen: boolean;
  editingCategory: MenuCategory | null;
  
  // Bulk selection
  isSelectMode: boolean;
  selectedItemIds: string[];
}

/**
 * Category with computed item count (for UI display)
 */
export interface CategoryWithCount extends MenuCategory {
  item_count: number;
}

/**
 * Quick add form data
 */
export interface QuickAddFormData {
  name: string;
  price: string;  // String for input, convert to number on submit
  type: ItemType;
}

/**
 * Full item form data (for add/edit panel)
 */
export interface ItemFormData {
  name: string;
  category_id: string | null;
  description: string;
  base_price: string;  // String for input
  type: ItemType | null;
  spice_level: SpiceLevel | null;
  variants: Variant[];
  addons: Addon[];
  is_bestseller: boolean;
  image_url: string | null;
}