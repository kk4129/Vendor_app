/**
 * =============================================================================
 * LoyaltyRewardCard.tsx - Reward Card Component
 * =============================================================================
 * 
 * Location: src/components/loyalty/LoyaltyRewardCard.tsx
 * 
 * Features:
 * - Reward type icon with colored background
 * - Reward name and description
 * - Points required badge
 * - Reward value display (formatted per type)
 * - Admin mode: Edit and Toggle buttons
 * - Customer mode: Redeem button with affordability check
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
import type { LoyaltyReward, RewardType } from '../../types/loyalty';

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

export interface LoyaltyRewardCardProps {
  /** Reward data */
  reward: LoyaltyReward;
  
  /** Admin mode - shows edit/toggle buttons */
  isAdmin?: boolean;
  
  /** Called when edit button is pressed (admin mode) */
  onEdit?: () => void;
  
  /** Called when toggle button is pressed (admin mode) */
  onToggle?: () => void;
  
  /** Called when redeem button is pressed (customer mode) */
  onRedeem?: () => void;
  
  /** Customer's current points (for affordability check in customer mode) */
  customerPoints?: number;
  
  /** Additional styles for container */
  style?: ViewStyle;
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

const getRewardTypeConfig = (type: RewardType | string) => {
  switch (type) {
    case 'free_item':
      return {
        icon: 'fast-food',
        color: COLORS.orange,
        bgColor: COLORS.orangeLight,
        label: 'Free Item',
      };
    case 'discount_flat':
      return {
        icon: 'pricetag',
        color: COLORS.blue,
        bgColor: COLORS.blueLight,
        label: 'Flat Discount',
      };
    case 'discount_percent':
      return {
        icon: 'trending-down',
        color: COLORS.purple,
        bgColor: COLORS.purpleLight,
        label: '% Discount',
      };
    case 'free_delivery':
      return {
        icon: 'bicycle',
        color: COLORS.green,
        bgColor: COLORS.greenLight,
        label: 'Free Delivery',
      };
    case 'upgrade':
      return {
        icon: 'arrow-up-circle',
        color: COLORS.yellow,
        bgColor: COLORS.yellowLight,
        label: 'Upgrade',
      };
    default:
      return {
        icon: 'gift',
        color: COLORS.gray500,
        bgColor: COLORS.gray100,
        label: 'Reward',
      };
  }
};

const formatRewardValue = (reward: LoyaltyReward): string => {
  const value = reward.reward_value as Record<string, any>;
  
  if (!value) return '';
  
  switch (reward.reward_type) {
    case 'discount_flat':
      return `₹${value.amount || 0} off`;
    case 'discount_percent':
      const percent = `${value.percent || 0}% off`;
      if (value.max_discount) {
        return `${percent} (max ₹${value.max_discount})`;
      }
      return percent;
    case 'free_item':
      return value.menu_item_name || value.item_name || 'Free item';
    case 'free_delivery':
      return 'Free delivery';
    case 'upgrade':
      return 'Free upgrade';
    default:
      return '';
  }
};

const formatNumber = (num: number | null | undefined): string => {
  if (num === null || num === undefined) return '0';
  return num.toLocaleString('en-IN');
};

// =============================================================================
// COMPONENT
// =============================================================================

