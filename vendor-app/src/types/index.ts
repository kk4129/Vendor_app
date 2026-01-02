/**
 * TypeScript types for the application
 */

export interface User {
  id: string;
  phone: string;
  name: string | null;
  is_verified: boolean;
}

export interface Restaurant {
  id: string;
  owner_id: string;
  name: string;
  slug: string | null;
  description: string | null;
  phone: string;
  email: string | null;
  address: string;
  city: string;
  state: string;
  pincode: string;
  cuisine_types: string[] | null;
  logo_url: string | null;
  is_active: boolean;
  created_at: string;
}

export interface MenuCategory {
  id: string;
  restaurant_id: string;
  name: string;
  display_order: number;
  is_active: boolean;
}

export interface MenuItem {
  id: string;
  restaurant_id: string;
  category_id: string | null;
  name: string;
  description: string | null;
  image_url: string | null;
  base_price: number | null;
  type: 'veg' | 'non_veg' | 'egg' | null;
  spice_level: number | null;
  variants: Array<{ name: string; price: number }> | null;
  addons: Array<{ name: string; price: number }> | null;
  is_available: boolean;
  is_bestseller: boolean;
}

export interface Order {
  id: string;
  restaurant_id: string;
  customer_id: string | null;
  customer_record_id: string | null;
  order_number: string;
  order_type: 'dine_in' | 'takeaway' | 'delivery';
  order_source: string;
  customer_name: string | null;
  customer_phone: string | null;
  table_id: string | null;
  table_number: string | null;
  session_id?: string | null;
  status: 'pending' | 'accepted' | 'preparing' | 'ready' | 'completed' | 'cancelled';
  subtotal: number;
  discount_amount: number;
  delivery_charges: number;
  tax_amount: number;
  total_amount: number;
  payment_method: string | null;
  payment_status: string;
  special_instructions: string | null;
  items: OrderItem[];
  created_at: string;
  accepted_at: string | null;
  completed_at: string | null;
}

export interface OrderItem {
  id: string;
  menu_item_id: string | null;
  item_name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  variant: string | null;
  customizations: string[] | null;
}

// Table Management Types
export interface Table {
  id: string;
  restaurant_id: string;
  number: string;
  capacity: number;
  floor: string;
  x: number;
  y: number;
  status: 'available' | 'occupied' | 'reserved' | 'cleaning' | 'offline';
  current_bill: number;
  current_guests: number | null;
  occupied_since: string | null;
  is_active: boolean;
  occupied_duration?: number;
  current_session_id?: string | null;
  needs_attention?: boolean;
}

export interface TableSession {
  id: string;
  restaurant_id: string;
  table_id: string;
  seated_at: string;
  completed_at: string | null;
  guest_count: number;
  waiter_id: string | null;
  total_amount: number;
  payment_status: 'pending' | 'partial' | 'paid';
  status: 'active' | 'completed' | 'cancelled';
  duration_minutes?: number;
  is_active?: boolean;
}

export interface Reservation {
  id: string;
  restaurant_id: string;
  table_id: string | null;
  customer_name: string;
  customer_phone: string;
  guest_count: number;
  reservation_datetime: string;
  status: 'confirmed' | 'seated' | 'completed' | 'cancelled' | 'no_show';
  sms_sent: boolean;
  sms_sent_at: string | null;
  special_requests: string | null;
  is_upcoming?: boolean;
  is_today?: boolean;
  hours_until_reservation?: number;
}