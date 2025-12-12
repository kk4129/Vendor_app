/**
 * Table Management Service
 * ShopInStreet Vendor App
 * 
 * File: src/screens/admin/tablemanagement/tableService.ts
 * Updated: December 11, 2025 - Added floor API calls
 */

import api from '../../../services/api';
import {
  Table,
  TableListItem,
  CreateTableRequest,
  UpdateTableRequest,
  UpdateTableStatusRequest,
  UpdateTablePositionRequest,
  BulkCreateTablesRequest,
  BulkCreateTablesResponse,
  Floor,
  CreateFloorRequest,
  UpdateFloorRequest,
  TableStats,
  TableFilters,
} from './types';

// ============================================
// Base URL for Table Management API
// ============================================
const BASE_URL = '/table-management';

// ============================================
// Table CRUD Operations
// ============================================

/**
 * Get all tables for a restaurant
 */
export const getTables = async (
  restaurantId: string,
  filters?: TableFilters
): Promise<Table[]> => {
  try {
    const params = new URLSearchParams();
    
    if (filters?.floor) {
      params.append('floor', filters.floor);
    }
    if (filters?.status) {
      params.append('status', filters.status);
    }
    
    const queryString = params.toString();
    const url = `${BASE_URL}/tables/${restaurantId}${queryString ? `?${queryString}` : ''}`;
    
    const response = await api.get<Table[]>(url);
    return response.data;
  } catch (error) {
    
    throw error;
  }
};

/**
 * Get a single table by ID
 */
export const getTableById = async (tableId: string): Promise<Table> => {
  try {
    const response = await api.get<Table>(`${BASE_URL}/tables/detail/${tableId}`);
    return response.data;
  } catch (error) {
    
    throw error;
  }
};

/**
 * Create a new table
 */
export const createTable = async (data: CreateTableRequest): Promise<Table> => {
  try {
    const response = await api.post<Table>(`${BASE_URL}/tables`, data);
    return response.data;
  } catch (error: any) {
    // Extract error message from backend response
    const message = error.response?.data?.detail || error.message || 'Failed to create table';
    throw new Error(message);
  }
};

/**
 * Update an existing table
 */
export const updateTable = async (
  tableId: string,
  data: UpdateTableRequest
): Promise<Table> => {
  try {
    const response = await api.put<Table>(`${BASE_URL}/tables/${tableId}`, data);
    return response.data;
  } catch (error) {
    
    throw error;
  }
};

/**
 * Delete a table
 */
export const deleteTable = async (tableId: string): Promise<void> => {
  try {
    await api.delete(`${BASE_URL}/tables/${tableId}`);
  } catch (error) {
    
    throw error;
  }
};

// ============================================
// Table Status & Position Operations
// ============================================

/**
 * Update table status
 */
export const updateTableStatus = async (
  tableId: string,
  data: UpdateTableStatusRequest
): Promise<Table> => {
  try {
    const response = await api.put<Table>(`${BASE_URL}/tables/${tableId}/status`, data);
    return response.data;
  } catch (error) {
    
    throw error;
  }
};

/**
 * Update table position
 */
export const updateTablePosition = async (
  tableId: string,
  data: UpdateTablePositionRequest
): Promise<Table> => {
  try {
    const response = await api.put<Table>(`${BASE_URL}/tables/${tableId}/position`, data);
    return response.data;
  } catch (error) {
    
    throw error;
  }
};

/**
 * Toggle table active/inactive status
 */
export const toggleTableActive = async (
  tableId: string,
  isActive: boolean
): Promise<Table> => {
  try {
    const response = await api.put<Table>(`${BASE_URL}/tables/${tableId}`, {
      is_active: isActive,
    });
    return response.data;
  } catch (error) {
    
    throw error;
  }
};

// ============================================
// Available Tables (for POS)
// ============================================

/**
 * Get available tables for seating
 */
export const getAvailableTables = async (
  restaurantId: string,
  guestCount?: number
): Promise<Table[]> => {
  try {
    const params = guestCount ? `?guest_count=${guestCount}` : '';
    const response = await api.get<Table[]>(
      `${BASE_URL}/tables/${restaurantId}/available${params}`
    );
    return response.data;
  } catch (error) {
    
    throw error;
  }
};

// ============================================
// Bulk Operations
// ============================================

/**
 * Create multiple tables at once
 */
