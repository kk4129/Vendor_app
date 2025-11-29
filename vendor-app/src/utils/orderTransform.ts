/**
 * Utility functions to transform backend order responses to frontend format
 */

import { Order, OrderItem } from '../types';

/**
 * Transform backend order response to frontend format
 * Backend returns decimal fields as strings, so we need to parse them
 */
export function transformOrder(order: any): Order {
  return {
    ...order,
    // Parse decimal fields from strings to numbers
    subtotal: parseFloat(order.subtotal) || 0,
    discount_amount: parseFloat(order.discount_amount) || 0,
    delivery_charges: parseFloat(order.delivery_charges) || 0,
    tax_amount: parseFloat(order.tax_amount) || 0,
    total_amount: parseFloat(order.total_amount) || 0,
    // Transform order items
    items: (order.items || []).map(transformOrderItem),
  };
}

/**
 * Transform backend order item response to frontend format
 */
export function transformOrderItem(item: any): OrderItem {
  return {
    ...item,
    // Parse decimal fields from strings to numbers
    unit_price: parseFloat(item.unit_price) || 0,
    total_price: parseFloat(item.total_price) || 0,
  };
}

/**
 * Transform array of orders
 */
export function transformOrders(orders: any[]): Order[] {
  return orders.map(transformOrder);
}

