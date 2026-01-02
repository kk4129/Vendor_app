/**
 * Razorpay Utility for React Native
 * 
 * For React Native, we use react-native-razorpay package.
 * Install: npm install react-native-razorpay
 * 
 * For Expo, use expo-linking with Razorpay standard checkout.
 */

import { Linking, Platform } from 'react-native';
import { RazorpayOptions, RazorpayResponse, RazorpayError } from '../services/paymentTypes';

// ============================================
// RAZORPAY CHECKOUT (React Native)
// ============================================

/**
 * For React Native CLI projects, install react-native-razorpay:
 * npm install react-native-razorpay
 * cd ios && pod install
 * 
 * Then uncomment the import below and use openRazorpayCheckout
 */

// import RazorpayCheckout from 'react-native-razorpay';

/**
 * Open Razorpay checkout modal
 * This uses react-native-razorpay for native integration
 */
export const openRazorpayNative = async (
  options: RazorpayOptions
): Promise<RazorpayResponse> => {
  // Dynamic import to avoid errors if package not installed
  try {
    const RazorpayCheckout = require('react-native-razorpay').default;
    
    const razorpayOptions = {
      description: options.description || 'Order Payment',
      image: 'https://shopinstreet.com/logo.png', // Your logo URL
      currency: options.currency,
      key: options.key,
      amount: options.amount.toString(),
      name: options.name,
      order_id: options.order_id,
      prefill: {
        email: options.prefill?.email || '',
        contact: options.prefill?.contact || '',
        name: options.prefill?.name || '',
      },
      theme: { color: options.theme?.color || '#FF6B35' },
    };

    const data = await RazorpayCheckout.open(razorpayOptions);
    
    return {
      razorpay_payment_id: data.razorpay_payment_id,
      razorpay_order_id: data.razorpay_order_id,
      razorpay_signature: data.razorpay_signature,
    };
  } catch (error: any) {
    console.error('[Razorpay] Error:', error);
    
    // Handle user cancellation
    if (error.code === 0 || error.description?.includes('cancelled')) {
      throw new Error('Payment cancelled by user');
    }
    
    throw error;
  }
};

// ============================================
// EXPO WORKAROUND (Using WebView/Linking)
// ============================================

/**
 * For Expo projects without native modules,
 * we can use a WebView-based checkout or deep linking.
 * 
 * This is a simplified implementation.
 * For production, consider using:
 * 1. expo-dev-client with react-native-razorpay
 * 2. Custom WebView checkout page
 */

export interface ExpoRazorpayOptions {
  key_id: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  description?: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  callback_url: string;
}

/**
 * Open Razorpay in browser (Expo fallback)
 * Note: This requires a server-side callback URL to handle the response
 */
export const openRazorpayBrowser = async (options: ExpoRazorpayOptions): Promise<void> => {
  const params = new URLSearchParams({
    key_id: options.key_id,
    order_id: options.order_id,
    amount: options.amount.toString(),
    currency: options.currency,
    name: options.name,
    description: options.description || '',
    'prefill[name]': options.prefill?.name || '',
    'prefill[email]': options.prefill?.email || '',
    'prefill[contact]': options.prefill?.contact || '',
    callback_url: options.callback_url,
  });

  const checkoutUrl = `https://api.razorpay.com/v1/checkout/embedded?${params.toString()}`;
  
  const canOpen = await Linking.canOpenURL(checkoutUrl);
  if (canOpen) {
    await Linking.openURL(checkoutUrl);
  } else {
    throw new Error('Cannot open Razorpay checkout');
  }
};

// ============================================
// HELPER FUNCTIONS
// ============================================

/**
 * Check if Razorpay native module is available
 */
export const isRazorpayAvailable = (): boolean => {
  try {
    require('react-native-razorpay');
    return true;
  } catch {
    return false;
  }
};

/**
 * Format amount for Razorpay (paise)
 */
export const formatAmountForRazorpay = (amountInRupees: number): number => {
  return Math.round(amountInRupees * 100);
};

/**
 * Format amount for display (rupees)
 */
export const formatAmountFromRazorpay = (amountInPaise: number): number => {
  return amountInPaise / 100;
};

/**
 * Get error message from Razorpay error
 */
export const getRazorpayErrorMessage = (error: any): string => {
  if (typeof error === 'string') {
    return error;
  }
  
  if (error?.description) {
    return error.description;
  }
  
  if (error?.message) {
    return error.message;
  }
  
  if (error?.error?.description) {
    return error.error.description;
  }
  
  return 'Payment failed. Please try again.';
};

// ============================================
// MOCK FOR DEVELOPMENT/TESTING
// ============================================

/**
 * Mock Razorpay checkout for testing
 * Set MOCK_RAZORPAY=true in environment
 */
export const mockRazorpayCheckout = async (
  options: RazorpayOptions
): Promise<RazorpayResponse> => {
  console.log('[Razorpay Mock] Opening checkout with options:', options);
  
  // Simulate network delay
  await new Promise(resolve => setTimeout(resolve, 2000));
  
  // Return mock response
  return {
    razorpay_payment_id: `pay_mock_${Date.now()}`,
    razorpay_order_id: options.order_id,
    razorpay_signature: `sig_mock_${Date.now()}`,
  };
};

// ============================================
// UNIFIED CHECKOUT FUNCTION
// ============================================

/**
 * Open Razorpay checkout (automatically selects best method)
 */
export const openRazorpayCheckout = async (
  options: RazorpayOptions
): Promise<RazorpayResponse> => {
  // Check for mock mode
  if (__DEV__ && process.env.MOCK_RAZORPAY === 'true') {
    return mockRazorpayCheckout(options);
  }
  
  // Use native checkout if available
  if (isRazorpayAvailable()) {
    return openRazorpayNative(options);
  }
  
  // Fallback error for Expo without native modules
  throw new Error(
    'Razorpay native module not available. ' +
    'Please install react-native-razorpay or use expo-dev-client.'
  );
};

export default {
  openRazorpayCheckout,
  openRazorpayNative,
  openRazorpayBrowser,
  isRazorpayAvailable,
  formatAmountForRazorpay,
  formatAmountFromRazorpay,
  getRazorpayErrorMessage,
  mockRazorpayCheckout,
};