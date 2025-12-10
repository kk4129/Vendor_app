/**
 * =============================================================================
 * FILE 3: components/loyalty/LoyaltyKPICard.tsx
 * =============================================================================
 * 
 * WHAT IS THIS COMPONENT?
 * -----------------------
 * A reusable card that displays a single KPI (Key Performance Indicator).
 * Used on the Loyalty Dashboard to show metrics like:
 * - Total Members
 * - Points Outstanding
 * - Redeemed This Month
 * - Active Rate
 * 
 * WHY IS IT SEPARATE?
 * -------------------
 * 1. REUSABILITY: Used 4+ times on the dashboard
 * 2. CONSISTENCY: Same look everywhere
 * 3. MAINTAINABILITY: Change styling in one place
 * 4. TESTABILITY: Can test this component in isolation
 * 
 * PROPS:
 * ------
 * - title: string        → "Total Members"
 * - value: string        → "156" or "68.5%"
 * - subtitle?: string    → "+12 this week" (optional)
 * - icon: string         → Ionicons name like "people-outline"
 * - trend?: number       → 25 (for +25%) or -10 (for -10%)
 * - trendLabel?: string  → "vs last week"
 * - iconColor?: string   → Custom icon background color
 * 
 * USAGE:
 * ------
 * <LoyaltyKPICard
 *   title="Total Members"
 *   value="156"
 *   subtitle="+12 this week"
 *   icon="people-outline"
 *   trend={25}
 *   trendLabel="vs last week"
 * />
 * 
 * =============================================================================
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ViewStyle,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// =============================================================================
// TYPES
// =============================================================================

/**
 * Props for the LoyaltyKPICard component
 */
interface LoyaltyKPICardProps {
  /** Card title (e.g., "Total Members") */
  title: string;
  
  /** Main value to display (e.g., "156" or "68.5%") */
  value: string | number;
  
  /** Optional subtitle below value (e.g., "+12 this week") */
  subtitle?: string;
  
  /** Ionicons icon name */
  icon: keyof typeof Ionicons.glyphMap;
  
  /** Optional trend percentage (positive = up, negative = down) */
  trend?: number;
  
  /** Optional trend comparison label (e.g., "vs last week") */
  trendLabel?: string;
  
  /** Optional custom icon background color */
  iconColor?: string;
  
  /** Optional custom card style */
  style?: ViewStyle;
  
  /** Optional: Show loading skeleton */
  loading?: boolean;
}

// =============================================================================
// COMPONENT
// =============================================================================

const LoyaltyKPICard: React.FC<LoyaltyKPICardProps> = ({
  title,
  value,
  subtitle,
  icon,
  trend,
  trendLabel = 'vs last week',
  iconColor = '#1a73e8', // Default blue
  style,
  loading = false,
}) => {
  const { width } = useWindowDimensions();
  const isSmallScreen = width < 380;
  
  // Determine trend direction and color
  const isTrendPositive = trend !== undefined && trend >= 0;
  const trendColor = isTrendPositive ? '#22c55e' : '#ef4444'; // Green or Red
  const trendIcon = isTrendPositive ? 'arrow-up' : 'arrow-down';
  
  // Format trend value
  const formatTrend = (value: number): string => {
    const absValue = Math.abs(value);
    return `${absValue}%`;
  };

  // Loading skeleton
  if (loading) {
    return (
      <View style={[styles.card, style]}>
        <View style={styles.header}>
          <View style={[styles.skeletonText, { width: 80 }]} />
          <View style={[styles.iconContainer, { backgroundColor: '#e5e7eb' }]} />
        </View>
        <View style={[styles.skeletonValue, { width: 60 }]} />
        <View style={[styles.skeletonText, { width: 100, marginTop: 8 }]} />
      </View>
    );
  }

  return (
    <View style={[styles.card, style]}>
      {/* Header: Title + Icon */}
      <View style={styles.header}>
        <Text 
          style={[styles.title, isSmallScreen && styles.titleSmall]} 
          numberOfLines={1}
        >
          {title}
        </Text>
        <View style={[styles.iconContainer, { backgroundColor: `${iconColor}15` }]}>
          <Ionicons name={icon} size={isSmallScreen ? 18 : 22} color={iconColor} />
        </View>
      </View>
      
      {/* Main Value */}
      <Text 
        style={[styles.value, isSmallScreen && styles.valueSmall]} 
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {typeof value === 'number' ? value.toLocaleString() : value}
      </Text>
      
      {/* Subtitle (optional) */}
      {subtitle && (
        <Text style={styles.subtitle} numberOfLines={1}>
          {subtitle}
        </Text>
      )}
      
      {/* Trend Indicator (optional) */}
      {trend !== undefined && (
        <View style={styles.trendContainer}>
          <View style={[styles.trendBadge, { backgroundColor: `${trendColor}15` }]}>
            <Ionicons name={trendIcon} size={12} color={trendColor} />
            <Text style={[styles.trendValue, { color: trendColor }]}>
              {formatTrend(trend)}
            </Text>
          </View>
          <Text style={styles.trendLabel}>{trendLabel}</Text>
        </View>
      )}
    </View>
  );
};

// =============================================================================
// STYLES
// =============================================================================

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#f3f4f6',
  },
  
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  
  title: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6b7280',
    flex: 1,
    marginRight: 8,
  },
  
  titleSmall: {
    fontSize: 12,
  },
  
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  value: {
    fontSize: 28,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 4,
  },
  
  valueSmall: {
    fontSize: 24,
  },
  
  subtitle: {
    fontSize: 13,
    color: '#9ca3af',
    marginTop: 2,
  },
  
  trendContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    flexWrap: 'wrap',
  },
  
  trendBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 4,
    marginRight: 6,
  },
  
  trendValue: {
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 2,
  },
  
  trendLabel: {
    fontSize: 12,
    color: '#9ca3af',
  },
  
  // Skeleton loading styles
  skeletonText: {
    height: 14,
    backgroundColor: '#e5e7eb',
    borderRadius: 4,
  },
  
  skeletonValue: {
    height: 32,
    backgroundColor: '#e5e7eb',
    borderRadius: 6,
    marginTop: 8,
  },
});

// =============================================================================
// EXPORT
// =============================================================================

export default LoyaltyKPICard;

// Also export as named export for flexibility
export { LoyaltyKPICard };
export type { LoyaltyKPICardProps };