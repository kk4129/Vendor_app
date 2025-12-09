/**
 * CustomerCard Component
 *
 * File: src/components/admin/CustomerCard.tsx
 * Purpose: Display a single customer in the customer list as a tappable card
 * Used by: AdminCustomersContent.tsx (in FlatList)
 *
 * Features:
 * - Avatar with customer initial or fallback icon
 * - Customer name with segment badge
 * - Phone number display
 * - Order stats (total orders, total spent)
 * - Human-readable "last order" time
 * - Chevron indicating tappable
 * - TouchableOpacity for press feedback
 *
 * Dependencies:
 * - Customer type from types/customer.ts (Step 1)
 * - CustomerSegmentBadge from ./CustomerSegmentBadge (Step 2)
 * - Ionicons for chevron icon
 */

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Customer } from '../../types/customer';
import { CustomerSegmentBadge } from './CustomerSegmentBadge';

// =============================================================================
// PROPS INTERFACE
// =============================================================================
interface CustomerCardProps {
  /**
   * Customer data to display
   * Contains: id, name, phone, total_orders, total_spent, segment, etc.
   */
  customer: Customer;

  /**
   * Callback function when card is pressed
   * Typically used to navigate to CustomerDetailScreen
   */
  onPress: () => void;
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Format currency amount with ₹ symbol and K suffix for thousands
 *
 * @param amount - Number to format
 * @returns Formatted string like "₹12.5K" or "₹450"
 *
 * Examples:
 *   formatCurrency(12500) → "₹12.5K"
 *   formatCurrency(450) → "₹450"
 *   formatCurrency(1000) → "₹1K"
 */
const formatCurrency = (amount: number): string => {
  if (amount >= 1000) {
    const inK = amount / 1000;
    // Show decimal only if not a whole number
    return `₹${inK % 1 === 0 ? inK.toFixed(0) : inK.toFixed(1)}K`;
  }
  return `₹${amount.toFixed(0)}`;
};

/**
 * Format days since last order into human-readable text
 *
 * @param days - Number of days since last order
 * @returns Human-readable string like "Today", "Yesterday", "3 days ago"
 *
 * Examples:
 *   formatLastOrder(0) → "Today"
 *   formatLastOrder(1) → "Yesterday"
 *   formatLastOrder(5) → "5 days ago"
 *   formatLastOrder(14) → "2 weeks ago"
 *   formatLastOrder(45) → "1 month ago"
 */
const formatLastOrder = (days: number): string => {
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  if (days < 14) return '1 week ago';
  if (days < 30) return `${Math.floor(days / 7)} weeks ago`;
  if (days < 60) return '1 month ago';
  return `${Math.floor(days / 30)} months ago`;
};

/**
 * Get the avatar display text (first letter of name or fallback)
 *
 * @param name - Customer name (may be null)
 * @returns Single character or emoji to display in avatar
 */
const getAvatarText = (name: string | null): string => {
  if (name && name.trim().length > 0) {
    return name.trim().charAt(0).toUpperCase();
  }
  return '👤';
};

// =============================================================================
// COMPONENT
// =============================================================================
export const CustomerCard: React.FC<CustomerCardProps> = ({ customer, onPress }) => {
  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={`View details for ${customer.name || 'customer'} ${customer.phone}`}
    >
      {/* ===== LEFT SECTION: Avatar ===== */}
      <View style={styles.leftSection}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{getAvatarText(customer.name)}</Text>
        </View>
      </View>

      {/* ===== MIDDLE SECTION: Customer Info ===== */}
      <View style={styles.middleSection}>
        {/* Name Row: Name + Segment Badge */}
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>
            {customer.name || 'Unknown Customer'}
          </Text>
          <CustomerSegmentBadge segment={customer.segment} size="small" />
        </View>

        {/* Phone Number */}
        <Text style={styles.phone}>📱 {customer.phone}</Text>

        {/* Stats Row: Orders & Spent */}
        <View style={styles.statsRow}>
          <Text style={styles.stat}>
            <Text style={styles.statLabel}>Orders: </Text>
            <Text style={styles.statValue}>{customer.total_orders}</Text>
          </Text>
          <Text style={styles.statDivider}>•</Text>
          <Text style={styles.stat}>
            <Text style={styles.statLabel}>Spent: </Text>
            <Text style={styles.statValue}>{formatCurrency(customer.total_spent)}</Text>
          </Text>
        </View>

        {/* Last Order */}
        <Text style={styles.lastOrder}>
          Last order: {formatLastOrder(customer.days_since_last_order)}
        </Text>
      </View>

      {/* ===== RIGHT SECTION: Chevron ===== */}
      <View style={styles.rightSection}>
        <Ionicons name="chevron-forward" size={20} color="#BDBDBD" />
      </View>
    </TouchableOpacity>
  );
};

// =============================================================================
// STYLES
// =============================================================================
const styles = StyleSheet.create({
  /**
   * Card container
   * - Horizontal layout with 3 sections
   * - White background with border
   * - Rounded corners
   * - Margin for spacing between cards
   */
  card: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 6,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    alignItems: 'center',
    // Subtle shadow for iOS
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    // Elevation for Android
    elevation: 1,
  },

  /**
   * Left section containing avatar
   */
  leftSection: {
    marginRight: 12,
  },

  /**
   * Avatar circle
   * - Fixed size
   * - Light blue background
   * - Centered content
   */
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#E3F2FD',
    justifyContent: 'center',
    alignItems: 'center',
  },

  /**
   * Avatar text (initial letter or emoji)
   */
  avatarText: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1976D2',
  },

  /**
   * Middle section containing all text info
   * - flex: 1 to take remaining space
   */
  middleSection: {
    flex: 1,
  },

  /**
   * Name row with name and badge
   * - Horizontal layout
   * - Gap between name and badge
   * - Badge aligned to end
   */
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
    gap: 8,
  },

  /**
   * Customer name text
   * - Bold and prominent
   * - Truncates if too long
   */
  name: {
    fontSize: 16,
    fontWeight: '600',
    color: '#212121',
    flex: 1,
  },

  /**
   * Phone number text
   */
  phone: {
    fontSize: 14,
    color: '#757575',
    marginBottom: 6,
  },

  /**
   * Stats row with orders and spent
   */
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },

  /**
   * Individual stat text container
   */
  stat: {
    fontSize: 13,
  },

  /**
   * Stat label (e.g., "Orders:", "Spent:")
   */
  statLabel: {
    color: '#9E9E9E',
  },

  /**
   * Stat value (e.g., "25", "₹12.5K")
   */
  statValue: {
    color: '#212121',
    fontWeight: '600',
  },

  /**
   * Divider dot between stats
   */
  statDivider: {
    color: '#BDBDBD',
    marginHorizontal: 8,
    fontSize: 13,
  },

  /**
   * Last order text
   */
  lastOrder: {
    fontSize: 12,
    color: '#9E9E9E',
  },

  /**
   * Right section containing chevron
   */
  rightSection: {
    marginLeft: 8,
    justifyContent: 'center',
  },
});

// =============================================================================
// DEFAULT EXPORT
// =============================================================================
export default CustomerCard;