/**
 * =============================================================================
 * FILE 8: screens/loyalty/LoyaltyCustomersScreen.tsx
 * =============================================================================
 * 
 * WHAT IS THIS SCREEN?
 * --------------------
 * Customer list screen for the Loyalty Program.
 * Shows all customers with loyalty points, with search, filter, and sort.
 * 
 * FEATURES:
 * ---------
 * - Search by name or phone
 * - Filter by status (Active, Inactive, At Risk)
 * - Sort by points, spent, orders, last order
 * - Pull to refresh
 * - Infinite scroll pagination
 * - Adjust points modal
 * - Navigate to customer detail
 * 
 * DATA SOURCES:
 * -------------
 * - GET /loyalty/{restaurant_id}/customers → Customer list with filters
 * 
 * =============================================================================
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
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// Components
import LoyaltyCustomerCard from '../../components/loyalty/LoyaltyCustomerCard';
import AdjustPointsModal from '../../components/loyalty/AdjustPointsModal';

// Services & Types
import { loyaltyAPI } from '../../services/loyaltyService';
import {
  LoyaltyCustomer,
  CustomerStatus,
  CustomerFilters,
  CreateAdjustmentRequest,
  CUSTOMER_STATUS_CONFIG,
} from '../../types/loyalty';

// =============================================================================
// TYPES
// =============================================================================

interface LoyaltyCustomersScreenProps {
  /** Restaurant ID */
  restaurantId: string;
  
  /** Navigation prop */
  navigation?: any;
  
  /** Callback to navigate */
  onNavigate?: (screen: string, params?: any) => void;
  
  /** Callback to go back */
  onBack?: () => void;
  
  /** Initial sort parameter (from dashboard link) */
  initialSort?: string;
}

type SortOption = 'points' | 'spent' | 'orders' | 'last_order';

// =============================================================================
// CONSTANTS
// =============================================================================

const STATUS_FILTERS: { value: CustomerStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'at_risk', label: 'At Risk' },
];

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: 'points', label: 'Points' },
  { value: 'spent', label: 'Total Spent' },
  { value: 'orders', label: 'Orders' },
  { value: 'last_order', label: 'Last Order' },
];

const PAGE_SIZE = 20;

// =============================================================================
// MAIN COMPONENT
// =============================================================================

