/**
 * AdminCustomersContent Component
 *
 * File: src/screens/admin/AdminCustomersContent.tsx
 * Purpose: Main customer list screen for the Admin Portal
 * Used by: AdminPortal.tsx (rendered when "Customers" is selected)
 *
 * Features:
 * - Search bar with debounced phone/name search
 * - Segment filter tabs (All, VIP, Regular, New, At Risk, Casual)
 * - Sort dropdown (Last Order, Total Spent, Total Orders)
 * - FlatList of CustomerCard components
 * - Pull-to-refresh functionality
 * - Loading, error, and empty states
 * - Responsive design for mobile/tablet
 *
 * Dependencies:
 * - Customer types from types/customer.ts (Step 1)
 * - CustomerCard from components/admin/CustomerCard (Step 4)
 * - customerAPI, restaurantAPI from services/api
 *
 * API Endpoints Used:
 * - GET /api/v1/customers/{restaurant_id} - Fetch customer list
 * - GET /api/v1/customers/dashboard/{restaurant_id} - Fetch segment counts
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  ScrollView,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { customerAPI, restaurantAPI } from '../../services/api';
import { Customer, CustomerSegment, CustomerDashboard } from '../../types/customer';
import {CustomerCard} from './CustomerCard';    
// =============================================================================
// CONSTANTS
// =============================================================================

/** Get screen dimensions for responsive layout */
const { width } = Dimensions.get('window');
const isTablet = width >= 768;

/** Segment filter options with display labels */
const SEGMENTS: { key: SegmentFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'vip', label: '⭐ VIP' },
  { key: 'regular', label: 'Regular' },
  { key: 'new', label: '🆕 New' },
  { key: 'at_risk', label: '⚠️ At Risk' },
  { key: 'casual', label: 'Casual' },
];

/** Sort options for dropdown */
const SORT_OPTIONS: { key: SortOption; label: string }[] = [
  { key: 'last_order_date', label: 'Last Order' },
  { key: 'total_spent', label: 'Total Spent' },
  { key: 'total_orders', label: 'Total Orders' },
];

// =============================================================================
// TYPES
// =============================================================================

/** Segment filter including 'all' option */
type SegmentFilter = 'all' | CustomerSegment;

/** Sort field options */
type SortOption = 'last_order_date' | 'total_spent' | 'total_orders';

/** Component props */
interface AdminCustomersContentProps {
  /**
   * Callback when a customer is selected
   * Receives customer ID to navigate to detail screen
   */
  onCustomerSelect: (customerId: string) => void;
}

// =============================================================================
// COMPONENT
// =============================================================================

