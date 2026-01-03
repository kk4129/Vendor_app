/**
 * Saved Restaurants API Types and Service
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_CONFIG } from '../config/api';
// ============================================
// TYPES
// ============================================

export interface RestaurantInfo {
  id: string;
  name: string;
  slug?: string;
  address: string;
  city: string;
  cuisine_types: string[];
  logo_url?: string;
  cover_image_url?: string;
  rating?: number;
  is_active: boolean;
  is_open: boolean;
}

export interface SavedRestaurant {
  id: string;
  user_id: string;
  restaurant_id: string;
  restaurant: RestaurantInfo;
  is_saved: boolean;
  saved_at: string;
}

export interface SavedRestaurantsListResponse {
  saved_restaurants: SavedRestaurant[];
  total: number;
}

export interface SaveToggleResponse {
  message: string;
  restaurant_id: string;
  is_saved: boolean;
}

export interface SaveStatusResponse {
  restaurant_id: string;
  is_saved: boolean;
}

export interface BulkSaveStatusResponse {
  statuses: Record<string, boolean>;
}

// ============================================
// API SERVICE
// ============================================

const API_BASE_URL = '' + API_CONFIG.BASE_URL;
const ACCESS_TOKEN_KEY = 'customer_access_token';

class SavedRestaurantsApiService {
  private baseUrl: string;

  constructor() {
    this.baseUrl = API_BASE_URL;
  }

  private async getHeaders(): Promise<HeadersInit> {
    const token = await AsyncStorage.getItem(ACCESS_TOKEN_KEY);
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    return headers;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const headers = await this.getHeaders();
    const url = `${this.baseUrl}${endpoint}`;

    console.log(`[SavedAPI] ${options.method || 'GET'} ${endpoint}`);

    try {
      const response = await fetch(url, {
        ...options,
        headers: {
          ...headers,
          ...options.headers,
        },
      });

      console.log(`[SavedAPI] Response: ${response.status}`);

      if (!response.ok) {
        const error = await response.json().catch(() => ({ detail: 'Request failed' }));
        console.error('[SavedAPI] Error:', error);
        throw new Error(error.detail || `Request failed with status ${response.status}`);
      }

      if (response.status === 204) {
        return null as T;
      }

      return await response.json();
    } catch (error) {
      console.error('[SavedAPI] Request failed:', error);
      throw error;
    }
  }

  // ============================================
  // API METHODS
  // ============================================

  /**
   * Get all saved restaurants for current user
   */
  async getSavedRestaurants(limit = 50, offset = 0): Promise<SavedRestaurantsListResponse> {
    return this.request<SavedRestaurantsListResponse>(
      `/customer/saved/?limit=${limit}&offset=${offset}`
    );
  }

  /**
   * Save a restaurant
   */
  async saveRestaurant(restaurantId: string): Promise<SaveToggleResponse> {
    return this.request<SaveToggleResponse>('/customer/saved/', {
      method: 'POST',
      body: JSON.stringify({ restaurant_id: restaurantId }),
    });
  }

  /**
   * Unsave a restaurant
   */
  async unsaveRestaurant(restaurantId: string): Promise<SaveToggleResponse> {
    return this.request<SaveToggleResponse>(`/customer/saved/${restaurantId}`, {
      method: 'DELETE',
    });
  }

  /**
   * Toggle save status (save if unsaved, unsave if saved)
   */
  async toggleSave(restaurantId: string): Promise<SaveToggleResponse> {
    return this.request<SaveToggleResponse>('/customer/saved/toggle', {
      method: 'POST',
      body: JSON.stringify({ restaurant_id: restaurantId }),
    });
  }

  /**
   * Check if a restaurant is saved
   */
  async checkSaveStatus(restaurantId: string): Promise<SaveStatusResponse> {
    return this.request<SaveStatusResponse>(`/customer/saved/status/${restaurantId}`);
  }

  /**
   * Check save status for multiple restaurants
   */
  async bulkCheckSaveStatus(restaurantIds: string[]): Promise<BulkSaveStatusResponse> {
    return this.request<BulkSaveStatusResponse>('/customer/saved/status/bulk', {
      method: 'POST',
      body: JSON.stringify(restaurantIds),
    });
  }
}

// ============================================
// EXPORT
// ============================================

export const savedRestaurantsApi = new SavedRestaurantsApiService();
export default savedRestaurantsApi;