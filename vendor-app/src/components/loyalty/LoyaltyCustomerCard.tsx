/**
 * =============================================================================
 * FILE 4: components/loyalty/LoyaltyCustomerCard.tsx
 * =============================================================================
 * 
 * WHAT IS THIS COMPONENT?
 * -----------------------
 * A card that displays a customer's loyalty information in a list.
 * Shows: name, phone, points, value, orders, spent, status, last activity.
 * 
 * WHY IS IT SEPARATE?
 * -------------------
 * 1. REUSABILITY: Used in Customer List, Search Results, Top Customers
 * 2. TOUCHABLE: Handles tap to navigate to customer detail
 * 3. CONSISTENT: Same customer display everywhere
 * 4. FLEXIBLE: Can show/hide elements via props
 * 
 * PROPS:
 * ------
 * - customer: LoyaltyCustomer  → Customer data object
 * - onPress?: () => void       → Tap handler (navigate to detail)
 * - showRank?: number          → Show rank badge (1, 2, 3...)
 * - compact?: boolean          → Smaller version for limited space
 * 
 * USAGE:
 * ------
 * <LoyaltyCustomerCard
 *   customer={customer}
 *   onPress={() => navigation.navigate('CustomerDetail', { id: customer.id })}
 * />
 * 
 * =============================================================================
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { 
  LoyaltyCustomer, 
  CustomerStatus,
  CUSTOMER_STATUS_CONFIG 
} from '../../types/loyalty';

// =============================================================================
// TYPES
// =============================================================================

interface LoyaltyCustomerCardProps {
  /** Customer data */
  customer: LoyaltyCustomer;
  
  /** Optional tap handler */
  onPress?: () => void;
  
  /** Optional rank number (for leaderboard) */
  showRank?: number;
  
  /** Compact mode for smaller display */
  compact?: boolean;
  
  /** Custom container style */
  style?: ViewStyle;
  
  /** Hide the points value in rupees */
  hidePointsValue?: boolean;
  
  /** Hide the view arrow */
  hideArrow?: boolean;
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Format currency in Indian Rupees
 */
const formatCurrency = (amount: number): string => {
  return `₹${amount.toLocaleString('en-IN')}`;
};

/**
 * Format points with suffix
 */
const formatPoints = (points: number): string => {
  return `${points.toLocaleString()} pts`;
};

/**
 * Calculate discount value from points
 * Default: 100 points = ₹50
 */
const calculatePointsValue = (points: number): number => {
  return Math.floor((points / 100) * 50);
};

/**
 * Format relative time (e.g., "2 days ago")
 */
const formatLastOrder = (dateString: string | null): string => {
  if (!dateString) return 'No orders yet';
  
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
  if (diffDays < 365) return `${Math.floor(diffDays / 30)} months ago`;
  return `${Math.floor(diffDays / 365)} years ago`;
};

/**
 * Get rank badge style based on position
 */
const getRankStyle = (rank: number): { bg: string; text: string } => {
  switch (rank) {
    case 1:
      return { bg: '#fef3c7', text: '#d97706' }; // Gold
    case 2:
      return { bg: '#e5e7eb', text: '#4b5563' }; // Silver
    case 3:
      return { bg: '#fed7aa', text: '#c2410c' }; // Bronze
    default:
      return { bg: '#f3f4f6', text: '#6b7280' }; // Gray
  }
};

// =============================================================================
// SUB-COMPONENTS
// =============================================================================

/**
 * Status Badge (Active / Inactive / At Risk)
 */
const StatusBadge: React.FC<{ status: CustomerStatus }> = ({ status }) => {
  const config = CUSTOMER_STATUS_CONFIG[status];
  
  return (
    <View style={[styles.statusBadge, { backgroundColor: config.backgroundColor }]}>
      <Text style={[styles.statusText, { color: config.color }]}>
        {config.label}
      </Text>
    </View>
  );
};

/**
 * Rank Badge (1st, 2nd, 3rd...)
 */
const RankBadge: React.FC<{ rank: number }> = ({ rank }) => {
  const { bg, text } = getRankStyle(rank);
  
  return (
    <View style={[styles.rankBadge, { backgroundColor: bg }]}>
      <Text style={[styles.rankText, { color: text }]}>
        {rank}
      </Text>
    </View>
  );
};

// =============================================================================
// MAIN COMPONENT
// =============================================================================

