/**
 * Cart API Types and Methods
 * Add to your existing api.ts file
 */

// ============================================
// CART TYPES
// ============================================

export interface CartAddon {
  name: string;
  price: number;
}

export interface CartItemResponse {
  id: string;
  cart_id: string;
  menu_item_id: string;
  item_name: string;
  item_image_url?: string;
  item_type: 'veg' | 'non_veg' | 'egg';
  quantity: number;
  unit_price: number;
  total_price: number;
  variant_name?: string;
  variant_price?: number;
  addons?: CartAddon[];
  addons_total: number;
  special_instructions?: string;
  created_at: string;
  updated_at: string;
}

export interface CartRestaurantInfo {
  id: string;
  name: string;
  slug?: string;
  logo_url?: string;
  address: string;
  city: string;
}

export interface CartResponse {
  id: string;
  user_id: string;
  restaurant_id: string;
  restaurant?: CartRestaurantInfo;
  status: 'in_cart' | 'sent_to_checkout' | 'converted' | 'abandoned';
  order_type: 'delivery' | 'takeaway' | 'dine_in';
  delivery_address?: string;
  delivery_instructions?: string;
  subtotal: number;
  discount_amount: number;
  delivery_charges: number;
  tax_amount: number;
  total_amount: number;
  coupon_code?: string;
  special_instructions?: string;
  items: CartItemResponse[];
  items_count: number;
  created_at: string;
  updated_at: string;
}

export interface AddToCartRequest {
  restaurant_id: string;
  menu_item_id: string;
  quantity?: number;
  variant_name?: string;
  variant_price?: number;
  addons?: CartAddon[];
  special_instructions?: string;
}

export interface AddToCartResponse {
  message: string;
  cart_id: string;
  item: CartItemResponse;
  cart_items_count: number;
  cart_total: number;
}

export interface UpdateCartItemRequest {
  quantity: number;
  special_instructions?: string;
}

export interface CheckoutRequest {
  order_type: 'delivery' | 'takeaway';
  delivery_address?: string;
  delivery_instructions?: string;
  special_instructions?: string;
}

export interface CheckoutResponse {
  cart_id: string;
  status: string;
  order_type: string;
  subtotal: number;
  discount_amount: number;
  delivery_charges: number;
  tax_amount: number;
  total_amount: number;
  message: string;
}

// ============================================
// ORDER TYPES
// ============================================

export interface OrderItemResponse {
  id: string;
  order_id: string;
  menu_item_id?: string;
  item_name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  variant?: string;
  customizations?: CartAddon[];
  created_at: string;
}

export interface OrderResponse {
  id: string;
  restaurant_id: string;
  customer_id?: string;
  order_number: string;
  order_type: 'delivery' | 'takeaway' | 'dine_in';
  order_source: string;
  customer_name?: string;
  customer_phone?: string;
  delivery_address?: string;
  table_id?: string;
  table_number?: string;
  status: 'pending' | 'accepted' | 'preparing' | 'ready' | 'completed' | 'cancelled';
  subtotal: number;
  discount_amount: number;
  delivery_charges: number;
  tax_amount: number;
  total_amount: number;
  payment_method?: string;
  payment_status: string;
  special_instructions?: string;
  items: OrderItemResponse[];
  items_count: number;
  created_at: string;
  updated_at: string;
  accepted_at?: string;
  completed_at?: string;
  cancelled_at?: string;
}

export interface CreateOrderRequest {
  cart_id: string;
  payment_method: 'cash' | 'upi' | 'card' | 'online';
  delivery_address?: string;
  delivery_instructions?: string;
}

export interface CreateOrderResponse {
  message: string;
  order: OrderResponse;
  payment_required: boolean;
  payment_url?: string;
}

export interface OrderListResponse {
  orders: OrderSummary[];
  total: number;
  limit: number;
  offset: number;
  has_more: boolean;
}

export interface OrderSummary {
  id: string;
  order_number: string;
  restaurant_name: string;
  order_type: string;
  status: string;
  total_amount: number;
  items_count: number;
  created_at: string;
}

// ============================================
// CART API METHODS - Add to ApiService class
// ============================================

/*
Add these methods to your ApiService class:

// ============================================
// CART ENDPOINTS
// ============================================

async getActiveCarts(): Promise<CartResponse[]> {
  return this.request<CartResponse[]>('/cart/');
}

async getCartForRestaurant(restaurantId: string): Promise<CartResponse> {
  return this.request<CartResponse>(`/cart/restaurant/${restaurantId}`);
}

async getCartById(cartId: string): Promise<CartResponse> {
  return this.request<CartResponse>(`/cart/${cartId}`);
}

async addToCart(data: AddToCartRequest): Promise<AddToCartResponse> {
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

*/