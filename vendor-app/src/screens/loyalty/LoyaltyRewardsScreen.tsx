/**
 * =============================================================================
 * FILE 9: screens/loyalty/LoyaltyRewardsScreen.tsx
 * =============================================================================
 * 
 * WHAT IS THIS SCREEN?
 * --------------------
 * Rewards management screen for the Loyalty Program.
 * Admin can create, edit, enable/disable, and manage rewards catalog.
 * 
 * FEATURES:
 * ---------
 * - View all rewards in grid/list layout
 * - Filter by status (Active, Inactive, All)
 * - Create new rewards with modal form
 * - Edit existing rewards
 * - Enable/Disable rewards
 * - Pull to refresh
 * - Responsive grid (2 cols mobile, 3 cols tablet)
 * 
 * DATA SOURCES:
 * -------------
 * - GET /loyalty/{restaurant_id}/rewards → Rewards list
 * - POST /loyalty/{restaurant_id}/rewards → Create reward
 * - PUT /loyalty/{restaurant_id}/rewards/{id} → Update reward
 * - DELETE /loyalty/{restaurant_id}/rewards/{id} → Deactivate reward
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

// Components
import LoyaltyRewardCard from '../../components/loyalty/LoyaltyRewardCard';

// Services & Types
import { loyaltyAPI } from '../../services/loyaltyService';
import {
  LoyaltyReward,
  RewardType,
  CreateRewardRequest,
  REWARD_TYPE_LABELS,
} from '../../types/loyalty';

// =============================================================================
// TYPES
// =============================================================================

interface LoyaltyRewardsScreenProps {
  /** Restaurant ID */
  restaurantId: string;
  
  /** Navigation prop */
  navigation?: any;
  
  /** Callback to navigate */
  onNavigate?: (screen: string, params?: any) => void;
  
  /** Callback to go back */
  onBack?: () => void;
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
  { value: 'upgrade', label: 'Item Upgrade', icon: 'arrow-up-circle-outline' },
];

// =============================================================================
// REWARD FORM MODAL
// =============================================================================

