/**
 * API Service for ShopInStreet Customer App
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const API_BASE_URL = 'https://eligible-affiliation-tongue-nomination.trycloudflare.com/api/v1'; // Replace with your actual API URL

class ApiService {
  private baseUrl: string;

  constructor() {
    this.baseUrl = API_BASE_URL;
  }

  private async getHeaders(authenticated = true): Promise<HeadersInit> {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
    };

    if (authenticated) {
      const token = await AsyncStorage.getItem('customer_access_token');
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
    }

    return headers;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {},
    authenticated = true
  ): Promise<T> {
    const headers = await this.getHeaders(authenticated);
    
    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      ...options,
      headers: {
        ...headers,
        ...options.headers,
      },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'Request failed' }));
      throw new Error(error.detail || 'Request failed');
    }

    return response.json();
  }

  // ============================================
  // AUTH ENDPOINTS
  // ============================================

  async signup(data: { phone: string; name?: string; email?: string }) {
    return this.request('/user/signup', {
      method: 'POST',
      body: JSON.stringify(data),
    }, false);
  }

  async sendOtp(phone: string) {
    return this.request('/auth/user/send-otp', {
      method: 'POST',
      body: JSON.stringify({ phone }),
    }, false);
  }

  async verifyOtp(phone: string, otp: string) {
    return this.request<{ access_token: string; user: any }>('/auth/user/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ phone, otp }),
    }, false);
  }

  async sendEmailOtp(email: string) {
    return this.request('/auth/send-email-otp', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }, false);
  }

  async verifyEmailOtp(email: string, otp: string) {
    return this.request<{ access_token: string; user: any }>('/auth/verify-email-otp', {
      method: 'POST',
      body: JSON.stringify({ email, otp }),
    }, false);
  }

  // ============================================
  // USER PROFILE ENDPOINTS
  // ============================================

  async getProfile() {
    return this.request('/user/profile');
  }

  async updateProfile(data: { name?: string; email?: string }) {
    return this.request('/user/profile', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteAccount() {
    return this.request('/user/profile', {
      method: 'DELETE',
    });
  }

  // ============================================
  // RESTAURANT ENDPOINTS
  // ============================================

  async getRestaurants(params?: {
    city?: string;
    cuisine?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }) {
    const queryParams = new URLSearchParams();
    if (params?.city) queryParams.append('city', params.city);
    if (params?.cuisine) queryParams.append('cuisine', params.cuisine);
    if (params?.search) queryParams.append('search', params.search);
    if (params?.limit) queryParams.append('limit', params.limit.toString());
    if (params?.offset) queryParams.append('offset', params.offset.toString());

    const query = queryParams.toString();
    return this.request(`/user/restaurants${query ? `?${query}` : ''}`, {}, false);
  }

  async getRestaurantsCount(city?: string) {
    const query = city ? `?city=${city}` : '';
    return this.request<{ total: number }>(`/user/restaurants/count${query}`, {}, false);
  }

  async getRestaurantDetails(restaurantId: string) {
    return this.request(`/restaurants/${restaurantId}`, {}, false);
  }

  async getRestaurantMenu(restaurantId: string) {
    return this.request(`/restaurants/${restaurantId}/menu`, {}, false);
  }
}

export const api = new ApiService();
export default api;
