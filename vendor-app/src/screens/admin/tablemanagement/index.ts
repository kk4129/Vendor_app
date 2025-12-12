/**
 * Table Management Module - Barrel Exports
 * ShopInStreet Vendor App
 * 
 * 📁 FILE PATH: src/screens/admin/tablemanagement/index.ts
 * 
 * Created: December 10, 2025
 * 
 * This file exports all table management components, types, and services
 * for clean imports throughout the app.
 * 
 * Usage:
 * import { TableManagementScreen, tableService, Table } from './tablemanagement';
 */

// ============================================
// Main Screen
// ============================================
export { default as TableManagementScreen } from './TableManagementScreen';

// ============================================
// Components
// ============================================
export { default as TableCard } from './components/TableCard';
export { default as AddTableModal } from './components/AddTableModal';
export { default as BulkAddTablesModal } from './components/BulkAddTablesModal';
export { default as ManageFloorsModal } from './components/ManageFloorsModal';
export { default as DeleteConfirmModal } from './components/DeleteConfirmModal';

// ============================================
// Services
// ============================================
export { default as tableService } from './tableService';
export {
  getTables,
  getTableById,
  createTable,
  updateTable,
  deleteTable,
  updateTableStatus,
  updateTablePosition,
  toggleTableActive,
  getAvailableTables,
  bulkCreateTables,
  bulkDeleteTables,
  getFloors,
  getFloorNames,
  addFloor,
  renameFloor,
  deleteFloor,
  getTableStats,
  getTableDashboard,
  isTableNumberExists,
  getSuggestedTableNumber,
} from './tableService';

// ============================================
// Types
// ============================================
export type {
  // Status Types
  TableStatus,
  TableActiveStatus,
  
  // Core Interfaces
  Table,
  TableListItem,
  
  // Request/Response
  CreateTableRequest,
  UpdateTableRequest,
  UpdateTableStatusRequest,
  UpdateTablePositionRequest,
  BulkCreateTablesRequest,
  BulkCreateTablesResponse,
  
  // Floor
  Floor,
  CreateFloorRequest,
  UpdateFloorRequest,
  
  // Stats
  TableStats,
  FloorStats,
  TableOperationalStats,
  
  // Filter & Sort
  TableFilters,
  TableSortField,
  SortOrder,
  TableSort,
  
  // UI State
  TableFormState,
  TableFormErrors,
  BulkAddFormState,
  
  // Component Props
  TableCardProps,
  AddTableModalProps,
  BulkAddTablesModalProps,
  ManageFloorsModalProps,
  DeleteConfirmationProps,
  
  // API Response
  ApiResponse,
  PaginatedTablesResponse,
} from './types';

// ============================================
// Constants
// ============================================
export {
  CAPACITY_OPTIONS,
  TABLE_STATUS_COLORS,
  TABLE_STATUS_LABELS,
  ACTIVE_STATUS_COLORS,
  DEFAULT_FLOORS,
} from './types';