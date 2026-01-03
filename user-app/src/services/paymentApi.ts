/**
 * Payment API Service
 * Handles Razorpay payment flow for customer app
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  CreatePaymentOrderRequest,
  CreatePaymentOrderResponse,
  VerifyPaymentRequest,
  VerifyPaymentResponse,
  PaymentFailedRequest,
  PaymentFailedResponse,
  PaymentHistoryResponse,
  PaymentStatusResponse,
} from './paymentTypes';
import { API_CONFIG } from '../config/api';
// ============================================
// CONFIGURATION
// ============================================

const API_BASE_URL = '' + API_CONFIG.BASE_URL;
const ACCESS_TOKEN_KEY = 'customer_access_token';

// ============================================
// API CLIENT
// ============================================

class PaymentApiService {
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

    console.log(`[PaymentAPI] ${options.method || 'GET'} ${endpoint}`);

    try {
      const response = await fetch(url, {
        ...options,
        headers: {
          ...headers,
          ...options.headers,
        },
      });

      console.log(`[PaymentAPI] Response: ${response.status}`);

      if (!response.ok) {
        const error = await response.json().catch(() => ({ detail: 'Request failed' }));
        console.error('[PaymentAPI] Error:', error);
        throw new Error(error.detail || `Request failed with status ${response.status}`);
      }

      if (response.status === 204) {
        return null as T;
      }

      return await response.json();
    } catch (error) {
      console.error('[PaymentAPI] Request failed:', error);
      throw error;
    }
  }

  // ============================================
  // PAYMENT ENDPOINTS
  // ============================================

  /**
   * Create Razorpay order for cart checkout
   */
  async createPaymentOrder(data: CreatePaymentOrderRequest): Promise<CreatePaymentOrderResponse> {
    return this.request<CreatePaymentOrderResponse>('/customer/payments/create-order', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  /**
   * Verify payment and create order
   */
  async verifyPayment(data: VerifyPaymentRequest): Promise<VerifyPaymentResponse> {
    return this.request<VerifyPaymentResponse>('/customer/payments/verify', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  /**
   * Record failed payment
   */
  async recordFailedPayment(data: PaymentFailedRequest): Promise<PaymentFailedResponse> {
    return this.request<PaymentFailedResponse>('/customer/payments/failed', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  /**
   * Get payment status
   */
  async getPaymentStatus(razorpayOrderId: string): Promise<PaymentStatusResponse> {
    return this.request<PaymentStatusResponse>(`/customer/payments/status/${razorpayOrderId}`);
  }

  /**
   * Get payment history
   */
  async getPaymentHistory(limit = 20, offset = 0): Promise<PaymentHistoryResponse> {
    return this.request<PaymentHistoryResponse>(
      `/customer/payments/history?limit=${limit}&offset=${offset}`
    );
  }

  /**
   * Test Razorpay connection
   */
  async testConnection(): Promise<{ status: string; message: string; configured: boolean }> {
    return this.request('/customer/payments/test-connection');
  }
}

// ============================================
// EXPORT
// ============================================

export const paymentApi = new PaymentApiService();
export default paymentApi;