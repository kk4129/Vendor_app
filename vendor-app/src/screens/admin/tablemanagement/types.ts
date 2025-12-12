/**
 * Table Management TypeScript Interfaces
 * ShopInStreet Vendor App
 * 
 * File: src/screens/admin/tablemanagement/types.ts
 * Created: December 10, 2025
 */

// ============================================
// Table Status Types
// ============================================

/**
 * Possible statuses for a table in the system
 * - available: Ready for customers
 * - occupied: Currently has diners
 * - reserved: Booked for future time
 * - cleaning: Needs cleaning before next use
 * - offline: Not in service (maintenance, etc.)
 */
export type TableStatus = 'available' | 'occupied' | 'reserved' | 'cleaning' | 'offline';

/**
 * Active status for table configuration
 * - active: Table is in service and visible in POS
 * - inactive: Table is hidden from POS (temporarily disabled)
 */
export type TableActiveStatus = 'active' | 'inactive';

// ============================================
// Core Table Interfaces
// ============================================

/**
 * Table entity as returned from backend API
 */
export interface Table {
  id: string;
  restaurant_id: string;
  number: string;           // e.g., "T1", "Table 1", "A1"
  capacity: number;         // Number of seats (2, 4, 6, 8, etc.)
  floor: string;            // Floor/section name (e.g., "Main Floor", "Terrace")
  x: number;                // X position for visual layout (optional)
  y: number;                // Y position for visual layout (optional)
  status: TableStatus;      // Current operational status
  is_active: boolean;       // Whether table is active in POS
  current_bill: string;     // Current bill amount (for occupied tables)
  current_guests: number | null;  // Number of guests (for occupied tables)
  occupied_since: string | null;  // ISO timestamp when occupied
  occupied_duration: number;      // Duration in minutes
  needs_attention: boolean;       // Flag for tables needing attention
  created_at: string;       // ISO timestamp
  updated_at: string;       // ISO timestamp
}

/**
 * Simplified table for list views
 */
export interface TableListItem {
  id: string;
  number: string;
  capacity: number;
  floor: string;
  status: TableStatus;
  is_active: boolean;
}

// ============================================
// Request/Response Interfaces
// ============================================

/**
 * Request payload for creating a new table
 */
export interface CreateTableRequest {
  restaurant_id: string;
  number: string;
  capacity: number;
  floor: string;
  x?: number;
  y?: number;
}

/**
 * Request payload for updating an existing table
 */
export interface UpdateTableRequest {
  number?: string;
  capacity?: number;
  floor?: string;
  x?: number;
  y?: number;
  is_active?: boolean;
}

/**
 * Request payload for updating table status
 */
export interface UpdateTableStatusRequest {
  status: TableStatus;
}

/**
 * Request payload for updating table position (drag & drop)
 */
export interface UpdateTablePositionRequest {
  x: number;
  y: number;
}

/**
 * Request payload for bulk creating tables
 */
export interface BulkCreateTablesRequest {
  restaurant_id: string;
  prefix: string;           // e.g., "T", "Table", "A"
  start_number: number;     // e.g., 1
  end_number: number;       // e.g., 10
  capacity: number;         // Same capacity for all tables
  floor: string;            // Same floor for all tables
}

/**
 * Response from bulk create operation
 */
export interface BulkCreateTablesResponse {
  created_count: number;
  tables: Table[];
  errors?: string[];
}

// ============================================
// Floor/Section Interfaces
// ============================================

/**
 * Floor/Section entity
 */
export interface Floor {
  id: string;
  restaurant_id: string;
  name: string;             // e.g., "Main Floor", "Terrace", "Private Room"
  display_order: number;    // Order in dropdown/list
  table_count: number;      // Number of tables on this floor
  created_at: string;
  updated_at: string;
}

/**
 * Request payload for creating a floor
 */
export interface CreateFloorRequest {
  restaurant_id: string;
  name: string;
  display_order?: number;
}

/**
 * Request payload for updating a floor
 */
export interface UpdateFloorRequest {
  name?: string;
  display_order?: number;
}

// ============================================
// Dashboard/Stats Interfaces
// ============================================

/**
 * Table statistics for dashboard
 */
export interface TableStats {
  total_tables: number;
  total_capacity: number;
  active_tables: number;
  inactive_tables: number;
  by_floor: FloorStats[];
}