export const AdminCustomersContent: React.FC<AdminCustomersContentProps> = ({
  onCustomerSelect,
}) => {
  // ===========================================================================
  // STATE
  // ===========================================================================

  /** List of customers to display */
  const [customers, setCustomers] = useState<Customer[]>([]);

  /** Dashboard data with segment counts */
  const [dashboard, setDashboard] = useState<CustomerDashboard | null>(null);

  /** Loading state for initial fetch */
  const [loading, setLoading] = useState(true);

  /** Refreshing state for pull-to-refresh */
  const [refreshing, setRefreshing] = useState(false);

  /** Search query input value */
  const [searchQuery, setSearchQuery] = useState('');

  /** Currently selected segment filter */
  const [activeSegment, setActiveSegment] = useState<SegmentFilter>('all');

  /** Currently selected sort option */
  const [sortBy, setSortBy] = useState<SortOption>('last_order_date');

  /** Sort dropdown visibility */
  const [showSortDropdown, setShowSortDropdown] = useState(false);

  /** Current restaurant ID */
  const [restaurantId, setRestaurantId] = useState<string | null>(null);

  /** Error message if API fails */
  const [error, setError] = useState<string | null>(null);

  // ===========================================================================
  // EFFECTS
  // ===========================================================================

  /**
   * Load restaurant ID on component mount
   */
  useEffect(() => {
    loadRestaurant();
  }, []);

  /**
   * Reload customers when filters change
   */
  useEffect(() => {
    if (restaurantId) {
      loadCustomers();
    }
  }, [restaurantId, activeSegment, sortBy]);

  /**
   * Debounced search - wait 300ms after user stops typing
   */
  useEffect(() => {
    if (restaurantId) {
      const timer = setTimeout(() => {
        loadCustomers();
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [searchQuery]);

  // ===========================================================================
  // API FUNCTIONS
  // ===========================================================================

  /**
   * Fetch the current user's restaurant
   */
  const loadRestaurant = async () => {
    try {
      const response = await restaurantAPI.getMyRestaurants();
      if (response.data && response.data.length > 0) {
        setRestaurantId(response.data[0].id);
      } else {
        setError('No restaurant found');
        setLoading(false);
      }
    } catch (err) {
      console.error('Failed to load restaurant:', err);
      setError('Failed to load restaurant');
      setLoading(false);
    }
  };

  /**
   * Fetch customers with current filters
   */
  const loadCustomers = async () => {
    if (!restaurantId) return;

    try {
      setError(null);

      // Build query parameters
      const params: Record<string, any> = {
        sort_by: sortBy,
        limit: 100,
      };

      // Add search if present
      if (searchQuery.trim()) {
        params.search = searchQuery.trim();
      }

      // Add segment filter if not 'all'
      if (activeSegment !== 'all') {
        params.segment = activeSegment;
      }

      // Fetch customers and dashboard in parallel
      const [customersRes, dashboardRes] = await Promise.all([
        customerAPI.getCustomers(restaurantId, params),
        customerAPI.getDashboard(restaurantId),
      ]);

      setCustomers(customersRes.data || []);
      setDashboard(dashboardRes.data || null);
    } catch (err) {
      console.error('Failed to load customers:', err);
      setError('Failed to load customers');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  /**
   * Handle pull-to-refresh
   */
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadCustomers();
  }, [restaurantId, activeSegment, sortBy, searchQuery]);

  // ===========================================================================
  // HELPER FUNCTIONS
  // ===========================================================================

  /**
   * Get customer count for a segment from dashboard data
   */
  const getSegmentCount = (segment: SegmentFilter): number => {
    if (!dashboard) return 0;

    switch (segment) {
      case 'all':
        return dashboard.total_customers;
      case 'vip':
        return dashboard.vip_customers;
      case 'regular':
        return dashboard.regular_customers;
      case 'new':
        return dashboard.new_customers;
      case 'at_risk':
        return dashboard.at_risk_customers;
      case 'casual':
        return dashboard.casual_customers;
      default:
        return 0;
    }
  };

  // ===========================================================================
  // RENDER FUNCTIONS
  // ===========================================================================

  /**
   * Render the search bar
   */
  const renderSearchBar = () => (
    <View style={styles.searchContainer}>
      <View style={styles.searchInputContainer}>
        {/* Search Icon */}
        <Ionicons name="search" size={20} color="#9E9E9E" />

        {/* Search Input */}
        <TextInput
          style={styles.searchInput}
          placeholder="Search by phone or name..."
          placeholderTextColor="#9E9E9E"
          value={searchQuery}
          onChangeText={setSearchQuery}
          keyboardType="default"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />

        {/* Clear Button (visible when there's text) */}
        {searchQuery.length > 0 && (
          <TouchableOpacity
            onPress={() => setSearchQuery('')}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="close-circle" size={20} color="#9E9E9E" />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  /**
   * Render the segment filter tabs
   */
  const renderSegmentTabs = () => (
    <View style={styles.segmentContainer}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.segmentScrollContent}
      >
        {SEGMENTS.map((segment) => {
          const isActive = activeSegment === segment.key;
          const count = getSegmentCount(segment.key);

          return (
            <TouchableOpacity
              key={segment.key}
              style={[
                styles.segmentTab,
                isActive && styles.segmentTabActive,
              ]}
              onPress={() => setActiveSegment(segment.key)}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.segmentTabText,
                  isActive && styles.segmentTabTextActive,
                ]}
              >
                {segment.label} ({count})
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );

  /**
   * Render the sort dropdown
   */
  const renderSortDropdown = () => {
    const currentSortLabel = SORT_OPTIONS.find((o) => o.key === sortBy)?.label;

    return (
      <View style={styles.sortContainer}>
        {/* Sort Button */}
        <TouchableOpacity
          style={styles.sortButton}
          onPress={() => setShowSortDropdown(!showSortDropdown)}
          activeOpacity={0.7}
        >
          <Text style={styles.sortLabel}>Sort: </Text>
          <Text style={styles.sortValue}>{currentSortLabel}</Text>
          <Ionicons
            name={showSortDropdown ? 'chevron-up' : 'chevron-down'}
            size={16}
            color="#757575"
          />
        </TouchableOpacity>

        {/* Dropdown Menu (visible when open) */}
        {showSortDropdown && (
          <View style={styles.sortDropdown}>
            {SORT_OPTIONS.map((option) => {
              const isSelected = sortBy === option.key;

              return (
                <TouchableOpacity
                  key={option.key}
                  style={[
                    styles.sortOption,
                    isSelected && styles.sortOptionActive,
                  ]}
                  onPress={() => {
                    setSortBy(option.key);
                    setShowSortDropdown(false);
                  }}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.sortOptionText,
                      isSelected && styles.sortOptionTextActive,
                    ]}
                  >
                    {option.label}
                  </Text>
                  {isSelected && (
                    <Ionicons name="checkmark" size={16} color="#1976D2" />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </View>
    );
  };

  /**
   * Render empty state when no customers found
   */
  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <Ionicons name="people-outline" size={64} color="#BDBDBD" />
      <Text style={styles.emptyTitle}>No Customers Found</Text>
      <Text style={styles.emptySubtitle}>
        {searchQuery
          ? `No results for "${searchQuery}"`
          : activeSegment !== 'all'
          ? `No ${activeSegment.replace('_', ' ')} customers yet`
          : 'Customers will appear here when orders are placed'}
      </Text>
    </View>
  );

  /**
   * Render a single customer card item
   */
  const renderCustomerItem = ({ item }: { item: Customer }) => (
    <CustomerCard
      customer={item}
      onPress={() => onCustomerSelect(item.id)}
    />
  );

  // ===========================================================================
  // LOADING STATE
  // ===========================================================================

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1976D2" />
        <Text style={styles.loadingText}>Loading customers...</Text>
      </View>
    );
  }

  // ===========================================================================
  // ERROR STATE
  // ===========================================================================

  if (error) {
    return (
      <View style={styles.errorContainer}>
        <Ionicons name="alert-circle-outline" size={64} color="#F44336" />
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => {
            setLoading(true);
            setError(null);
            loadRestaurant();
          }}
          activeOpacity={0.7}
        >
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ===========================================================================
  // MAIN RENDER
  // ===========================================================================

  return (
    <View style={styles.container}>
      {/* Search Bar */}
      {renderSearchBar()}

      {/* Segment Filter Tabs */}
      {renderSegmentTabs()}

      {/* Sort Dropdown */}
      {renderSortDropdown()}

      {/* Customer List */}
      <FlatList
        data={customers}
        keyExtractor={(item) => item.id}
        renderItem={renderCustomerItem}
        contentContainerStyle={[
          styles.listContent,
          customers.length === 0 && styles.listContentEmpty,
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#1976D2']}
            tintColor="#1976D2"
          />
        }
        ListEmptyComponent={renderEmptyState}
        showsVerticalScrollIndicator={false}
        // Performance optimizations
        removeClippedSubviews={true}
        maxToRenderPerBatch={10}
        windowSize={10}
        initialNumToRender={10}
        // Close dropdown when scrolling
        onScrollBeginDrag={() => setShowSortDropdown(false)}
      />
    </View>
  );
};

// =============================================================================
// STYLES
// =============================================================================

const styles = StyleSheet.create({
  /**
   * Main container
   */
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },

  // ===========================================================================
  // LOADING STATE STYLES
  // ===========================================================================

  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
  },

  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#757575',
  },

  // ===========================================================================
  // ERROR STATE STYLES
  // ===========================================================================

  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    padding: 24,
  },

  errorText: {
    fontSize: 16,
    color: '#F44336',
    marginTop: 12,
    textAlign: 'center',
  },

  retryButton: {
    marginTop: 16,
    backgroundColor: '#1976D2',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },

  retryButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },

  // ===========================================================================
  // SEARCH BAR STYLES
  // ===========================================================================

  searchContainer: {
    padding: 16,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },

  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 44,
  },

  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 16,
    color: '#212121',
  },

  // ===========================================================================
  // SEGMENT TABS STYLES
  // ===========================================================================

  segmentContainer: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },

  segmentScrollContent: {
    paddingHorizontal: 12,
    paddingVertical: 12,
  },

  segmentTab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F5F5F5',
    marginHorizontal: 4,
  },

  segmentTabActive: {
    backgroundColor: '#1976D2',
  },

  segmentTabText: {
    fontSize: 14,
    color: '#757575',
    fontWeight: '500',
  },

  segmentTabTextActive: {
    color: '#FFFFFF',
  },

  // ===========================================================================
  // SORT DROPDOWN STYLES
  // ===========================================================================

  sortContainer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
    zIndex: 100, // Ensure dropdown appears above list
  },

  sortButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  sortLabel: {
    fontSize: 14,
    color: '#757575',
  },

  sortValue: {
    fontSize: 14,
    color: '#212121',
    fontWeight: '500',
    marginRight: 4,
  },

  sortDropdown: {
    position: 'absolute',
    top: 44,
    left: 16,
    right: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 4,
    zIndex: 101,
  },

  sortOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },

  sortOptionActive: {
    backgroundColor: '#E3F2FD',
  },

  sortOptionText: {
    fontSize: 14,
    color: '#212121',
  },

  sortOptionTextActive: {
    color: '#1976D2',
    fontWeight: '600',
  },

  // ===========================================================================
  // LIST STYLES
  // ===========================================================================

  listContent: {
    paddingVertical: 8,
    paddingBottom: 24,
  },

  listContentEmpty: {
    flex: 1,
  },

  // ===========================================================================
  // EMPTY STATE STYLES
  // ===========================================================================

  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 64,
    paddingHorizontal: 32,
  },

  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#212121',
    marginTop: 16,
  },

  emptySubtitle: {
    fontSize: 14,
    color: '#757575',
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 20,
  },
});

// =============================================================================
// DEFAULT EXPORT
// =============================================================================

export default AdminCustomersContent;