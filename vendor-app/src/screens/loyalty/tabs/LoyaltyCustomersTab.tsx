/**
 * =============================================================================
 * LoyaltyCustomersTab.tsx - Customers Tab with Auto-Refresh Support
 * =============================================================================
 * 
 * Location: src/screens/loyalty/tabs/LoyaltyCustomersTab.tsx
 * 
 * Updates:
 * - Added onRefreshNeeded callback for parent to trigger global refresh
 * - Added refreshKey prop to force re-fetch when parent triggers refresh
 * - Exposed refreshCustomers function via callback
 * - Fixed keyExtractor to handle both 'id' and 'customer_id' fields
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

// Components - adjust path based on your structure
import LoyaltyCustomerCard from '../../../components/loyalty/LoyaltyCustomerCard';
import LoyaltyCustomerDetailModal from '../../../components/loyalty/LoyaltyCustomerDetailModal';

// Services & Types - adjust path based on your structure
import { loyaltyAPI } from '../../../services/loyaltyService';
import type { LoyaltyCustomer, CustomerStatus } from '../../../types/loyalty';

// =============================================================================
// DESIGN TOKENS
// =============================================================================

const COLORS = {
  blue: '#2563eb',
  blueLight: '#eff6ff',
  white: '#ffffff',
  gray50: '#f9fafb',
  gray100: '#f3f4f6',
  gray200: '#e5e7eb',
  gray300: '#d1d5db',
  gray400: '#9ca3af',
  gray500: '#6b7280',
  gray600: '#4b5563',
  gray700: '#374151',
  gray900: '#111827',
};

// =============================================================================
// TYPES
// =============================================================================

export interface LoyaltyCustomersTabProps {
  restaurantId: string;
  
  /** Called when user wants to adjust points for a customer */
  onOpenAdjust: (customer: LoyaltyCustomer, type?: 'add' | 'deduct') => void;
  
  /** 
   * Called when data changes and parent should refresh other tabs
   * Parent can use this to refresh dashboard KPIs
   */
  onRefreshNeeded?: () => void;
  
  /**
   * Change this value to force a refresh of the customer list
   * Useful when parent knows data has changed (e.g., after adjustment)
   */
  refreshKey?: number;
}

type StatusFilter = CustomerStatus | 'all';

// Backend expects: loyalty_points, total_spent, last_order_date, name
type SortOption = 'loyalty_points' | 'total_spent' | 'last_order_date' | 'name';

// =============================================================================
// CONSTANTS
// =============================================================================

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'at_risk', label: 'At Risk' },
];

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: 'loyalty_points', label: 'Points' },
  { value: 'total_spent', label: 'Spent' },
  { value: 'last_order_date', label: 'Recent' },
  { value: 'name', label: 'Name' },
];

const PAGE_SIZE = 20;

// =============================================================================
// HELPER - Get customer ID safely
// =============================================================================

const getCustomerId = (customer: LoyaltyCustomer): string => {
  // Handle both 'id' and 'customer_id' field names
  return (customer as any).id || (customer as any).customer_id || '';
};

// =============================================================================
// MAIN COMPONENT
// =============================================================================

