/**
 * Table Layout Screen
 * Visual floor plan showing all tables with status
 * Click on a table to open order menu
 * 
 * RESPONSIVE DESIGN:
 * - Mobile: 2-3 columns, compact cards, bottom sheet modal
 * - Tablet: 4-5 columns, medium cards
 * - Desktop: 5-6 columns, larger cards with more info
 * 
 * FEATURES:
 * - Toast notifications for all actions
 * - Seat capacity validation with warning toast
 * - Real-time capacity checking as user types
 */

import React, { useState, useMemo, useCallback, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  RefreshControl,
  Modal,
  TextInput,
  useWindowDimensions,
  ActivityIndicator,
  Animated,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../styles/theme';
import { commonStyles } from '../styles/common';
import { tableAPI, restaurantAPI } from '../services/api';
import { Table } from '../types';

interface StatusConfig {
  color: string;
  bgColor: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}

type ToastType = 'success' | 'error' | 'warning' | 'info';

interface ToastMessage {
  id: number;
  message: string;
  type: ToastType;
}

const STATUS_CONFIG: Record<string, StatusConfig> = {
  available: {
    color: '#10B981',
    bgColor: '#D1FAE5',
    label: 'Available',
    icon: 'checkmark-circle',
  },
  occupied: {
    color: '#EF4444',
    bgColor: '#FEE2E2',
    label: 'Occupied',
    icon: 'people',
  },
  reserved: {
    color: '#F59E0B',
    bgColor: '#FEF3C7',
    label: 'Reserved',
    icon: 'calendar',
  },
  cleaning: {
    color: '#8B5CF6',
    bgColor: '#EDE9FE',
    label: 'Cleaning',
    icon: 'sparkles',
  },
  offline: {
    color: '#6B7280',
    bgColor: '#F3F4F6',
    label: 'Offline',
    icon: 'close-circle',
  },
};

// Helper function to safely convert to number
const toNumber = (value: any): number => {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const parsed = parseFloat(value);
    return isNaN(parsed) ? 0 : parsed;
  }
  return 0;
};

// Helper function to format currency
const formatCurrency = (value: any): string => {
  const num = toNumber(value);
  return `₹${num.toFixed(0)}`;
};

