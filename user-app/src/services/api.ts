/**
 * API Service for ShopInStreet Customer App
 * Updated with debugging for authentication issues
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  CartResponse,
  CartItemResponse,
  AddToCartRequest,
  AddToCartResponse,
  UpdateCartItemRequest,
  CheckoutRequest,
  CheckoutResponse,
  OrderResponse,
  CreateOrderRequest,
  CreateOrderResponse,
  OrderListResponse,
  CartAddon,
} from './cartTypes';
import { API_CONFIG } from '../config/api';
// ============================================
// CONFIGURATION
// ============================================

const API_BASE_URL = ''+ API_CONFIG.BASE_URL; // Replace with your actual API URL

// Storage keys - MUST match AuthContext.tsx
const ACCESS_TOKEN_KEY = 'customer_access_token';

// ============================================
// TYPE DEFINITIONS
// ============================================

// Auth Types
interface SignupRequest {
  phone: string;
  name: string;
  email?: string;
}

interface SignupResponse {
  message: string;
  phone: string;
  expires_in: number;
}

interface LoginResponse {
  message: string;
  phone: string;
  expires_in: number;
}

interface AuthResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: UserResponse;
}

// User Types
interface UserResponse {
  id: string;
  phone: string;
  name: string;
  email?: string;
  is_active: boolean;
  is_verified: boolean;
  loyalty_points: number;
  created_at: string;
  last_login_at?: string;
}

interface ProfileResponse {
  user: UserResponse;
  restaurants_count: number;
  orders_count: number;
}

interface MessageResponse {
  message: string;
  success: boolean;
}

// Restaurant Types
interface RestaurantResponse {
  id: string;
  owner_id: string;
  name: string;
  slug?: string;
  description?: string;
  phone: string;
  email?: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  latitude?: string;
  longitude?: string;
  cuisine_types?: string[];
  logo_url?: string;
  banner_url?: string;
  operating_hours?: Record<string, any>;
  gstin?: string;
  fssai_license?: string;
  pan?: string;
  is_active: boolean;
  subscription_plan: string;
  created_at: string;
  updated_at: string;
}

interface RestaurantListResponse {
  restaurants: RestaurantResponse[];
  total: number;
  limit: number;
  offset: number;
  has_more: boolean;
}

interface RestaurantFilters {
  city?: string;
  state?: string;
  cuisine?: string;
  search?: string;
  limit?: number;
  offset?: number;
  sort_by?: 'name' | 'created_at' | 'city';
  sort_order?: 'asc' | 'desc';
  active_only?: boolean;
}

interface CityCount {
  name: string;
  count: number;
}

interface CuisineCount {
  name: string;
  count: number;
}

interface NearbyRestaurant extends RestaurantResponse {
  distance_km: number;
}

interface NearbyRestaurantsResponse {
  restaurants: NearbyRestaurant[];
  center: { latitude: number; longitude: number };
  radius_km: number;
}

interface MenuCategoryResponse {
  id: string;
  restaurant_id: string;
  name: string;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface MenuItemVariant {
  name: string;
  price: number;
}

interface MenuItemAddon {
  name: string;
  price: number;
}

interface MenuItemResponse {
  id: string;
  restaurant_id: string;
  category_id?: string;
  name: string;
  description?: string;
  image_url?: string;
  base_price: number;
  type: 'veg' | 'non_veg' | 'egg';
  spice_level?: number;
  variants?: MenuItemVariant[];
  addons?: MenuItemAddon[];
  is_available: boolean;
  is_bestseller: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}


// ============================================
// API SERVICE CLASS
// ============================================

class ApiService {
  private baseUrl: string;

  constructor() {
    this.baseUrl = API_BASE_URL;
  }

  /**
   * Get headers for requests
   * @param authenticated - Whether to include auth token
   */
  private async getHeaders(authenticated = true): Promise<HeadersInit> {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
    };

    if (authenticated) {
      const token = await AsyncStorage.getItem(ACCESS_TOKEN_KEY);
      console.log('[API] getHeaders - Token exists:', !!token);
      
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      } else {
        console.warn('[API] No token found for authenticated request');
      }
    }

    return headers;
  }

  /**
   * Make HTTP request
   */
  private async request<T>(
    endpoint: string,
    options: RequestInit = {},
    authenticated = true
  ): Promise<T> {
    const headers = await this.getHeaders(authenticated);
    const url = `${this.baseUrl}${endpoint}`;

    console.log(`[API] ${options.method || 'GET'} ${endpoint}`);
    console.log('[API] Authenticated:', authenticated);

    try {
      const response = await fetch(url, {
        ...options,
        headers: {
          ...headers,
          ...options.headers,
        },
      });

      console.log(`[API] Response: ${response.status} ${response.statusText}`);

      if (!response.ok) {
        const error = await response.json().catch(() => ({ detail: 'Request failed' }));
        console.error('[API] Error response:', error);
        
        // Log more details for 401 errors
        if (response.status === 401) {
          console.error('[API] 401 Unauthorized - Token may be invalid or missing');
          const currentToken = await AsyncStorage.getItem(ACCESS_TOKEN_KEY);
          console.error('[API] Current token exists:', !!currentToken);
        }
        
        throw new Error(error.detail || `Request failed with status ${response.status}`);
      }

      // Handle 204 No Content
      if (response.status === 204) {
        return null as T;
      }

      const data = await response.json();
      console.log('[API] Success:', endpoint);
      return data;
    } catch (error) {
      console.error('[API] Request failed:', endpoint, error);
      throw error;
    }
  }

  // ============================================
  // AUTH ENDPOINTS - SIGNUP FLOW
  // ============================================

  /**
   * Step 1: Initiate signup - sends OTP to phone
   * POST /user/signup
   */
  async signup(data: SignupRequest): Promise<SignupResponse> {
    return this.request<SignupResponse>('/user/signup', {
      method: 'POST',
      body: JSON.stringify(data),
    }, false);
  }

  /**
   * Step 2: Verify signup OTP and create account
   * POST /user/verify-signup
   * NOTE: Token is stored by AuthContext, not here
   */
  async verifySignup(phone: string, otp: string): Promise<AuthResponse> {
    console.log('[API] verifySignup called');
    const response = await this.request<AuthResponse>('/user/verify-signup', {
      method: 'POST',
      body: JSON.stringify({ phone, otp }),
    }, false);
    
    console.log('[API] verifySignup success, token received:', !!response.access_token);
    return response;
  }

  // ============================================
  // AUTH ENDPOINTS - LOGIN FLOW
  // ============================================

  /**
   * Step 1: Initiate login - sends OTP to registered phone
   * POST /user/login
   */
  async sendOtp(phone: string): Promise<LoginResponse> {
    return this.request<LoginResponse>('/user/login', {
      method: 'POST',
      body: JSON.stringify({ phone }),
    }, false);
  }

  /**
   * Step 2: Verify login OTP and authenticate
   * POST /user/verify-login
   * NOTE: Token is stored by AuthContext, not here
   */
  async verifyOtp(phone: string, otp: string): Promise<AuthResponse> {
    console.log('[API] verifyOtp called');
    const response = await this.request<AuthResponse>('/user/verify-login', {
      method: 'POST',
      body: JSON.stringify({ phone, otp }),
    }, false);
    
    console.log('[API] verifyOtp success, token received:', !!response.access_token);
    return response;
  }

  // ============================================
  // AUTH ENDPOINTS - EMAIL FLOW
  // ============================================

  async sendEmailOtp(email: string): Promise<LoginResponse> {
    return this.request<LoginResponse>('/auth/send-email-otp', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }, false);
  }

  async verifyEmailOtp(email: string, otp: string): Promise<AuthResponse> {
    console.log('[API] verifyEmailOtp called');
    const response = await this.request<AuthResponse>('/auth/verify-email-otp', {
      method: 'POST',
      body: JSON.stringify({ email, otp }),
    }, false);
    
    console.log('[API] verifyEmailOtp success, token received:', !!response.access_token);
    return response;
  }

  // ============================================
  // UTILITY ENDPOINTS
  // ============================================

  /**
   * Check if phone number is registered
   * POST /user/check-phone
   */
  async checkPhone(phone: string): Promise<MessageResponse> {
    return this.request<MessageResponse>('/user/check-phone', {
      method: 'POST',
      body: JSON.stringify({ phone }),
    }, false);
  }

  /**
   * Debug: Check if token is stored
   */
  async debugCheckToken(): Promise<{ exists: boolean; preview: string | null }> {
    const token = await AsyncStorage.getItem(ACCESS_TOKEN_KEY);
    console.log('[API] debugCheckToken - Token exists:', !!token);
    return {
      exists: !!token,
      preview: token ? `${token.substring(0, 30)}...` : null,
    };
  }

  // ============================================
  // USER PROFILE ENDPOINTS
  // ============================================

  async getProfile(): Promise<ProfileResponse> {
    return this.request<ProfileResponse>('/user/profile');
  }

  async getCurrentUser(): Promise<UserResponse> {
    return this.request<UserResponse>('/user/me');
  }

  
  async updateProfile(data: { name?: string; email?: string }): Promise<{ message: string; user: UserResponse }> {
    return this.request('/user/profile', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async logout(): Promise<{ message: string }> {
    try {
      const response = await this.request<{ message: string }>('/user/logout', {
        method: 'POST',
      });
      await AsyncStorage.removeItem(ACCESS_TOKEN_KEY);
      console.log('[API] Logged out, token removed');
      return response;
    } catch (error) {
      // Still remove token even if API fails
      await AsyncStorage.removeItem(ACCESS_TOKEN_KEY);
      console.log('[API] Logout API failed, but token removed locally');
      throw error;
    }
  }

  async deleteAccount(): Promise<MessageResponse> {
    return this.request<MessageResponse>('/user/account', {
      method: 'DELETE',
    });
  }

  // ============================================
  // RESTAURANT ENDPOINTS - PUBLIC
  // ============================================

  /**
   * Get all restaurants with filtering, search, and pagination
   * GET /restaurants/
   */
  async getRestaurants(params?: RestaurantFilters): Promise<RestaurantListResponse> {
    const queryParams = new URLSearchParams();

    if (params?.city) queryParams.append('city', params.city);
    if (params?.state) queryParams.append('state', params.state);
    if (params?.cuisine) queryParams.append('cuisine', params.cuisine);
    if (params?.search) queryParams.append('search', params.search);
    if (params?.limit) queryParams.append('limit', params.limit.toString());
    if (params?.offset) queryParams.append('offset', params.offset.toString());
    if (params?.sort_by) queryParams.append('sort_by', params.sort_by);
    if (params?.sort_order) queryParams.append('sort_order', params.sort_order);
    if (params?.active_only !== undefined) queryParams.append('active_only', params.active_only.toString());

    const query = queryParams.toString();
    return this.request<RestaurantListResponse>(
      `/restaurants/${query ? `?${query}` : ''}`,
      {},
      false
    );
  }

  /**
   * Get count of restaurants matching filters
   * GET /restaurants/count
   */
  async getRestaurantsCount(params?: {
    city?: string;
    state?: string;
    cuisine?: string;
    active_only?: boolean;
  }): Promise<{ total: number }> {
    const queryParams = new URLSearchParams();

    if (params?.city) queryParams.append('city', params.city);
    if (params?.state) queryParams.append('state', params.state);
    if (params?.cuisine) queryParams.append('cuisine', params.cuisine);
    if (params?.active_only !== undefined) queryParams.append('active_only', params.active_only.toString());

    const query = queryParams.toString();
    return this.request<{ total: number }>(
      `/restaurants/count${query ? `?${query}` : ''}`,
      {},
      false
    );
  }

  /**
   * Get list of cities with active restaurants
   * GET /restaurants/cities
   */
  async getCities(state?: string): Promise<{ cities: CityCount[] }> {
    const query = state ? `?state=${encodeURIComponent(state)}` : '';
    return this.request<{ cities: CityCount[] }>(
      `/restaurants/cities${query}`,
      {},
      false
    );
  }

  /**
   * Get list of available cuisine types
   * GET /restaurants/cuisines
   */
  async getCuisines(city?: string): Promise<{ cuisines: CuisineCount[] }> {
    const query = city ? `?city=${encodeURIComponent(city)}` : '';
    return this.request<{ cuisines: CuisineCount[] }>(
      `/restaurants/cuisines${query}`,
      {},
      false
    );
  }

  /**
   * Get restaurants near a location
   * GET /restaurants/nearby
   */
  async getNearbyRestaurants(params: {
    latitude: number;
    longitude: number;
    radius_km?: number;
    limit?: number;
    cuisine?: string;
  }): Promise<NearbyRestaurantsResponse> {
    const queryParams = new URLSearchParams();
    queryParams.append('latitude', params.latitude.toString());
    queryParams.append('longitude', params.longitude.toString());

    if (params.radius_km) queryParams.append('radius_km', params.radius_km.toString());
    if (params.limit) queryParams.append('limit', params.limit.toString());
    if (params.cuisine) queryParams.append('cuisine', params.cuisine);

    return this.request<NearbyRestaurantsResponse>(
      `/restaurants/nearby?${queryParams.toString()}`,
      {},
      false
    );
  }

  /**
   * Get restaurant by ID
   * GET /restaurants/{restaurant_id}
   */
  async getRestaurantById(restaurantId: string): Promise<RestaurantResponse> {
    return this.request<RestaurantResponse>(
      `/restaurants/${restaurantId}`,
      {},
      false
    );
  }

  /**
   * Get restaurant by slug
   * GET /restaurants/slug/{slug}
   */
  async getRestaurantBySlug(slug: string): Promise<RestaurantResponse> {
    return this.request<RestaurantResponse>(
      `/restaurants/slug/${slug}`,
      {},
      false
    );
  }

  /**
   * Get menu categories for a restaurant
   * GET /menu/categories/{restaurant_id}
   */
  async getMenuCategories(restaurantId: string): Promise<MenuCategoryResponse[]> {
    return this.request<MenuCategoryResponse[]>(
      `/menu/categories/${restaurantId}`,
      {},
      false
    );
  }

  /**
   * Get menu items for a restaurant
   * GET /menu/items/{restaurant_id}
   */
  async getMenuItems(
    restaurantId: string,
    params?: {
      category_id?: string;
      is_available?: boolean;
      search?: string;
    }
  ): Promise<MenuItemResponse[]> {
    const queryParams = new URLSearchParams();

    if (params?.category_id) queryParams.append('category_id', params.category_id);
    if (params?.is_available !== undefined) queryParams.append('is_available', params.is_available.toString());
    if (params?.search) queryParams.append('search', params.search);

    const query = queryParams.toString();
    return this.request<MenuItemResponse[]>(
      `/menu/items/${restaurantId}${query ? `?${query}` : ''}`,
      {},
      false
    );
  }

  // ============================================
  // RESTAURANT ENDPOINTS - AUTHENTICATED (Owner)
  // ============================================

  /**
   * Get restaurants owned by current user
   * GET /restaurants/me
   */
  async getMyRestaurants(): Promise<RestaurantResponse[]> {
    return this.request<RestaurantResponse[]>('/restaurants/me');
  }

  /**
   * Create a new restaurant
   * POST /restaurants/
   */
  async createRestaurant(data: {
    name: string;
    phone: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
    description?: string;
    email?: string;
    latitude?: string;
    longitude?: string;
    cuisine_types?: string[];
    gstin?: string;
    fssai_license?: string;
    pan?: string;
  }): Promise<RestaurantResponse> {
    return this.request<RestaurantResponse>('/restaurants/', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  /**
   * Update restaurant
   * PUT /restaurants/{restaurant_id}
   */
  async updateRestaurant(
    restaurantId: string,
    data: Partial<{
      name: string;
      description: string;
      phone: string;
      email: string;
      address: string;
      city: string;
      state: string;
      pincode: string;
      latitude: string;
      longitude: string;
      cuisine_types: string[];
      logo_url: string;
      banner_url: string;
      operating_hours: Record<string, any>;
      is_active: boolean;
    }>
  ): Promise<RestaurantResponse> {
    return this.request<RestaurantResponse>(`/restaurants/${restaurantId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  /**
   * Delete restaurant
   * DELETE /restaurants/{restaurant_id}
   */
  async deleteRestaurant(restaurantId: string): Promise<void> {
    return this.request<void>(`/restaurants/${restaurantId}`, {
      method: 'DELETE',
    });
  }

  /**
   * Toggle restaurant active status
   * PATCH /restaurants/{restaurant_id}/toggle-active
   */
  async toggleRestaurantActive(restaurantId: string): Promise<RestaurantResponse> {
    return this.request<RestaurantResponse>(`/restaurants/${restaurantId}/toggle-active`, {
      method: 'PATCH',
    });
  }

  // ============================================
  // CART ENDPOINTS
  // ============================================

  async getActiveCarts(): Promise<CartResponse[]> {
    return this.request<CartResponse[]>('/cart/');
  }

  async getCartForRestaurant(restaurantId: string): Promise<CartResponse | null> {
    try {
      return await this.request<CartResponse>(`/cart/restaurant/${restaurantId}`);
    } catch (error: any) {
      // Return null if no cart exists (404)
      if (error.message?.includes('404') || error.message?.includes('not found')) {
        console.log('[API] No cart found for restaurant:', restaurantId);
        return null;
      }
      throw error;
    }
  }

  async getCartById(cartId: string): Promise<CartResponse> {
    return this.request<CartResponse>(`/cart/${cartId}`);
  }

  async addToCart(data: AddToCartRequest): Promise<AddToCartResponse> {
    console.log('[API] addToCart called with:', data);
    return this.request<AddToCartResponse>('/cart/items', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateCartItem(itemId: string, data: UpdateCartItemRequest): Promise<CartResponse> {
    return this.request<CartResponse>(`/cart/items/${itemId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async removeCartItem(itemId: string): Promise<{ message: string; cart_id: string; cart_items_count: number; cart_total: number }> {
    return this.request(`/cart/items/${itemId}`, {
      method: 'DELETE',
    });
  }

  async clearCart(cartId: string): Promise<{ message: string; items_removed: number }> {
    return this.request(`/cart/${cartId}`, {
      method: 'DELETE',
    });
  }

  async updateCart(cartId: string, data: {
    order_type?: string;
    delivery_address?: string;
    delivery_instructions?: string;
    coupon_code?: string;
    special_instructions?: string;
  }): Promise<CartResponse> {
    return this.request<CartResponse>(`/cart/${cartId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async sendToCheckout(cartId: string, data: CheckoutRequest): Promise<CheckoutResponse> {
    return this.request<CheckoutResponse>(`/cart/${cartId}/checkout`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async getCartItemsCount(restaurantId?: string): Promise<{ items_count: number }> {
    const query = restaurantId ? `?restaurant_id=${restaurantId}` : '';
    return this.request(`/cart/count${query}`);
  }

  // ============================================
  // ORDER ENDPOINTS
  // ============================================

  async createOrderFromCart(data: CreateOrderRequest): Promise<CreateOrderResponse> {
    return this.request<CreateOrderResponse>('/orders/from-cart', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async getMyOrders(params?: {
    status?: string;
    limit?: number;
    offset?: number;
  }): Promise<OrderListResponse> {
    const queryParams = new URLSearchParams();
    if (params?.status) queryParams.append('status', params.status);
    if (params?.limit) queryParams.append('limit', params.limit.toString());
    if (params?.offset) queryParams.append('offset', params.offset.toString());

    const query = queryParams.toString();
    return this.request<OrderListResponse>(`/orders/my-orders${query ? `?${query}` : ''}`);
  }

  async getOrderById(orderId: string): Promise<OrderResponse> {
    return this.request<OrderResponse>(`/orders/${orderId}`);
  }

  async trackOrder(orderNumber: string): Promise<OrderResponse> {
    return this.request<OrderResponse>(`/orders/track/${orderNumber}`, {}, false);
  }
}

// ============================================
// EXPORT
// ============================================

export const api = new ApiService();
export default api;

// Export types for use in components
export type {
  UserResponse,
  ProfileResponse,
  RestaurantResponse,
  RestaurantListResponse,
  RestaurantFilters,
  NearbyRestaurant,
  NearbyRestaurantsResponse,
  CityCount,
  CuisineCount,
  AuthResponse,
  MessageResponse,
  MenuCategoryResponse,
  MenuItemResponse,
  MenuItemVariant,
  MenuItemAddon,
  CartAddon,
  CartResponse,
  CartItemResponse,
  AddToCartRequest,
  AddToCartResponse,
  UpdateCartItemRequest,
  CheckoutRequest,
  CheckoutResponse,
  OrderResponse,
  CreateOrderRequest,
  CreateOrderResponse,
  OrderListResponse,
  SignupRequest,
  SignupResponse,
  LoginResponse,
};