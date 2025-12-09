/**
 * CustomerSegmentCard Component
 *
 * File: src/components/admin/CustomerSegmentCard.tsx
 * Purpose: Grouped card showing customers of one segment
 * Used by: AdminCustomersContent.tsx (dashboard view)
 *
 * Features:
 * - Segment header with icon, title, count
 * - Horizontal scroll of CustomerMiniCards
 * - "See All" button to filter to that segment
 * - Special styling for "At Risk" (urgent)
 * - Shows max 5 customers, then "+X more"
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Customer, CustomerSegment } from '../../types/customer';
import { CustomerMiniCard } from './CustomerMiniCard';

// =============================================================================
// TYPES
// =============================================================================

interface CustomerSegmentCardProps {
  /** Segment type */
  segment: CustomerSegment;

  /** Customers in this segment */
  customers: Customer[];

  /** Total count (may be more than displayed) */
  totalCount: number;

  /** Callback when "See All" is pressed */
  onSeeAll: (segment: CustomerSegment) => void;

  /** Callback when a customer is selected */
  onCustomerSelect: (customerId: string) => void;

  /** Max customers to show (default 5) */
  maxDisplay?: number;
}

// =============================================================================
// SEGMENT CONFIG
// =============================================================================

interface SegmentConfig {
  icon: string;
  title: string;
  bgColor: string;
  borderColor: string;
  headerBg: string;
  iconColor: string;
}

const SEGMENT_CONFIG: Record<CustomerSegment, SegmentConfig> = {
  at_risk: {
    icon: '⚠️',
    title: 'At Risk - Need Attention!',
    bgColor: '#FFF5F5',
    borderColor: '#FFCDD2',
    headerBg: '#FFEBEE',
    iconColor: '#D32F2F',
  },
  vip: {
    icon: '⭐',
    title: 'VIP Customers',
    bgColor: '#FFFDF5',
    borderColor: '#FFE082',
    headerBg: '#FFF8E1',
    iconColor: '#F57C00',
  },
  new: {
    icon: '🆕',
    title: 'New Customers',
    bgColor: '#F5FFF5',
    borderColor: '#C8E6C9',
    headerBg: '#E8F5E9',
    iconColor: '#388E3C',
  },
  regular: {
    icon: '👤',
    title: 'Regular Customers',
    bgColor: '#F5F9FF',
    borderColor: '#BBDEFB',
    headerBg: '#E3F2FD',
    iconColor: '#1976D2',
  },
  casual: {
    icon: '👤',
    title: 'Casual Customers',
    bgColor: '#FAFAFA',
    borderColor: '#E0E0E0',
    headerBg: '#F5F5F5',
    iconColor: '#757575',
  },
  churned: {
    icon: '💤',
    title: 'Churned Customers',
    bgColor: '#F5F5F5',
    borderColor: '#BDBDBD',
    headerBg: '#EEEEEE',
    iconColor: '#616161',
  },
};

// =============================================================================
// COMPONENT
// =============================================================================

export const CustomerSegmentCard: React.FC<CustomerSegmentCardProps> = ({
  segment,
  customers,
  totalCount,
  onSeeAll,
  onCustomerSelect,
  maxDisplay = 5,
}) => {
  // Don't render if no customers
  if (totalCount === 0) {
    return null;
  }

  const config = SEGMENT_CONFIG[segment];
  const displayCustomers = customers.slice(0, maxDisplay);
  const remainingCount = totalCount - displayCustomers.length;
  const isUrgent = segment === 'at_risk';

  // ===========================================================================
  // RENDER
  // ===========================================================================

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: config.bgColor,
          borderColor: config.borderColor,
        },
        isUrgent && styles.urgentContainer,
      ]}
    >
      {/* Header */}
      <View style={[styles.header, { backgroundColor: config.headerBg }]}>
        <View style={styles.headerLeft}>
          <Text style={styles.headerIcon}>{config.icon}</Text>
          <Text style={[styles.headerTitle, isUrgent && styles.urgentTitle]}>
            {config.title}
          </Text>
          <View style={[styles.countBadge, { backgroundColor: config.iconColor }]}>
            <Text style={styles.countText}>{totalCount}</Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.seeAllButton}
          onPress={() => onSeeAll(segment)}
          activeOpacity={0.7}
        >
          <Text style={[styles.seeAllText, { color: config.iconColor }]}>
            See All
          </Text>
          <Ionicons name="chevron-forward" size={16} color={config.iconColor} />
        </TouchableOpacity>
      </View>

      {/* Customer Cards - Horizontal Scroll */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.cardsContainer}
      >
        {displayCustomers.map((customer) => (
          <CustomerMiniCard
            key={customer.id}
            customer={customer}
            segment={segment}
            onPress={onCustomerSelect}
          />
        ))}

        {/* "+X more" card */}
        {remainingCount > 0 && (
          <TouchableOpacity
            style={styles.moreCard}
            onPress={() => onSeeAll(segment)}
            activeOpacity={0.7}
          >
            <View style={[styles.moreCircle, { backgroundColor: config.headerBg }]}>
              <Text style={[styles.moreNumber, { color: config.iconColor }]}>
                +{remainingCount}
              </Text>
            </View>
            <Text style={styles.moreText}>more</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </View>
  );
};

// =============================================================================
// STYLES
// =============================================================================

const styles = StyleSheet.create({
  container: {
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 16,
    overflow: 'hidden',
  },

  urgentContainer: {
    borderWidth: 2,
  },

  // ===========================================================================
  // HEADER
  // ===========================================================================

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },

  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },

  headerIcon: {
    fontSize: 18,
    marginRight: 8,
  },

  headerTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#212121',
    flex: 1,
  },

  urgentTitle: {
    color: '#D32F2F',
  },

  countBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    marginLeft: 8,
  },

  countText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  seeAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingLeft: 8,
  },

  seeAllText: {
    fontSize: 14,
    fontWeight: '500',
  },

  // ===========================================================================
  // CARDS
  // ===========================================================================

  cardsContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },

  // ===========================================================================
  // MORE CARD
  // ===========================================================================

  moreCard: {
    width: 80,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
  },

  moreCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },

  moreNumber: {
    fontSize: 16,
    fontWeight: '700',
  },

  moreText: {
    fontSize: 12,
    color: '#757575',
  },
});

// =============================================================================
// DEFAULT EXPORT
// =============================================================================

export default CustomerSegmentCard;