export default function TableLayoutScreen({ navigation }: any) {
  const { width: screenWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  
  // Responsive breakpoints
  const isMobile = screenWidth < 768;
  const isTablet = screenWidth >= 768 && screenWidth < 1024;
  const isSmallMobile = screenWidth < 380;
  
  // Calculate grid columns and card size
  const gridConfig = useMemo(() => {
    const padding = isMobile ? 12 : 16;
    const gap = isMobile ? 10 : 12;
    let columns: number;
    
    if (isSmallMobile) {
      columns = 2;
    } else if (isMobile) {
      columns = screenWidth > 500 ? 3 : 2;
    } else if (isTablet) {
      columns = 4;
    } else {
      columns = screenWidth > 1400 ? 6 : 5;
    }
    
    const cardWidth = (screenWidth - padding * 2 - gap * (columns - 1)) / columns;
    const cardHeight = isMobile ? cardWidth * 0.9 : cardWidth * 0.85;
    
    return { columns, cardWidth, cardHeight, padding, gap };
  }, [screenWidth, isMobile, isTablet, isSmallMobile]);

  const [tables, setTables] = useState<Table[]>([]);
  const [floors, setFloors] = useState<string[]>([]);
  const [selectedFloor, setSelectedFloor] = useState<string>('');
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showGuestModal, setShowGuestModal] = useState(false);
  const [selectedTable, setSelectedTable] = useState<Table | null>(null);
  const [guestCount, setGuestCount] = useState<string>('2');
  const [showLegend, setShowLegend] = useState(false);
  const [startingSession, setStartingSession] = useState(false);
  
  // Toast state
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastIdRef = useRef(0);
  
  // Capacity warning state
  const [showCapacityWarning, setShowCapacityWarning] = useState(false);

  // Memoized styles
  const styles = useMemo(
    () => createStyles(screenWidth, isMobile, isTablet, isSmallMobile, gridConfig, insets),
    [screenWidth, isMobile, isTablet, isSmallMobile, gridConfig, insets]
  );

  // Toast functions
  const showToast = useCallback((message: string, type: ToastType = 'success') => {
    const id = ++toastIdRef.current;
    setToasts(prev => [...prev, { id, message, type }]);
    
    // Auto remove after 3.5 seconds
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3500);
  }, []);

  const removeToast = useCallback((id: number) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const getToastStyle = useCallback((type: ToastType) => {
    switch (type) {
      case 'success':
        return { backgroundColor: '#10B981', icon: 'checkmark-circle' as const };
      case 'error':
        return { backgroundColor: '#EF4444', icon: 'close-circle' as const };
      case 'warning':
        return { backgroundColor: '#F59E0B', icon: 'warning' as const };
      case 'info':
        return { backgroundColor: '#3B82F6', icon: 'information-circle' as const };
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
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
      showToast('Failed to load tables', 'error');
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

      const uniqueFloors = Array.from(
        new Set(tablesData.map((t: Table) => t.floor).filter(Boolean))
      ) as string[];
      setFloors(uniqueFloors);

      if (uniqueFloors.length > 0 && !selectedFloor) {
        setSelectedFloor(uniqueFloors[0]);
      }
    } catch (error) {
      console.error('Tables load error:', error);
      showToast('Failed to load tables', 'error');
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    if (restaurantId) {
      await loadTables(restaurantId);
      showToast('Tables refreshed', 'success');
    }
    setRefreshing(false);
  }, [restaurantId, selectedFloor]);

  const getStatusConfig = useCallback((status: string): StatusConfig => {
    return STATUS_CONFIG[status] || STATUS_CONFIG.offline;
  }, []);

  const formatDuration = useCallback((minutes: number | string | undefined) => {
    const mins = toNumber(minutes);
    if (mins <= 0) return '';
    if (mins < 60) return `${mins}m`;
    const hours = Math.floor(mins / 60);
    const remainingMins = mins % 60;
    return remainingMins > 0 ? `${hours}h ${remainingMins}m` : `${hours}h`;
  }, []);

  const getTableStatusText = useCallback((table: Table) => {
    if (table.status === 'occupied') {
      const bill = toNumber(table.current_bill);
      if (bill > 0) {
        return formatCurrency(bill);
      }
      const duration = toNumber(table.occupied_duration);
      if (duration > 0) {
        return formatDuration(duration);
      }
      return 'Occupied';
    }
    return getStatusConfig(table.status).label;
  }, [formatDuration, getStatusConfig]);

  // Navigate to TableOrder screen
  const navigateToTableOrder = useCallback((table: Table) => {
    console.log('Navigating to TableOrder with table:', table.id, table.number);
    try {
      navigation.navigate('TableOrder', { 
        tableId: table.id, 
        table: table 
      });
    } catch (error) {
      console.error('Navigation error:', error);
      showToast('Failed to open table', 'error');
    }
  }, [navigation, showToast]);

  const handleTablePress = useCallback((table: Table) => {
    console.log('Table pressed:', table.id, table.status);
    
    if (table.status === 'available') {
      setSelectedTable(table);
      setGuestCount('2');
      setShowCapacityWarning(false);
      setShowGuestModal(true);
      showToast(`Table ${table.number} selected`, 'info');
    } else if (table.status === 'occupied') {
      navigateToTableOrder(table);
    } else if (table.status === 'reserved') {
      showToast('This table is reserved', 'warning');
    } else if (table.status === 'cleaning') {
      showToast('Table is being cleaned', 'info');
    }
  }, [navigateToTableOrder, showToast]);

  // Validate guest count against capacity
  const validateGuestCount = useCallback((count: string) => {
    if (!selectedTable) return;
    
    const guestNum = parseInt(count) || 0;
    const capacity = toNumber(selectedTable.capacity) || 10;
    
    if (guestNum > capacity) {
      setShowCapacityWarning(true);
    } else {
      setShowCapacityWarning(false);
    }
  }, [selectedTable]);

  // Handle guest count change with validation
  const handleGuestCountChange = useCallback((value: string) => {
    setGuestCount(value);
    validateGuestCount(value);
  }, [validateGuestCount]);

  // Handle increment/decrement with validation
  const handleGuestIncrement = useCallback((delta: number) => {
    const current = parseInt(guestCount) || 0;
    const newValue = Math.max(1, current + delta);
    setGuestCount(String(newValue));
    validateGuestCount(String(newValue));
  }, [guestCount, validateGuestCount]);

  // Handle quick select with validation
  const handleQuickSelect = useCallback((num: number) => {
    setGuestCount(String(num));
    validateGuestCount(String(num));
  }, [validateGuestCount]);

  const handleStartSession = async () => {
    if (!selectedTable || !restaurantId) {
      console.log('Missing selectedTable or restaurantId');
      return;
    }

    const count = parseInt(guestCount);
    if (isNaN(count) || count < 1) {
      showToast('Please enter a valid guest count', 'error');
      return;
    }

    const capacity = toNumber(selectedTable.capacity) || 10;
    
    // Show warning toast if exceeding capacity
    if (count > capacity) {
      showToast(
        `⚠️ Warning: Table ${selectedTable.number} capacity is ${capacity} seats. You entered ${count} guests - exceeds by ${count - capacity}!`,
        'warning'
      );
      
      // Ask for confirmation
      Alert.alert(
        'Exceeds Capacity',
        `Table ${selectedTable.number} has a capacity of ${capacity} seats.\n\nYou are trying to seat ${count} guests (${count - capacity} more than capacity).\n\nDo you want to continue anyway?`,
        [
          { 
            text: 'Cancel', 
            style: 'cancel',
            onPress: () => showToast('Seating cancelled', 'info')
          },
          { 
            text: 'Continue Anyway', 
            style: 'destructive',
            onPress: () => startSession(count) 
          },
        ]
      );
      return;
    }

    // Capacity is OK, proceed
    if (count === capacity) {
      showToast(`Table ${selectedTable.number} will be at full capacity (${capacity} seats)`, 'info');
    }

    await startSession(count);
  };

  const startSession = async (count: number) => {
    if (!selectedTable || !restaurantId) {
      console.log('Missing selectedTable or restaurantId in startSession');
      return;
    }

    try {
      setStartingSession(true);
      console.log('Starting session for table:', selectedTable.id, 'with guest count:', count);
      
      // Start the session
      const sessionRes = await tableAPI.startSession({
        table_id: selectedTable.id,
        guest_count: count,
      });
      console.log('Session started:', sessionRes);

      // Close modal first
      setShowGuestModal(false);
      setShowCapacityWarning(false);

      // Show success toast
      showToast(`✓ Table ${selectedTable.number} seated with ${count} guests`, 'success');

      // Reload tables to get updated data
      await loadTables(restaurantId);

      // Try to get updated table data
      let updatedTable = selectedTable;
      try {
        const tableRes = await tableAPI.getTable(selectedTable.id);
        if (tableRes.data) {
          updatedTable = tableRes.data;
          console.log('Updated table data:', updatedTable);
        }
      } catch (tableError) {
        console.log('Could not fetch updated table, using original:', tableError);
        // Update the status locally since session started successfully
        updatedTable = { ...selectedTable, status: 'occupied' };
      }

      // Reset state
      setSelectedTable(null);
      setGuestCount('2');

      // Navigate to TableOrder
      console.log('Navigating to TableOrder...');
      navigation.navigate('TableOrder', {
        tableId: selectedTable.id,
        table: updatedTable,
      });

    } catch (error: any) {
      console.error('Start session error:', error);
      console.error('Error response:', error.response?.data);
      showToast(
        error.response?.data?.detail || 'Failed to start session', 
        'error'
      );
    } finally {
      setStartingSession(false);
    }
  };

  const filteredTables = useMemo(() => {
    return tables.filter((table) => !selectedFloor || table.floor === selectedFloor);
  }, [tables, selectedFloor]);

  // Calculate summary stats
  const stats = useMemo(() => {
    const available = filteredTables.filter(t => t.status === 'available').length;
    const occupied = filteredTables.filter(t => t.status === 'occupied').length;
    const reserved = filteredTables.filter(t => t.status === 'reserved').length;
    const total = filteredTables.length;
    return { available, occupied, reserved, total };
  }, [filteredTables]);

  // Handle floor change with toast
  const handleFloorChange = useCallback((floor: string) => {
    setSelectedFloor(floor);
    showToast(`Viewing ${floor}`, 'info');
  }, [showToast]);

  if (loading && tables.length === 0) {
    return (
      <View style={[commonStyles.centered, { backgroundColor: '#f8f9fa' }]}>
        <ActivityIndicator size="large" color={colors.blue} />
        <Text style={{ marginTop: spacing.md, color: colors.blackLight }}>
          Loading tables...
        </Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Toast Container */}
      <View style={styles.toastContainer}>
        {toasts.map((toast) => {
          const toastStyle = getToastStyle(toast.type);
          return (
            <Animated.View
              key={toast.id}
              style={[styles.toast, { backgroundColor: toastStyle.backgroundColor }]}
            >
              <Ionicons name={toastStyle.icon} size={20} color={colors.white} />
              <Text style={styles.toastText}>{toast.message}</Text>
              <TouchableOpacity onPress={() => removeToast(toast.id)}>
                <Ionicons name="close" size={18} color={colors.white} />
              </TouchableOpacity>
            </Animated.View>
          );
        })}
      </View>

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View style={styles.headerLeft}>
            <Ionicons name="grid" size={24} color={colors.black} />
            <Text style={styles.headerTitle}>Tables</Text>
          </View>
          <View style={styles.headerRight}>
            <TouchableOpacity
              style={styles.headerButton}
              onPress={() => setShowLegend(!showLegend)}
            >
              <Ionicons name="information-circle-outline" size={22} color={colors.black} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.headerButton} onPress={onRefresh}>
              <Ionicons name="refresh" size={22} color={colors.black} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Stats Summary */}
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <View style={[styles.statDot, { backgroundColor: STATUS_CONFIG.available.color }]} />
            <Text style={styles.statText}>{stats.available} Available</Text>
          </View>
          <View style={styles.statItem}>
            <View style={[styles.statDot, { backgroundColor: STATUS_CONFIG.occupied.color }]} />
            <Text style={styles.statText}>{stats.occupied} Occupied</Text>
          </View>
          {stats.reserved > 0 && (
            <View style={styles.statItem}>
              <View style={[styles.statDot, { backgroundColor: STATUS_CONFIG.reserved.color }]} />
              <Text style={styles.statText}>{stats.reserved} Reserved</Text>
            </View>
          )}
        </View>

        {/* Floor Selector */}
        {floors.length > 1 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.floorScroll}
            contentContainerStyle={styles.floorScrollContent}
          >
            {floors.map((floor) => (
              <TouchableOpacity
                key={floor}
                style={[
                  styles.floorTab,
                  selectedFloor === floor && styles.floorTabActive,
                ]}
                onPress={() => handleFloorChange(floor)}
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
          </ScrollView>
        )}
      </View>

      {/* Legend (collapsible) */}
      {showLegend && (
        <View style={styles.legend}>
          {Object.entries(STATUS_CONFIG).map(([key, config]) => (
            <View key={key} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: config.color }]} />
              <Text style={styles.legendText}>{config.label}</Text>
            </View>
          ))}
        </View>
      )}

      {/* Table Grid */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.gridContainer}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.blue]}
            tintColor={colors.blue}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {filteredTables.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconContainer}>
              <Ionicons name="grid-outline" size={56} color={colors.blackLight} />
            </View>
            <Text style={styles.emptyStateTitle}>No tables found</Text>
            <Text style={styles.emptyStateText}>
              {selectedFloor
                ? `No tables on ${selectedFloor}`
                : 'Create tables in settings to get started'}
            </Text>
            <TouchableOpacity style={styles.emptyStateButton} onPress={onRefresh}>
              <Ionicons name="refresh" size={18} color={colors.blue} />
              <Text style={styles.emptyStateButtonText}>Refresh</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.grid}>
            {filteredTables.map((table) => {
              const config = getStatusConfig(table.status);
              const isOffline = table.status === 'offline';
              const isOccupied = table.status === 'occupied';
              const currentBill = toNumber(table.current_bill);
              const occupiedDuration = toNumber(table.occupied_duration);
              const currentGuests = toNumber(table.current_guests);
              const capacity = toNumber(table.capacity);

              return (
                <TouchableOpacity
                  key={table.id}
                  style={[
                    styles.tableCard,
                    {
                      backgroundColor: config.bgColor,
                      borderColor: config.color,
                      opacity: isOffline ? 0.5 : 1,
                    },
                  ]}
                  onPress={() => !isOffline && handleTablePress(table)}
                  disabled={isOffline}
                  activeOpacity={0.7}
                >
                  {/* Table Number & Status Indicator */}
                  <View style={styles.tableHeader}>
                    <Text style={styles.tableNumber}>{table.number}</Text>
                    <View style={[styles.statusDot, { backgroundColor: config.color }]} />
                  </View>

                  {/* Capacity */}
                  <View style={styles.capacityRow}>
                    <Ionicons name="people" size={14} color={colors.blackLight} />
                    <Text style={styles.capacityText}>{capacity || '-'}</Text>
                    {isOccupied && currentGuests > 0 && (
                      <Text style={styles.guestCount}>({currentGuests})</Text>
                    )}
                  </View>

                  {/* Status / Bill */}
                  <View style={styles.statusRow}>
                    <Text
                      style={[
                        styles.statusText,
                        isOccupied && currentBill > 0 && styles.billText,
                      ]}
                      numberOfLines={1}
                    >
                      {getTableStatusText(table)}
                    </Text>
                  </View>

                  {/* Duration for occupied tables */}
                  {isOccupied && occupiedDuration > 0 && currentBill === 0 && (
                    <View style={styles.durationRow}>
                      <Ionicons name="time-outline" size={12} color={colors.blackLight} />
                      <Text style={styles.durationText}>
                        {formatDuration(occupiedDuration)}
                      </Text>
                    </View>
                  )}

                  {/* Quick action indicator */}
                  {table.status === 'available' && (
                    <View style={styles.quickAction}>
                      <Ionicons name="add" size={16} color={config.color} />
                    </View>
                  )}
                  {isOccupied && (
                    <View style={styles.quickAction}>
                      <Ionicons name="chevron-forward" size={16} color={config.color} />
                    </View>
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
          style={[styles.actionButton, styles.primaryAction]}
          onPress={() => {
            const availableTables = tables.filter((t) => t.status === 'available');
            if (availableTables.length === 0) {
              showToast('No tables available', 'warning');
              return;
            }
            setSelectedTable(availableTables[0]);
            setGuestCount('2');
            setShowCapacityWarning(false);
            setShowGuestModal(true);
          }}
        >
          <Ionicons name="person-add" size={20} color="#fff" />
          <Text style={styles.primaryActionText}>Seat Guests</Text>
          {stats.available > 0 && (
            <View style={styles.actionBadge}>
              <Text style={styles.actionBadgeText}>{stats.available}</Text>
            </View>
          )}
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.actionButton, styles.secondaryAction]}
          onPress={() => showToast('Reservations coming soon!', 'info')}
        >
          <Ionicons name="calendar" size={20} color={colors.blue} />
          <Text style={styles.secondaryActionText}>Reservations</Text>
        </TouchableOpacity>
      </View>

      {/* Guest Count Modal */}
      <Modal
        visible={showGuestModal}
        transparent
        animationType={isMobile ? 'slide' : 'fade'}
        onRequestClose={() => {
          setShowGuestModal(false);
          setSelectedTable(null);
          setShowCapacityWarning(false);
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, isMobile && styles.modalContentMobile]}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Seat Guests</Text>
              <TouchableOpacity
                style={styles.modalClose}
                onPress={() => {
                  setShowGuestModal(false);
                  setSelectedTable(null);
                  setShowCapacityWarning(false);
                }}
              >
                <Ionicons name="close" size={24} color={colors.black} />
              </TouchableOpacity>
            </View>

            {/* Selected Table Info */}
            {selectedTable && (
              <View style={styles.selectedTableInfo}>
                <View style={styles.selectedTableCard}>
                  <Text style={styles.selectedTableNumber}>{selectedTable.number}</Text>
                  <View style={styles.selectedTableMeta}>
                    <Ionicons name="people" size={16} color={colors.blackLight} />
                    <Text style={styles.selectedTableCapacity}>
                      Capacity: {toNumber(selectedTable.capacity) || '-'} seats
                    </Text>
                  </View>
                </View>
              </View>
            )}

            {/* Capacity Warning Banner */}
            {showCapacityWarning && selectedTable && (
              <View style={styles.capacityWarningBanner}>
                <Ionicons name="warning" size={20} color="#F59E0B" />
                <View style={styles.capacityWarningContent}>
                  <Text style={styles.capacityWarningTitle}>Exceeds Capacity!</Text>
                  <Text style={styles.capacityWarningText}>
                    Table {selectedTable.number} can only accommodate {toNumber(selectedTable.capacity)} guests. 
                    You entered {guestCount} - that's {parseInt(guestCount) - toNumber(selectedTable.capacity)} more than capacity.
                  </Text>
                </View>
              </View>
            )}

            {/* Guest Count Input */}
            <View style={styles.guestInputContainer}>
              <Text style={styles.inputLabel}>Number of Guests</Text>
              <View style={styles.guestInputRow}>
                <TouchableOpacity
                  style={styles.guestButton}
                  onPress={() => handleGuestIncrement(-1)}
                >
                  <Ionicons name="remove" size={24} color={colors.black} />
                </TouchableOpacity>
                <TextInput
                  style={[
                    styles.guestInput,
                    showCapacityWarning && styles.guestInputWarning
                  ]}
                  value={guestCount}
                  onChangeText={handleGuestCountChange}
                  keyboardType="number-pad"
                  textAlign="center"
                  selectTextOnFocus
                />
                <TouchableOpacity
                  style={styles.guestButton}
                  onPress={() => handleGuestIncrement(1)}
                >
                  <Ionicons name="add" size={24} color={colors.black} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Quick Select */}
            <View style={styles.quickSelectContainer}>
              <Text style={styles.quickSelectLabel}>Quick Select</Text>
              <View style={styles.quickSelectRow}>
                {[1, 2, 3, 4, 5, 6].map((num) => {
                  const capacity = selectedTable ? toNumber(selectedTable.capacity) : 10;
                  const exceedsCapacity = num > capacity;
                  
                  return (
                    <TouchableOpacity
                      key={num}
                      style={[
                        styles.quickSelectButton,
                        parseInt(guestCount) === num && styles.quickSelectButtonActive,
                        exceedsCapacity && styles.quickSelectButtonWarning,
                      ]}
                      onPress={() => handleQuickSelect(num)}
                    >
                      <Text
                        style={[
                          styles.quickSelectText,
                          parseInt(guestCount) === num && styles.quickSelectTextActive,
                          exceedsCapacity && styles.quickSelectTextWarning,
                        ]}
                      >
                        {num}
                      </Text>
                      {exceedsCapacity && (
                        <Ionicons 
                          name="warning" 
                          size={10} 
                          color="#F59E0B" 
                          style={styles.quickSelectWarningIcon}
                        />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Actions */}
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => {
                  setShowGuestModal(false);
                  setSelectedTable(null);
                  setShowCapacityWarning(false);
                }}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.confirmButton, 
                  startingSession && styles.buttonDisabled,
                  showCapacityWarning && styles.confirmButtonWarning
                ]}
                onPress={handleStartSession}
                disabled={startingSession}
              >
                {startingSession ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <Ionicons 
                      name={showCapacityWarning ? "warning" : "checkmark"} 
                      size={20} 
                      color="#fff" 
                    />
                    <Text style={styles.confirmButtonText}>
                      {showCapacityWarning ? 'Seat Anyway' : 'Start Session'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// Create responsive styles
const createStyles = (
  screenWidth: number,
  isMobile: boolean,
  isTablet: boolean,
  isSmallMobile: boolean,
  gridConfig: { columns: number; cardWidth: number; cardHeight: number; padding: number; gap: number },
  insets: { top: number; bottom: number; left: number; right: number }
) => {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: '#f8f9fa',
    },

    // Toast Styles
    toastContainer: {
      position: 'absolute',
      top: insets.top + 10,
      left: spacing.md,
      right: spacing.md,
      zIndex: 9999,
      alignItems: 'center',
    },
    toast: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      borderRadius: borderRadius.md,
      marginBottom: spacing.sm,
      gap: spacing.sm,
      minWidth: 280,
      maxWidth: 500,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.25,
      shadowRadius: 8,
      elevation: 6,
    },
    toastText: {
      flex: 1,
      color: colors.white,
      fontSize: 14,
      fontWeight: '600',
    },

    // Header
    header: {
      backgroundColor: '#fff',
      borderBottomWidth: 1,
      borderBottomColor: '#e0e0e0',
    },
    headerTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    headerLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    headerTitle: {
      fontSize: isMobile ? 20 : 24,
      fontWeight: '700',
      color: colors.black,
    },
    headerRight: {
      flexDirection: 'row',
      gap: spacing.xs,
    },
    headerButton: {
      padding: spacing.sm,
      borderRadius: borderRadius.sm,
    },

    // Stats Row
    statsRow: {
      flexDirection: 'row',
      paddingHorizontal: spacing.md,
      paddingBottom: spacing.sm,
      gap: spacing.md,
      flexWrap: 'wrap',
    },
    statItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    statDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    statText: {
      fontSize: 13,
      color: colors.blackLight,
    },

    // Floor Selector
    floorScroll: {
      maxHeight: 44,
    },
    floorScrollContent: {
      paddingHorizontal: spacing.md,
      paddingBottom: spacing.sm,
      gap: spacing.sm,
    },
    floorTab: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      borderRadius: borderRadius.round,
      backgroundColor: '#f0f0f0',
      marginRight: spacing.sm,
    },
    floorTabActive: {
      backgroundColor: colors.blue,
    },
    floorTabText: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.black,
    },
    floorTabTextActive: {
      color: '#fff',
    },

    // Legend
    legend: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      padding: spacing.md,
      backgroundColor: '#fff',
      borderBottomWidth: 1,
      borderBottomColor: '#e0e0e0',
      gap: spacing.md,
    },
    legendItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    legendDot: {
      width: 12,
      height: 12,
      borderRadius: 6,
    },
    legendText: {
      fontSize: 12,
      color: colors.blackLight,
    },

    // Grid
    scrollView: {
      flex: 1,
    },
    gridContainer: {
      padding: gridConfig.padding,
      paddingBottom: spacing.xl,
    },
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: gridConfig.gap,
    },

    // Table Card
    tableCard: {
      width: gridConfig.cardWidth,
      height: gridConfig.cardHeight,
      borderRadius: borderRadius.md,
      borderWidth: 2,
      padding: isMobile ? spacing.sm : spacing.md,
      justifyContent: 'space-between',
    },
    tableHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    tableNumber: {
      fontSize: isMobile ? 16 : 18,
      fontWeight: '700',
      color: colors.black,
    },
    statusDot: {
      width: isMobile ? 10 : 12,
      height: isMobile ? 10 : 12,
      borderRadius: isMobile ? 5 : 6,
    },
    capacityRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    capacityText: {
      fontSize: isMobile ? 12 : 14,
      color: colors.blackLight,
      fontWeight: '500',
    },
    guestCount: {
      fontSize: isMobile ? 11 : 12,
      color: colors.blackLight,
    },
    statusRow: {
      marginTop: 'auto',
    },
    statusText: {
      fontSize: isMobile ? 12 : 13,
      fontWeight: '600',
      color: colors.black,
    },
    billText: {
      color: '#EF4444',
      fontWeight: '700',
    },
    durationRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    durationText: {
      fontSize: isMobile ? 10 : 11,
      color: colors.blackLight,
    },
    quickAction: {
      position: 'absolute',
      bottom: spacing.xs,
      right: spacing.xs,
    },

    // Empty State
    emptyState: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: spacing.xxl * 2,
    },
    emptyIconContainer: {
      width: 100,
      height: 100,
      borderRadius: 50,
      backgroundColor: '#f0f0f0',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.lg,
    },
    emptyStateTitle: {
      fontSize: 18,
      fontWeight: '700',
      color: colors.black,
      marginBottom: spacing.xs,
    },
    emptyStateText: {
      fontSize: 14,
      color: colors.blackLight,
      textAlign: 'center',
      marginBottom: spacing.lg,
    },
    emptyStateButton: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      borderRadius: borderRadius.round,
      backgroundColor: colors.blue + '15',
      gap: spacing.xs,
    },
    emptyStateButtonText: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.blue,
    },

    // Bottom Actions
    bottomActions: {
      flexDirection: 'row',
      padding: spacing.md,
      paddingBottom: spacing.md + insets.bottom,
      backgroundColor: '#fff',
      borderTopWidth: 1,
      borderTopColor: '#e0e0e0',
      gap: spacing.sm,
    },
    actionButton: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: spacing.md,
      borderRadius: borderRadius.md,
      gap: spacing.xs,
    },
    primaryAction: {
      backgroundColor: colors.blue,
    },
    primaryActionText: {
      fontSize: isMobile ? 14 : 16,
      fontWeight: '600',
      color: '#fff',
    },
    secondaryAction: {
      backgroundColor: '#fff',
      borderWidth: 1,
      borderColor: colors.blue,
    },
    secondaryActionText: {
      fontSize: isMobile ? 14 : 16,
      fontWeight: '600',
      color: colors.blue,
    },
    actionBadge: {
      backgroundColor: 'rgba(255,255,255,0.3)',
      borderRadius: 10,
      minWidth: 20,
      height: 20,
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: 4,
    },
    actionBadgeText: {
      fontSize: 11,
      fontWeight: '700',
      color: '#fff',
    },

    // Modal
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.5)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: spacing.md,
    },
    modalContent: {
      backgroundColor: '#fff',
      borderRadius: borderRadius.lg,
      padding: spacing.lg,
      width: '100%',
      maxWidth: 360,
      maxHeight: '90%',
    },
    modalContentMobile: {
      maxWidth: screenWidth - spacing.md * 2,
      paddingBottom: spacing.lg + insets.bottom,
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: spacing.lg,
    },
    modalTitle: {
      fontSize: 20,
      fontWeight: '700',
      color: colors.black,
    },
    modalClose: {
      padding: spacing.xs,
    },

    // Selected Table Info
    selectedTableInfo: {
      marginBottom: spacing.md,
    },
    selectedTableCard: {
      backgroundColor: '#f8f9fa',
      borderRadius: borderRadius.md,
      padding: spacing.md,
      alignItems: 'center',
    },
    selectedTableNumber: {
      fontSize: 22,
      fontWeight: '700',
      color: colors.black,
      marginBottom: 4,
    },
    selectedTableMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    selectedTableCapacity: {
      fontSize: 13,
      color: colors.blackLight,
    },

    // Capacity Warning Banner
    capacityWarningBanner: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      backgroundColor: '#FEF3C7',
      borderRadius: borderRadius.md,
      padding: spacing.sm,
      marginBottom: spacing.md,
      gap: spacing.sm,
      borderWidth: 1,
      borderColor: '#F59E0B',
    },
    capacityWarningContent: {
      flex: 1,
    },
    capacityWarningTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: '#B45309',
      marginBottom: 2,
    },
    capacityWarningText: {
      fontSize: 12,
      color: '#92400E',
      lineHeight: 16,
    },

    // Guest Input
    guestInputContainer: {
      marginBottom: spacing.lg,
    },
    inputLabel: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.black,
      marginBottom: spacing.sm,
    },
    guestInputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
    },
    guestButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: '#f0f0f0',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    guestInput: {
      width: 100,
      maxWidth: 120,
      fontSize: 28,
      fontWeight: '700',
      color: colors.black,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      backgroundColor: '#f8f9fa',
      borderRadius: borderRadius.md,
      borderWidth: 2,
      borderColor: '#e0e0e0',
      textAlign: 'center',
    },
    guestInputWarning: {
      color: '#F59E0B',
      borderColor: '#F59E0B',
      backgroundColor: '#FEF3C7',
    },

    // Quick Select
    quickSelectContainer: {
      marginBottom: spacing.lg,
    },
    quickSelectLabel: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.black,
      marginBottom: spacing.sm,
    },
    quickSelectRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: spacing.xs,
    },
    quickSelectButton: {
      width: 44,
      height: 44,
      borderRadius: borderRadius.md,
      backgroundColor: '#f0f0f0',
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
    },
    quickSelectButtonActive: {
      backgroundColor: colors.blue,
    },
    quickSelectButtonWarning: {
      backgroundColor: '#FEF3C7',
      borderWidth: 1,
      borderColor: '#F59E0B',
    },
    quickSelectText: {
      fontSize: 16,
      fontWeight: '600',
      color: colors.black,
    },
    quickSelectTextActive: {
      color: '#fff',
    },
    quickSelectTextWarning: {
      color: '#B45309',
    },
    quickSelectWarningIcon: {
      position: 'absolute',
      top: 2,
      right: 2,
    },

    // Modal Actions
    modalActions: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    cancelButton: {
      flex: 1,
      paddingVertical: spacing.md,
      borderRadius: borderRadius.md,
      backgroundColor: '#f0f0f0',
      alignItems: 'center',
      justifyContent: 'center',
    },
    cancelButtonText: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.black,
    },
    confirmButton: {
      flex: 1,
      flexDirection: 'row',
      paddingVertical: spacing.md,
      borderRadius: borderRadius.md,
      backgroundColor: colors.blue,
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
    },
    confirmButtonWarning: {
      backgroundColor: '#F59E0B',
    },
    confirmButtonText: {
      fontSize: 15,
      fontWeight: '600',
      color: '#fff',
    },
    buttonDisabled: {
      opacity: 0.6,
    },
  });
};