export const bulkCreateTables = async (
  data: BulkCreateTablesRequest
): Promise<BulkCreateTablesResponse> => {
  try {
    const tables: CreateTableRequest[] = [];
    
    for (let i = data.start_number; i <= data.end_number; i++) {
      tables.push({
        restaurant_id: data.restaurant_id,
        number: `${data.prefix}${i}`,
        capacity: data.capacity,
        floor: data.floor,
        x: 0,
        y: 0,
      });
    }
    
    const createdTables: Table[] = [];
    const errors: string[] = [];
    
    for (const table of tables) {
      try {
        const created = await createTable(table);
        createdTables.push(created);
      } catch (error: any) {
        errors.push(`Failed to create ${table.number}: ${error.message}`);
      }
    }
    
    return {
      created_count: createdTables.length,
      tables: createdTables,
      errors: errors.length > 0 ? errors : undefined,
    };
  } catch (error) {
    
    throw error;
  }
};

/**
 * Delete multiple tables at once
 */
export const bulkDeleteTables = async (tableIds: string[]): Promise<{
  deleted_count: number;
  errors?: string[];
}> => {
  const errors: string[] = [];
  let deletedCount = 0;
  
  for (const tableId of tableIds) {
    try {
      await deleteTable(tableId);
      deletedCount++;
    } catch (error: any) {
      errors.push(`Failed to delete table ${tableId}: ${error.message}`);
    }
  }
  
  return {
    deleted_count: deletedCount,
    errors: errors.length > 0 ? errors : undefined,
  };
};

// ============================================
// Floor/Section Operations - API CALLS
// ============================================

/**
 * Get all floors for a restaurant from database
 */
export const getFloors = async (restaurantId: string): Promise<Floor[]> => {
  try {
    const response = await api.get<Floor[]>(`${BASE_URL}/floors/${restaurantId}`);
    return response.data;
  } catch (error) {
    
    // Fallback: extract floors from tables if API fails
    return getFloorsFromTables(restaurantId);
  }
};

/**
 * Fallback: Get floors by extracting from tables
 */