interface RewardFormModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (data: CreateRewardRequest) => Promise<void>;
  reward?: LoyaltyReward; // If editing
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
  const [usageLimit, setUsageLimit] = useState('');
  const [isActive, setIsActive] = useState(true);
  
  // UI state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Initialize form when modal opens
  useEffect(() => {
    if (visible) {
      if (reward) {
        // Editing - populate form
        setName(reward.name);
        setDescription(reward.description || '');
        setRewardType(reward.reward_type);
        setPointsRequired(reward.points_required.toString());
        setIsActive(reward.is_active);
        setUsageLimit(reward.usage_limit?.toString() || '');
        
        // Set reward value based on type
        const value = reward.reward_value as Record<string, any>;
        if (value) {
          if (reward.reward_type === 'discount_flat') {
            setRewardValue(value.amount?.toString() || '');
          } else if (reward.reward_type === 'discount_percent') {
            setRewardValue(value.percent?.toString() || '');
            setMaxDiscount(value.max_discount?.toString() || '');
          } else if (reward.reward_type === 'free_item') {
            setMenuItemName(value.menu_item_name || '');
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
        setUsageLimit('');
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
      newErrors.pointsRequired = 'Enter valid points (minimum 1)';
    }
    
    if (rewardType === 'discount_flat' || rewardType === 'discount_percent') {
      const value = parseFloat(rewardValue);
      if (!rewardValue || isNaN(value) || value <= 0) {
        newErrors.rewardValue = 'Enter valid discount value';
      }
      if (rewardType === 'discount_percent' && value > 100) {
        newErrors.rewardValue = 'Percentage cannot exceed 100%';
      }
    }
    
    if (rewardType === 'free_item' && !menuItemName.trim()) {
      newErrors.menuItemName = 'Enter the menu item name';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Build reward value object based on type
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
        return {};
      case 'upgrade':
        return {};
      default:
        return {};
    }
  };

  // Handle submit
  const handleSubmit = async () => {
    if (!validateForm()) return;
    
    setIsSubmitting(true);
    
    try {
      // Always build a complete request with all required fields
      const data: CreateRewardRequest = {
        name: name.trim(),
        description: description.trim() || undefined,
        reward_type: rewardType,
        points_required: parseInt(pointsRequired, 10),
        reward_value: buildRewardValue(),
        is_active: isActive,
        usage_limit: usageLimit ? parseInt(usageLimit, 10) : undefined,
      };
      
      await onSubmit(data);
      onClose();
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to save reward');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Render value input based on reward type
  const renderValueInput = () => {
    switch (rewardType) {
      case 'discount_flat':
        return (
          <View style={modalStyles.field}>
            <Text style={modalStyles.label}>Discount Amount (₹) *</Text>
            <View style={[modalStyles.inputContainer, errors.rewardValue && modalStyles.inputError]}>
              <Text style={modalStyles.inputPrefix}>₹</Text>
              <TextInput
                style={modalStyles.input}
                placeholder="50"
                placeholderTextColor="#9ca3af"
                keyboardType="number-pad"
                value={rewardValue}
                onChangeText={setRewardValue}
              />
            </View>
            {errors.rewardValue && <Text style={modalStyles.errorText}>{errors.rewardValue}</Text>}
          </View>
        );
      
      case 'discount_percent':
        return (
          <>
            <View style={modalStyles.field}>
              <Text style={modalStyles.label}>Discount Percentage (%) *</Text>
              <View style={[modalStyles.inputContainer, errors.rewardValue && modalStyles.inputError]}>
                <TextInput
                  style={modalStyles.input}
                  placeholder="10"
                  placeholderTextColor="#9ca3af"
                  keyboardType="number-pad"
                  value={rewardValue}
                  onChangeText={setRewardValue}
                />
                <Text style={modalStyles.inputSuffix}>%</Text>
              </View>
              {errors.rewardValue && <Text style={modalStyles.errorText}>{errors.rewardValue}</Text>}
            </View>
            
            <View style={modalStyles.field}>
              <Text style={modalStyles.label}>Max Discount (₹) - Optional</Text>
              <View style={modalStyles.inputContainer}>
                <Text style={modalStyles.inputPrefix}>₹</Text>
                <TextInput
                  style={modalStyles.input}
                  placeholder="100"
                  placeholderTextColor="#9ca3af"
                  keyboardType="number-pad"
                  value={maxDiscount}
                  onChangeText={setMaxDiscount}
                />
              </View>
            </View>
          </>
        );
      
      case 'free_item':
        return (
          <View style={modalStyles.field}>
            <Text style={modalStyles.label}>Menu Item Name *</Text>
            <TextInput
              style={[modalStyles.textInput, errors.menuItemName && modalStyles.inputError]}
              placeholder="e.g., Mango Lassi"
              placeholderTextColor="#9ca3af"
              value={menuItemName}
              onChangeText={setMenuItemName}
            />
            {errors.menuItemName && <Text style={modalStyles.errorText}>{errors.menuItemName}</Text>}
          </View>
        );
      
      case 'free_delivery':
        return (
          <View style={modalStyles.infoBox}>
            <Ionicons name="information-circle-outline" size={20} color="#0369a1" />
            <Text style={modalStyles.infoText}>
              Customer will get free delivery when redeeming this reward.
            </Text>
          </View>
        );
      
      case 'upgrade':
        return (
          <View style={modalStyles.infoBox}>
            <Ionicons name="information-circle-outline" size={20} color="#0369a1" />
            <Text style={modalStyles.infoText}>
              Upgrade rewards allow customers to upgrade an item (e.g., Small → Large).
              Configure specific items during order processing.
            </Text>
          </View>
        );
      
      default:
        return null;
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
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
            <TouchableOpacity onPress={onClose} style={modalStyles.closeButton}>
              <Ionicons name="close" size={24} color="#6b7280" />
            </TouchableOpacity>
          </View>
          
          <ScrollView style={modalStyles.content} showsVerticalScrollIndicator={false}>
            {/* Reward Name */}
            <View style={modalStyles.field}>
              <Text style={modalStyles.label}>Reward Name *</Text>
              <TextInput
                style={[modalStyles.textInput, errors.name && modalStyles.inputError]}
                placeholder="e.g., ₹50 Off Your Order"
                placeholderTextColor="#9ca3af"
                value={name}
                onChangeText={setName}
                maxLength={100}
              />
              {errors.name && <Text style={modalStyles.errorText}>{errors.name}</Text>}
            </View>
            
            {/* Description */}
            <View style={modalStyles.field}>
              <Text style={modalStyles.label}>Description (Optional)</Text>
              <TextInput
                style={[modalStyles.textInput, modalStyles.textArea]}
                placeholder="Brief description of the reward..."
                placeholderTextColor="#9ca3af"
                value={description}
                onChangeText={setDescription}
                multiline
                numberOfLines={2}
                maxLength={200}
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
                      modalStyles.typeButton,
                      rewardType === type.value && modalStyles.typeButtonActive,
                    ]}
                    onPress={() => setRewardType(type.value)}
                  >
                    <Ionicons 
                      name={type.icon as any} 
                      size={20} 
                      color={rewardType === type.value ? '#1a73e8' : '#6b7280'} 
                    />
                    <Text style={[
                      modalStyles.typeButtonText,
                      rewardType === type.value && modalStyles.typeButtonTextActive,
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
              <View style={[modalStyles.inputContainer, errors.pointsRequired && modalStyles.inputError]}>
                <Ionicons name="star-outline" size={18} color="#9ca3af" style={modalStyles.inputIcon} />
                <TextInput
                  style={modalStyles.input}
                  placeholder="100"
                  placeholderTextColor="#9ca3af"
                  keyboardType="number-pad"
                  value={pointsRequired}
                  onChangeText={setPointsRequired}
                />
                <Text style={modalStyles.inputSuffix}>pts</Text>
              </View>
              {errors.pointsRequired && <Text style={modalStyles.errorText}>{errors.pointsRequired}</Text>}
            </View>
            
            {/* Dynamic Value Input */}
            {renderValueInput()}
            
            {/* Usage Limit */}
            <View style={modalStyles.field}>
              <Text style={modalStyles.label}>Usage Limit (Optional)</Text>
              <View style={modalStyles.inputContainer}>
                <TextInput
                  style={modalStyles.input}
                  placeholder="Unlimited"
                  placeholderTextColor="#9ca3af"
                  keyboardType="number-pad"
                  value={usageLimit}
                  onChangeText={setUsageLimit}
                />
              </View>
              <Text style={modalStyles.helperText}>
                Leave empty for unlimited redemptions
              </Text>
            </View>
            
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
              >
                <View style={[modalStyles.toggleKnob, isActive && modalStyles.toggleKnobActive]} />
              </TouchableOpacity>
            </View>
          </ScrollView>
          
          {/* Actions */}
          <View style={modalStyles.actions}>
            <TouchableOpacity
              style={modalStyles.cancelButton}
              onPress={onClose}
              disabled={isSubmitting}
            >
              <Text style={modalStyles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[modalStyles.submitButton, isSubmitting && modalStyles.submitButtonDisabled]}
              onPress={handleSubmit}
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <Text style={modalStyles.submitButtonText}>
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

// Modal styles
const modalStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: '#ffffff',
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
    borderBottomColor: '#f3f4f6',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },
  closeButton: {
    padding: 4,
  },
  content: {
    padding: 16,
  },
  field: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 10,
    padding: 14,
    fontSize: 15,
    color: '#111827',
  },
  textArea: {
    minHeight: 70,
    textAlignVertical: 'top',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 10,
  },
  inputIcon: {
    marginLeft: 12,
  },
  inputPrefix: {
    fontSize: 15,
    color: '#6b7280',
    marginLeft: 14,
  },
  inputSuffix: {
    fontSize: 15,
    color: '#6b7280',
    marginRight: 14,
  },
  input: {
    flex: 1,
    padding: 14,
    fontSize: 15,
    color: '#111827',
  },
  inputError: {
    borderColor: '#ef4444',
  },
  errorText: {
    fontSize: 12,
    color: '#ef4444',
    marginTop: 4,
  },
  helperText: {
    fontSize: 12,
    color: '#9ca3af',
    marginTop: 4,
  },
  typeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  typeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    gap: 6,
  },
  typeButtonActive: {
    borderColor: '#1a73e8',
    backgroundColor: '#eff6ff',
  },
  typeButtonText: {
    fontSize: 13,
    color: '#6b7280',
  },
  typeButtonTextActive: {
    color: '#1a73e8',
    fontWeight: '600',
  },
  infoBox: {
    flexDirection: 'row',
    backgroundColor: '#f0f9ff',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    gap: 8,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    color: '#0369a1',
    lineHeight: 18,
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
    marginTop: 8,
  },
  toggleLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
  },
  toggleSubtext: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 2,
  },
  toggle: {
    width: 50,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#e5e7eb',
    padding: 2,
  },
  toggleActive: {
    backgroundColor: '#22c55e',
  },
  toggleKnob: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#ffffff',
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
    borderTopColor: '#f3f4f6',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    padding: 16,
    borderRadius: 10,
    backgroundColor: '#f3f4f6',
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6b7280',
  },
  submitButton: {
    flex: 1,
    padding: 16,
    borderRadius: 10,
    backgroundColor: '#1a73e8',
    alignItems: 'center',
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
  },
});

