/**
 * API Service - Handles all backend API calls
 */

import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_CONFIG } from '../config/api';
import { transformOrder, transformOrders } from '../utils/orderTransform';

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
export const menuAPI = {
  // Categories
  getCategories: (restaurantId: string) => 
    api.get(`/menu/categories/${restaurantId}`),
  
  createCategory: (data: any) => 
    api.post('/menu/categories', data),
  
  updateCategory: (categoryId: string, data: { name?: string; display_order?: number }) => 
    api.put(`/menu/categories/${categoryId}`, data),
  
  deleteCategory: (categoryId: string) => 
    api.delete(`/menu/categories/${categoryId}`),

  // Menu Items
  getMenuItems: (restaurantId: string) => 
    api.get(`/menu/items/${restaurantId}`),
  
  // Note: getMenuItemById removed - backend doesn't have /menu/items/detail/{id} endpoint
  // EditMenuItemScreen fetches all items and filters by ID instead
  
  createMenuItem: (data: any) => 
    api.post('/menu/items', data),
  
  updateMenuItem: (itemId: string, data: any) => 
    api.put(`/menu/items/${itemId}`, data),
  
  deleteMenuItem: (itemId: string) => 
    api.delete(`/menu/items/${itemId}`),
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
  
  // Sessions
  startSession: (data: { table_id: string; guest_count: number; waiter_id?: string }) =>
    api.post('/table-management/sessions/start', data),
  
  completeSession: (sessionId: string, data: { total_amount: number; payment_status: string }) =>
    api.post(`/table-management/sessions/${sessionId}/complete`, data),
  
  getActiveSessions: (restaurantId: string) =>
    api.get(`/table-management/sessions/active/${restaurantId}`),
  
  getSession: (sessionId: string) =>
    api.get(`/table-management/sessions/${sessionId}`),
  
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

export default api;