/**
 * =============================================================================
 * FILE 5: components/loyalty/LoyaltyRewardCard.tsx
 * =============================================================================
 * 
 * WHAT IS THIS COMPONENT?
 * -----------------------
 * A card that displays a loyalty reward that customers can redeem.
 * Used in: Rewards Management (admin), Customer Rewards View
 * 
 * WHY IS IT SEPARATE?
 * -------------------
 * 1. REUSABILITY: Used in multiple places (admin, customer view)
 * 2. VISUAL: Cards are more engaging than list items for rewards
 * 3. ACTIONS: Edit/Enable/Disable buttons built-in
 * 4. STATUS: Shows Active, Inactive, Expired, Sold Out
 * 
 * PROPS:
 * ------
 * - reward: LoyaltyReward      → Reward data object
 * - onEdit?: () => void        → Edit button handler
 * - onToggle?: () => void      → Enable/Disable handler
 * - onPress?: () => void       → Card tap handler (for customer view)
 * - isAdmin?: boolean          → Show admin actions (Edit/Toggle)
 * - showRedemptionCount?: bool → Show "X redeemed" text
 * 
 * USAGE:
 * ------
 * // Admin view with actions
 * <LoyaltyRewardCard
 *   reward={reward}
 *   isAdmin={true}
 *   onEdit={() => openEditModal(reward)}
 *   onToggle={() => toggleReward(reward.id)}
 * />
 * 
 * // Customer view (tap to redeem)
 * <LoyaltyRewardCard
 *   reward={reward}
 *   onPress={() => redeemReward(reward)}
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
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { 
  LoyaltyReward, 
  RewardType,
  REWARD_TYPE_LABELS 
} from '../../types/loyalty';

// =============================================================================
// TYPES
// =============================================================================

interface LoyaltyRewardCardProps {
  /** Reward data */
  reward: LoyaltyReward;
  
  /** Edit button handler (admin) */
  onEdit?: () => void;
  
  /** Enable/Disable toggle handler (admin) */
  onToggle?: () => void;
  
  /** Card tap handler (customer view) */
  onPress?: () => void;
  
  /** Show admin actions (Edit, Toggle) */
  isAdmin?: boolean;
  
  /** Show redemption count */
  showRedemptionCount?: boolean;
  
  /** Custom container style */
  style?: ViewStyle;
  
  /** Compact mode */
  compact?: boolean;
  
  /** Customer's current points (to show if affordable) */
  customerPoints?: number;
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Get icon for reward type
 */
const getRewardIcon = (type: RewardType): keyof typeof Ionicons.glyphMap => {
  const icons: Record<RewardType, keyof typeof Ionicons.glyphMap> = {
    free_item: 'fast-food-outline',
    discount_flat: 'pricetag-outline',
    discount_percent: 'trending-down-outline',
    free_delivery: 'bicycle-outline',
    upgrade: 'arrow-up-circle-outline',
  };
  return icons[type] || 'gift-outline';
};

/**
 * Get icon color based on reward type
 */
const getRewardColor = (type: RewardType): string => {
  const colors: Record<RewardType, string> = {
    free_item: '#22c55e',      // Green
    discount_flat: '#3b82f6',  // Blue
    discount_percent: '#8b5cf6', // Purple
    free_delivery: '#f59e0b',  // Orange
    upgrade: '#ec4899',        // Pink
  };
  return colors[type] || '#6b7280';
};

/**
 * Format reward value for display
 * 
 * Note: reward_value is a union type, so we cast to Record<string, any>
 * for safe property access since the actual shape depends on reward_type
 */
const formatRewardValue = (reward: LoyaltyReward): string => {
  const { reward_type, reward_value } = reward;
  
  // Cast to generic object for safe property access
  const value = reward_value as Record<string, any> | null;
  
  if (!value) return 'Reward';
  
  switch (reward_type) {
    case 'free_item':
      return value.menu_item_name || 'Free Item';
    case 'discount_flat':
      return `₹${value.amount || 0} off`;
    case 'discount_percent':
      const maxText = value.max_discount ? ` (max ₹${value.max_discount})` : '';
      return `${value.percent || 0}% off${maxText}`;
    case 'free_delivery':
      return 'Free Delivery';
    case 'upgrade':
      return `${value.from_item || ''} → ${value.to_item || ''}`;
    default:
      return 'Reward';
  }
};

/**
 * Get status badge info
 */
const getStatusBadge = (reward: LoyaltyReward): { 
  label: string; 
  color: string; 
  bgColor: string 
} => {
  if (!reward.is_active) {
    return { label: 'Inactive', color: '#6b7280', bgColor: '#f3f4f6' };
  }
  if (reward.is_expired) {
    return { label: 'Expired', color: '#dc2626', bgColor: '#fee2e2' };
  }
  if (reward.is_sold_out) {
    return { label: 'Sold Out', color: '#c2410c', bgColor: '#ffedd5' };
  }
  return { label: 'Active', color: '#15803d', bgColor: '#dcfce7' };
};

