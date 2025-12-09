/**
 * CustomerSegmentBadge Component
 *
 * File: src/components/admin/CustomerSegmentBadge.tsx
 * Purpose: Display a colored badge showing customer segment classification
 * Used by: CustomerCard.tsx, CustomerDetailScreen.tsx
 *
 * Features:
 * - Color-coded badges for each segment (VIP=gold, Regular=blue, etc.)
 * - Three size options: small, medium, large
 * - Emoji icons for quick visual recognition
 * - Consistent styling across the app
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { CustomerSegment } from '../../types/customer';

// =============================================================================
// PROPS INTERFACE
// =============================================================================
interface CustomerSegmentBadgeProps {
  /**
   * The customer segment to display
   * Determines color scheme and label
   */
  segment: CustomerSegment;

  /**
   * Size variant of the badge
   * - small: Compact, for list items (CustomerCard)
   * - medium: Default size
   * - large: Prominent, for detail screens (CustomerDetailScreen)
   */
  size?: 'small' | 'medium' | 'large';
}

// =============================================================================
// SEGMENT CONFIGURATION
// =============================================================================
/**
 * Configuration for each segment type
 * Maps segment value to display properties
 */
interface SegmentConfig {
  label: string;   // Text to display
  bg: string;      // Background color
  text: string;    // Text color
  icon: string;    // Emoji icon
}

const SEGMENT_CONFIG: Record<CustomerSegment, SegmentConfig> = {
  vip: {
    label: 'VIP',
    bg: '#FFF8E1',      // Light amber/gold
    text: '#F57C00',    // Orange
    icon: '⭐',
  },
  regular: {
    label: 'Regular',
    bg: '#E3F2FD',      // Light blue
    text: '#1976D2',    // Blue
    icon: '👤',
  },
  new: {
    label: 'New',
    bg: '#E8F5E9',      // Light green
    text: '#388E3C',    // Green
    icon: '🆕',
  },
  at_risk: {
    label: 'At Risk',
    bg: '#FFEBEE',      // Light red
    text: '#D32F2F',    // Red
    icon: '⚠️',
  },
  casual: {
    label: 'Casual',
    bg: '#F5F5F5',      // Light gray
    text: '#757575',    // Gray
    icon: '👤',
  },
  churned: {
    label: 'Churned',
    bg: '#EEEEEE',      // Darker light gray
    text: '#616161',    // Dark gray
    icon: '💤',
  },
};

// =============================================================================
// SIZE CONFIGURATION
// =============================================================================
/**
 * Size variants for the badge
 * Controls padding and font size
 */
interface SizeConfig {
  paddingHorizontal: number;
  paddingVertical: number;
  fontSize: number;
  borderRadius: number;
}

const SIZE_CONFIG: Record<'small' | 'medium' | 'large', SizeConfig> = {
  small: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    fontSize: 10,
    borderRadius: 8,
  },
  medium: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: 12,
    borderRadius: 10,
  },
  large: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    fontSize: 14,
    borderRadius: 12,
  },
};

// =============================================================================
// COMPONENT
// =============================================================================
export const CustomerSegmentBadge: React.FC<CustomerSegmentBadgeProps> = ({
  segment,
  size = 'medium',
}) => {
  // Get configuration for this segment (fallback to casual if unknown)
  const segmentConfig = SEGMENT_CONFIG[segment] || SEGMENT_CONFIG.casual;

  // Get size configuration
  const sizeConfig = SIZE_CONFIG[size];

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: segmentConfig.bg,
          paddingHorizontal: sizeConfig.paddingHorizontal,
          paddingVertical: sizeConfig.paddingVertical,
          borderRadius: sizeConfig.borderRadius,
        },
      ]}
    >
      <Text
        style={[
          styles.text,
          {
            color: segmentConfig.text,
            fontSize: sizeConfig.fontSize,
          },
        ]}
      >
        {segmentConfig.icon} {segmentConfig.label}
      </Text>
    </View>
  );
};

// =============================================================================
// STYLES
// =============================================================================
const styles = StyleSheet.create({
  /**
   * Badge container
   * - Self-contained width (wraps content)
   * - Centered content
   */
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  /**
   * Badge text
   * - Semi-bold for readability
   * - No wrapping
   */
  text: {
    fontWeight: '600',
    textAlign: 'center',
  },
});

// =============================================================================
// DEFAULT EXPORT
// =============================================================================
export default CustomerSegmentBadge;