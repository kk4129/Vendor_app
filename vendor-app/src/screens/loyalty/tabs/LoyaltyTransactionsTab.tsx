/**
 * =============================================================================
 * LoyaltyTransactionsTab.tsx - Transactions Tab Content
 * =============================================================================
 * 
 * Location: src/screens/loyalty/tabs/LoyaltyTransactionsTab.tsx
 * 
 * Features:
 * - Transaction history list grouped by date
 * - Filter by transaction type (Earned, Redeemed, Added, Deducted, Expired)
 * - Color-coded transaction cards
 * - Infinite scroll pagination
 * - Pull to refresh
 * 
 * =============================================================================
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// Services & Types - adjust path based on your structure
import { loyaltyAPI } from '../../../services/loyaltyService';
import type { LoyaltyTransaction, TransactionType } from '../../../types/loyalty';

// =============================================================================
// DESIGN TOKENS
// =============================================================================

const COLORS = {
  blue: '#2563eb',
  blueLight: '#eff6ff',
  green: '#22c55e',
  greenLight: '#dcfce7',
  yellow: '#eab308',
  yellowLight: '#fef9c3',
  orange: '#f97316',
  orangeLight: '#ffedd5',
  red: '#ef4444',
  redLight: '#fee2e2',
  purple: '#8b5cf6',
  purpleLight: '#f3e8ff',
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

interface LoyaltyTransactionsTabProps {
  restaurantId: string;
}

type TypeFilter = TransactionType | 'all';

interface GroupedTransactions {
  date: string;
  data: LoyaltyTransaction[];
}

// =============================================================================
// CONSTANTS
// =============================================================================

const TYPE_FILTERS: { value: TypeFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'earn', label: 'Earned' },
  { value: 'redeem', label: 'Redeemed' },
  { value: 'adjust', label: 'Adjusted' },
  { value: 'expire', label: 'Expired' },
  { value: 'bonus', label: 'Bonus' },
];

const PAGE_SIZE = 20;

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

const formatDate = (dateString: string): string => {
  if (!dateString) return 'Unknown';
  const date = new Date(dateString);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  
  // Check if today
  if (date.toDateString() === today.toDateString()) {
    return 'Today';
  }
  
  // Check if yesterday
  if (date.toDateString() === yesterday.toDateString()) {
    return 'Yesterday';
  }
  
  // Otherwise format as date
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const formatTime = (dateString: string): string => {
  if (!dateString) return '';
  const date = new Date(dateString);
  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });
};

const getTransactionConfig = (type: TransactionType | string) => {
  switch (type) {
    case 'earn':
      return {
        icon: 'arrow-up',
        color: COLORS.green,
        bg: COLORS.greenLight,
        label: 'Earned',
      };
    case 'redeem':
      return {
        icon: 'gift',
        color: COLORS.purple,
        bg: COLORS.purpleLight,
        label: 'Redeemed',
      };
    case 'manual_add':
    case 'adjust': // Handle both naming conventions
      return {
        icon: 'add-circle',
        color: COLORS.blue,
        bg: COLORS.blueLight,
        label: 'Added',
      };
    case 'manual_deduct':
      return {
        icon: 'remove-circle',
        color: COLORS.red,
        bg: COLORS.redLight,
        label: 'Deducted',
      };
    case 'expire':
      return {
        icon: 'time',
        color: COLORS.orange,
        bg: COLORS.orangeLight,
        label: 'Expired',
      };
    case 'signup_bonus':
    case 'bonus':
      return {
        icon: 'star',
        color: COLORS.yellow,
        bg: COLORS.yellowLight,
        label: 'Bonus',
      };
    case 'refund':
      return {
        icon: 'refresh',
        color: COLORS.orange,
        bg: COLORS.orangeLight,
        label: 'Refund',
      };
    default:
      return {
        icon: 'ellipse',
        color: COLORS.gray500,
        bg: COLORS.gray100,
        label: 'Other',
      };
  }
};

// =============================================================================
// SUB-COMPONENTS
// =============================================================================

// Transaction Card Component
const TransactionCard: React.FC<{ transaction: LoyaltyTransaction }> = ({ transaction }) => {
  const config = getTransactionConfig(transaction.transaction_type);
  const points = transaction.points || 0;
  const isPositive = points > 0;
  
  return (
    <View style={cardStyles.container}>
      {/* Icon */}
      <View style={[cardStyles.iconContainer, { backgroundColor: config.bg }]}>
        <Ionicons name={config.icon as any} size={20} color={config.color} />
      </View>
      
      {/* Content */}
      <View style={cardStyles.content}>
        {/* Header Row */}
        <View style={cardStyles.header}>
          <Text style={cardStyles.customerName} numberOfLines={1}>
            {transaction.customer_name || 'Customer'}
          </Text>
          <Text style={[
            cardStyles.points,
            { color: isPositive ? COLORS.green : COLORS.red }
          ]}>
            {isPositive ? '+' : ''}{points} pts
          </Text>
        </View>
        
        {/* Description */}
        <Text style={cardStyles.description} numberOfLines={2}>
          {transaction.description || 'Transaction'}
        </Text>
        
        {/* Footer Row */}
        <View style={cardStyles.footer}>
          {/* Type Badge */}
          <View style={[cardStyles.typeBadge, { backgroundColor: config.bg }]}>
            <Text style={[cardStyles.typeBadgeText, { color: config.color }]}>
              {config.label}
            </Text>
          </View>
          
          {/* Date & Time */}
          <Text style={cardStyles.dateTime}>
            {formatTime(transaction.created_at)}
          </Text>
        </View>
        
        {/* Balance After (if available) */}
        {transaction.balance_after !== undefined && transaction.balance_after !== null && (
          <Text style={cardStyles.balance}>
            Balance after: {transaction.balance_after} pts
          </Text>
        )}
      </View>
    </View>
  );
};