/**
 * Statistics per floor
 */
export interface FloorStats {
  floor: string;
  table_count: number;
  total_capacity: number;
}

/**
 * Operational stats (for POS dashboard)
 */
export interface TableOperationalStats {
  total_tables: number;
  available: number;
  occupied: number;
  reserved: number;
  cleaning: number;
  offline: number;
  occupancy_rate: number;   // Percentage (0-100)
  average_dining_time: number;  // Minutes
}

// ============================================
// Filter & Sort Interfaces
// ============================================

/**
 * Filters for table list
 */
export interface TableFilters {
  floor?: string;           // Filter by floor name
  status?: TableStatus;     // Filter by status
  is_active?: boolean;      // Filter by active/inactive
  min_capacity?: number;    // Filter by minimum capacity
  max_capacity?: number;    // Filter by maximum capacity
}

/**
 * Sort options for table list
 */
export type TableSortField = 'number' | 'capacity' | 'floor' | 'status' | 'created_at';
export type SortOrder = 'asc' | 'desc';

export interface TableSort {
  field: TableSortField;
  order: SortOrder;
}

// ============================================
// UI State Interfaces
// ============================================

/**
 * State for Add/Edit Table Modal
 */
export interface TableFormState {
  number: string;
  capacity: number;
  floor: string;
  is_active: boolean;
}

/**
 * Validation errors for table form
 */
export interface TableFormErrors {
  number?: string;
  capacity?: string;
  floor?: string;
}

/**
 * State for Bulk Add Tables Modal
 */
export interface BulkAddFormState {
  prefix: string;
  startNumber: number;
  endNumber: number;
  capacity: number;
  floor: string;
}

/**
 * Props for table-related components
 */
export interface TableCardProps {
  table: TableListItem;
  onEdit: (table: TableListItem) => void;
  onDelete: (tableId: string) => void;
  onToggleStatus: (tableId: string, isActive: boolean) => void;
}

export interface AddTableModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (table: CreateTableRequest | UpdateTableRequest) => Promise<void>;
  editTable?: TableListItem | null;
  floors: string[];
  restaurantId: string;
}

export interface BulkAddTablesModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (data: BulkCreateTablesRequest) => Promise<void>;
  floors: string[];
  restaurantId: string;
}

export interface ManageFloorsModalProps {
  visible: boolean;
  onClose: () => void;
  floors: Floor[];
  onAddFloor: (name: string) => Promise<void>;
  onEditFloor: (floorId: string, name: string) => Promise<void>;
  onDeleteFloor: (floorId: string) => Promise<void>;
  restaurantId: string;
}

// ============================================
// Delete Confirmation
// ============================================

export interface DeleteConfirmationProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void;
  tableName: string;
  isLoading?: boolean;
}

// ============================================
// API Response Wrappers
// ============================================

/**
 * Standard API response wrapper
 */
export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  error?: string;
}

/**
 * Paginated response for table lists
 */
export interface PaginatedTablesResponse {
  tables: Table[];
  total: number;
  page: number;
  per_page: number;
  total_pages: number;
}

// ============================================
// Constants
// ============================================

/**
 * Default capacity options for quick selection
 */
export const CAPACITY_OPTIONS = [2, 4, 6, 8] as const;

/**
 * Status color mapping for UI
 */
export const TABLE_STATUS_COLORS: Record<TableStatus, string> = {
  available: '#00C853',   // Green
  occupied: '#F44336',    // Red
  reserved: '#FFC107',    // Yellow
  cleaning: '#FF9800',    // Orange
  offline: '#9E9E9E',     // Gray
};

/**
 * Status labels for display
 */
export const TABLE_STATUS_LABELS: Record<TableStatus, string> = {
  available: 'Available',
  occupied: 'Occupied',
  reserved: 'Reserved',
  cleaning: 'Cleaning',
  offline: 'Offline',
};

/**
 * Active status color mapping
 */
export const ACTIVE_STATUS_COLORS = {
  active: '#00C853',      // Green
  inactive: '#9E9E9E',    // Gray
};

/**
 * Default floors for new restaurants
 */
export const DEFAULT_FLOORS = [
  'Main Floor',
  'Terrace',
  'Private Room',
];