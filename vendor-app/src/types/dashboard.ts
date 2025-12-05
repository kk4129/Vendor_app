/**
 * Dashboard Types
 * Shared type definitions for dashboard components
 */

export interface KPIData {
  revenue: number;
  orders: number;
  aov: number;
  customers: number;
  newCustomers: number;
  revenueChange: number;
  ordersChange: number;
  aovChange: number;
  customersChange: number;
  compareTo: string;
}

export interface Alert {
  id: string;
  type: 'warning' | 'danger' | 'info';
  title: string;
  description: string;
  icon: string;
}

export interface TopItem {
  name: string;
  quantity: number;
  revenue: number;
  percentage: number;
}

export interface TableStats {
  totalTables: number;
  occupiedTables: number;
  availableTables: number;
  occupancyRate: number;
}

export interface TableData {
  id: string;
  number?: string;
  status: 'available' | 'occupied' | 'cleaning' | 'reserved' | 'offline';
}

export interface CustomerSegments {
  vip: number;
  regular: number;
  atRisk: number;
  new: number;
  total: number;
}

export interface HourlySales {
  hour: string;
  revenue: string;
  orders: number;
}