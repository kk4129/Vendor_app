/**
 * =============================================================================
 * LoyaltyCustomerCard.tsx - Customer Card Component
 * =============================================================================
 * 
 * Location: src/components/loyalty/LoyaltyCustomerCard.tsx
 * 
 * Features:
 * - Customer avatar with initials
 * - Name, phone, email display
 * - Status badge (Active, Inactive, At Risk)
 * - Points display with star icon
 * - Stats grid (Orders, Spent, Last Order)
 * - Optional Adjust Points button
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

// Types - adjust path based on your structure
import type { LoyaltyCustomer, CustomerStatus } from '../../types/loyalty';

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
  red: '#ef4444',
  redLight: '#fee2e2',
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

export interface LoyaltyCustomerCardProps {
  /** Customer data */
  customer: LoyaltyCustomer;
  
  /** Called when card is pressed */
  onPress?: () => void;
  
  /** Called when Adjust Points button is pressed */
  onAdjustPress?: () => void;
  
  /** Show the adjust points button */
  showAdjustButton?: boolean;
  
  /** Additional styles for container */
  style?: ViewStyle;
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

const getInitials = (name: string | null | undefined): string => {
  if (!name) return '?';
  const parts = name.trim().split(' ');
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.substring(0, 2).toUpperCase();
};

const formatCurrency = (amount: number | null | undefined): string => {
  if (amount === null || amount === undefined) return '₹0';
  return `₹${amount.toLocaleString('en-IN')}`;
};

const formatNumber = (num: number | null | undefined): string => {
  if (num === null || num === undefined) return '0';
  return num.toLocaleString('en-IN');
};

const formatRelativeDate = (dateString: string | null | undefined): string => {
  if (!dateString) return 'Never';
  
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`;
  if (diffDays < 365) return `${Math.floor(diffDays / 30)}mo ago`;
  return `${Math.floor(diffDays / 365)}y ago`;
};

const getStatusConfig = (status: CustomerStatus | string | undefined) => {
  switch (status) {
    case 'active':
      return {
        label: 'Active',
        color: COLORS.green,
        bgColor: COLORS.greenLight,
      };
    case 'inactive':
      return {
        label: 'Inactive',
        color: COLORS.gray500,
        bgColor: COLORS.gray100,
      };
    case 'at_risk':
      return {
        label: 'At Risk',
        color: COLORS.yellow,
        bgColor: COLORS.yellowLight,
      };
    default:
      return {
        label: 'Unknown',
        color: COLORS.gray400,
        bgColor: COLORS.gray100,
      };
  }
};

// =============================================================================
// COMPONENT
// =============================================================================

const LoyaltyCustomerCard: React.FC<LoyaltyCustomerCardProps> = ({
  customer,
  onPress,
  onAdjustPress,
  showAdjustButton = true,
  style,
}) => {
  const statusConfig = getStatusConfig(customer.status);
  const initials = getInitials(customer.name);
  
  const CardWrapper = onPress ? TouchableOpacity : View;
  const cardProps = onPress ? { onPress, activeOpacity: 0.7 } : {};

  return (
    <CardWrapper style={[styles.container, style]} {...cardProps}>
      {/* Header Row */}
      <View style={styles.header}>
        {/* Avatar */}
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        
        {/* Name & Phone */}
        <View style={styles.customerInfo}>
          <Text style={styles.name} numberOfLines={1}>
            {customer.name || 'Unknown Customer'}
          </Text>
          <Text style={styles.phone}>{customer.phone || 'No phone'}</Text>
        </View>
        
        {/* Status Badge */}
        <View style={[styles.statusBadge, { backgroundColor: statusConfig.bgColor }]}>
          <View style={[styles.statusDot, { backgroundColor: statusConfig.color }]} />
          <Text style={[styles.statusText, { color: statusConfig.color }]}>
            {statusConfig.label}
          </Text>
        </View>
      </View>
      
      {/* Points Section */}
<View style={styles.pointsSection}>
  <View style={styles.pointsMain}>
    <Ionicons name="star" size={20} color={COLORS.yellow} />
    <Text style={styles.pointsValue}>
      {formatNumber(customer.loyalty_points)}
    </Text>
    <Text style={styles.pointsLabel}>points</Text>
  </View>
</View>
      
      {/* Stats Grid */}
      <View style={styles.statsGrid}>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{customer.total_orders || 0}</Text>
          <Text style={styles.statLabel}>Orders</Text>
        </View>
        
        <View style={styles.statDivider} />
        
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{formatCurrency(customer.total_spent)}</Text>
          <Text style={styles.statLabel}>Spent</Text>
        </View>
        
        <View style={styles.statDivider} />
        
        <View style={styles.statItem}>
          <Text style={styles.statValue}>
            {formatRelativeDate(customer.last_order_date)}
          </Text>
          <Text style={styles.statLabel}>Last Order</Text>
        </View>
      </View>
      
      {/* Adjust Points Button */}
      {showAdjustButton && onAdjustPress && (
        <TouchableOpacity
          style={styles.adjustButton}
          onPress={onAdjustPress}
          activeOpacity={0.7}
        >
          <Ionicons name="add-circle-outline" size={16} color={COLORS.white} />
          <Text style={styles.adjustButtonText}>Adjust Points</Text>
        </TouchableOpacity>
      )}
    </CardWrapper>
  );
};

// =============================================================================
// STYLES
// =============================================================================

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.gray100,
  },
  
  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.blueLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  
  avatarText: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.blue,
  },
  
  customerInfo: {
    flex: 1,
  },
  
  name: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.gray900,
  },
  
  phone: {
    fontSize: 13,
    color: COLORS.gray500,
    marginTop: 2,
  },
  
  // Status Badge
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  
  // Points Section
  pointsSection: {
    backgroundColor: COLORS.gray50,
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  
  pointsMain: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  
  pointsValue: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.gray900,
  },
  
  pointsLabel: {
    fontSize: 14,
    color: COLORS.gray500,
  },
  
  lifetimePoints: {
    fontSize: 11,
    color: COLORS.gray400,
    textAlign: 'center',
    marginTop: 4,
  },
  
  // Stats Grid
  statsGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  
  statValue: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.gray900,
  },
  
  statLabel: {
    fontSize: 11,
    color: COLORS.gray400,
    marginTop: 2,
  },
  
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: COLORS.gray200,
  },
  
  // Adjust Button
  adjustButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.blue,
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
  },
  
  adjustButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.white,
  },
});

// =============================================================================
// EXPORT
// =============================================================================

export default LoyaltyCustomerCard;