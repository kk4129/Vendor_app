/**
 * API Service - Handles all backend API calls
 */

import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_CONFIG } from '../config/api';
import { transformOrder, transformOrders } from '../utils/orderTransform';
import {
  MenuCategory,
  MenuItem,
  CreateCategoryRequest,
  UpdateCategoryRequest,
  DeleteCategoryResponse,
  CreateMenuItemRequest,
  UpdateMenuItemRequest,
  GetMenuItemsParams,
  ToggleAvailabilityResponse,
  DuplicateItemResponse,
} from '../types/menu';
// Create axios instance
const api = axios.create({
  baseURL: API_CONFIG.BASE_URL,
  timeout: API_CONFIG.TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor - Add auth token to requests
api.interceptors.request.use(
  async (config) => {
    const token = await AsyncStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor - Handle errors
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid - logout
      await AsyncStorage.removeItem('access_token');
      await AsyncStorage.removeItem('user');
    }
    return Promise.reject(error);
  }
);

// Auth APIs
export const authAPI = {
  sendOTP: (phone: string) => 
    api.post('/auth/send-otp', { phone }),
  
  verifyOTP: (phone: string, otp: string) => 
    api.post('/auth/verify-otp', { phone, otp }),
  
  logout: () => 
    api.post('/auth/logout'),
};

// Restaurant APIs
export const restaurantAPI = {
  getMyRestaurants: () => 
    api.get('/restaurants/me'),
  
  createRestaurant: (data: any) => 
    api.post('/restaurants', data),
  
  getRestaurant: (id: string) => 
    api.get(`/restaurants/${id}`),
  
  updateRestaurant: (id: string, data: any) => 
    api.put(`/restaurants/${id}`, data),
};

// Menu APIs
// Menu APIs
export const menuAPI = {
  // ==========================================================================
  // Categories
  // ==========================================================================
  
  /**
   * Get all categories for a restaurant
   * GET /menu/categories/{restaurant_id}
   */
  getCategories: (restaurantId: string) => 
    api.get<MenuCategory[]>(`/menu/categories/${restaurantId}`),
  
  /**
   * Create a new category
   * POST /menu/categories
   */
  createCategory: (data: CreateCategoryRequest) => 
    api.post<MenuCategory>('/menu/categories', data),
  
  /**
   * Update a category
   * PUT /menu/categories/{category_id}
   */
  updateCategory: (categoryId: string, data: UpdateCategoryRequest) => 
    api.put<MenuCategory>(`/menu/categories/${categoryId}`, data),
  
  /**
   * Delete a category
   * DELETE /menu/categories/{category_id}
   * Note: Items in this category become uncategorized (not deleted)
   */
  deleteCategory: (categoryId: string) => 
    api.delete<DeleteCategoryResponse>(`/menu/categories/${categoryId}`),

  // ==========================================================================
  // Menu Items
  // ==========================================================================
  
  /**
   * Get all menu items for a restaurant
   * GET /menu/items/{restaurant_id}
   * 
   * @param restaurantId - Restaurant UUID
   * @param params - Optional filters (category_id, is_available, search)
   */
  getMenuItems: (restaurantId: string, params?: GetMenuItemsParams) => 
    api.get<MenuItem[]>(`/menu/items/${restaurantId}`, { params }),
  
  /**
   * Get a single menu item by ID
   * GET /menu/items/detail/{item_id}
   */
  getMenuItemById: (itemId: string) => 
    api.get<MenuItem>(`/menu/items/detail/${itemId}`),
  
  /**
   * Create a new menu item
   * POST /menu/items
   */
  createMenuItem: (data: CreateMenuItemRequest) => 
    api.post<MenuItem>('/menu/items', data),
  
  /**
   * Update a menu item
   * PUT /menu/items/{item_id}
   * Only provided fields are updated (partial update)
   */
  updateMenuItem: (itemId: string, data: UpdateMenuItemRequest) => 
    api.put<MenuItem>(`/menu/items/${itemId}`, data),
  
  /**
   * Delete a menu item
   * DELETE /menu/items/{item_id}
   */
  deleteMenuItem: (itemId: string) => 
    api.delete(`/menu/items/${itemId}`),
  
  /**
   * Toggle item availability (available <-> unavailable)
   * PUT /menu/items/{item_id}/toggle-availability
   * 
   * This is the most common action - ONE tap toggle
   * No request body needed
   */
  toggleAvailability: (itemId: string) => 
    api.put<ToggleAvailabilityResponse>(`/menu/items/${itemId}/toggle-availability`),
  
  /**
   * Duplicate a menu item
   * POST /menu/items/{item_id}/duplicate
   * 
   * Creates a copy with "(Copy)" appended to name
   */
  duplicateMenuItem: (itemId: string) => 
    api.post<DuplicateItemResponse>(`/menu/items/${itemId}/duplicate`),
};

// Order APIs
export const orderAPI = {
  createOrder: async (data: any) => {
    const response = await api.post('/orders', data);
    return response;
  },
  
  getRestaurantOrders: async (restaurantId: string) => {
    const response = await api.get(`/orders/restaurant/${restaurantId}`);
    // Backend now returns properly formatted data with item statuses
    // No transformation needed - this preserves item.status field
    return response;
  },
  
  getOrderById: async (orderId: string) => {
    const response = await api.get(`/orders/${orderId}`);
    // Transform backend response to frontend format
    if (response.data) {
      response.data = transformOrder(response.data);
    }
    return response;
  },
  
  updateOrderStatus: async (orderId: string, status: string) => {
    const response = await api.put(`/orders/${orderId}/status`, { status });
    // Transform backend response to frontend format
    if (response.data) {
      response.data = transformOrder(response.data);
    }
    return response;
  },
  
  addItemsToOrder: async (orderId: string, items: any[]) => {
    const response = await api.post(`/orders/${orderId}/add-items`, { items });
    // Transform backend response to frontend format
    if (response.data) {
      response.data = transformOrder(response.data);
    }
    return response;
  },

  // ============================================
  // NEW: Per-item status update endpoints
  // ============================================
  
  /**
   * Update status of a specific item in an order
   * @param orderId - The order ID
   * @param itemId - The item ID  
   * @param status - New status: pending, accepted, preparing, ready, served, cancelled
   */
  updateItemStatus: async (orderId: string, itemId: string, status: string) => {
    const response = await api.put(`/orders/${orderId}/items/${itemId}/status`, { status });
    return response.data;
  },

  /**
   * Bulk update all items in an order to the same status
   * Useful for "Accept All" or "Reject All" on takeaway orders
   * @param orderId - The order ID
   * @param status - New status for all items
   */
  bulkUpdateItemsStatus: async (orderId: string, status: string) => {
    const response = await api.put(`/orders/${orderId}/items/bulk-status`, { status });
    return response.data;
  },
};

// Inventory APIs
export const inventoryAPI = {
  // Vendors
  getVendors: (restaurantId: string) => 
    api.get(`/inventory/vendors/${restaurantId}`),
  
  createVendor: (data: any) => 
    api.post('/inventory/vendors', data),
  
  updateVendor: (vendorId: string, data: any) => 
    api.put(`/inventory/vendors/${vendorId}`, data),
  
  deleteVendor: (vendorId: string) => 
    api.delete(`/inventory/vendors/${vendorId}`),

  // Inventory Items
  getItems: (restaurantId: string, params?: { category?: string; location?: string; low_stock_only?: boolean; search?: string }) => 
    api.get(`/inventory/items/${restaurantId}`, { params }),
  
  getItemById: (itemId: string) => 
    api.get(`/inventory/items/detail/${itemId}`),
  
  createItem: (data: any) => 
    api.post('/inventory/items', data),
  
  updateItem: (itemId: string, data: any) => 
    api.put(`/inventory/items/${itemId}`, data),
  
  deleteItem: (itemId: string) => 
    api.delete(`/inventory/items/${itemId}`),
  
  adjustStock: (itemId: string, data: { adjustment_type: 'add' | 'remove' | 'set'; quantity: number; reason?: string; notes?: string }) => 
    api.post(`/inventory/items/${itemId}/adjust-stock`, data),

  // Waste Tracking
  logWaste: (data: any) => 
    api.post('/inventory/waste', data),
  
  getWasteLogs: (restaurantId: string, params?: { start_date?: string; end_date?: string }) => 
    api.get(`/inventory/waste/${restaurantId}`, { params }),

  // Recipes
  createRecipe: (data: { menu_item_id: string; inventory_item_id: string; quantity_per_serving: number; unit: string }) => 
    api.post('/inventory/recipes', data),
  
  getRecipesForMenuItem: (menuItemId: string) => 
    api.get(`/inventory/recipes/menu-item/${menuItemId}`),
  
  deleteRecipe: (recipeId: string) => 
    api.delete(`/inventory/recipes/${recipeId}`),

  // Dashboard & Analytics
  getDashboard: (restaurantId: string) => 
    api.get(`/inventory/dashboard/${restaurantId}`),
  
  getInventoryCategories: (restaurantId: string) => 
    api.get(`/inventory/categories/${restaurantId}`),
  
  getLocations: (restaurantId: string) => 
    api.get(`/inventory/locations/${restaurantId}`),
};

// Customer APIs
export const customerAPI = {
  getCustomers: (restaurantId: string, params?: { search?: string; segment?: string; sort_by?: string; limit?: number }) =>
    api.get(`/customers/${restaurantId}`, { params }),
  
  getCustomerById: (customerId: string) =>
    api.get(`/customers/detail/${customerId}`),
  
  searchCustomer: (restaurantId: string, phone: string) =>
    api.get('/customers/search', { params: { restaurant_id: restaurantId, phone } }),
  
  getDashboard: (restaurantId: string) =>
    api.get(`/customers/dashboard/${restaurantId}`),
};
// Modifier APIs
export const modifierAPI = {
  // Modifier Groups
  getGroups: (restaurantId: string, params?: { type?: 'forced' | 'optional' }) => 
    api.get(`/modifiers/groups/${restaurantId}`, { params }),
  
  getGroupById: (groupId: string) => 
    api.get(`/modifiers/groups/detail/${groupId}`),
  
  createGroup: (data: any) => 
    api.post('/modifiers/groups', data),
  
  updateGroup: (groupId: string, data: any) => 
    api.put(`/modifiers/groups/${groupId}`, data),
  
  deleteGroup: (groupId: string) => 
    api.delete(`/modifiers/groups/${groupId}`),
  
  reorderGroup: (groupId: string, newOrder: number) => 
    api.put(`/modifiers/groups/${groupId}/reorder`, null, { params: { new_order: newOrder } }),

  // Modifiers
  getModifiersForGroup: (groupId: string) => 
    api.get(`/modifiers/group/${groupId}`),
  
  createModifier: (data: any) => 
    api.post('/modifiers/', data),
  
  updateModifier: (modifierId: string, data: any) => 
    api.put(`/modifiers/${modifierId}`, data),
  
  deleteModifier: (modifierId: string) => 
    api.delete(`/modifiers/${modifierId}`),
  
  toggleAvailability: (modifierId: string) => 
    api.put(`/modifiers/${modifierId}/toggle-availability`),
  
  reorderModifier: (modifierId: string, newOrder: number) => 
    api.put(`/modifiers/${modifierId}/reorder`, null, { params: { new_order: newOrder } }),

  // Bulk Operations
  bulkCreateModifiers: (data: { modifier_group_id: string; modifiers: Array<{ name: string; price: number; display_order?: number }> }) => 
    api.post('/modifiers/bulk/modifiers', data),
  
  createGroupWithModifiers: (data: any) => 
    api.post('/modifiers/bulk/group-with-modifiers', data),

  // Menu Item Linking
  linkToMenuItem: (data: { menu_item_id: string; modifier_group_id: string }) => 
    api.post('/modifiers/link', data),
  
  getModifiersForMenuItem: (menuItemId: string) => 
    api.get(`/modifiers/menu-item/${menuItemId}`),
  
  unlinkById: (linkId: string) => 
    api.delete(`/modifiers/unlink/${linkId}`),
  
  unlinkByIds: (menuItemId: string, modifierGroupId: string) => 
    api.delete('/modifiers/unlink-by-ids', { params: { menu_item_id: menuItemId, modifier_group_id: modifierGroupId } }),
};

// Table Management APIs
export const tableAPI = {
  // Tables
  getTables: (restaurantId: string, params?: { floor?: string; status?: string }) =>
    api.get(`/table-management/tables/${restaurantId}`, { params }),
  
  getTable: (tableId: string) =>
    api.get(`/table-management/tables/detail/${tableId}`),
  
  createTable: (data: any) =>
    api.post('/table-management/tables', data),
  
  updateTable: (tableId: string, data: any) =>
    api.put(`/table-management/tables/${tableId}`, data),
  
  updateTablePosition: (tableId: string, data: { x: number; y: number }) =>
    api.put(`/table-management/tables/${tableId}/position`, data),
  
  updateTableStatus: (tableId: string, data: { status: string; current_bill?: number; current_guests?: number | null }) =>
    api.put(`/table-management/tables/${tableId}/status`, data),
  
  getAvailableTables: (restaurantId: string, params?: { guest_count?: number }) =>
    api.get(`/table-management/tables/${restaurantId}/available`, { params }),
  
  deleteTable: (tableId: string) =>
    api.delete(`/table-management/tables/${tableId}`),
  
  // Sessions - CRITICAL FOR SESSION ISOLATION
  
  /**
   * Start a new table session
   * This will automatically end any existing session on the table
   */
  startSession: async (data: { table_id: string; guest_count: number; waiter_id?: string }) => {
    console.log('Starting new session for table:', data.table_id, 'with guests:', data.guest_count);
    try {
      const response = await api.post('/table-management/sessions/start', data);
      console.log('Session started successfully:', response.data);
      return response;
    } catch (error) {
      console.error('Failed to start session:', error);
      throw error;
    }
  },
  
  /**
   * Complete/end a table session
   */
  completeSession: (sessionId: string, data: { total_amount: number; payment_status: string }) =>
    api.post(`/table-management/sessions/${sessionId}/complete`, data),
  
  /**
   * Get all active sessions for a restaurant
   */
  getActiveSessions: (restaurantId: string) =>
    api.get(`/table-management/sessions/active/${restaurantId}`),
  
  /**
   * Get active session for a specific table
   */
  getActiveSession: async (tableId: string) => {
    try {
      const response = await api.get(`/table-management/tables/${tableId}/active-session`);
      return response;
    } catch (error) {
      console.error('Get active session error:', error);
      // Return null if no active session
      if (axios.isAxiosError(error) && error.response?.status === 404) {
        return { data: null };
      }
      throw error;
    }
  },
  
  /**
   * End a session
   */
  endSession: async (sessionId: string) => {
    try {
      const response = await api.post(`/table-management/sessions/${sessionId}/end`);
      return response;
    } catch (error) {
      console.error('End session error:', error);
      throw error;
    }
  },
  
  /**
   * Get session details by ID
   */
  getSession: (sessionId: string) =>
    api.get(`/table-management/sessions/${sessionId}`),
  
  /**
   * Get session history
   */
  getSessionHistory: (restaurantId: string, params?: { start_date?: string; end_date?: string; table_id?: string }) =>
    api.get(`/table-management/sessions/history/${restaurantId}`, { params }),
  
  // Reservations
  createReservation: (data: any) =>
    api.post('/table-management/reservations', data),
  
  getReservations: (restaurantId: string, params?: { status?: string; date?: string }) =>
    api.get(`/table-management/reservations/${restaurantId}`, { params }),
  
  getTodayReservations: (restaurantId: string) =>
    api.get(`/table-management/reservations/today/${restaurantId}`),
  
  updateReservation: (reservationId: string, data: any) =>
    api.put(`/table-management/reservations/${reservationId}`, data),
  
  markReservationSeated: (reservationId: string) =>
    api.put(`/table-management/reservations/${reservationId}/mark-seated`),
  
  cancelReservation: (reservationId: string) =>
    api.delete(`/table-management/reservations/${reservationId}`),
  
  sendReservationSMS: (reservationId: string) =>
    api.post(`/table-management/reservations/${reservationId}/send-sms`),
  
  // Dashboard
  getDashboard: (restaurantId: string) =>
    api.get(`/table-management/dashboard/${restaurantId}`),
};

export const analyticsAPI = {
  getDashboard: (restaurantId: string) =>
    api.get(`/analytics/dashboard/${restaurantId}`),
};


export default api;