const cardStyles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.gray100,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  content: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  customerName: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.gray900,
    flex: 1,
    marginRight: 8,
  },
  points: {
    fontSize: 15,
    fontWeight: '700',
  },
  description: {
    fontSize: 13,
    color: COLORS.gray600,
    marginBottom: 8,
    lineHeight: 18,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  typeBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  dateTime: {
    fontSize: 11,
    color: COLORS.gray400,
  },
  balance: {
    fontSize: 11,
    color: COLORS.gray400,
    marginTop: 6,
    fontStyle: 'italic',
  },
});

// Section Header (Date)
const SectionHeader: React.FC<{ date: string }> = ({ date }) => (
  <View style={styles.sectionHeader}>
    <Text style={styles.sectionHeaderText}>{date}</Text>
  </View>
);

// =============================================================================
// MAIN COMPONENT
// =============================================================================

const LoyaltyTransactionsTab: React.FC<LoyaltyTransactionsTabProps> = ({
  restaurantId,
}) => {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  
  // Data state
  const [transactions, setTransactions] = useState<LoyaltyTransaction[]>([]);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [totalCount, setTotalCount] = useState(0);
  
  // UI state
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  // Load transactions
  const loadTransactions = useCallback(async (refresh = false) => {
    if (refresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    
    try {
      const params: Record<string, any> = {
        limit: PAGE_SIZE,
        offset: 0,
      };
      
      if (typeFilter !== 'all') {
        params.type = typeFilter;
      }
      
      const response = await loyaltyAPI.getTransactions(restaurantId, params);
      const data = response.data || response;
      
      // Handle different response formats
      const txList = data.transactions || data || [];
      
      setTransactions(txList);
      setTotalCount(data.total || txList.length);
      setHasMore(txList.length >= PAGE_SIZE);
    } catch (error) {
      console.error('Failed to load transactions:', error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [restaurantId, typeFilter]);

  // Load more (pagination)
  const loadMore = useCallback(async () => {
    if (isLoadingMore || !hasMore) return;
    
    setIsLoadingMore(true);
    
    try {
      const params: Record<string, any> = {
        limit: PAGE_SIZE,
        offset: transactions.length,
      };
      
      if (typeFilter !== 'all') {
        params.type = typeFilter;
      }
      
      const response = await loyaltyAPI.getTransactions(restaurantId, params);
      const data = response.data || response;
      const newTxs = data.transactions || data || [];
      
      setTransactions(prev => [...prev, ...newTxs]);
      setHasMore(newTxs.length >= PAGE_SIZE);
    } catch (error) {
      console.error('Failed to load more:', error);
    } finally {
      setIsLoadingMore(false);
    }
  }, [restaurantId, typeFilter, transactions.length, isLoadingMore, hasMore]);

  // Initial load and reload on filter change
  useEffect(() => {
    loadTransactions();
  }, [typeFilter]);

  // Group transactions by date
  const groupedTransactions = transactions.reduce<GroupedTransactions[]>(
    (acc, tx) => {
      const dateStr = formatDate(tx.created_at);
      const existing = acc.find(g => g.date === dateStr);
      
      if (existing) {
        existing.data.push(tx);
      } else {
        acc.push({ date: dateStr, data: [tx] });
      }
      
      return acc;
    },
    []
  );

  // Render header with filters
  const renderHeader = () => (
    <View style={styles.headerSection}>
      <Text style={styles.headerTitle}>
        {totalCount} Transaction{totalCount !== 1 ? 's' : ''}
      </Text>
      
      <View style={styles.filterScroll}>
        {TYPE_FILTERS.map((filter) => (
          <TouchableOpacity
            key={filter.value}
            style={[
              styles.filterChip,
              typeFilter === filter.value && styles.filterChipActive,
            ]}
            onPress={() => setTypeFilter(filter.value)}
            activeOpacity={0.7}
          >
            <Text style={[
              styles.filterChipText,
              typeFilter === filter.value && styles.filterChipTextActive,
            ]}>
              {filter.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  // Render grouped item (date section with transactions)
  const renderItem = ({ item }: { item: GroupedTransactions }) => (
    <View style={[
      styles.sectionContainer,
      isDesktop && styles.sectionContainerDesktop,
    ]}>
      <SectionHeader date={item.date} />
      {item.data.map((tx, index) => (
        <TransactionCard key={tx.id || `tx-${index}`} transaction={tx} />
      ))}
    </View>
  );

  // Render empty state
  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <Ionicons name="receipt-outline" size={64} color={COLORS.gray300} />
      <Text style={styles.emptyTitle}>
        {typeFilter !== 'all' ? 'No transactions found' : 'No transactions yet'}
      </Text>
      <Text style={styles.emptySubtitle}>
        {typeFilter !== 'all'
          ? 'Try changing the filter'
          : 'Transactions will appear when customers earn or redeem points'}
      </Text>
      {typeFilter !== 'all' && (
        <TouchableOpacity
          style={styles.clearFilterButton}
          onPress={() => setTypeFilter('all')}
          activeOpacity={0.7}
        >
          <Text style={styles.clearFilterButtonText}>Clear Filter</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  // Render footer (loading more indicator)
  const renderFooter = () => {
    if (!isLoadingMore) return <View style={{ height: 24 }} />;
    return (
      <View style={styles.loadingMore}>
        <ActivityIndicator size="small" color={COLORS.blue} />
        <Text style={styles.loadingMoreText}>Loading more...</Text>
      </View>
    );
  };

  // Loading state
  if (isLoading && transactions.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={COLORS.blue} />
        <Text style={styles.loadingText}>Loading transactions...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={groupedTransactions}
        keyExtractor={(item) => item.date}
        renderItem={renderItem}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmpty}
        ListFooterComponent={renderFooter}
        contentContainerStyle={[
          styles.listContent,
          groupedTransactions.length === 0 && styles.listContentEmpty,
        ]}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => loadTransactions(true)}
            colors={[COLORS.blue]}
            tintColor={COLORS.blue}
          />
        }
        onEndReached={loadMore}
        onEndReachedThreshold={0.3}
        showsVerticalScrollIndicator={false}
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
  
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: COLORS.gray500,
  },
  
  // Header Section
  headerSection: {
    backgroundColor: COLORS.white,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gray100,
  },
  
  headerTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.gray900,
    marginBottom: 12,
  },
  
  filterScroll: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: COLORS.gray100,
  },
  
  filterChipActive: {
    backgroundColor: COLORS.blue,
  },
  
  filterChipText: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.gray600,
  },
  
  filterChipTextActive: {
    color: COLORS.white,
  },
  
  // List
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  
  listContentEmpty: {
    flex: 1,
  },
  
  // Section (Date Group)
  sectionContainer: {
    marginTop: 8,
  },
  
  sectionContainerDesktop: {
    maxWidth: 800,
    alignSelf: 'center',
    width: '100%',
  },
  
  sectionHeader: {
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  
  sectionHeaderText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.gray500,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  
  // Loading More
  loadingMore: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  
  loadingMoreText: {
    fontSize: 13,
    color: COLORS.gray500,
  },
  
  // Empty State
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 24,
  },
  
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.gray500,
    marginTop: 16,
    textAlign: 'center',
  },
  
  emptySubtitle: {
    fontSize: 14,
    color: COLORS.gray400,
    textAlign: 'center',
    marginTop: 8,
    maxWidth: 280,
    lineHeight: 20,
  },
  
  clearFilterButton: {
    marginTop: 20,
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: COLORS.gray100,
    borderRadius: 8,
  },
  
  clearFilterButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.gray700,
  },
});

export default LoyaltyTransactionsTab;