const getFloorsFromTables = async (restaurantId: string): Promise<Floor[]> => {
  try {
    const tables = await getTables(restaurantId);
    
    const floorMap = new Map<string, number>();
    tables.forEach((table) => {
      const count = floorMap.get(table.floor) || 0;
      floorMap.set(table.floor, count + 1);
    });
    
    const floors: Floor[] = Array.from(floorMap.entries()).map(
      ([name, tableCount], index) => ({
        id: `floor-${index}`,
        restaurant_id: restaurantId,
        name,
        display_order: index,
        table_count: tableCount,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
    );
    
    return floors;
  } catch (error) {
    
    return [];
  }
};

/**
 * Get floor names for dropdown
 */
export const getFloorNames = async (restaurantId: string): Promise<string[]> => {
  try {
    const response = await api.get<string[]>(`${BASE_URL}/floors/${restaurantId}/names`);
    return response.data;
  } catch (error) {
    
    // Fallback
    const floors = await getFloors(restaurantId);
    return floors.map((f) => f.name);
  }
};

/**
 * Create a new floor - SAVES TO DATABASE
 */
export const createFloor = async (
  restaurantId: string,
  name: string
): Promise<Floor> => {
  try {
    const response = await api.post<Floor>(`${BASE_URL}/floors`, {
      restaurant_id: restaurantId,
      name: name.trim(),
      is_active: true,
    });
    return response.data;
  } catch (error: any) {
    
    // Extract error message from response
    const message = error.response?.data?.detail || error.message || 'Failed to create floor';
    throw new Error(message);
  }
};

/**
 * Update/Rename a floor
 */
export const updateFloor = async (
  floorId: string,
  data: UpdateFloorRequest
): Promise<Floor> => {
  try {
    const response = await api.put<Floor>(`${BASE_URL}/floors/${floorId}`, data);
    return response.data;
  } catch (error: any) {
    
    const message = error.response?.data?.detail || error.message || 'Failed to update floor';
    throw new Error(message);
  }
};

/**
 * Rename a floor (updates all tables on that floor)
 */
export const renameFloor = async (
  restaurantId: string,
  oldName: string,
  newName: string
): Promise<number> => {
  try {
    // First, find the floor by name
    const floors = await getFloors(restaurantId);
    const floor = floors.find((f) => f.name === oldName);
    
    if (floor && floor.id && !floor.id.startsWith('floor-')) {
      // Floor exists in database, update it
      await updateFloor(floor.id, { name: newName });
      return 1;
    } else {
      // Fallback: update tables directly
      const tables = await getTables(restaurantId, { floor: oldName });
      let updatedCount = 0;
      for (const table of tables) {
        await updateTable(table.id, { floor: newName });
        updatedCount++;
      }
      return updatedCount;
    }
  } catch (error) {
    
    throw error;
  }
};

/**
 * Delete a floor
 */
export const deleteFloor = async (
  restaurantId: string,
  floorName: string,
  deleteTables: boolean = true
): Promise<{ deleted: number; moved: number }> => {
  try {
    // First, find the floor by name
    const floors = await getFloors(restaurantId);
    const floor = floors.find((f) => f.name === floorName);
    
    if (floor && floor.id && !floor.id.startsWith('floor-')) {
      // Floor exists in database, delete it via API
      await api.delete(`${BASE_URL}/floors/${floor.id}?delete_tables=${deleteTables}`);
      return { deleted: floor.table_count || 0, moved: 0 };
    } else {
      // Fallback: delete tables directly
      const tables = await getTables(restaurantId, { floor: floorName });
      for (const table of tables) {
        await deleteTable(table.id);
      }
      return { deleted: tables.length, moved: 0 };
    }
  } catch (error) {
    
    throw error;
  }
};

// ============================================
// Statistics & Dashboard
// ============================================

/**
 * Get table statistics for dashboard
 */
export const getTableStats = async (restaurantId: string): Promise<TableStats> => {
  try {
    const tables = await getTables(restaurantId);
    
    const totalTables = tables.length;
    const totalCapacity = tables.reduce((sum, t) => sum + t.capacity, 0);
    const activeTables = tables.filter((t) => t.is_active).length;
    const inactiveTables = tables.filter((t) => !t.is_active).length;
    
    const floorMap = new Map<string, { count: number; capacity: number }>();
    tables.forEach((table) => {
      const existing = floorMap.get(table.floor) || { count: 0, capacity: 0 };
      floorMap.set(table.floor, {
        count: existing.count + 1,
        capacity: existing.capacity + table.capacity,
      });
    });
    
    const byFloor = Array.from(floorMap.entries()).map(([floor, stats]) => ({
      floor,
      table_count: stats.count,
      total_capacity: stats.capacity,
    }));
    
    return {
      total_tables: totalTables,
      total_capacity: totalCapacity,
      active_tables: activeTables,
      inactive_tables: inactiveTables,
      by_floor: byFloor,
    };
  } catch (error) {
    
    throw error;
  }
};

/**
 * Get operational dashboard stats
 */
export const getTableDashboard = async (restaurantId: string): Promise<any> => {
  try {
    const response = await api.get(`${BASE_URL}/dashboard/${restaurantId}`);
    return response.data;
  } catch (error) {
    
    throw error;
  }
};

// ============================================
// Utility Functions
// ============================================

/**
 * Check if a table number already exists
 */
export const isTableNumberExists = async (
  restaurantId: string,
  tableNumber: string,
  excludeTableId?: string
): Promise<boolean> => {
  try {
    const tables = await getTables(restaurantId);
    return tables.some(
      (t) => t.number.toLowerCase() === tableNumber.toLowerCase() && t.id !== excludeTableId
    );
  } catch (error) {
    
    return false;
  }
};

/**
 * Get suggested next table number
 */
export const getSuggestedTableNumber = async (
  restaurantId: string,
  prefix: string = 'T'
): Promise<string> => {
  try {
    const tables = await getTables(restaurantId);
    
    let maxNumber = 0;
    const regex = new RegExp(`^${prefix}(\\d+)$`, 'i');
    
    tables.forEach((table) => {
      const match = table.number.match(regex);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxNumber) {
          maxNumber = num;
        }
      }
    });
    
    return `${prefix}${maxNumber + 1}`;
  } catch (error) {
    
    return `${prefix}1`;
  }
};

// ============================================
// Export all functions
// ============================================
export const tableService = {
  // CRUD
  getTables,
  getTableById,
  createTable,
  updateTable,
  deleteTable,
  
  // Status & Position
  updateTableStatus,
  updateTablePosition,
  toggleTableActive,
  
  // Available Tables
  getAvailableTables,
  
  // Bulk Operations
  bulkCreateTables,
  bulkDeleteTables,
  
  // Floors - API calls
  getFloors,
  getFloorNames,
  createFloor,
  updateFloor,
  renameFloor,
  deleteFloor,
  
  // Stats
  getTableStats,
  getTableDashboard,
  
  // Utilities
  isTableNumberExists,
  getSuggestedTableNumber,
};

export default tableService;