// =============================================================================
// MAIN COMPONENT
// =============================================================================

const LoyaltyRewardsScreen: React.FC<LoyaltyRewardsScreenProps> = ({
  restaurantId,
  navigation,
  onNavigate,
  onBack,
}) => {
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;
  const numColumns = isTablet ? 3 : 2;
  
  // Data state
  const [rewards, setRewards] = useState<LoyaltyReward[]>([]);
  
  // Filter state
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  
  // UI state
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  
  // Modal state
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingReward, setEditingReward] = useState<LoyaltyReward | null>(null);

  // Filter rewards based on status
  const filteredRewards = rewards.filter((reward) => {
    if (statusFilter === 'all') return true;
    if (statusFilter === 'active') return reward.is_active;
    if (statusFilter === 'inactive') return !reward.is_active;
    return true;
  });

  // Count by status
  const activeCount = rewards.filter((r) => r.is_active).length;
  const inactiveCount = rewards.filter((r) => !r.is_active).length;

  // Load rewards
  const loadRewards = useCallback(async (refresh = false) => {
    if (refresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    
    try {
      const response = await loyaltyAPI.getRewards(restaurantId);
      setRewards(response.data || []);
    } catch (error) {
      console.error('Failed to load rewards:', error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [restaurantId]);

  // Initial load
  useEffect(() => {
    loadRewards();
  }, [loadRewards]);

  // Handle create reward
  const handleCreateReward = async (data: CreateRewardRequest) => {
    await loyaltyAPI.createReward(restaurantId, data as CreateRewardRequest);
    loadRewards(true);
    Alert.alert('Success', 'Reward created successfully!');
  };

  // Handle update reward
  const handleUpdateReward = async (data: CreateRewardRequest) => {
    if (!editingReward) return;
    // CreateRewardRequest is compatible with UpdateRewardRequest
    await loyaltyAPI.updateReward(restaurantId, editingReward.id, data);
    loadRewards(true);
    Alert.alert('Success', 'Reward updated successfully!');
  };

  // Handle toggle reward
  const handleToggleReward = async (reward: LoyaltyReward) => {
    const action = reward.is_active ? 'disable' : 'enable';
    
    Alert.alert(
      `${reward.is_active ? 'Disable' : 'Enable'} Reward`,
      `Are you sure you want to ${action} "${reward.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: reward.is_active ? 'Disable' : 'Enable',
          style: reward.is_active ? 'destructive' : 'default',
          onPress: async () => {
            try {
              await loyaltyAPI.updateReward(restaurantId, reward.id, {
                is_active: !reward.is_active,
              });
              loadRewards(true);
            } catch (error) {
              Alert.alert('Error', 'Failed to update reward');
            }
          },
        },
      ]
    );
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

  // Render header
  const renderHeader = () => (
    <View style={styles.header}>
      <View style={styles.headerLeft}>
        {onBack && (
          <TouchableOpacity onPress={onBack} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#111827" />
          </TouchableOpacity>
        )}
        <View>
          <Text style={styles.headerTitle}>Rewards</Text>
          <Text style={styles.headerSubtitle}>{rewards.length} total rewards</Text>
        </View>
      </View>
      
      <TouchableOpacity style={styles.addButton} onPress={handleAddPress}>
        <Ionicons name="add" size={22} color="#ffffff" />
        <Text style={styles.addButtonText}>Add Reward</Text>
      </TouchableOpacity>
    </View>
  );

  // Render status filters
  const renderFilters = () => (
    <View style={styles.filterContainer}>
      <TouchableOpacity
        style={[styles.filterChip, statusFilter === 'active' && styles.filterChipActive]}
        onPress={() => setStatusFilter(statusFilter === 'active' ? 'all' : 'active')}
      >
        <Text style={[styles.filterChipText, statusFilter === 'active' && styles.filterChipTextActive]}>
          Active ({activeCount})
        </Text>
      </TouchableOpacity>
      
      <TouchableOpacity
        style={[styles.filterChip, statusFilter === 'inactive' && styles.filterChipActive]}
        onPress={() => setStatusFilter(statusFilter === 'inactive' ? 'all' : 'inactive')}
      >
        <Text style={[styles.filterChipText, statusFilter === 'inactive' && styles.filterChipTextActive]}>
          Inactive ({inactiveCount})
        </Text>
      </TouchableOpacity>
      
      {statusFilter !== 'all' && (
        <TouchableOpacity
          style={styles.clearFilter}
          onPress={() => setStatusFilter('all')}
        >
          <Text style={styles.clearFilterText}>Clear</Text>
          <Ionicons name="close" size={16} color="#6b7280" />
        </TouchableOpacity>
      )}
    </View>
  );

  // Render reward item
  const renderRewardItem = ({ item }: { item: LoyaltyReward }) => (
    <View style={[styles.rewardCardWrapper, { width: `${100 / numColumns}%` }]}>
      <LoyaltyRewardCard
        reward={item}
        isAdmin={true}
        onEdit={() => handleEditPress(item)}
        onToggle={() => handleToggleReward(item)}
        style={styles.rewardCard}
      />
    </View>
  );

  // Render empty state
  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <Ionicons name="gift-outline" size={64} color="#d1d5db" />
      <Text style={styles.emptyTitle}>
        {statusFilter !== 'all' ? 'No rewards found' : 'No rewards yet'}
      </Text>
      <Text style={styles.emptySubtitle}>
        {statusFilter !== 'all'
          ? 'Try changing your filter'
          : 'Create your first reward to start engaging customers'
        }
      </Text>
      {statusFilter === 'all' && (
        <TouchableOpacity style={styles.emptyButton} onPress={handleAddPress}>
          <Ionicons name="add" size={20} color="#ffffff" />
          <Text style={styles.emptyButtonText}>Create Reward</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  // Loading state
  if (isLoading) {
    return (
      <View style={styles.container}>
        {renderHeader()}
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#1a73e8" />
          <Text style={styles.loadingText}>Loading rewards...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {renderHeader()}
      {renderFilters()}
      
      <FlatList
        data={filteredRewards}
        keyExtractor={(item) => item.id}
        renderItem={renderRewardItem}
        numColumns={numColumns}
        key={numColumns}
        contentContainerStyle={[
          styles.listContent,
          filteredRewards.length === 0 && styles.listContentEmpty,
        ]}
        ListEmptyComponent={renderEmptyState}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => loadRewards(true)}
          />
        }
        showsVerticalScrollIndicator={false}
      />
      
      {/* Form Modal */}
      <RewardFormModal
        visible={showFormModal}
        onClose={() => {
          setShowFormModal(false);
          setEditingReward(null);
        }}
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
    backgroundColor: '#f9fafb',
  },
  
  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  
  backButton: {
    marginRight: 12,
    padding: 4,
  },
  
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
  },
  
  headerSubtitle: {
    fontSize: 13,
    color: '#6b7280',
    marginTop: 2,
  },
  
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a73e8',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    gap: 4,
  },
  
  addButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#ffffff',
  },
  
  // Filters
  filterContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
    gap: 8,
  },
  
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#f3f4f6',
  },
  
  filterChipActive: {
    backgroundColor: '#1a73e8',
  },
  
  filterChipText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#6b7280',
  },
  
  filterChipTextActive: {
    color: '#ffffff',
  },
  
  clearFilter: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 'auto',
    gap: 4,
  },
  
  clearFilterText: {
    fontSize: 13,
    color: '#6b7280',
  },
  
  // List
  listContent: {
    padding: 8,
  },
  
  listContentEmpty: {
    flex: 1,
  },
  
  rewardCardWrapper: {
    padding: 8,
  },
  
  rewardCard: {
    flex: 1,
  },
  
  // Loading
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#6b7280',
  },
  
  // Empty State
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6b7280',
    marginTop: 16,
  },
  
  emptySubtitle: {
    fontSize: 14,
    color: '#9ca3af',
    textAlign: 'center',
    marginTop: 8,
    maxWidth: 280,
  },
  
  emptyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 20,
    backgroundColor: '#1a73e8',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    gap: 6,
  },
  
  emptyButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#ffffff',
  },
});

// =============================================================================
// EXPORT
// =============================================================================

export default LoyaltyRewardsScreen;

export { LoyaltyRewardsScreen };
export type { LoyaltyRewardsScreenProps };