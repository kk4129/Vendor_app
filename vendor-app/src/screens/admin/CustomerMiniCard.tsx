/**
 * CustomerMiniCard Component
 *
 * File: src/components/admin/CustomerMiniCard.tsx
 * Purpose: Small customer card for grouped segment view
 * Used by: CustomerSegmentCard.tsx
 *
 * Shows compact customer info:
 * - Avatar with initial
 * - Customer name
 * - Key metric (spent, orders, or days since)
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Customer, CustomerSegment } from '../../types/customer';

// =============================================================================
// TYPES
// =============================================================================

interface CustomerMiniCardProps {
  /** Customer data */
  customer: Customer;

  /** Callback when card is tapped */
  onPress: (customerId: string) => void;

  /** Which metric to highlight based on segment */
  segment: CustomerSegment;
}

// =============================================================================
// COMPONENT
// =============================================================================

export const CustomerMiniCard: React.FC<CustomerMiniCardProps> = ({
  customer,
  onPress,
  segment,
}) => {
  // ===========================================================================
  // HELPER FUNCTIONS
  // ===========================================================================

  /**
   * Get avatar initial from name
   */
  const getAvatarText = (): string => {
    if (customer.name && customer.name.trim().length > 0) {
      return customer.name.trim().charAt(0).toUpperCase();
    }
    return '👤';
  };

  /**
   * Format currency with ₹ symbol (compact)
   */
  const formatCurrency = (amount: number): string => {
    if (amount >= 1000) {
      return `₹${(amount / 1000).toFixed(1)}K`;
    }
    return `₹${amount}`;
  };

  /**
   * Get the key metric to display based on segment
   */
  const getKeyMetric = (): { label: string; value: string; color: string } => {
    switch (segment) {
      case 'vip':
        return {
          label: 'Spent',
          value: formatCurrency(customer.total_spent),
          color: '#4CAF50',
        };
      case 'at_risk':
        return {
          label: 'Last order',
          value: `${customer.days_since_last_order}d ago`,
          color: '#F44336',
        };
      case 'churned':
        return {
          label: 'Inactive',
          value: `${customer.days_since_last_order}d`,
          color: '#616161',
        };
      case 'new':
        return {
          label: 'Orders',
          value: `${customer.total_orders}`,
          color: '#1976D2',
        };
      case 'regular':
        return {
          label: 'Orders',
          value: `${customer.total_orders}`,
          color: '#1976D2',
        };
      case 'casual':
      default:
        return {
          label: 'Orders',
          value: `${customer.total_orders}`,
          color: '#757575',
        };
    }
  };

  /**
   * Get avatar background color based on segment
   */
  const getAvatarColor = (): string => {
    switch (segment) {
      case 'vip':
        return '#FFF8E1'; // Gold tint
      case 'at_risk':
        return '#FFEBEE'; // Red tint
      case 'churned':
        return '#EEEEEE'; // Gray
      case 'new':
        return '#E8F5E9'; // Green tint
      case 'regular':
        return '#E3F2FD'; // Blue tint
      case 'casual':
      default:
        return '#F5F5F5'; // Light gray
    }
  };

  /**
   * Get avatar text color based on segment
   */
  const getAvatarTextColor = (): string => {
    switch (segment) {
      case 'vip':
        return '#F57C00';
      case 'at_risk':
        return '#D32F2F';
      case 'churned':
        return '#616161';
      case 'new':
        return '#388E3C';
      case 'regular':
        return '#1976D2';
      case 'casual':
      default:
        return '#757575';
    }
  };

  // ===========================================================================
  // RENDER
  // ===========================================================================

  const metric = getKeyMetric();

  return (
    <TouchableOpacity
      style={styles.container}
      onPress={() => onPress(customer.id)}
      activeOpacity={0.7}
    >
      {/* Avatar */}
      <View style={[styles.avatar, { backgroundColor: getAvatarColor() }]}>
        <Text style={[styles.avatarText, { color: getAvatarTextColor() }]}>
          {getAvatarText()}
        </Text>
      </View>

      {/* Name */}
      <Text style={styles.name} numberOfLines={1}>
        {customer.name || 'Unknown'}
      </Text>

      {/* Key Metric */}
      <Text style={[styles.metric, { color: metric.color }]}>
        {metric.value}
      </Text>
    </TouchableOpacity>
  );
};

// =============================================================================
// STYLES
// =============================================================================

const styles = StyleSheet.create({
  container: {
    width: 100,
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    marginRight: 12,
  },

  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },

  avatarText: {
    fontSize: 20,
    fontWeight: '600',
  },

  name: {
    fontSize: 13,
    fontWeight: '500',
    color: '#212121',
    textAlign: 'center',
    marginBottom: 4,
    maxWidth: 90,
  },

  metric: {
    fontSize: 12,
    fontWeight: '600',
  },
});

// =============================================================================
// DEFAULT EXPORT
// =============================================================================

export default CustomerMiniCard;