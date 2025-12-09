/**
 * CustomerStatsCard Component
 *
 * File: src/components/admin/CustomerStatsCard.tsx
 * Purpose: Display a single statistic/metric in a styled card format
 * Used by: CustomerDetailScreen.tsx
 *
 * Features:
 * - Displays icon, value, and label in a vertical layout
 * - Customizable value color for visual emphasis
 * - Flexible value type (string or number)
 * - Consistent card styling with border and shadow
 * - Designed to be used in a row/grid with other stat cards
 *
 * Example usage:
 *   <CustomerStatsCard
 *     label="Orders"
 *     value={25}
 *     icon="🛒"
 *     color="#1976D2"
 *   />
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

// =============================================================================
// PROPS INTERFACE
// =============================================================================
interface CustomerStatsCardProps {
  /**
   * Label text shown below the value
   * Examples: "Orders", "Total Spent", "AOV", "Days Since"
   */
  label: string;

  /**
   * The main value to display
   * Can be a number (25) or formatted string ("₹12,500")
   */
  value: string | number;

  /**
   * Optional emoji icon displayed above the value
   * Examples: "🛒", "💰", "📊", "📅"
   */
  icon?: string;

  /**
   * Optional color for the value text
   * Defaults to blue (#1976D2) if not provided
   * Use different colors to indicate meaning:
   *   - Blue: Neutral/info
   *   - Green: Positive/money
   *   - Orange: Warning
   *   - Red: Alert/negative
   */
  color?: string;
}

// =============================================================================
// COMPONENT
// =============================================================================
export const CustomerStatsCard: React.FC<CustomerStatsCardProps> = ({
  label,
  value,
  icon,
  color = '#1976D2', // Default to blue
}) => {
  return (
    <View style={styles.card}>
      {/* Icon (optional) */}
      {icon && <Text style={styles.icon}>{icon}</Text>}

      {/* Value (main number/text) */}
      <Text style={[styles.value, { color }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>

      {/* Label (description) */}
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
};

// =============================================================================
// STYLES
// =============================================================================
const styles = StyleSheet.create({
  /**
   * Card container
   * - flex: 1 allows cards to share space equally in a row
   * - White background with subtle border
   * - Centered content vertically
   * - Consistent padding and rounded corners
   */
  card: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 4,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    // Subtle shadow for depth (iOS)
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    // Elevation for Android
    elevation: 1,
    // Minimum height for consistency
    minHeight: 100,
  },

  /**
   * Icon style
   * - Large emoji for visual recognition
   * - Small margin below
   */
  icon: {
    fontSize: 24,
    marginBottom: 8,
  },

  /**
   * Value style
   * - Large, bold text for prominence
   * - Color is set dynamically via props
   */
  value: {
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
  },

  /**
   * Label style
   * - Small, gray text for description
   * - Positioned below the value
   */
  label: {
    fontSize: 12,
    color: '#757575',
    marginTop: 6,
    textAlign: 'center',
    fontWeight: '500',
  },
});

// =============================================================================
// DEFAULT EXPORT
// =============================================================================
export default CustomerStatsCard;