/**
 * Format remaining text
 */
const formatRemaining = (reward: LoyaltyReward): string | null => {
  if (reward.usage_limit === null) return null;
  const remaining = reward.remaining_redemptions || 0;
  return `${remaining} left`;
};

/**
 * Format validity period
 */
const formatValidity = (reward: LoyaltyReward): string | null => {
  if (!reward.valid_until) return null;
  
  const endDate = new Date(reward.valid_until);
  const now = new Date();
  const diffDays = Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  
  if (diffDays < 0) return 'Expired';
  if (diffDays === 0) return 'Ends today';
  if (diffDays === 1) return 'Ends tomorrow';
  if (diffDays <= 7) return `${diffDays} days left`;
  
  return `Until ${endDate.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}`;
};

// =============================================================================
// MAIN COMPONENT
// =============================================================================

const LoyaltyRewardCard: React.FC<LoyaltyRewardCardProps> = ({
  reward,
  onEdit,
  onToggle,
  onPress,
  isAdmin = false,
  showRedemptionCount = true,
  style,
  compact = false,
  customerPoints,
}) => {
  const statusBadge = getStatusBadge(reward);
  const rewardColor = getRewardColor(reward.reward_type);
  const rewardIcon = getRewardIcon(reward.reward_type);
  const remaining = formatRemaining(reward);
  const validity = formatValidity(reward);
  
  // Check if customer can afford this reward
  const canAfford = customerPoints !== undefined && customerPoints >= reward.points_required;
  const isAvailable = reward.is_available && (!customerPoints || canAfford);
  
  // Determine opacity for unavailable/inactive
  const cardOpacity = reward.is_active && !reward.is_expired ? 1 : 0.6;

  // Compact version for customer view
  if (compact) {
    return (
      <TouchableOpacity
        style={[
          styles.cardCompact, 
          { opacity: cardOpacity },
          !isAvailable && styles.cardUnavailable,
          style
        ]}
        onPress={onPress}
        activeOpacity={onPress ? 0.7 : 1}
        disabled={!onPress || !isAvailable}
      >
        {/* Icon */}
        <View style={[styles.iconCompact, { backgroundColor: `${rewardColor}15` }]}>
          <Ionicons name={rewardIcon} size={24} color={rewardColor} />
        </View>
        
        {/* Info */}
        <View style={styles.infoCompact}>
          <Text style={styles.nameCompact} numberOfLines={1}>{reward.name}</Text>
          <Text style={styles.typeCompact}>{formatRewardValue(reward)}</Text>
        </View>
        
        {/* Points */}
        <View style={styles.pointsCompact}>
          <Text style={[styles.pointsValueCompact, !canAfford && customerPoints !== undefined && styles.pointsInsufficient]}>
            {reward.points_required}
          </Text>
          <Text style={styles.pointsLabelCompact}>pts</Text>
        </View>
      </TouchableOpacity>
    );
  }

  // Full card
  return (
    <TouchableOpacity
      style={[styles.card, { opacity: cardOpacity }, style]}
      onPress={onPress}
      activeOpacity={onPress && !isAdmin ? 0.7 : 1}
      disabled={!onPress || isAdmin}
    >
      {/* Header: Icon + Status Badge */}
      <View style={styles.header}>
        <View style={[styles.iconContainer, { backgroundColor: `${rewardColor}15` }]}>
          <Ionicons name={rewardIcon} size={28} color={rewardColor} />
        </View>
        
        <View style={[styles.statusBadge, { backgroundColor: statusBadge.bgColor }]}>
          <Text style={[styles.statusText, { color: statusBadge.color }]}>
            {statusBadge.label}
          </Text>
        </View>
      </View>
      
      {/* Image (if available) */}
      {reward.image_url && (
        <Image
          source={{ uri: reward.image_url }}
          style={styles.image}
          resizeMode="cover"
        />
      )}
      
      {/* Name & Type */}
      <Text style={styles.name} numberOfLines={2}>{reward.name}</Text>
      <Text style={styles.type}>{REWARD_TYPE_LABELS[reward.reward_type]}</Text>
      
      {/* Description (if available) */}
      {reward.description && (
        <Text style={styles.description} numberOfLines={2}>
          {reward.description}
        </Text>
      )}
      
      {/* Value Display */}
      <View style={styles.valueContainer}>
        <Text style={styles.valueText}>{formatRewardValue(reward)}</Text>
      </View>
      
      {/* Points & Stats */}
      <View style={styles.statsRow}>
        <View style={styles.pointsContainer}>
          <Text style={styles.pointsValue}>{reward.points_required.toLocaleString()}</Text>
          <Text style={styles.pointsLabel}>points</Text>
        </View>
        
        {showRedemptionCount && (
          <Text style={styles.redemptionCount}>
            {reward.usage_count} redeemed
          </Text>
        )}
      </View>
      
      {/* Additional Info Row */}
      {(remaining || validity) && (
        <View style={styles.infoRow}>
          {remaining && (
            <View style={styles.infoBadge}>
              <Ionicons name="layers-outline" size={12} color="#6b7280" />
              <Text style={styles.infoText}>{remaining}</Text>
            </View>
          )}
          {validity && (
            <View style={styles.infoBadge}>
              <Ionicons name="calendar-outline" size={12} color="#6b7280" />
              <Text style={styles.infoText}>{validity}</Text>
            </View>
          )}
        </View>
      )}
      
      {/* Customer Points Indicator */}
      {customerPoints !== undefined && (
        <View style={[styles.affordBadge, canAfford ? styles.canAfford : styles.cannotAfford]}>
          <Ionicons 
            name={canAfford ? 'checkmark-circle' : 'close-circle'} 
            size={14} 
            color={canAfford ? '#15803d' : '#dc2626'} 
          />
          <Text style={[styles.affordText, { color: canAfford ? '#15803d' : '#dc2626' }]}>
            {canAfford ? 'You can redeem!' : `Need ${reward.points_required - customerPoints} more pts`}
          </Text>
        </View>
      )}
      
      {/* Admin Actions */}
      {isAdmin && (
        <View style={styles.actions}>
          {onEdit && (
            <TouchableOpacity style={styles.actionButton} onPress={onEdit}>
              <Ionicons name="pencil-outline" size={16} color="#1a73e8" />
              <Text style={styles.actionTextPrimary}>Edit</Text>
            </TouchableOpacity>
          )}
          {onToggle && (
            <TouchableOpacity 
              style={[styles.actionButton, styles.actionButtonSecondary]} 
              onPress={onToggle}
            >
              <Ionicons 
                name={reward.is_active ? 'pause-outline' : 'play-outline'} 
                size={16} 
                color="#6b7280" 
              />
              <Text style={styles.actionTextSecondary}>
                {reward.is_active ? 'Disable' : 'Enable'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}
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
  
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  
  image: {
    width: '100%',
    height: 120,
    borderRadius: 8,
    marginBottom: 12,
    backgroundColor: '#f3f4f6',
  },
  
  name: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 4,
  },
  
  type: {
    fontSize: 13,
    color: '#6b7280',
    marginBottom: 8,
  },
  
  description: {
    fontSize: 13,
    color: '#9ca3af',
    marginBottom: 12,
    lineHeight: 18,
  },
  
  valueContainer: {
    backgroundColor: '#f9fafb',
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
  },
  
  valueText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    textAlign: 'center',
  },
  
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
  },
  
  pointsContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  
  pointsValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1a73e8',
  },
  
  pointsLabel: {
    fontSize: 14,
    color: '#6b7280',
    marginLeft: 4,
  },
  
  redemptionCount: {
    fontSize: 13,
    color: '#9ca3af',
  },
  
  infoRow: {
    flexDirection: 'row',
    marginTop: 10,
    gap: 8,
  },
  
  infoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  
  infoText: {
    fontSize: 11,
    color: '#6b7280',
    marginLeft: 4,
  },
  
  affordBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    marginTop: 12,
  },
  
  canAfford: {
    backgroundColor: '#dcfce7',
  },
  
  cannotAfford: {
    backgroundColor: '#fee2e2',
  },
  
  affordText: {
    fontSize: 12,
    fontWeight: '500',
    marginLeft: 6,
  },
  
  // Admin Actions
  actions: {
    flexDirection: 'row',
    marginTop: 16,
    gap: 8,
  },
  
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#eff6ff',
  },
  
  actionButtonSecondary: {
    backgroundColor: '#f3f4f6',
  },
  
  actionTextPrimary: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1a73e8',
    marginLeft: 6,
  },
  
  actionTextSecondary: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6b7280',
    marginLeft: 6,
  },
  
  // Compact Card
  cardCompact: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 12,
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
  
  cardUnavailable: {
    opacity: 0.5,
  },
  
  iconCompact: {
    width: 44,
    height: 44,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  infoCompact: {
    flex: 1,
    marginLeft: 12,
  },
  
  nameCompact: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
  },
  
  typeCompact: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 2,
  },
  
  pointsCompact: {
    alignItems: 'flex-end',
  },
  
  pointsValueCompact: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1a73e8',
  },
  
  pointsInsufficient: {
    color: '#9ca3af',
  },
  
  pointsLabelCompact: {
    fontSize: 11,
    color: '#9ca3af',
  },
});

// =============================================================================
// EXPORT
// =============================================================================

export default LoyaltyRewardCard;

// Named exports
export { LoyaltyRewardCard };
export type { LoyaltyRewardCardProps };