const LoyaltyCustomersTab: React.FC<LoyaltyCustomersTabProps> = ({
  restaurantId,
  onOpenAdjust,
  onRefreshNeeded,
  refreshKey = 0,
}) => {
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;
  
  // Data state
  const [customers, setCustomers] = useState<LoyaltyCustomer[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  
  // Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('loyalty_points');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  
  // UI state
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [showSortDropdown, setShowSortDropdown] = useState(false);
  
  // Modal state
  const [selectedCustomer, setSelectedCustomer] = useState<LoyaltyCustomer | null>(null);
  const [isModalVisible, setIsModalVisible] = useState(false);

  // Build filters for API call
  const buildFilters = useCallback((offset = 0) => {
    const filters: Record<string, any> = {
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
  const loadCustomers = useCallback(async (isRefresh = false) => {
    if (!restaurantId) return;
    
    if (isRefresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    
    try {
      const filters = buildFilters(0);
      const response = await loyaltyAPI.getCustomers(restaurantId, filters);
      
      const data = response.data || response;
      const customerList = data.customers || data || [];
      
      setCustomers(Array.isArray(customerList) ? customerList : []);
      setTotalCount(data.total || customerList.length);
      setHasMore(customerList.length >= PAGE_SIZE);
      
    } catch (error) {
      console.error('Failed to load customers:', error);
      setCustomers([]);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [restaurantId, buildFilters]);

  // Load more (pagination)
  const loadMore = useCallback(async () => {
    if (!hasMore || isLoadingMore || isLoading) return;
    
    setIsLoadingMore(true);
    
    try {
      const filters = buildFilters(customers.length);
      const response = await loyaltyAPI.getCustomers(restaurantId, filters);
      
      const data = response.data || response;
      const newCustomers = data.customers || data || [];
      
      if (Array.isArray(newCustomers) && newCustomers.length > 0) {
        setCustomers(prev => [...prev, ...newCustomers]);
        setHasMore(newCustomers.length >= PAGE_SIZE);
      } else {
        setHasMore(false);
      }
      
    } catch (error) {
      console.error('Failed to load more customers:', error);
    } finally {
      setIsLoadingMore(false);
    }
  }, [restaurantId, customers.length, hasMore, isLoadingMore, isLoading, buildFilters]);

  // Initial load
  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  // Refresh when refreshKey changes (parent triggered refresh)
  useEffect(() => {
    if (refreshKey > 0) {
      loadCustomers(true);
    }
  }, [refreshKey]);

  // Refresh when filters change (with debounce for search)
  useEffect(() => {
    const timer = setTimeout(() => {
      loadCustomers();
    }, searchQuery ? 300 : 0);
    
    return () => clearTimeout(timer);
  }, [searchQuery, statusFilter, sortBy, sortOrder]);

  // Pull to refresh
  const handleRefresh = () => {
    loadCustomers(true);
    onRefreshNeeded?.();
  };

  // Handle customer card press - open detail modal
  const handleCustomerPress = (customer: LoyaltyCustomer) => {
    setSelectedCustomer(customer);
    setIsModalVisible(true);
  };
  
  // Handle modal close
  const handleModalClose = () => {
    setIsModalVisible(false);
    setSelectedCustomer(null);
  };
  
  // Handle add points from modal
  const handleAddPoints = (customer: LoyaltyCustomer) => {
    setIsModalVisible(false);
    onOpenAdjust(customer, 'add');
  };
  
  // Handle deduct points from modal
  const handleDeductPoints = (customer: LoyaltyCustomer) => {
    setIsModalVisible(false);
    onOpenAdjust(customer, 'deduct');
  };

  // Update a single customer in the list (for local state update after adjustment)
  const updateCustomerInList = useCallback((customerId: string, newPoints: number) => {
    setCustomers(prev => prev.map(c => {
      const cId = getCustomerId(c);
      if (cId === customerId) {
        return { ...c, loyalty_points: newPoints };
      }
      return c;
    }));
  }, []);

  // Render customer item
  const renderItem = ({ item, index }: { item: LoyaltyCustomer; index: number }) => {
    const isLeft = index % 2 === 0;
    
    return (
      <View style={[
        styles.customerCardWrapper,
        isTablet && styles.customerCardWrapperTablet,
        isTablet && isLeft && styles.customerCardWrapperLeft,
      ]}>
        <LoyaltyCustomerCard
          customer={item}
          onPress={() => handleCustomerPress(item)}
          onAdjustPress={() => onOpenAdjust(item)}
          showAdjustButton={true}
          style={styles.customerCard}
        />
      </View>
    );
  };

  // Render empty state
  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <Ionicons name="people-outline" size={48} color={COLORS.gray300} />
      <Text style={styles.emptyTitle}>
        {searchQuery || statusFilter !== 'all' 
          ? 'No customers found' 
          : 'No loyalty members yet'}
      </Text>
      <Text style={styles.emptySubtitle}>
        {searchQuery || statusFilter !== 'all'
          ? 'Try adjusting your search or filters'
          : 'Customers will appear when they earn points'}
      </Text>
    </View>
  );

  // Render footer (loading more indicator)
  const renderFooter = () => {
    if (!isLoadingMore) return <View style={{ height: 20 }} />;
    return (
      <View style={styles.loadingMore}>
        <ActivityIndicator size="small" color={COLORS.blue} />
        <Text style={styles.loadingMoreText}>Loading more...</Text>
      </View>
    );
  };

  // Get selected sort label
  const selectedSortLabel = SORT_OPTIONS.find(s => s.value === sortBy)?.label || 'Points';

  // Render loading state
  if (isLoading && customers.length === 0) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.blue} />
        <Text style={styles.loadingText}>Loading customers...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Search & Filters - Outside FlatList for stable focus */}
      <View style={styles.filtersContainer}>
        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color={COLORS.gray400} />
          <TextInput
            style={[styles.searchInput, { outlineStyle: 'none' } as any]}
            placeholder="Search by name or phone..."
            placeholderTextColor={COLORS.gray400}
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={() => setSearchQuery('')}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="close-circle" size={20} color={COLORS.gray400} />
            </TouchableOpacity>
          )}
        </View>
        
        {/* Filters Row */}
        <View style={styles.filtersRow}>
          {/* Status Filters */}
          <View style={styles.statusFilters}>
            {STATUS_FILTERS.map((filter) => (
              <TouchableOpacity
                key={filter.value}
                style={[
                  styles.statusButton,
                  statusFilter === filter.value && styles.statusButtonActive,
                ]}
                onPress={() => setStatusFilter(filter.value)}
              >
                <Text style={[
                  styles.statusButtonText,
                  statusFilter === filter.value && styles.statusButtonTextActive,
                ]}>
                  {filter.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          
          {/* Sort Dropdown */}
          <View style={styles.sortContainer}>
            <TouchableOpacity
              style={styles.sortButton}
              onPress={() => setShowSortDropdown(!showSortDropdown)}
            >
              <Ionicons name="swap-vertical" size={16} color={COLORS.gray600} />
              <Text style={styles.sortButtonText}>{selectedSortLabel}</Text>
              <Ionicons 
                name={showSortDropdown ? 'chevron-up' : 'chevron-down'} 
                size={16} 
                color={COLORS.gray600} 
              />
            </TouchableOpacity>
            
            {showSortDropdown && (
              <View style={styles.sortDropdown}>
                {SORT_OPTIONS.map((option) => (
                  <TouchableOpacity
                    key={option.value}
                    style={[
                      styles.sortOption,
                      sortBy === option.value && styles.sortOptionActive,
                    ]}
                    onPress={() => {
                      if (sortBy === option.value) {
                        setSortOrder(prev => prev === 'desc' ? 'asc' : 'desc');
                      } else {
                        setSortBy(option.value);
                        setSortOrder('desc');
                      }
                      setShowSortDropdown(false);
                    }}
                  >
                    <Text style={[
                      styles.sortOptionText,
                      sortBy === option.value && styles.sortOptionTextActive,
                    ]}>
                      {option.label}
                    </Text>
                    {sortBy === option.value && (
                      <Ionicons 
                        name={sortOrder === 'desc' ? 'arrow-down' : 'arrow-up'} 
                        size={14} 
                        color={COLORS.blue} 
                      />
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        </View>
        
        {/* Results Count */}
        <Text style={styles.resultsCount}>
          {totalCount} customer{totalCount !== 1 ? 's' : ''}
        </Text>
      </View>
      
      {/* Customer List */}
      <FlatList
        data={customers}
        renderItem={renderItem}
        keyExtractor={(item) => getCustomerId(item) || Math.random().toString()}
        numColumns={isTablet ? 2 : 1}
        key={isTablet ? 'tablet' : 'mobile'}
        contentContainerStyle={[
          styles.listContent,
          customers.length === 0 && styles.listContentEmpty,
        ]}
        columnWrapperStyle={isTablet ? styles.columnWrapper : undefined}
        ListEmptyComponent={renderEmpty}
        ListFooterComponent={renderFooter}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            colors={[COLORS.blue]}
            tintColor={COLORS.blue}
          />
        }
        onEndReached={loadMore}
        onEndReachedThreshold={0.3}
        showsVerticalScrollIndicator={false}
      />
      
      {/* Customer Detail Modal */}
      <LoyaltyCustomerDetailModal
        visible={isModalVisible}
        customer={selectedCustomer}
        restaurantId={restaurantId}
        onClose={handleModalClose}
        onAddPoints={handleAddPoints}
        onDeductPoints={handleDeductPoints}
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
    backgroundColor: COLORS.gray50,
  },
  
  // Loading
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.gray50,
  },
  
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: COLORS.gray500,
  },
  
  // Filters
  filtersContainer: {
    backgroundColor: COLORS.white,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gray100,
  },
  
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.gray50,
    borderRadius: 10,
    paddingHorizontal: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.gray200,
  },
  
  searchInput: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    fontSize: 15,
    color: COLORS.gray900,
  },
  
  filtersRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  
  statusFilters: {
    flexDirection: 'row',
    gap: 6,
  },
  
  statusButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: COLORS.gray100,
  },
  
  statusButtonActive: {
    backgroundColor: COLORS.blue,
  },
  
  statusButtonText: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.gray600,
  },
  
  statusButtonTextActive: {
    color: COLORS.white,
  },
  
  // Sort
  sortContainer: {
    position: 'relative',
  },
  
  sortButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.gray100,
  },
  
  sortButtonText: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.gray600,
  },
  
  sortDropdown: {
    position: 'absolute',
    top: '100%',
    right: 0,
    marginTop: 4,
    backgroundColor: COLORS.white,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.gray200,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    zIndex: 100,
    minWidth: 120,
  },
  
  sortOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gray100,
  },
  
  sortOptionActive: {
    backgroundColor: COLORS.blueLight,
  },
  
  sortOptionText: {
    fontSize: 13,
    color: COLORS.gray700,
  },
  
  sortOptionTextActive: {
    color: COLORS.blue,
    fontWeight: '600',
  },
  
  resultsCount: {
    fontSize: 13,
    color: COLORS.gray500,
  },
  
  // List
  listContent: {
    padding: 16,
  },
  
  listContentEmpty: {
    flexGrow: 1,
  },
  
  columnWrapper: {
    justifyContent: 'space-between',
  },
  
  customerCardWrapper: {
    marginBottom: 12,
  },
  
  customerCardWrapperTablet: {
    width: '48.5%',
  },
  
  customerCardWrapperLeft: {
    marginRight: '3%',
  },
  
  customerCard: {
    // Additional card styles if needed
  },
  
  // Empty
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.gray700,
    marginTop: 12,
  },
  
  emptySubtitle: {
    fontSize: 14,
    color: COLORS.gray500,
    marginTop: 4,
    textAlign: 'center',
  },
  
  // Loading more
  loadingMore: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  
  loadingMoreText: {
    fontSize: 13,
    color: COLORS.gray500,
  },
});

export default LoyaltyCustomersTab;