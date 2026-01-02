/**
 * Payment Types for Razorpay Integration
 * Customer App Payment Flow
 */

// ============================================
// CREATE PAYMENT ORDER
// ============================================

export interface CreatePaymentOrderRequest {
  cart_id: string;
  customer_name?: string;
  customer_email?: string;
  customer_phone?: string;
}

export interface CreatePaymentOrderResponse {
  success: boolean;
  order_id: string;        // Razorpay order ID
  amount: number;          // Amount in paise
  amount_display: number;  // Amount in rupees
  currency: string;
  key_id: string;          // Razorpay key for frontend
  cart_id: string;
  restaurant_name: string;
  order_number?: string;
  prefill: {
    name?: string;
    email?: string;
    contact?: string;
  };
  notes: Record<string, any>;
}

// ============================================
// VERIFY PAYMENT
// ============================================

export interface VerifyPaymentRequest {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
  cart_id: string;
  delivery_address?: string;
  delivery_instructions?: string;
}

export interface VerifyPaymentResponse {
  success: boolean;
  message: string;
  order_id?: string;
  order_number?: string;
  payment_id?: string;
  amount?: number;
  payment_method?: string;
}

// ============================================
// PAYMENT FAILED
// ============================================

export interface PaymentFailedRequest {
  razorpay_order_id: string;
  cart_id: string;
  error_code?: string;
  error_description?: string;
  error_reason?: string;
}

export interface PaymentFailedResponse {
  success: boolean;
  message: string;
}

// ============================================
// RAZORPAY TYPES
// ============================================

export interface RazorpayResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

export interface RazorpayError {
  code: string;
  description: string;
  source: string;
  step: string;
  reason: string;
  metadata?: {
    order_id?: string;
    payment_id?: string;
  };
}

export interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description?: string;
  order_id: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  notes?: Record<string, any>;
  theme?: {
    color?: string;
  };
  handler: (response: RazorpayResponse) => void;
  modal?: {
    ondismiss?: () => void;
    escape?: boolean;
    animation?: boolean;
  };
}

// ============================================
// PAYMENT HISTORY
// ============================================

export interface PaymentHistoryItem {
  id: string;
  order_id: string;
  order_number?: string;
  amount: string;
  currency: string;
  status: string;
  payment_method?: string;
  restaurant_name?: string;
  created_at: string;
}

export interface PaymentHistoryResponse {
  payments: PaymentHistoryItem[];
  total: number;
  has_more: boolean;
}

// ============================================
// PAYMENT STATUS
// ============================================

export type PaymentStatus = 
  | 'created'      // Razorpay order created
  | 'authorized'   // Payment authorized
  | 'captured'     // Payment captured (success)
  | 'failed'       // Payment failed
  | 'refunded';    // Payment refunded

export interface PaymentStatusResponse {
  payment_id: string;
  order_id: string;
  razorpay_order_id: string;
  razorpay_payment_id?: string;
  status: PaymentStatus;
  amount: string;
  currency: string;
  payment_method?: string;
  signature_verified: boolean;
  created_at: string;
  captured_at?: string;
}