/**
 * Address API Service
 * API methods for managing user delivery addresses
 * 
 * Endpoints are at: /api/v1/address/...
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AddressResponse,
  AddressListResponse,
  AddressCreateRequest,
  AddressUpdateRequest,
  AddressDeleteResponse,
  SetDefaultAddressResponse,
} from './addressTypes';
import { API_CONFIG } from '../config/api';
// Use the same base URL and token key as main api.ts
const API_BASE_URL = '' + API_CONFIG.BASE_URL;
const ACCESS_TOKEN_KEY = 'customer_access_token';

class AddressApiService {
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

    console.log(`[AddressAPI] ${options.method || 'GET'} ${url}`);

    try {
      const response = await fetch(url, {
        ...options,
        headers: {
          ...headers,
          ...options.headers,
        },
      });

      console.log(`[AddressAPI] Response: ${response.status}`);

      if (!response.ok) {
        const error = await response.json().catch(() => ({ detail: 'Request failed' }));
        console.error('[AddressAPI] Error:', error);
        throw new Error(error.detail || `Request failed with status ${response.status}`);
      }

      // Handle empty response (204 No Content or null response)
      const text = await response.text();
      if (!text || text === 'null') {
        return null as T;
      }

      return JSON.parse(text);
    } catch (error: any) {
      console.error('[AddressAPI] Network error:', error.message);
      throw error;
    }
  }

  // ============================================
  // ADDRESS CRUD METHODS
  // Note: Endpoints are /address (singular) based on api_router.py
  // ============================================

  /**
   * Get all addresses for current user
   */
  async getAddresses(includeInactive = false): Promise<AddressListResponse> {
    const query = includeInactive ? '?include_inactive=true' : '';
    return this.request<AddressListResponse>(`/address/${query}`);
  }

  /**
   * Get a specific address by ID
   */
  async getAddress(addressId: string): Promise<AddressResponse> {
    return this.request<AddressResponse>(`/address/${addressId}`);
  }

  /**
   * Create a new address
   */
  async createAddress(data: AddressCreateRequest): Promise<AddressResponse> {
    return this.request<AddressResponse>('/address/', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  /**
   * Update an existing address
   */
  async updateAddress(addressId: string, data: AddressUpdateRequest): Promise<AddressResponse> {
    return this.request<AddressResponse>(`/address/${addressId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  /**
   * Delete (soft) an address
   */
  async deleteAddress(addressId: string): Promise<AddressDeleteResponse> {
    return this.request<AddressDeleteResponse>(`/address/${addressId}`, {
      method: 'DELETE',
    });
  }

  /**
   * Set an address as default
   */
  async setDefaultAddress(addressId: string): Promise<SetDefaultAddressResponse> {
    return this.request<SetDefaultAddressResponse>(`/address/${addressId}/set-default`, {
      method: 'PATCH',
    });
  }

  /**
   * Get the user's default address
   */
  async getDefaultAddress(): Promise<AddressResponse | null> {
    try {
      return await this.request<AddressResponse | null>('/address/default/current');
    } catch (error: any) {
      // Return null if no default address (404) or other errors
      console.log('[AddressAPI] No default address found or error:', error.message);
      return null;
    }
  }

  /**
   * Restore a deleted address
   */
  async restoreAddress(addressId: string): Promise<AddressResponse> {
    return this.request<AddressResponse>(`/address/${addressId}/restore`, {
      method: 'POST',
    });
  }

  /**
   * Search addresses by pincode
   */
  async searchByPincode(pincode: string): Promise<AddressResponse[]> {
    return this.request<AddressResponse[]>(`/address/search/by-pincode?pincode=${pincode}`);
  }

  /**
   * Search addresses by city
   */
  async searchByCity(city: string): Promise<AddressResponse[]> {
    return this.request<AddressResponse[]>(`/address/search/by-city?city=${encodeURIComponent(city)}`);
  }
}

export const addressApi = new AddressApiService();
export default addressApi;