const LoyaltyCustomerCard: React.FC<LoyaltyCustomerCardProps> = ({
  customer,
  onPress,
  showRank,
  compact = false,
  style,
  hidePointsValue = false,
  hideArrow = false,
}) => {
  const pointsValue = calculatePointsValue(customer.loyalty_points);
  
  // Compact version
  if (compact) {
    return (
      <TouchableOpacity
        style={[styles.cardCompact, style]}
        onPress={onPress}
        activeOpacity={onPress ? 0.7 : 1}
        disabled={!onPress}
      >
        {/* Rank Badge */}
        {showRank && <RankBadge rank={showRank} />}
        
        {/* Customer Info */}
        <View style={styles.compactInfo}>
          <Text style={styles.compactName} numberOfLines={1}>
            {customer.name || 'Unknown'}
          </Text>
          <Text style={styles.compactPhone}>{customer.phone}</Text>
        </View>
        
        {/* Points */}
        <View style={styles.compactPoints}>
          <Text style={styles.pointsValue}>{formatPoints(customer.loyalty_points)}</Text>
        </View>
      </TouchableOpacity>
    );
  }

  // Full version
  return (
    <TouchableOpacity
      style={[styles.card, style]}
      onPress={onPress}
      activeOpacity={onPress ? 0.7 : 1}
      disabled={!onPress}
    >
      {/* Row 1: Avatar, Name, Points, Status */}
      <View style={styles.row1}>
        {/* Left: Rank or Avatar */}
        <View style={styles.avatarContainer}>
          {showRank ? (
            <RankBadge rank={showRank} />
          ) : (
            <View style={styles.avatar}>
              <Ionicons name="person" size={20} color="#9ca3af" />
            </View>
          )}
        </View>
        
        {/* Middle: Name & Phone */}
        <View style={styles.nameContainer}>
          <Text style={styles.name} numberOfLines={1}>
            {customer.name || 'Unknown Customer'}
          </Text>
          <Text style={styles.phone}>{customer.phone}</Text>
        </View>
        
        {/* Right: Points & Status */}
        <View style={styles.pointsContainer}>
          <Text style={styles.pointsValue}>
            {formatPoints(customer.loyalty_points)}
          </Text>
          {!hidePointsValue && (
            <Text style={styles.pointsSubtext}>
              {formatCurrency(pointsValue)} value
            </Text>
          )}
        </View>
        
        <StatusBadge status={customer.status} />
      </View>
      
      {/* Row 2: Stats & Last Order */}
      <View style={styles.row2}>
        <View style={styles.statsContainer}>
          {/* Orders */}
          <View style={styles.stat}>
            <Ionicons name="receipt-outline" size={14} color="#9ca3af" />
            <Text style={styles.statText}>{customer.total_orders} orders</Text>
          </View>
          
          {/* Separator */}
          <Text style={styles.separator}>·</Text>
          
          {/* Total Spent */}
          <View style={styles.stat}>
            <Ionicons name="wallet-outline" size={14} color="#9ca3af" />
            <Text style={styles.statText}>{formatCurrency(customer.total_spent)} spent</Text>
          </View>
          
          {/* Separator */}
          <Text style={styles.separator}>·</Text>
          
          {/* Last Order */}
          <View style={styles.stat}>
            <Ionicons name="time-outline" size={14} color="#9ca3af" />
            <Text style={styles.statText}>Last: {formatLastOrder(customer.last_order_date)}</Text>
          </View>
        </View>
        
        {/* View Arrow */}
        {!hideArrow && onPress && (
          <Ionicons name="chevron-forward" size={20} color="#9ca3af" />
        )}
      </View>
    </TouchableOpacity>
  );
};

// =============================================================================
// STYLES
// =============================================================================

const styles = StyleSheet.create({
  // Full Card
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#f3f4f6',
  },
  
  row1: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  
  avatarContainer: {
    marginRight: 12,
  },
  
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  nameContainer: {
    flex: 1,
    marginRight: 12,
  },
  
  name: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 2,
  },
  
  phone: {
    fontSize: 13,
    color: '#6b7280',
  },
  
  pointsContainer: {
    alignItems: 'flex-end',
    marginRight: 10,
  },
  
  pointsValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1a73e8',
  },
  
  pointsSubtext: {
    fontSize: 11,
    color: '#9ca3af',
    marginTop: 1,
  },
  
  // Status Badge
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  
  // Row 2
  row2: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
  },
  
  statsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    flexWrap: 'wrap',
  },
  
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  
  statText: {
    fontSize: 12,
    color: '#6b7280',
    marginLeft: 4,
  },
  
  separator: {
    marginHorizontal: 6,
    color: '#d1d5db',
    fontSize: 12,
  },
  
  // Rank Badge
  rankBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  rankText: {
    fontSize: 16,
    fontWeight: '700',
  },
  
  // Compact Card
  cardCompact: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2,
    elevation: 1,
    borderWidth: 1,
    borderColor: '#f3f4f6',
  },
  
  compactInfo: {
    flex: 1,
    marginLeft: 10,
  },
  
  compactName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
  },
  
  compactPhone: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 2,
  },
  
  compactPoints: {
    alignItems: 'flex-end',
  },
});

// =============================================================================
// EXPORT
// =============================================================================

export default LoyaltyCustomerCard;

// Named exports
export { LoyaltyCustomerCard, StatusBadge, RankBadge };
export type { LoyaltyCustomerCardProps };