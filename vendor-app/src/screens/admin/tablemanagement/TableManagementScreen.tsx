/**
 * TableManagementScreen Component
 * ShopInStreet Vendor App
 * 
 * 📁 FILE PATH: src/screens/admin/tablemanagement/TableManagementScreen.tsx
 * 
 * Created: December 10, 2025
 * Updated: December 11, 2025 - Fixed floor management (add floor now works)
 * 
 * Main screen for table management in Admin Dashboard.
 * Features:
 * - View all tables with stats
 * - Filter by floor
 * - Add single table
 * - Add multiple tables (bulk)
 * - Edit table
 * - Delete table
 * - Manage floors
 * - Toggle table active/inactive
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  RefreshControl,
  ActivityIndicator,
  useWindowDimensions,
  Alert,
  Platform,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// Types
import {
  Table,
  TableListItem,
  Floor,
  CreateTableRequest,
  UpdateTableRequest,
  BulkCreateTablesRequest,
  DEFAULT_FLOORS,
} from './types';

// Services
import {
  getTables,
  createTable,
  updateTable,
  deleteTable,
  toggleTableActive,
  getFloors,
  bulkCreateTables,
  createFloor,
  updateFloor,
  deleteFloor as deleteFloorApi,
} from './tableService';

// Components
import TableCard from './components/TableCard';
import AddTableModal from './components/AddTableModal';
import BulkAddTablesModal from './components/BulkAddTablesModal';
import ManageFloorsModal from './components/ManageFloorsModal';
import DeleteConfirmModal from './components/DeleteConfirmModal';

// ============================================
// Constants
// ============================================

const COLORS = {
  white: '#FFFFFF',
  black: '#000000',
  blue: '#1DA1F2',
  blueLight: 'rgba(29, 161, 242, 0.1)',
  gray: '#6B7280',
  grayLight: '#E5E7EB',
  grayBg: '#F9FAFB',
  green: '#00C853',
  red: '#EF4444',
};

// ============================================
// Props Interface
// ============================================

interface TableManagementScreenProps {
  restaurantId: string;
  onBack?: () => void;
  isMobile?: boolean;
}

// ============================================
// TableManagementScreen Component
// ============================================

const TableManagementScreen: React.FC<TableManagementScreenProps> = ({
  restaurantId,
  onBack,
  isMobile: isMobileProp,
}) => {
  const { width } = useWindowDimensions();
  const isMobile = isMobileProp ?? width < 640;

  // ==================
  // State
  // ==================
  
  // Data
  const [tables, setTables] = useState<Table[]>([]);
  const [floors, setFloors] = useState<Floor[]>([]);
  const [floorNames, setFloorNames] = useState<string[]>([]);
  
  // Filters
  const [selectedFloor, setSelectedFloor] = useState<string>('all');
  const [showFloorDropdown, setShowFloorDropdown] = useState(false);
  
  // Loading states
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  
  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [showFloorsModal, setShowFloorsModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  
  // Edit/Delete state
  const [editingTable, setEditingTable] = useState<TableListItem | null>(null);
  const [deletingTable, setDeletingTable] = useState<TableListItem | null>(null);
  
  // Error
  const [error, setError] = useState<string | null>(null);

  // ==================
  // Computed Values
  // ==================
  
  const filteredTables = selectedFloor === 'all'
    ? tables
    : tables.filter((t) => t.floor === selectedFloor);

  const totalTables = filteredTables.length;
  const totalSeats = filteredTables.reduce((sum, t) => sum + t.capacity, 0);
  const activeTables = filteredTables.filter((t) => t.is_active).length;
  const inactiveTables = filteredTables.filter((t) => !t.is_active).length;

  // ==================
  // Data Fetching
  // ==================

  const fetchData = useCallback(async (showLoader = true) => {
    if (showLoader) setIsLoading(true);
    setError(null);

    try {
      // Fetch tables
      const tablesData = await getTables(restaurantId);
      setTables(tablesData);

      // Fetch floors from API
      try {
        const floorsData = await getFloors(restaurantId);
        setFloors(floorsData);
        setFloorNames(floorsData.map((f) => f.name));
      } catch (floorErr) {
        // If floors API fails, fall back to extracting from tables
        console.warn('Floors API not available, extracting from tables:', floorErr);
        
        const uniqueFloors = new Set<string>();
        tablesData.forEach((table) => {
          if (table.floor) {
            uniqueFloors.add(table.floor);
          }
        });

        const floorObjects: Floor[] = Array.from(uniqueFloors).map((name, index) => {
          const tablesOnFloor = tablesData.filter((t) => t.floor === name);
          return {
            id: `floor-${index}-${name}`,
            name: name,
            restaurant_id: restaurantId,
            table_count: tablesOnFloor.length,
            display_order: index,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };
        });

        setFloors(floorObjects);
        const names = Array.from(uniqueFloors);
        setFloorNames(names.length > 0 ? names : DEFAULT_FLOORS);
      }
      
    } catch (err: any) {
      console.error('Error fetching data:', err);
      setError(err.message || 'Failed to load tables');
      setFloorNames(DEFAULT_FLOORS);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchData(false);
  };

  // ==================
  // Table Actions
  // ==================

  const handleAddTable = async (data: CreateTableRequest | UpdateTableRequest) => {
    setIsSaving(true);
    try {
      if (editingTable) {
        await updateTable(editingTable.id, data as UpdateTableRequest);
        showAlert('Success', 'Table updated successfully');
      } else {
        await createTable(data as CreateTableRequest);
        showAlert('Success', 'Table created successfully');
      }
      await fetchData(false);
      setShowAddModal(false);
      setEditingTable(null);
    } catch (err: any) {
      showAlert('Error', err.message || 'Failed to save table');
      throw err;
    } finally {
      setIsSaving(false);
    }
  };

  const handleBulkAdd = async (data: BulkCreateTablesRequest) => {
    setIsSaving(true);
    try {
      const result = await bulkCreateTables(data);
      
      if (result.errors && result.errors.length > 0) {
        showAlert(
          'Partial Success',
          `Created ${result.created_count} tables. Some errors occurred:\n${result.errors.join('\n')}`
        );
      } else {
        showAlert('Success', `Created ${result.created_count} tables successfully`);
      }
      
      await fetchData(false);
      setShowBulkModal(false);
    } catch (err: any) {
      showAlert('Error', err.message || 'Failed to create tables');
      throw err;
    } finally {
      setIsSaving(false);
    }
  };

  const handleEditTable = (table: TableListItem) => {
    setEditingTable(table);
    setShowAddModal(true);
  };

  const handleDeleteTable = (tableId: string) => {
    const table = tables.find((t) => t.id === tableId);
    if (table) {
      setDeletingTable({
        id: table.id,
        number: table.number,
        capacity: table.capacity,
        floor: table.floor,
        status: table.status,
        is_active: table.is_active,
      });
      setShowDeleteModal(true);
    }
  };

  const confirmDeleteTable = async () => {
    if (!deletingTable) return;

    setIsSaving(true);
    try {
      await deleteTable(deletingTable.id);
      showAlert('Success', 'Table deleted successfully');
      await fetchData(false);
      setShowDeleteModal(false);
      setDeletingTable(null);
    } catch (err: any) {
      showAlert('Error', err.message || 'Failed to delete table');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleStatus = async (tableId: string, isActive: boolean) => {
    try {
      await toggleTableActive(tableId, isActive);
      setTables((prev) =>
        prev.map((t) => (t.id === tableId ? { ...t, is_active: isActive } : t))
      );
    } catch (err: any) {
      showAlert('Error', err.message || 'Failed to update table status');
      fetchData(false);
    }
  };

  // ==================
  // Floor Actions
  // ==================

  /**
   * Add a new floor - SAVES TO DATABASE VIA API
   */
  const handleAddFloor = async (name: string): Promise<void> => {
    try {
      // Call API to create floor in database
      const newFloor = await createFloor(restaurantId, name);

      // Update local state with the returned floor (has real ID from DB)
      setFloors((prev) => [...prev, newFloor]);
      setFloorNames((prev) => {
        if (prev.includes(name)) return prev;
        return [...prev, name];
      });

      showAlert('Success', `Floor "${name}" created successfully`);
    } catch (err: any) {
      console.error('Error creating floor:', err);
      showAlert('Error', err.message || 'Failed to create floor');
      throw err;
    }
  };

  /**
   * Edit/Rename a floor - NOW USES API
   */
  const handleEditFloor = async (floorId: string, newName: string) => {
    const floor = floors.find((f) => f.id === floorId);
    if (!floor) return;

    const oldName = floor.name;

    try {
      // Call API to update floor (also updates all tables on this floor)
      await updateFloor(floorId, { name: newName });
      
      // Update local state immediately
      setFloors((prev) =>
        prev.map((f) => (f.id === floorId ? { ...f, name: newName } : f))
      );
      setFloorNames((prev) =>
        prev.map((n) => (n === oldName ? newName : n))
      );
      
      // Update selected filter if it was the renamed floor
      if (selectedFloor === oldName) {
        setSelectedFloor(newName);
      }

      showAlert('Success', `Floor renamed to "${newName}"`);
      
      // Refresh to sync with backend
      await fetchData(false);
    } catch (err: any) {
      showAlert('Error', err.response?.data?.detail || err.message || 'Failed to rename floor');
      throw err;
    }
  };

  /**
   * Delete a floor - USES API
   */
  const handleDeleteFloor = async (floorId: string) => {
    const floor = floors.find((f) => f.id === floorId);
    if (!floor) return;

    try {
      // Call API to delete floor (with deleteTables=true to also remove tables)
      await deleteFloorApi(restaurantId, floor.name, true);
      
      // Update local state
      setFloors((prev) => prev.filter((f) => f.id !== floorId));
      setFloorNames((prev) => prev.filter((n) => n !== floor.name));
      
      // Reset filter if deleted floor was selected
      if (selectedFloor === floor.name) {
        setSelectedFloor('all');
      }

      showAlert('Success', `Floor "${floor.name}" deleted`);
      
      // Refresh to sync with backend
      await fetchData(false);
    } catch (err: any) {
      showAlert('Error', err.message || 'Failed to delete floor');
      throw err;
    }
  };

  // ==================
  // Helpers
  // ==================

  const showAlert = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}: ${message}`);
    } else {
      Alert.alert(title, message);
    }
  };

  const closeFloorDropdown = () => {
    if (showFloorDropdown) {
      setShowFloorDropdown(false);
    }
  };

  // ==================
  // Render Helpers
  // ==================

  const renderHeader = () => (
    <View style={styles.header}>
      <View style={styles.headerLeft}>
        {isMobile && onBack && (
          <TouchableOpacity
            style={styles.backButton}
            onPress={onBack}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="arrow-back" size={24} color={COLORS.black} />
          </TouchableOpacity>
        )}
        <View>
          <Text style={styles.title}>Table Management</Text>
          <Text style={styles.subtitle}>Configure your restaurant tables</Text>
        </View>
      </View>
      <TouchableOpacity
        style={styles.addButton}
        onPress={() => {
          setEditingTable(null);
          setShowAddModal(true);
        }}
        activeOpacity={0.8}
      >
        <Ionicons name="add" size={20} color={COLORS.white} />
        <Text style={styles.addButtonText}>Add Table</Text>
      </TouchableOpacity>
    </View>
  );

  const renderStats = () => (
    <View style={styles.statsContainer}>
      <View style={styles.stat}>
        <Text style={styles.statValue}>{totalTables}</Text>
        <Text style={styles.statLabel}>Tables</Text>
      </View>
      <View style={styles.statDivider} />
      <View style={styles.stat}>
        <Text style={styles.statValue}>{totalSeats}</Text>
        <Text style={styles.statLabel}>Total Seats</Text>
      </View>
      <View style={styles.statDivider} />
      <View style={styles.stat}>
        <Text style={[styles.statValue, { color: COLORS.green }]}>{activeTables}</Text>
        <Text style={styles.statLabel}>Active</Text>
      </View>
      <View style={styles.statDivider} />
      <View style={styles.stat}>
        <Text style={[styles.statValue, { color: COLORS.gray }]}>{inactiveTables}</Text>
        <Text style={styles.statLabel}>Inactive</Text>
      </View>
    </View>
  );

  const renderToolbar = () => (
    <View style={styles.toolbar}>
      <View style={styles.filterContainer}>
        <Text style={styles.filterLabel}>Floor:</Text>
        <TouchableOpacity
          style={styles.filterDropdown}
          onPress={() => setShowFloorDropdown(!showFloorDropdown)}
          activeOpacity={0.7}
        >
          <Text style={styles.filterValue}>
            {selectedFloor === 'all' ? 'All Floors' : selectedFloor}
          </Text>
          <Ionicons
            name={showFloorDropdown ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={COLORS.gray}
          />
        </TouchableOpacity>

        {/* Floor Dropdown */}
        {showFloorDropdown && (
          <View style={styles.dropdown}>
            <TouchableOpacity
              style={[
                styles.dropdownItem,
                selectedFloor === 'all' && styles.dropdownItemActive,
              ]}
              onPress={() => {
                setSelectedFloor('all');
                setShowFloorDropdown(false);
              }}
            >
              <Text
                style={[
                  styles.dropdownItemText,
                  selectedFloor === 'all' && styles.dropdownItemTextActive,
                ]}
              >
                All Floors
              </Text>
              {selectedFloor === 'all' && (
                <Ionicons name="checkmark" size={18} color={COLORS.blue} />
              )}
            </TouchableOpacity>
            {floorNames.map((floor, index) => (
              <TouchableOpacity
                key={`${floor}-${index}`}
                style={[
                  styles.dropdownItem,
                  selectedFloor === floor && styles.dropdownItemActive,
                ]}
                onPress={() => {
                  setSelectedFloor(floor);
                  setShowFloorDropdown(false);
                }}
              >
                <Text
                  style={[
                    styles.dropdownItemText,
                    selectedFloor === floor && styles.dropdownItemTextActive,
                  ]}
                >
                  {floor}
                </Text>
                {selectedFloor === floor && (
                  <Ionicons name="checkmark" size={18} color={COLORS.blue} />
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      <View style={styles.actionButtons}>
        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => setShowBulkModal(true)}
          activeOpacity={0.7}
        >
          <Ionicons name="copy-outline" size={16} color={COLORS.blue} />
          <Text style={styles.secondaryButtonText}>Add Multiple</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => setShowFloorsModal(true)}
          activeOpacity={0.7}
        >
          <Ionicons name="layers-outline" size={16} color={COLORS.blue} />
          <Text style={styles.secondaryButtonText}>Manage Floors</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderTableHeader = () => {
    if (isMobile) return null;
    
    return (
      <View style={styles.tableHeader}>
        <Text style={[styles.tableHeaderCell, styles.cellTableNumber]}>Table</Text>
        <Text style={[styles.tableHeaderCell, styles.cellCapacity]}>Capacity</Text>
        <Text style={[styles.tableHeaderCell, styles.cellFloor]}>Floor / Section</Text>
        <Text style={[styles.tableHeaderCell, styles.cellStatus]}>Status</Text>
        <Text style={[styles.tableHeaderCell, styles.cellActions]}>Actions</Text>
      </View>
    );
  };

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <Ionicons name="restaurant-outline" size={64} color={COLORS.grayLight} />
      <Text style={styles.emptyTitle}>No tables configured</Text>
      <Text style={styles.emptySubtitle}>
        {selectedFloor === 'all'
          ? 'Add your first table to get started'
          : `No tables on ${selectedFloor}`}
      </Text>
      <TouchableOpacity
        style={styles.emptyButton}
        onPress={() => {
          setEditingTable(null);
          setShowAddModal(true);
        }}
        activeOpacity={0.8}
      >
        <Ionicons name="add" size={20} color={COLORS.white} />
        <Text style={styles.emptyButtonText}>Add Table</Text>
      </TouchableOpacity>
    </View>
  );

  const renderError = () => (
    <View style={styles.errorContainer}>
      <Ionicons name="alert-circle" size={48} color={COLORS.red} />
      <Text style={styles.errorText}>{error}</Text>
      <TouchableOpacity 
        style={styles.retryButton} 
        onPress={() => fetchData()}
        activeOpacity={0.8}
      >
        <Text style={styles.retryButtonText}>Retry</Text>
      </TouchableOpacity>
    </View>
  );

  // ==================
  // Main Render
  // ==================

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.blue} />
        <Text style={styles.loadingText}>Loading tables...</Text>
      </View>
    );
  }

  if (error && tables.length === 0) {
    return (
      <View style={styles.container}>
        {renderHeader()}
        {renderError()}
      </View>
    );
  }

  return (
    <Pressable style={styles.container} onPress={closeFloorDropdown}>
      {renderHeader()}
      {renderStats()}
      {renderToolbar()}

      {/* Table List */}
      <View style={styles.tableContainer}>
        {renderTableHeader()}
        
        {filteredTables.length === 0 ? (
          renderEmptyState()
        ) : (
          <FlatList
            data={filteredTables}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <TableCard
                table={{
                  id: item.id,
                  number: item.number,
                  capacity: item.capacity,
                  floor: item.floor,
                  status: item.status,
                  is_active: item.is_active,
                }}
                onEdit={handleEditTable}
                onDelete={handleDeleteTable}
                onToggleStatus={handleToggleStatus}
              />
            )}
            refreshControl={
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={handleRefresh}
                colors={[COLORS.blue]}
                tintColor={COLORS.blue}
              />
            }
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>

      {/* Modals */}
      <AddTableModal
        visible={showAddModal}
        onClose={() => {
          setShowAddModal(false);
          setEditingTable(null);
        }}
        onSave={handleAddTable}
        editTable={editingTable}
        floors={floorNames}
        restaurantId={restaurantId}
      />

      <BulkAddTablesModal
        visible={showBulkModal}
        onClose={() => setShowBulkModal(false)}
        onSave={handleBulkAdd}
        floors={floorNames}
        restaurantId={restaurantId}
      />

      <ManageFloorsModal
        visible={showFloorsModal}
        onClose={() => setShowFloorsModal(false)}
        floors={floors}
        onAddFloor={handleAddFloor}
        onEditFloor={handleEditFloor}
        onDeleteFloor={handleDeleteFloor}
        restaurantId={restaurantId}
      />

      <DeleteConfirmModal
        visible={showDeleteModal}
        onClose={() => {
          setShowDeleteModal(false);
          setDeletingTable(null);
        }}
        onConfirm={confirmDeleteTable}
        tableName={deletingTable?.number || ''}
        isLoading={isSaving}
      />
    </Pressable>
  );
};

// ============================================
// Styles
// ============================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.grayBg,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.grayBg,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: COLORS.gray,
  },

  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.grayLight,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backButton: {
    padding: 4,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.black,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.gray,
    marginTop: 2,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.blue,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  addButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.white,
  },

  // Stats
  statsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    paddingHorizontal: 20,
    paddingVertical: 14,
    marginTop: 1,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.black,
  },
  statLabel: {
    fontSize: 11,
    color: COLORS.gray,
    marginTop: 2,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statDivider: {
    width: 1,
    height: 32,
    backgroundColor: COLORS.grayLight,
  },

  // Toolbar
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: COLORS.white,
    marginTop: 1,
    flexWrap: 'wrap',
    gap: 12,
    zIndex: 100,
    position: 'relative',
    overflow: 'visible',
  },
  filterContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    position: 'relative',
    zIndex: 1000,
  },
  filterLabel: {
    fontSize: 14,
    color: COLORS.gray,
  },
  filterDropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.grayBg,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: COLORS.grayLight,
  },
  filterValue: {
    fontSize: 14,
    color: COLORS.black,
  },
  dropdown: {
    position: 'absolute',
    top: '100%',
    left: 0,
    marginTop: 4,
    backgroundColor: COLORS.white,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.grayLight,
    minWidth: 180,
    zIndex: 9999,
    // Shadow for iOS
    shadowColor: COLORS.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    // Shadow for Android
    elevation: 8,
    // Ensure it's above other elements on web
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 4px 16px rgba(0, 0, 0, 0.15)',
    } : {}),
  },
  dropdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.grayBg,
  },
  dropdownItemActive: {
    backgroundColor: COLORS.blueLight,
  },
  dropdownItemText: {
    fontSize: 14,
    color: COLORS.black,
  },
  dropdownItemTextActive: {
    color: COLORS.blue,
    fontWeight: '500',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: COLORS.blue,
    backgroundColor: COLORS.white,
  },
  secondaryButtonText: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.blue,
  },

  // Table
  tableContainer: {
    flex: 1,
    backgroundColor: COLORS.white,
    marginTop: 12,
    marginHorizontal: 0,
    borderTopWidth: 1,
    borderTopColor: COLORS.grayLight,
    zIndex: 1, // Lower than toolbar/dropdown
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.grayBg,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.grayLight,
  },
  tableHeaderCell: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.gray,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  cellTableNumber: {
    flex: 1.2,
  },
  cellCapacity: {
    flex: 1,
  },
  cellFloor: {
    flex: 1.5,
  },
  cellStatus: {
    flex: 1.2,
  },
  cellActions: {
    flex: 1.5,
    textAlign: 'right',
  },
  listContent: {
    paddingBottom: 20,
  },

  // Empty State
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 20,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.black,
    marginTop: 16,
  },
  emptySubtitle: {
    fontSize: 14,
    color: COLORS.gray,
    marginTop: 4,
    textAlign: 'center',
  },
  emptyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.blue,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 20,
  },
  emptyButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.white,
  },

  // Error
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  errorText: {
    fontSize: 14,
    color: COLORS.red,
    marginTop: 12,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 16,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: COLORS.blue,
  },
  retryButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.white,
  },
});

export default TableManagementScreen;