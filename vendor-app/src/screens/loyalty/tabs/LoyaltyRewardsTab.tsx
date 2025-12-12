/**
 * =============================================================================
 * LoyaltyRewardsTab.tsx - Rewards Tab Content
 * =============================================================================
 * 
 * Location: src/screens/loyalty/tabs/LoyaltyRewardsTab.tsx
 * 
 * Updated: December 11, 2025 - Fixed rewards.filter error by handling API response
 * 
 * Features:
 * - Rewards grid layout (2 cols mobile, 3 cols desktop)
 * - Filter by Active/Inactive status
 * - Create reward modal with all reward types
 * - Edit reward modal
 * - Toggle reward active status
 * - Pull to refresh
 * 
 * =============================================================================
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  useWindowDimensions,
  Modal,
  TextInput,
  ScrollView,
  Alert,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// Components - adjust path based on your structure
import LoyaltyRewardCard from '../../../components/loyalty/LoyaltyRewardCard';

// Services & Types - adjust path based on your structure
import { loyaltyAPI } from '../../../services/loyaltyService';
import type { LoyaltyReward, RewardType, CreateRewardRequest } from '../../../types/loyalty';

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

interface LoyaltyRewardsTabProps {
  restaurantId: string;
}

type StatusFilter = 'all' | 'active' | 'inactive';

// =============================================================================
// CONSTANTS
// =============================================================================

const REWARD_TYPES: { value: RewardType; label: string; icon: string }[] = [
  { value: 'free_item', label: 'Free Item', icon: 'fast-food-outline' },
  { value: 'discount_flat', label: 'Flat Discount', icon: 'pricetag-outline' },
  { value: 'discount_percent', label: '% Discount', icon: 'trending-down-outline' },
  { value: 'free_delivery', label: 'Free Delivery', icon: 'bicycle-outline' },
  { value: 'upgrade', label: 'Upgrade', icon: 'arrow-up-circle-outline' },
];

// =============================================================================
// HELPER FUNCTION
// =============================================================================

const showAlertMessage = (title: string, message: string) => {
  if (Platform.OS === 'web') {
    window.alert(`${title}: ${message}`);
  } else {
    Alert.alert(title, message);
  }
};

// =============================================================================
// REWARD FORM MODAL
// =============================================================================

interface RewardFormModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (data: CreateRewardRequest) => Promise<void>;
  reward?: LoyaltyReward;
}

const RewardFormModal: React.FC<RewardFormModalProps> = ({
  visible,
  onClose,
  onSubmit,
  reward,
}) => {
  const isEditing = !!reward;
  
  // Form state
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [rewardType, setRewardType] = useState<RewardType>('discount_flat');
  const [pointsRequired, setPointsRequired] = useState('');
  const [rewardValue, setRewardValue] = useState('');
  const [maxDiscount, setMaxDiscount] = useState('');
  const [menuItemName, setMenuItemName] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Reset form when modal opens/closes
  useEffect(() => {
    if (visible) {
      if (reward) {
        // Editing - populate form
        setName(reward.name || '');
        setDescription(reward.description || '');
        setRewardType(reward.reward_type || 'discount_flat');
        setPointsRequired(reward.points_required?.toString() || '');
        setIsActive(reward.is_active !== false);
        
        // Parse reward_value based on type
        const value = reward.reward_value as Record<string, any>;
        if (value) {
          if (reward.reward_type === 'discount_flat') {
            setRewardValue(value.amount?.toString() || '');
          } else if (reward.reward_type === 'discount_percent') {
            setRewardValue(value.percent?.toString() || '');
            setMaxDiscount(value.max_discount?.toString() || '');
          } else if (reward.reward_type === 'free_item') {
            setMenuItemName(value.menu_item_name || value.item_name || '');
          }
        }
      } else {
        // Creating - reset form
        setName('');
        setDescription('');
        setRewardType('discount_flat');
        setPointsRequired('');
        setRewardValue('');
        setMaxDiscount('');
        setMenuItemName('');
        setIsActive(true);
      }
      setErrors({});
    }
  }, [visible, reward]);

  // Validate form
  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};
    
    if (!name.trim()) {
      newErrors.name = 'Reward name is required';
    }
    
    const points = parseInt(pointsRequired, 10);
    if (!pointsRequired || isNaN(points) || points < 1) {
      newErrors.pointsRequired = 'Enter valid points (min 1)';
    }
    
    // Validate reward value based on type
    if (rewardType === 'discount_flat') {
      const value = parseFloat(rewardValue);
      if (!rewardValue || isNaN(value) || value <= 0) {
        newErrors.rewardValue = 'Enter valid discount amount';
      }
    } else if (rewardType === 'discount_percent') {
      const value = parseFloat(rewardValue);
      if (!rewardValue || isNaN(value) || value <= 0 || value > 100) {
        newErrors.rewardValue = 'Enter valid percentage (1-100)';
      }
    } else if (rewardType === 'free_item') {
      if (!menuItemName.trim()) {
        newErrors.menuItemName = 'Enter menu item name';
      }
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Build reward_value object based on type
  const buildRewardValue = (): Record<string, any> => {
    switch (rewardType) {
      case 'discount_flat':
        return { amount: parseFloat(rewardValue) };
      case 'discount_percent':
        const percentValue: Record<string, any> = { percent: parseFloat(rewardValue) };
        if (maxDiscount) {
          percentValue.max_discount = parseFloat(maxDiscount);
        }
        return percentValue;
      case 'free_item':
        return { menu_item_name: menuItemName.trim() };
      case 'free_delivery':
        return { free_delivery: true };
      case 'upgrade':
        return { upgrade: true };
      default:
        return {};
    }
  };

  // Handle submit
  const handleSubmit = async () => {
    if (!validateForm()) return;
    
    setIsSubmitting(true);
    
    try {
      const data: CreateRewardRequest = {
        name: name.trim(),
        description: description.trim() || undefined,
        reward_type: rewardType,
        points_required: parseInt(pointsRequired, 10),
        reward_value: buildRewardValue(),
        is_active: isActive,
      };
      
      await onSubmit(data);
      onClose();
    } catch (error: any) {
      showAlertMessage('Error', error.message || 'Failed to save reward');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={modalStyles.overlay}
      >
        <View style={modalStyles.container}>
          {/* Header */}
          <View style={modalStyles.header}>
            <Text style={modalStyles.title}>
              {isEditing ? 'Edit Reward' : 'Create Reward'}
            </Text>
            <TouchableOpacity
              onPress={onClose}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="close" size={24} color={COLORS.gray500} />
            </TouchableOpacity>
          </View>
          
          {/* Form Content */}
          <ScrollView
            style={modalStyles.content}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Name */}
            <View style={modalStyles.field}>
              <Text style={modalStyles.label}>Reward Name *</Text>
              <TextInput
                style={[modalStyles.input, errors.name && modalStyles.inputError]}
                placeholder="e.g., ₹50 Off Your Order"
                placeholderTextColor={COLORS.gray400}
                value={name}
                onChangeText={setName}
              />
              {errors.name && <Text style={modalStyles.error}>{errors.name}</Text>}
            </View>
            
            {/* Description */}
            <View style={modalStyles.field}>
              <Text style={modalStyles.label}>Description</Text>
              <TextInput
                style={[modalStyles.input, modalStyles.textArea]}
                placeholder="Optional description for customers..."
                placeholderTextColor={COLORS.gray400}
                value={description}
                onChangeText={setDescription}
                multiline
                numberOfLines={2}
                textAlignVertical="top"
              />
            </View>
            
            {/* Reward Type */}
            <View style={modalStyles.field}>
              <Text style={modalStyles.label}>Reward Type *</Text>
              <View style={modalStyles.typeGrid}>
                {REWARD_TYPES.map((type) => (
                  <TouchableOpacity
                    key={type.value}
                    style={[
                      modalStyles.typeBtn,
                      rewardType === type.value && modalStyles.typeBtnActive,
                    ]}
                    onPress={() => setRewardType(type.value)}
                    activeOpacity={0.7}
                  >
                    <Ionicons
                      name={type.icon as any}
                      size={18}
                      color={rewardType === type.value ? COLORS.blue : COLORS.gray500}
                    />
                    <Text style={[
                      modalStyles.typeBtnText,
                      rewardType === type.value && modalStyles.typeBtnTextActive,
                    ]}>
                      {type.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            
            {/* Points Required */}
            <View style={modalStyles.field}>
              <Text style={modalStyles.label}>Points Required *</Text>
              <TextInput
                style={[modalStyles.input, errors.pointsRequired && modalStyles.inputError]}
                placeholder="e.g., 100"
                placeholderTextColor={COLORS.gray400}
                keyboardType="number-pad"
                value={pointsRequired}
                onChangeText={setPointsRequired}
              />
              {errors.pointsRequired && (
                <Text style={modalStyles.error}>{errors.pointsRequired}</Text>
              )}
            </View>
            
            {/* Dynamic Value Input based on Type */}
            {rewardType === 'discount_flat' && (
              <View style={modalStyles.field}>
                <Text style={modalStyles.label}>Discount Amount (₹) *</Text>
                <TextInput
                  style={[modalStyles.input, errors.rewardValue && modalStyles.inputError]}
                  placeholder="e.g., 50"
                  placeholderTextColor={COLORS.gray400}
                  keyboardType="number-pad"
                  value={rewardValue}
                  onChangeText={setRewardValue}
                />
                {errors.rewardValue && (
                  <Text style={modalStyles.error}>{errors.rewardValue}</Text>
                )}
              </View>
            )}
            
            {rewardType === 'discount_percent' && (
              <>
                <View style={modalStyles.field}>
                  <Text style={modalStyles.label}>Discount Percentage (%) *</Text>
                  <TextInput
                    style={[modalStyles.input, errors.rewardValue && modalStyles.inputError]}
                    placeholder="e.g., 10"
                    placeholderTextColor={COLORS.gray400}
                    keyboardType="number-pad"
                    value={rewardValue}
                    onChangeText={setRewardValue}
                  />
                  {errors.rewardValue && (
                    <Text style={modalStyles.error}>{errors.rewardValue}</Text>
                  )}
                </View>
                <View style={modalStyles.field}>
                  <Text style={modalStyles.label}>Maximum Discount (₹)</Text>
                  <TextInput
                    style={modalStyles.input}
                    placeholder="e.g., 100 (optional)"
                    placeholderTextColor={COLORS.gray400}
                    keyboardType="number-pad"
                    value={maxDiscount}
                    onChangeText={setMaxDiscount}
                  />
                  <Text style={modalStyles.hint}>
                    Leave empty for no maximum limit
                  </Text>
                </View>
              </>
            )}
            
            {rewardType === 'free_item' && (
              <View style={modalStyles.field}>
                <Text style={modalStyles.label}>Menu Item Name *</Text>
                <TextInput
                  style={[modalStyles.input, errors.menuItemName && modalStyles.inputError]}
                  placeholder="e.g., Mango Lassi"
                  placeholderTextColor={COLORS.gray400}
                  value={menuItemName}
                  onChangeText={setMenuItemName}
                />
                {errors.menuItemName && (
                  <Text style={modalStyles.error}>{errors.menuItemName}</Text>
                )}
              </View>
            )}
            
            {(rewardType === 'free_delivery' || rewardType === 'upgrade') && (
              <View style={modalStyles.infoBox}>
                <Ionicons name="information-circle" size={20} color={COLORS.blue} />
                <Text style={modalStyles.infoText}>
                  {rewardType === 'free_delivery'
                    ? 'Customer will get free delivery on their order when they redeem this reward.'
                    : 'Customer can upgrade their order (e.g., size upgrade) when they redeem this reward.'}
                </Text>
              </View>
            )}
            
            {/* Active Toggle */}
            <View style={modalStyles.toggleRow}>
              <View>
                <Text style={modalStyles.toggleLabel}>Active</Text>
                <Text style={modalStyles.toggleSubtext}>
                  Customers can redeem this reward
                </Text>
              </View>
              <TouchableOpacity
                style={[modalStyles.toggle, isActive && modalStyles.toggleActive]}
                onPress={() => setIsActive(!isActive)}
                activeOpacity={0.8}
              >
                <View style={[
                  modalStyles.toggleKnob,
                  isActive && modalStyles.toggleKnobActive
                ]} />
              </TouchableOpacity>
            </View>
            
            {/* Bottom padding for scroll */}
            <View style={{ height: 20 }} />
          </ScrollView>
          
          {/* Actions */}
          <View style={modalStyles.actions}>
            <TouchableOpacity
              style={modalStyles.cancelBtn}
              onPress={onClose}
              disabled={isSubmitting}
              activeOpacity={0.7}
            >
              <Text style={modalStyles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[modalStyles.submitBtn, isSubmitting && modalStyles.submitBtnDisabled]}
              onPress={handleSubmit}
              disabled={isSubmitting}
              activeOpacity={0.7}
            >
              {isSubmitting ? (
                <ActivityIndicator color={COLORS.white} size="small" />
              ) : (
                <Text style={modalStyles.submitBtnText}>
                  {isEditing ? 'Save Changes' : 'Create Reward'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

// Modal Styles
const modalStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gray100,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.gray900,
  },
  content: {
    padding: 16,
    maxHeight: 500,
  },
  field: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.gray700,
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.gray200,
    borderRadius: 10,
    padding: 14,
    fontSize: 15,
    color: COLORS.gray900,
    backgroundColor: COLORS.white,
  },
  inputError: {
    borderColor: COLORS.red,
  },
  error: {
    fontSize: 12,
    color: COLORS.red,
    marginTop: 4,
  },
  hint: {
    fontSize: 12,
    color: COLORS.gray500,
    marginTop: 4,
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  typeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  typeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.gray200,
    gap: 6,
    backgroundColor: COLORS.white,
  },
  typeBtnActive: {
    borderColor: COLORS.blue,
    backgroundColor: COLORS.blueLight,
  },
  typeBtnText: {
    fontSize: 12,
    color: COLORS.gray600,
  },
  typeBtnTextActive: {
    color: COLORS.blue,
    fontWeight: '600',
  },
  infoBox: {
    flexDirection: 'row',
    backgroundColor: COLORS.blueLight,
    padding: 12,
    borderRadius: 8,
    gap: 10,
    marginBottom: 16,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.gray700,
    lineHeight: 18,
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.gray100,
    marginTop: 8,
  },
  toggleLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.gray900,
  },
  toggleSubtext: {
    fontSize: 12,
    color: COLORS.gray500,
    marginTop: 2,
  },
  toggle: {
    width: 50,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.gray200,
    padding: 2,
    justifyContent: 'center',
  },
  toggleActive: {
    backgroundColor: COLORS.green,
  },
  toggleKnob: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.white,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  toggleKnobActive: {
    transform: [{ translateX: 22 }],
  },
  actions: {
    flexDirection: 'row',
    padding: 16,
    paddingBottom: Platform.OS === 'ios' ? 32 : 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.gray100,
    gap: 12,
  },
  cancelBtn: {
    flex: 1,
    padding: 14,
    borderRadius: 10,
    backgroundColor: COLORS.gray100,
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.gray600,
  },
  submitBtn: {
    flex: 1,
    padding: 14,
    borderRadius: 10,
    backgroundColor: COLORS.blue,
    alignItems: 'center',
  },
  submitBtnDisabled: {
    opacity: 0.7,
  },
  submitBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.white,
  },
});

// =============================================================================
// MAIN COMPONENT
// =============================================================================

const LoyaltyRewardsTab: React.FC<LoyaltyRewardsTabProps> = ({ restaurantId }) => {
  const { width } = useWindowDimensions();
  const numColumns = width >= 1024 ? 3 : 2;
  
  // Data state - IMPORTANT: Initialize as empty array
  const [rewards, setRewards] = useState<LoyaltyReward[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  
  // UI state
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingReward, setEditingReward] = useState<LoyaltyReward | null>(null);

  // Filtered rewards - SAFE: Always use array with fallback
  const rewardsArray = Array.isArray(rewards) ? rewards : [];
  
  const filteredRewards = rewardsArray.filter((r) => {
    if (statusFilter === 'all') return true;
    if (statusFilter === 'active') return r.is_active;
    if (statusFilter === 'inactive') return !r.is_active;
    return true;
  });

  // Counts - SAFE: Use rewardsArray
  const activeCount = rewardsArray.filter(r => r.is_active).length;
  const inactiveCount = rewardsArray.filter(r => !r.is_active).length;

  // Load rewards
  // Load rewards
const loadRewards = useCallback(async (refresh = false) => {
  if (refresh) {
    setIsRefreshing(true);
  } else {
    setIsLoading(true);
  }
  
  try {
    const response = await loyaltyAPI.getRewards(restaurantId);
    
    // Handle different response formats safely
    let data: LoyaltyReward[] = [];
    
    // Cast response to any to handle different API response formats
    const res = response as any;
    
    if (Array.isArray(res)) {
      // Response is directly an array
      data = res;
    } else if (res && Array.isArray(res.data)) {
      // Response has data property that is an array
      data = res.data;
    } else if (res && Array.isArray(res.rewards)) {
      // Response has rewards property that is an array
      data = res.rewards;
    } else {
      console.warn('Unexpected rewards response format:', res);
      data = [];
    }
    
    setRewards(data);
  } catch (error) {
    console.error('Failed to load rewards:', error);
    setRewards([]); // Reset to empty array on error
    showAlertMessage('Error', 'Failed to load rewards');
  } finally {
    setIsLoading(false);
    setIsRefreshing(false);
  }
}, [restaurantId]);

  // Initial load
  useEffect(() => {
    loadRewards();
  }, [loadRewards]);

  // Create reward
  const handleCreateReward = async (data: CreateRewardRequest) => {
    await loyaltyAPI.createReward(restaurantId, data);
    loadRewards(true);
  };

  // Update reward
  const handleUpdateReward = async (data: CreateRewardRequest) => {
    if (!editingReward) return;
    await loyaltyAPI.updateReward(restaurantId, editingReward.id, data);
    loadRewards(true);
  };

  // Toggle reward active status
  const handleToggleReward = async (reward: LoyaltyReward) => {
    const action = reward.is_active ? 'disable' : 'enable';
    const actionTitle = reward.is_active ? 'Disable' : 'Enable';
    
    const confirmAction = async () => {
      try {
        await loyaltyAPI.updateReward(restaurantId, reward.id, {
          is_active: !reward.is_active,
        });
        loadRewards(true);
      } catch (error) {
        showAlertMessage('Error', 'Failed to update reward');
      }
    };

    if (Platform.OS === 'web') {
      const confirmed = window.confirm(
        `Are you sure you want to ${action} "${reward.name}"?`
      );
      if (confirmed) {
        confirmAction();
      }
    } else {
      Alert.alert(
        `${actionTitle} Reward`,
        `Are you sure you want to ${action} "${reward.name}"?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: actionTitle,
            style: reward.is_active ? 'destructive' : 'default',
            onPress: confirmAction,
          },
        ]
      );
    }
  };

  // Open edit modal
  const handleEditPress = (reward: LoyaltyReward) => {
    setEditingReward(reward);
    setShowFormModal(true);
  };

  // Open create modal
  const handleAddPress = () => {
    setEditingReward(null);
    setShowFormModal(true);
  };

  // Close modal
  const handleCloseModal = () => {
    setShowFormModal(false);
    setEditingReward(null);
  };

  // Render header
  const renderHeader = () => (
    <View style={styles.headerSection}>
      <View style={styles.headerRow}>
        <Text style={styles.headerTitle}>{rewardsArray.length} Rewards</Text>
        <TouchableOpacity
          style={styles.addButton}
          onPress={handleAddPress}
          activeOpacity={0.7}
        >
          <Ionicons name="add" size={20} color={COLORS.white} />
          <Text style={styles.addButtonText}>Add Reward</Text>
        </TouchableOpacity>
      </View>
      
      <View style={styles.filterChips}>
        <TouchableOpacity
          style={[
            styles.filterChip,
            statusFilter === 'all' && styles.filterChipActive,
          ]}
          onPress={() => setStatusFilter('all')}
          activeOpacity={0.7}
        >
          <Text style={[
            styles.filterChipText,
            statusFilter === 'all' && styles.filterChipTextActive,
          ]}>
            All ({rewardsArray.length})
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[
            styles.filterChip,
            statusFilter === 'active' && styles.filterChipActive,
          ]}
          onPress={() => setStatusFilter('active')}
          activeOpacity={0.7}
        >
          <Text style={[
            styles.filterChipText,
            statusFilter === 'active' && styles.filterChipTextActive,
          ]}>
            Active ({activeCount})
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[
            styles.filterChip,
            statusFilter === 'inactive' && styles.filterChipActive,
          ]}
          onPress={() => setStatusFilter('inactive')}
          activeOpacity={0.7}
        >
          <Text style={[
            styles.filterChipText,
            statusFilter === 'inactive' && styles.filterChipTextActive,
          ]}>
            Inactive ({inactiveCount})
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  // Render reward item
  const renderItem = ({ item, index }: { item: LoyaltyReward; index: number }) => (
    <View style={[
      styles.rewardCardWrapper,
      index % numColumns !== numColumns - 1 && styles.rewardCardWrapperMargin,
    ]}>
      <LoyaltyRewardCard
        reward={item}
        isAdmin
        onEdit={() => handleEditPress(item)}
        onToggle={() => handleToggleReward(item)}
        style={styles.rewardCard}
      />
    </View>
  );

  // Render empty state
  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <Ionicons name="gift-outline" size={64} color={COLORS.gray300} />
      <Text style={styles.emptyTitle}>
        {statusFilter !== 'all' ? 'No rewards found' : 'No rewards yet'}
      </Text>
      <Text style={styles.emptySubtitle}>
        {statusFilter !== 'all'
          ? 'Try changing the filter'
          : 'Create your first reward for customers to redeem'}
      </Text>
      {statusFilter === 'all' && (
        <TouchableOpacity
          style={styles.emptyButton}
          onPress={handleAddPress}
          activeOpacity={0.7}
        >
          <Ionicons name="add" size={18} color={COLORS.white} />
          <Text style={styles.emptyButtonText}>Create Reward</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  // Loading state
  if (isLoading && rewardsArray.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={COLORS.blue} />
        <Text style={styles.loadingText}>Loading rewards...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={filteredRewards}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmpty}
        ListFooterComponent={<View style={{ height: 24 }} />}
        contentContainerStyle={[
          styles.listContent,
          filteredRewards.length === 0 && styles.listContentEmpty,
        ]}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => loadRewards(true)}
            colors={[COLORS.blue]}
            tintColor={COLORS.blue}
          />
        }
        numColumns={numColumns}
        key={`rewards-${numColumns}`}
        showsVerticalScrollIndicator={false}
      />
      
      {/* Create/Edit Modal */}
      <RewardFormModal
        visible={showFormModal}
        onClose={handleCloseModal}
        onSubmit={editingReward ? handleUpdateReward : handleCreateReward}
        reward={editingReward || undefined}
      />
    </View>
  );
};

// =============================================================================
// STYLES
// =============================================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.gray50,
  },
  
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: COLORS.gray500,
  },
  
  // Header Section
  headerSection: {
    backgroundColor: COLORS.white,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gray100,
  },
  
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  
  headerTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.gray900,
  },
  
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.blue,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
  },
  
  addButtonText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '600',
  },
  
  // Filter Chips
  filterChips: {
    flexDirection: 'row',
    gap: 8,
  },
  
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: COLORS.gray100,
  },
  
  filterChipActive: {
    backgroundColor: COLORS.blue,
  },
  
  filterChipText: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.gray600,
  },
  
  filterChipTextActive: {
    color: COLORS.white,
  },
  
  // List
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  
  listContentEmpty: {
    flex: 1,
  },
  
  // Reward Card Wrapper
  rewardCardWrapper: {
    flex: 1,
    marginBottom: 12,
  },
  
  rewardCardWrapperMargin: {
    marginRight: 12,
  },
  
  rewardCard: {
    flex: 1,
  },
  
  // Empty State
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 24,
  },
  
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.gray500,
    marginTop: 16,
    textAlign: 'center',
  },
  
  emptySubtitle: {
    fontSize: 14,
    color: COLORS.gray400,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  
  emptyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.blue,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 20,
    gap: 6,
  },
  
  emptyButtonText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '600',
  },
});

export default LoyaltyRewardsTab;