const LoyaltyCustomersScreen: React.FC<LoyaltyCustomersScreenProps> = ({
  restaurantId,
  navigation,
  onNavigate,
  onBack,
  initialSort,
}) => {
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;
  
  // Data state
  const [customers, setCustomers] = useState<LoyaltyCustomer[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  
  // Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<CustomerStatus | 'all'>('all');
  const [sortBy, setSortBy] = useState<SortOption>(
    (initialSort as SortOption) || 'points'
  );
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  
  // UI state
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [showSortOptions, setShowSortOptions] = useState(false);
  
  // Modal state
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<LoyaltyCustomer | null>(null);

  // Build filters object
  const buildFilters = useCallback((offset = 0): CustomerFilters => {
    const filters: CustomerFilters = {
      sort_by: sortBy,
      sort_order: sortOrder,
      limit: PAGE_SIZE,
      offset,
    };
    
    if (searchQuery.trim()) {
      filters.search = searchQuery.trim();
    }
    
    if (statusFilter !== 'all') {
      filters.status = statusFilter;
    }
    
    return filters;
  }, [searchQuery, statusFilter, sortBy, sortOrder]);

  // Load customers
  const loadCustomers = useCallback(async (refresh = false) => {
    if (refresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    
    try {
      const filters = buildFilters(0);
      const response = await loyaltyAPI.getCustomers(restaurantId, filters);
      
      const data = response.data;
      setCustomers(data.customers || data || []);
      setTotalCount(data.total || (data.customers || data || []).length);
      setHasMore((data.customers || data || []).length >= PAGE_SIZE);
    } catch (error) {
      console.error('Failed to load customers:', error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [restaurantId, buildFilters]);

  // Load more (pagination)
  const loadMore = useCallback(async () => {
    if (isLoadingMore || !hasMore) return;
    
    setIsLoadingMore(true);
    
    try {
      const filters = buildFilters(customers.length);
      const response = await loyaltyAPI.getCustomers(restaurantId, filters);
      
      const data = response.data;
      const newCustomers = data.customers || data || [];
      
      setCustomers(prev => [...prev, ...newCustomers]);
      setHasMore(newCustomers.length >= PAGE_SIZE);
    } catch (error) {
      console.error('Failed to load more customers:', error);
    } finally {
      setIsLoadingMore(false);
    }
  }, [restaurantId, buildFilters, customers.length, isLoadingMore, hasMore]);

  // Initial load
  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  // Reload on filter change (with debounce for search)
  useEffect(() => {
    const timer = setTimeout(() => {
      loadCustomers();
    }, searchQuery ? 300 : 0);
    
    return () => clearTimeout(timer);
  }, [statusFilter, sortBy, sortOrder, searchQuery]);

  // Navigation handler
  const navigateTo = (screen: string, params?: any) => {
    if (onNavigate) {
      onNavigate(screen, params);
    } else if (navigation) {
      navigation.navigate(screen, params);
    }
  };

  // Handle customer press
  const handleCustomerPress = (customer: LoyaltyCustomer) => {
    navigateTo('CustomerDetail', { customerId: customer.id });
  };

  // Handle adjust points
  const handleAdjustPress = (customer?: LoyaltyCustomer) => {
    setSelectedCustomer(customer || null);
    setShowAdjustModal(true);
  };

  // Handle adjustment submission
  const handleAdjustmentSubmit = async (data: CreateAdjustmentRequest) => {
    await loyaltyAPI.createAdjustment(restaurantId, data);
    loadCustomers(true);
  };

  // Toggle sort order
  const toggleSortOrder = () => {
    setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
  };

  // Render header
  const renderHeader = () => (
    <View style={styles.header}>
      <View style={styles.headerLeft}>
        {onBack && (
          <TouchableOpacity onPress={onBack} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#111827" />
          </TouchableOpacity>
        )}
        <View>
          <Text style={styles.headerTitle}>Loyalty Customers</Text>
          <Text style={styles.headerSubtitle}>{totalCount} members</Text>
        </View>
      </View>
      
      <TouchableOpacity 
        style={styles.adjustButton}
        onPress={() => handleAdjustPress()}
      >
        <Ionicons name="add-circle-outline" size={20} color="#ffffff" />
        <Text style={styles.adjustButtonText}>Adjust Points</Text>
      </TouchableOpacity>
    </View>
  );

  // Render search bar
  const renderSearchBar = () => (
    <View style={styles.searchContainer}>
      <View style={styles.searchInputContainer}>
        <Ionicons name="search-outline" size={20} color="#9ca3af" />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by name or phone..."
          placeholderTextColor="#9ca3af"
          value={searchQuery}
          onChangeText={setSearchQuery}
          returnKeyType="search"
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={20} color="#9ca3af" />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  // Render status filters
  const renderStatusFilters = () => (
    <View style={styles.filterContainer}>
      <View style={styles.statusFilters}>
        {STATUS_FILTERS.map((filter) => (
          <TouchableOpacity
            key={filter.value}
            style={[
              styles.filterChip,
              statusFilter === filter.value && styles.filterChipActive,
            ]}
            onPress={() => setStatusFilter(filter.value)}
          >
            <Text style={[
              styles.filterChipText,
              statusFilter === filter.value && styles.filterChipTextActive,
            ]}>
              {filter.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  // Render sort options
  const renderSortOptions = () => (
    <View style={styles.sortContainer}>
      <Text style={styles.sortLabel}>Sort by:</Text>
      
      <TouchableOpacity 
        style={styles.sortSelector}
        onPress={() => setShowSortOptions(!showSortOptions)}
      >
        <Text style={styles.sortSelectorText}>
          {SORT_OPTIONS.find(o => o.value === sortBy)?.label}
        </Text>
        <Ionicons 
          name={showSortOptions ? 'chevron-up' : 'chevron-down'} 
          size={18} 
          color="#6b7280" 
        />
      </TouchableOpacity>
      
      <TouchableOpacity style={styles.sortOrderButton} onPress={toggleSortOrder}>
        <Ionicons 
          name={sortOrder === 'desc' ? 'arrow-down' : 'arrow-up'} 
          size={18} 
          color="#6b7280" 
        />
      </TouchableOpacity>
      
      {/* Sort Options Dropdown */}
      {showSortOptions && (
        <View style={styles.sortDropdown}>
          {SORT_OPTIONS.map((option) => (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.sortOption,
                sortBy === option.value && styles.sortOptionActive,
              ]}
              onPress={() => {
                setSortBy(option.value);
                setShowSortOptions(false);
              }}
            >
              <Text style={[
                styles.sortOptionText,
                sortBy === option.value && styles.sortOptionTextActive,
              ]}>
                {option.label}
              </Text>
              {sortBy === option.value && (
                <Ionicons name="checkmark" size={18} color="#1a73e8" />
              )}
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );

  // Render empty state
  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <Ionicons name="people-outline" size={64} color="#d1d5db" />
      <Text style={styles.emptyTitle}>
        {searchQuery || statusFilter !== 'all' 
          ? 'No customers found' 
          : 'No loyalty members yet'
        }
      </Text>
      <Text style={styles.emptySubtitle}>
        {searchQuery || statusFilter !== 'all'
          ? 'Try adjusting your search or filters'
          : 'Customers will appear here when they start earning points'
        }
      </Text>
    </View>
  );

  // Render customer item
  const renderCustomerItem = ({ item }: { item: LoyaltyCustomer }) => (
    <LoyaltyCustomerCard
      customer={item}
      onPress={() => handleCustomerPress(item)}
      style={styles.customerCard}
    />
  );

  // Render footer (loading more indicator)
  const renderFooter = () => {
    if (!isLoadingMore) return null;
    
    return (
      <View style={styles.loadingMore}>
        <ActivityIndicator size="small" color="#1a73e8" />
        <Text style={styles.loadingMoreText}>Loading more...</Text>
      </View>
    );
  };

  // Loading state
  if (isLoading && customers.length === 0) {
    return (
      <View style={styles.container}>
        {renderHeader()}
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#1a73e8" />
          <Text style={styles.loadingText}>Loading customers...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {renderHeader()}
      {renderSearchBar()}
      {renderStatusFilters()}
      {renderSortOptions()}
      
      <FlatList
        data={customers}
        keyExtractor={(item) => item.id}
        renderItem={renderCustomerItem}
        contentContainerStyle={[
          styles.listContent,
          customers.length === 0 && styles.listContentEmpty,
        ]}
        ListEmptyComponent={renderEmptyState}
        ListFooterComponent={renderFooter}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => loadCustomers(true)}
          />
        }
        onEndReached={loadMore}
        onEndReachedThreshold={0.3}
        showsVerticalScrollIndicator={false}
        numColumns={isTablet ? 2 : 1}
        key={isTablet ? 'tablet' : 'mobile'}
        columnWrapperStyle={isTablet ? styles.columnWrapper : undefined}
      />
      
      {/* Adjust Points Modal */}
      <AdjustPointsModal
        visible={showAdjustModal}
        onClose={() => {
          setShowAdjustModal(false);
          setSelectedCustomer(null);
        }}
        onSubmit={handleAdjustmentSubmit}
        customer={selectedCustomer || undefined}
        customers={selectedCustomer ? undefined : customers}
        restaurantId={restaurantId}
      />
    </View>
  );
};

// =============================================================================
// STYLES
// =============================================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  
  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  
  backButton: {
    marginRight: 12,
    padding: 4,
  },
  
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
  },
  
  headerSubtitle: {
    fontSize: 13,
    color: '#6b7280',
    marginTop: 2,
  },
  
  adjustButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a73e8',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
  },
  
  adjustButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#ffffff',
  },
  
  // Search
  searchContainer: {
    padding: 16,
    paddingBottom: 8,
    backgroundColor: '#ffffff',
  },
  
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    borderRadius: 10,
    paddingHorizontal: 12,
  },
  
  searchInput: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    fontSize: 15,
    color: '#111827',
  },
  
  // Filters
  filterContainer: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: '#ffffff',
  },
  
  statusFilters: {
    flexDirection: 'row',
    gap: 8,
  },
  
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#f3f4f6',
  },
  
  filterChipActive: {
    backgroundColor: '#1a73e8',
  },
  
  filterChipText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#6b7280',
  },
  
  filterChipTextActive: {
    color: '#ffffff',
  },
  
  // Sort
  sortContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
    position: 'relative',
    zIndex: 10,
  },
  
  sortLabel: {
    fontSize: 13,
    color: '#6b7280',
    marginRight: 8,
  },
  
  sortSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    gap: 4,
  },
  
  sortSelectorText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#374151',
  },
  
  sortOrderButton: {
    marginLeft: 8,
    padding: 8,
    backgroundColor: '#f3f4f6',
    borderRadius: 6,
  },
  
  sortDropdown: {
    position: 'absolute',
    top: '100%',
    left: 70,
    backgroundColor: '#ffffff',
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
    minWidth: 150,
    zIndex: 100,
  },
  
  sortOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  
  sortOptionActive: {
    backgroundColor: '#eff6ff',
  },
  
  sortOptionText: {
    fontSize: 14,
    color: '#374151',
  },
  
  sortOptionTextActive: {
    color: '#1a73e8',
    fontWeight: '600',
  },
  
  // List
  listContent: {
    padding: 16,
  },
  
  listContentEmpty: {
    flex: 1,
  },
  
  customerCard: {
    marginBottom: 12,
  },
  
  columnWrapper: {
    gap: 12,
  },
  
  // Loading
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#6b7280',
  },
  
  loadingMore: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  
  loadingMoreText: {
    fontSize: 13,
    color: '#6b7280',
  },
  
  // Empty State
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6b7280',
    marginTop: 16,
  },
  
  emptySubtitle: {
    fontSize: 14,
    color: '#9ca3af',
    textAlign: 'center',
    marginTop: 8,
    maxWidth: 280,
  },
});

// =============================================================================
// EXPORT
// =============================================================================

export default LoyaltyCustomersScreen;

export { LoyaltyCustomersScreen };
export type { LoyaltyCustomersScreenProps };