const LoyaltyRewardCard: React.FC<LoyaltyRewardCardProps> = ({
  reward,
  isAdmin = false,
  onEdit,
  onToggle,
  onRedeem,
  customerPoints = 0,
  style,
}) => {
  const typeConfig = getRewardTypeConfig(reward.reward_type);
  const rewardValue = formatRewardValue(reward);
  const canAfford = customerPoints >= (reward.points_required || 0);
  const pointsNeeded = (reward.points_required || 0) - customerPoints;

  return (
    <View style={[styles.container, style]}>
      {/* Header Row */}
      <View style={styles.header}>
        {/* Type Icon */}
        <View style={[styles.iconContainer, { backgroundColor: typeConfig.bgColor }]}>
          <Ionicons name={typeConfig.icon as any} size={24} color={typeConfig.color} />
        </View>
        
        {/* Status Badge (Admin only) */}
        {isAdmin && (
          <View style={[
            styles.statusBadge,
            { backgroundColor: reward.is_active ? COLORS.greenLight : COLORS.gray100 }
          ]}>
            <View style={[
              styles.statusDot,
              { backgroundColor: reward.is_active ? COLORS.green : COLORS.gray400 }
            ]} />
            <Text style={[
              styles.statusText,
              { color: reward.is_active ? COLORS.green : COLORS.gray500 }
            ]}>
              {reward.is_active ? 'Active' : 'Inactive'}
            </Text>
          </View>
        )}
      </View>
      
      {/* Reward Name */}
      <Text style={styles.name} numberOfLines={2}>
        {reward.name || 'Reward'}
      </Text>
      
      {/* Reward Value */}
      <Text style={styles.value}>{rewardValue}</Text>
      
      {/* Description */}
      {reward.description && (
        <Text style={styles.description} numberOfLines={2}>
          {reward.description}
        </Text>
      )}
      
      {/* Points Required */}
      <View style={styles.pointsBadge}>
        <Ionicons name="star" size={14} color={COLORS.white} />
        <Text style={styles.pointsText}>
          {formatNumber(reward.points_required)} pts
        </Text>
      </View>
      
      {/* Type Badge */}
      <View style={[styles.typeBadge, { backgroundColor: typeConfig.bgColor }]}>
        <Text style={[styles.typeBadgeText, { color: typeConfig.color }]}>
          {typeConfig.label}
        </Text>
      </View>
      
      {/* Admin Actions */}
      {isAdmin && (
        <View style={styles.adminActions}>
          {onEdit && (
            <TouchableOpacity
              style={styles.editButton}
              onPress={onEdit}
              activeOpacity={0.7}
            >
              <Ionicons name="pencil" size={16} color={COLORS.blue} />
              <Text style={styles.editButtonText}>Edit</Text>
            </TouchableOpacity>
          )}
          
          {onToggle && (
            <TouchableOpacity
              style={[
                styles.toggleButton,
                { backgroundColor: reward.is_active ? COLORS.gray100 : COLORS.greenLight }
              ]}
              onPress={onToggle}
              activeOpacity={0.7}
            >
              <Ionicons
                name={reward.is_active ? 'eye-off' : 'eye'}
                size={16}
                color={reward.is_active ? COLORS.gray600 : COLORS.green}
              />
              <Text style={[
                styles.toggleButtonText,
                { color: reward.is_active ? COLORS.gray600 : COLORS.green }
              ]}>
                {reward.is_active ? 'Disable' : 'Enable'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}
      
      {/* Customer Redeem Button */}
      {!isAdmin && onRedeem && (
        <TouchableOpacity
          style={[
            styles.redeemButton,
            !canAfford && styles.redeemButtonDisabled
          ]}
          onPress={onRedeem}
          disabled={!canAfford}
          activeOpacity={0.7}
        >
          {canAfford ? (
            <>
              <Ionicons name="gift" size={16} color={COLORS.white} />
              <Text style={styles.redeemButtonText}>Redeem</Text>
            </>
          ) : (
            <Text style={styles.redeemButtonTextDisabled}>
              Need {formatNumber(pointsNeeded)} more pts
            </Text>
          )}
        </TouchableOpacity>
      )}
      
      {/* Usage Count (Admin only) */}
      {isAdmin && reward.usage_count !== undefined && (
        <Text style={styles.usageCount}>
          {reward.usage_count} redemption{reward.usage_count !== 1 ? 's' : ''}
        </Text>
      )}
    </View>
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
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  // Status Badge
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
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
  
  // Content
  name: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.gray900,
    marginBottom: 4,
    lineHeight: 20,
  },
  
  value: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.blue,
    marginBottom: 6,
  },
  
  description: {
    fontSize: 13,
    color: COLORS.gray500,
    marginBottom: 10,
    lineHeight: 18,
  },
  
  // Points Badge
  pointsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.blue,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    alignSelf: 'flex-start',
    gap: 4,
    marginBottom: 8,
  },
  
  pointsText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.white,
  },
  
  // Type Badge
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: 'flex-start',
    marginBottom: 12,
  },
  
  typeBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  
  // Admin Actions
  adminActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  
  editButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.blueLight,
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
  },
  
  editButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.blue,
  },
  
  toggleButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
  },
  
  toggleButtonText: {
    fontSize: 13,
    fontWeight: '600',
  },
  
  // Redeem Button
  redeemButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.blue,
    paddingVertical: 12,
    borderRadius: 8,
    gap: 6,
    marginTop: 4,
  },
  
  redeemButtonDisabled: {
    backgroundColor: COLORS.gray200,
  },
  
  redeemButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.white,
  },
  
  redeemButtonTextDisabled: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.gray500,
  },
  
  // Usage Count
  usageCount: {
    fontSize: 11,
    color: COLORS.gray400,
    textAlign: 'center',
    marginTop: 8,
  },
});

// =============================================================================
// EXPORT
// =============================================================================

export default LoyaltyRewardCard;