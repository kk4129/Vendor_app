/**
 * Address Types
 * Type definitions for user delivery addresses
 */

export type AddressType = 'home' | 'office' | 'other';

// ============================================
// REQUEST TYPES
// ============================================

export interface AddressCreateRequest {
  label: string;
  address_type?: AddressType;
  full_name?: string;
  phone?: string;
  address_line1: string;
  address_line2?: string;
  city: string;
  state: string;
  pincode: string;
  country?: string;
  latitude?: number;
  longitude?: number;
  delivery_instructions?: string;
  is_default?: boolean;
}

export interface AddressUpdateRequest {
  label?: string;
  address_type?: AddressType;
  full_name?: string;
  phone?: string;
  address_line1?: string;
  address_line2?: string;
  city?: string;
  state?: string;
  pincode?: string;
  country?: string;
  latitude?: number;
  longitude?: number;
  delivery_instructions?: string;
  is_default?: boolean;
}

// ============================================
// RESPONSE TYPES
// ============================================

export interface AddressResponse {
  id: string;
  user_id: string;
  label: string;
  address_type: AddressType;
  full_name: string | null;
  phone: string | null;
  address_line1: string;
  address_line2: string | null;
  city: string;
  state: string;
  pincode: string;
  country: string;
  latitude: number | null;
  longitude: number | null;
  delivery_instructions: string | null;
  is_default: boolean;
  is_active: boolean;
  formatted_address: string;
  created_at: string;
  updated_at: string;
}

export interface AddressListResponse {
  addresses: AddressResponse[];
  total: number;
  default_address_id: string | null;
}

export interface AddressDeleteResponse {
  message: string;
  deleted_address_id: string;
  was_default: boolean;
}

export interface SetDefaultAddressResponse {
  message: string;
  address_id: string;
  previous_default_id: string | null;
}