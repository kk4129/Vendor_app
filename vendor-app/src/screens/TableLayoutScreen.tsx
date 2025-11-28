/**
 * Table Layout Screen
 * Visual floor plan showing all tables with status
 * Click on a table to open order menu
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  RefreshControl,
  Dimensions,
  Modal,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../styles/theme';
import { commonStyles } from '../styles/common';
import { tableAPI, restaurantAPI } from '../services/api';
import { Table } from '../types';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const TABLE_SIZE = 120;
const GRID_COLUMNS = Math.floor(SCREEN_WIDTH / (TABLE_SIZE + spacing.md)) || 3;

export default function TableLayoutScreen({ navigation }: any) {
  const [tables, setTables] = useState<Table[]>([]);
  const [floors, setFloors] = useState<string[]>([]);
  const [selectedFloor, setSelectedFloor] = useState<string>('');
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showGuestModal, setShowGuestModal] = useState(false);
  const [selectedTable, setSelectedTable] = useState<Table | null>(null);
  const [guestCount, setGuestCount] = useState<string>('2');

  useFocusEffect(
    React.useCallback(() => {
      loadData();
    }, [])
  );

  const loadData = async () => {
    try {
      setLoading(true);
      const restaurantRes = await restaurantAPI.getMyRestaurants();
      if (restaurantRes.data && restaurantRes.data.length > 0) {
        const rest = restaurantRes.data[0];
        setRestaurantId(rest.id);
        await loadTables(rest.id);
      }
    } catch (error) {
      console.error('Load error:', error);
      Alert.alert('Error', 'Failed to load tables');
    } finally {
      setLoading(false);
    }
  };

  const loadTables = async (restId: string) => {
    try {
      const params: any = {};
      if (selectedFloor) {
        params.floor = selectedFloor;
      }
      const res = await tableAPI.getTables(restId, params);
      const tablesData = res.data || [];
      setTables(tablesData);

      // Extract unique floors
      const uniqueFloors = Array.from(
        new Set(tablesData.map((t: Table) => t.floor).filter(Boolean))
      ) as string[];
      setFloors(uniqueFloors);

      // Set default floor
      if (uniqueFloors.length > 0 && !selectedFloor) {
        setSelectedFloor(uniqueFloors[0]);
      }
    } catch (error) {
      console.error('Tables load error:', error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    if (restaurantId) {
      await loadTables(restaurantId);
    }
    setRefreshing(false);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'available':
        return '#4CAF50'; // Green
      case 'occupied':
        return '#F44336'; // Red
      case 'reserved':
        return '#FFC107'; // Yellow
      case 'cleaning':
        return '#FF9800'; // Orange
      case 'offline':
        return '#9E9E9E'; // Gray
      default:
        return '#9E9E9E';
    }
  };

  const getStatusBgColor = (status: string) => {
    switch (status) {
      case 'available':
        return '#E8F5E9';
      case 'occupied':
        return '#FFEBEE';
      case 'reserved':
        return '#FFF9C4';
      case 'cleaning':
        return '#FFF3E0';
      case 'offline':
        return '#F5F5F5';
      default:
        return '#F5F5F5';
    }
  };

  const getStatusText = (table: Table) => {
    if (table.status === 'occupied' && table.current_bill > 0) {
      return `₹${table.current_bill}`;
    }
    if (table.status === 'occupied' && table.occupied_duration) {
      return `${table.occupied_duration} min`;
    }
    if (table.status === 'reserved') {
      return 'Reserved';
    }
    if (table.status === 'cleaning') {
      return 'Cleaning';
    }
    if (table.status === 'offline') {
      return 'Offline';
    }
    return 'Available';
  };

  const handleTablePress = async (table: Table) => {
    // If table is available, show guest count modal
    if (table.status === 'available') {
      setSelectedTable(table);
      setShowGuestModal(true);
    } else if (table.status === 'occupied') {
      // If already occupied, just navigate to order screen
      navigation.navigate('TableOrder', { tableId: table.id, table: table });
    } else if (table.status === 'reserved') {
      Alert.alert('Reserved', 'This table is reserved. Please check reservations.');
    }
  };

  const handleStartSession = async () => {
    if (!selectedTable || !restaurantId) return;

    const count = parseInt(guestCount);
    if (isNaN(count) || count < 1) {
      Alert.alert('Invalid', 'Please enter a valid guest count');
      return;
    }

    try {
      setLoading(true);
      // Start session - backend will update table status to 'occupied', set current_guests, and occupied_since
      const sessionRes = await tableAPI.startSession({
        table_id: selectedTable.id,
        guest_count: count,
      });

      // Reload tables to get updated status with occupied_since timestamp
      await loadTables(restaurantId);

      // Get the updated table data
      const tableRes = await tableAPI.getTable(selectedTable.id);
      const updatedTable = tableRes.data;

      // Navigate to order screen with updated table data
      navigation.navigate('TableOrder', {
        tableId: selectedTable.id,
        table: updatedTable,
      });

      setShowGuestModal(false);
      setSelectedTable(null);
      setGuestCount('2');
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to start session');
    } finally {
      setLoading(false);
    }
  };

  const formatDuration = (minutes: number | undefined) => {
    if (!minutes) return '';
    if (minutes < 60) return `${minutes}min`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins}m`;
  };

  const filteredTables = tables.filter(
    (table) => !selectedFloor || table.floor === selectedFloor
  );

  if (loading) {
    return (
      <View style={[commonStyles.centered, { backgroundColor: colors.white }]}>
        <Text>Loading tables...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Ionicons name="restaurant" size={24} color={colors.black} />
          <Text style={styles.headerTitle}>Tables</Text>
        </View>
        {floors.length > 1 && (
          <View style={styles.floorSelector}>
            {floors.map((floor) => (
              <TouchableOpacity
                key={floor}
                style={[
                  styles.floorTab,
                  selectedFloor === floor && styles.floorTabActive,
                ]}
                onPress={() => setSelectedFloor(floor)}
              >
                <Text
                  style={[
                    styles.floorTabText,
                    selectedFloor === floor && styles.floorTabTextActive,
                  ]}
                >
                  {floor}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      {/* Table Grid */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.gridContainer}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {filteredTables.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="grid-outline" size={64} color={colors.blackLight} />
            <Text style={styles.emptyStateText}>No tables found</Text>
            <Text style={styles.emptyStateSubtext}>
              Create tables in settings to get started
            </Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {filteredTables.map((table) => {
              const statusColor = getStatusColor(table.status);
              const statusBgColor = getStatusBgColor(table.status);
              const isOffline = table.status === 'offline';

              return (
                <TouchableOpacity
                  key={table.id}
                  style={[
                    styles.tableCard,
                    {
                      backgroundColor: statusBgColor,
                      borderColor: statusColor,
                      opacity: isOffline ? 0.6 : 1,
                    },
                  ]}
                  onPress={() => !isOffline && handleTablePress(table)}
                  disabled={isOffline}
                  activeOpacity={0.7}
                >
                  <View style={styles.tableHeader}>
                    <Text style={styles.tableNumber}>{table.number}</Text>
                    <View
                      style={[styles.statusIndicator, { backgroundColor: statusColor }]}
                    />
                  </View>
                  <Text style={styles.tableCapacity}>
                    {table.capacity}
                    <Ionicons name="people" size={12} color={colors.blackLight} />
                  </Text>
                  <Text style={styles.tableStatus}>{getStatusText(table)}</Text>
                  {table.status === 'occupied' && table.occupied_duration && (
                    <Text style={styles.tableDuration}>
                      {formatDuration(table.occupied_duration)}
                    </Text>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Bottom Actions */}
      <View style={styles.bottomActions}>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => {
            const availableTables = tables.filter((t) => t.status === 'available');
            if (availableTables.length === 0) {
              Alert.alert('No Tables', 'No available tables. Please wait for a table to become available.');
              return;
            }
            // Show first available table's guest modal
            setSelectedTable(availableTables[0]);
            setShowGuestModal(true);
          }}
        >
          <Ionicons name="person-add" size={20} color={colors.white} />
          <Text style={styles.actionButtonText}>Seat Guests</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionButton, styles.secondaryButton]}
          onPress={() => {
            Alert.alert('Coming Soon', 'Reservations feature coming soon');
          }}
        >
          <Ionicons name="calendar" size={20} color={colors.blue} />
          <Text style={[styles.actionButtonText, { color: colors.blue }]}>
            Reservations
          </Text>
        </TouchableOpacity>
      </View>

      {/* Guest Count Modal */}
      <Modal
        visible={showGuestModal}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setShowGuestModal(false);
          setSelectedTable(null);
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Seat Guests</Text>
            {selectedTable && (
              <Text style={styles.modalSubtitle}>
                Table {selectedTable.number} - Capacity: {selectedTable.capacity}
              </Text>
            )}
            <Text style={styles.modalLabel}>Number of Guests:</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Enter guest count"
              value={guestCount}
              onChangeText={setGuestCount}
              keyboardType="number-pad"
              autoFocus
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonCancel]}
                onPress={() => {
                  setShowGuestModal(false);
                  setSelectedTable(null);
                }}
              >
                <Text style={styles.modalButtonCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonConfirm]}
                onPress={handleStartSession}
                disabled={loading}
              >
                <Text style={styles.modalButtonConfirmText}>
                  {loading ? 'Starting...' : 'Start Session'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.white,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.blackLighter,
    backgroundColor: colors.white,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.black,
  },
  floorSelector: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  floorTab: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.round,
    borderWidth: 1,
    borderColor: colors.blackLighter,
  },
  floorTabActive: {
    backgroundColor: colors.blue,
    borderColor: colors.blue,
  },
  floorTabText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.black,
  },
  floorTabTextActive: {
    color: colors.white,
  },
  scrollView: {
    flex: 1,
  },
  gridContainer: {
    padding: spacing.md,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    justifyContent: 'flex-start',
  },
  tableCard: {
    width: TABLE_SIZE,
    height: TABLE_SIZE,
    borderRadius: borderRadius.md,
    borderWidth: 2,
    padding: spacing.sm,
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  tableHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
  },
  tableNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.black,
  },
  statusIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  tableCapacity: {
    fontSize: 14,
    color: colors.blackLight,
    fontWeight: '600',
  },
  tableStatus: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.black,
  },
  tableDuration: {
    fontSize: 10,
    color: colors.blackLight,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
  },
  emptyStateText: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.black,
    marginTop: spacing.md,
  },
  emptyStateSubtext: {
    fontSize: 14,
    color: colors.blackLight,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  bottomActions: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.blackLighter,
    backgroundColor: colors.white,
    gap: spacing.sm,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.blue,
  },
  secondaryButton: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.blue,
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.white,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    width: '80%',
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.black,
    marginBottom: spacing.xs,
  },
  modalSubtitle: {
    fontSize: 14,
    color: colors.blackLight,
    marginBottom: spacing.lg,
  },
  modalLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.black,
    marginBottom: spacing.sm,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: colors.blackLighter,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    fontSize: 18,
    marginBottom: spacing.lg,
  },
  modalActions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  modalButton: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalButtonCancel: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.blackLighter,
  },
  modalButtonCancelText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.black,
  },
  modalButtonConfirm: {
    backgroundColor: colors.blue,
  },
  modalButtonConfirmText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.white,
  },
});

