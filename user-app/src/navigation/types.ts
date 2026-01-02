/**
 * Navigation Types
 * Centralized type definitions for navigation
 * Prevents circular dependencies between navigator and screens
 */

// ============================================
// AUTH STACK
// ============================================

export type AuthStackParamList = {
  Welcome: undefined;
  Login: undefined;
  Signup: undefined;
  OtpVerification: {
    phone?: string;
    email?: string;
    isNewUser?: boolean;
  };
};

// ============================================
// CUSTOMER TAB NAVIGATOR
// ============================================

export type CustomerTabParamList = {
  HomeTab: undefined;
  SearchTab: undefined;
  CartTab: undefined;
  SavedTab: undefined;
  ProfileTab: undefined;
};

// ============================================
// HOME STACK
// ============================================

export type HomeStackParamList = {
  Home: undefined;
  RestaurantDetails: { 
    restaurantId: string; 
    restaurant?: any;
  };
  Cart: { 
    restaurantId?: string;
  };
  Checkout: { 
    cartId: string;
  };
  OrderConfirmation: { 
    orderId: string; 
    orderNumber: string;
  };
  OrderTracking: { 
    orderNumber: string;
  };
  SelectAddress: { 
    cartId: string;
  };
};

// ============================================
// PROFILE STACK
// ============================================

export type ProfileStackParamList = {
  Profile: undefined;
  EditProfile: undefined;
  Help: undefined;           // NEW: Help & Support screen
  About: undefined;          // NEW: About screen
  MyOrders: undefined;
  OrderDetails: {
    orderId: string;
  };
  OrderTracking: { 
    orderNumber: string;
  };
  Addresses: undefined;      // NEW: For future implementation
  Payments: undefined;       // NEW: For future implementation
  Notifications: undefined;  // NEW: For future implementation
  Saved: undefined;          // NEW: For future implementation
};

// ============================================
// SEARCH STACK (if needed)
// ============================================

export type SearchStackParamList = {
  Search: undefined;
  SearchResults: {
    query?: string;
    cuisine?: string;
    city?: string;
  };
  RestaurantDetails: { 
    restaurantId: string; 
    restaurant?: any;
  };
};