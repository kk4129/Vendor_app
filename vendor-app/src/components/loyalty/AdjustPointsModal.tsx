/**
 * =============================================================================
 * FILE 6: components/loyalty/AdjustPointsModal.tsx
 * =============================================================================
 * 
 * WHAT IS THIS COMPONENT?
 * -----------------------
 * A modal that allows staff to manually add or deduct loyalty points
 * from a customer's balance. Includes reason selection and notes.
 * 
 * WHY IS IT SEPARATE?
 * -------------------
 * 1. REUSABILITY: Can open from Customer List, Detail, or Dashboard
 * 2. AUDIT TRAIL: Ensures all fields are captured consistently
 * 3. VALIDATION: Validates inputs before submission
 * 4. UX: Smooth modal experience with loading states
 * 
 * PROPS:
 * ------
 * - visible: boolean           → Show/hide modal
 * - onClose: () => void        → Close handler
 * - onSubmit: (data) => Promise → Submit handler (API call)
 * - customer?: LoyaltyCustomer → Pre-selected customer (optional)
 * - customers?: LoyaltyCustomer[] → Customer list for dropdown
 * - restaurantId: string       → Restaurant context
 * 
 * USAGE:
 * ------
 * // From Customer Detail (customer pre-selected)
 * <AdjustPointsModal
 *   visible={showModal}
 *   onClose={() => setShowModal(false)}
 *   onSubmit={handleAdjustment}
 *   customer={selectedCustomer}
 *   restaurantId={restaurantId}
 * />
 * 
 * // From Customer List (select customer from dropdown)
 * <AdjustPointsModal
 *   visible={showModal}
 *   onClose={() => setShowModal(false)}
 *   onSubmit={handleAdjustment}
 *   customers={customerList}
 *   restaurantId={restaurantId}
 * />
 * 
 * =============================================================================
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  LoyaltyCustomer,
  AdjustmentType,
  AdjustmentReason,
  CreateAdjustmentRequest,
  ADJUSTMENT_REASON_LABELS,
} from '../../types/loyalty';

// =============================================================================
// TYPES
// =============================================================================

interface AdjustPointsModalProps {
  /** Whether modal is visible */
  visible: boolean;
  
  /** Close modal handler */
  onClose: () => void;
  
  /** Submit adjustment handler (should call API) */
  onSubmit: (data: CreateAdjustmentRequest) => Promise<void>;
  
  /** Pre-selected customer (from Customer Detail) */
  customer?: LoyaltyCustomer;
  
  /** Customer list for dropdown (from Customer List) */
  customers?: LoyaltyCustomer[];
  
  /** Restaurant ID */
  restaurantId: string;
}

// =============================================================================
// CONSTANTS
// =============================================================================

const ADJUSTMENT_REASONS: { value: AdjustmentReason; label: string }[] = [
  { value: 'promotional_bonus', label: 'Promotional Bonus' },
  { value: 'customer_complaint', label: 'Customer Complaint Compensation' },
  { value: 'order_issue', label: 'Order Issue Apology' },
  { value: 'referral_bonus', label: 'Referral Reward' },
  { value: 'special_occasion', label: 'Special Occasion Bonus' },
  { value: 'goodwill_gesture', label: 'Goodwill Gesture' },
  { value: 'manual_correction', label: 'Manual Correction' },
  { value: 'system_error_fix', label: 'System Error Fix' },
  { value: 'other', label: 'Other' },
];

// =============================================================================
// COMPONENT
// =============================================================================

const AdjustPointsModal: React.FC<AdjustPointsModalProps> = ({
  visible,
  onClose,
  onSubmit,
  customer,
  customers = [],
  restaurantId,
}) => {
  // Form state
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [adjustmentType, setAdjustmentType] = useState<AdjustmentType>('add');
  const [points, setPoints] = useState<string>('');
  const [reason, setReason] = useState<AdjustmentReason>('promotional_bonus');
  const [notes, setNotes] = useState<string>('');
  
  // UI state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showCustomerPicker, setShowCustomerPicker] = useState(false);
  const [showReasonPicker, setShowReasonPicker] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Reset form when modal opens/closes or customer changes
  useEffect(() => {
    if (visible) {
      setSelectedCustomerId(customer?.id || '');
      setAdjustmentType('add');
      setPoints('');
      setReason('promotional_bonus');
      setNotes('');
      setErrors({});
    }
  }, [visible, customer]);

  // Get selected customer object
  const selectedCustomer = customer || customers.find(c => c.id === selectedCustomerId);

  // Validate form
  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};
    
    if (!selectedCustomerId && !customer) {
      newErrors.customer = 'Please select a customer';
    }
    
    const pointsNum = parseInt(points, 10);
    if (!points || isNaN(pointsNum) || pointsNum <= 0) {
      newErrors.points = 'Please enter a valid number of points';
    }
    
    if (pointsNum > 10000) {
      newErrors.points = 'Maximum 10,000 points per adjustment';
    }
    
    if (!reason) {
      newErrors.reason = 'Please select a reason';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Handle submit
  const handleSubmit = async () => {
    if (!validateForm()) return;
    
    const customerId = customer?.id || selectedCustomerId;
    if (!customerId) return;
    
    setIsSubmitting(true);
    
    try {
      await onSubmit({
        customer_id: customerId,
        adjustment_type: adjustmentType,
        points: parseInt(points, 10),
        reason,
        notes: notes.trim() || undefined,
      });
      
      // Success - close modal
      onClose();
      
      // Show success message
      Alert.alert(
        'Success',
        `${adjustmentType === 'add' ? 'Added' : 'Deducted'} ${points} points ${adjustmentType === 'add' ? 'to' : 'from'} ${selectedCustomer?.name || 'customer'}'s balance.`,
        [{ text: 'OK' }]
      );
    } catch (error: any) {
      Alert.alert(
        'Error',
        error.message || 'Failed to adjust points. Please try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Format customer for display
  const formatCustomerOption = (c: LoyaltyCustomer): string => {
    return `${c.name || 'Unknown'} (${c.phone}) - ${c.loyalty_points} pts`;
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
        style={styles.overlay}
      >
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Adjust Points</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color="#6b7280" />
            </TouchableOpacity>
          </View>
          
          <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
            {/* Customer Selection */}
            {!customer && (
              <View style={styles.field}>
                <Text style={styles.label}>Customer *</Text>
                <TouchableOpacity
                  style={[styles.picker, errors.customer && styles.inputError]}
                  onPress={() => setShowCustomerPicker(true)}
                >
                  <Text style={selectedCustomerId ? styles.pickerText : styles.pickerPlaceholder}>
                    {selectedCustomer 
                      ? formatCustomerOption(selectedCustomer)
                      : 'Select customer...'
                    }
                  </Text>
                  <Ionicons name="chevron-down" size={20} color="#6b7280" />
                </TouchableOpacity>
                {errors.customer && (
                  <Text style={styles.errorText}>{errors.customer}</Text>
                )}
              </View>
            )}
            
            {/* Pre-selected Customer Display */}
            {customer && (
              <View style={styles.field}>
                <Text style={styles.label}>Customer</Text>
                <View style={styles.customerCard}>
                  <View style={styles.customerAvatar}>
                    <Ionicons name="person" size={20} color="#6b7280" />
                  </View>
                  <View style={styles.customerInfo}>
                    <Text style={styles.customerName}>{customer.name || 'Unknown'}</Text>
                    <Text style={styles.customerPhone}>{customer.phone}</Text>
                  </View>
                  <View style={styles.customerPoints}>
                    <Text style={styles.pointsValue}>{customer.loyalty_points.toLocaleString()}</Text>
                    <Text style={styles.pointsLabel}>pts</Text>
                  </View>
                </View>
              </View>
            )}
            
            {/* Adjustment Type */}
            <View style={styles.field}>
              <Text style={styles.label}>Type *</Text>
              <View style={styles.typeButtons}>
                <TouchableOpacity
                  style={[
                    styles.typeButton,
                    adjustmentType === 'add' && styles.typeButtonActiveAdd,
                  ]}
                  onPress={() => setAdjustmentType('add')}
                >
                  <Ionicons 
                    name="add-circle-outline" 
                    size={20} 
                    color={adjustmentType === 'add' ? '#ffffff' : '#22c55e'} 
                  />
                  <Text style={[
                    styles.typeButtonText,
                    adjustmentType === 'add' && styles.typeButtonTextActive,
                  ]}>
                    Add Points
                  </Text>
                </TouchableOpacity>
                
                <TouchableOpacity
                  style={[
                    styles.typeButton,
                    adjustmentType === 'deduct' && styles.typeButtonActiveDeduct,
                  ]}
                  onPress={() => setAdjustmentType('deduct')}
                >
                  <Ionicons 
                    name="remove-circle-outline" 
                    size={20} 
                    color={adjustmentType === 'deduct' ? '#ffffff' : '#ef4444'} 
                  />
                  <Text style={[
                    styles.typeButtonText,
                    adjustmentType === 'deduct' && styles.typeButtonTextActive,
                  ]}>
                    Deduct Points
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
            
            {/* Points Input */}
            <View style={styles.field}>
              <Text style={styles.label}>Points *</Text>
              <View style={[styles.inputContainer, errors.points && styles.inputError]}>
                <Ionicons name="star-outline" size={20} color="#9ca3af" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Enter points (e.g., 100)"
                  placeholderTextColor="#9ca3af"
                  keyboardType="number-pad"
                  value={points}
                  onChangeText={(text) => {
                    setPoints(text.replace(/[^0-9]/g, ''));
                    if (errors.points) setErrors({ ...errors, points: '' });
                  }}
                  maxLength={5}
                />
              </View>
              {errors.points && (
                <Text style={styles.errorText}>{errors.points}</Text>
              )}
              {points && selectedCustomer && (
                <Text style={styles.helperText}>
                  New balance: {' '}
                  <Text style={styles.helperHighlight}>
                    {(selectedCustomer.loyalty_points + 
                      (adjustmentType === 'add' ? parseInt(points, 10) || 0 : -(parseInt(points, 10) || 0))
                    ).toLocaleString()} pts
                  </Text>
                </Text>
              )}
            </View>
            
            {/* Reason Selection */}
            <View style={styles.field}>
              <Text style={styles.label}>Reason *</Text>
              <TouchableOpacity
                style={[styles.picker, errors.reason && styles.inputError]}
                onPress={() => setShowReasonPicker(true)}
              >
                <Text style={styles.pickerText}>
                  {ADJUSTMENT_REASON_LABELS[reason]}
                </Text>
                <Ionicons name="chevron-down" size={20} color="#6b7280" />
              </TouchableOpacity>
              {errors.reason && (
                <Text style={styles.errorText}>{errors.reason}</Text>
              )}
            </View>
            
            {/* Notes Input */}
            <View style={styles.field}>
              <Text style={styles.label}>Notes (optional)</Text>
              <TextInput
                style={styles.textArea}
                placeholder="Add any additional notes..."
                placeholderTextColor="#9ca3af"
                multiline
                numberOfLines={3}
                value={notes}
                onChangeText={setNotes}
                maxLength={500}
              />
              <Text style={styles.charCount}>{notes.length}/500</Text>
            </View>
          </ScrollView>
          
          {/* Actions */}
          <View style={styles.actions}>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={onClose}
              disabled={isSubmitting}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[
                styles.submitButton,
                adjustmentType === 'deduct' && styles.submitButtonDeduct,
                isSubmitting && styles.submitButtonDisabled,
              ]}
              onPress={handleSubmit}
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <>
                  <Ionicons 
                    name={adjustmentType === 'add' ? 'add-circle' : 'remove-circle'} 
                    size={20} 
                    color="#ffffff" 
                  />
                  <Text style={styles.submitButtonText}>
                    {adjustmentType === 'add' ? 'Add Points' : 'Deduct Points'}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
        
        {/* Customer Picker Modal */}
        <Modal
          visible={showCustomerPicker}
          animationType="slide"
          transparent={true}
          onRequestClose={() => setShowCustomerPicker(false)}
        >
          <View style={styles.pickerOverlay}>
            <View style={styles.pickerModal}>
              <View style={styles.pickerHeader}>
                <Text style={styles.pickerTitle}>Select Customer</Text>
                <TouchableOpacity onPress={() => setShowCustomerPicker(false)}>
                  <Ionicons name="close" size={24} color="#6b7280" />
                </TouchableOpacity>
              </View>
              <ScrollView style={styles.pickerList}>
                {customers.length === 0 ? (
                  <Text style={styles.emptyText}>No customers available</Text>
                ) : (
                  customers.map((c) => (
                    <TouchableOpacity
                      key={c.id}
                      style={[
                        styles.pickerOption,
                        selectedCustomerId === c.id && styles.pickerOptionSelected,
                      ]}
                      onPress={() => {
                        setSelectedCustomerId(c.id);
                        setShowCustomerPicker(false);
                        if (errors.customer) setErrors({ ...errors, customer: '' });
                      }}
                    >
                      <View style={styles.pickerOptionContent}>
                        <Text style={styles.pickerOptionName}>{c.name || 'Unknown'}</Text>
                        <Text style={styles.pickerOptionPhone}>{c.phone}</Text>
                      </View>
                      <Text style={styles.pickerOptionPoints}>{c.loyalty_points} pts</Text>
                    </TouchableOpacity>
                  ))
                )}
              </ScrollView>
            </View>
          </View>
        </Modal>
        
        {/* Reason Picker Modal */}
        <Modal
          visible={showReasonPicker}
          animationType="slide"
          transparent={true}
          onRequestClose={() => setShowReasonPicker(false)}
        >
          <View style={styles.pickerOverlay}>
            <View style={styles.pickerModal}>
              <View style={styles.pickerHeader}>
                <Text style={styles.pickerTitle}>Select Reason</Text>
                <TouchableOpacity onPress={() => setShowReasonPicker(false)}>
                  <Ionicons name="close" size={24} color="#6b7280" />
                </TouchableOpacity>
              </View>
              <ScrollView style={styles.pickerList}>
                {ADJUSTMENT_REASONS.map((r) => (
                  <TouchableOpacity
                    key={r.value}
                    style={[
                      styles.pickerOption,
                      reason === r.value && styles.pickerOptionSelected,
                    ]}
                    onPress={() => {
                      setReason(r.value);
                      setShowReasonPicker(false);
                    }}
                  >
                    <Text style={[
                      styles.pickerOptionText,
                      reason === r.value && styles.pickerOptionTextSelected,
                    ]}>
                      {r.label}
                    </Text>
                    {reason === r.value && (
                      <Ionicons name="checkmark" size={20} color="#1a73e8" />
                    )}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </View>
        </Modal>
      </KeyboardAvoidingView>
    </Modal>
  );
};

// =============================================================================
// STYLES
// =============================================================================

const styles = StyleSheet.create({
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
  
  // Customer Card (pre-selected)
  customerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#f9fafb',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  
  customerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#e5e7eb',
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  customerInfo: {
    flex: 1,
    marginLeft: 12,
  },
  
  customerName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
  },
  
  customerPhone: {
    fontSize: 13,
    color: '#6b7280',
    marginTop: 2,
  },
  
  customerPoints: {
    alignItems: 'flex-end',
  },
  
  pointsValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1a73e8',
  },
  
  pointsLabel: {
    fontSize: 11,
    color: '#6b7280',
  },
  
  // Type Buttons
  typeButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  
  typeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#e5e7eb',
    backgroundColor: '#ffffff',
  },
  
  typeButtonActiveAdd: {
    borderColor: '#22c55e',
    backgroundColor: '#22c55e',
  },
  
  typeButtonActiveDeduct: {
    borderColor: '#ef4444',
    backgroundColor: '#ef4444',
  },
  
  typeButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginLeft: 8,
  },
  
  typeButtonTextActive: {
    color: '#ffffff',
  },
  
  // Input
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 10,
    backgroundColor: '#ffffff',
  },
  
  inputIcon: {
    marginLeft: 12,
  },
  
  input: {
    flex: 1,
    padding: 14,
    fontSize: 16,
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
    color: '#6b7280',
    marginTop: 6,
  },
  
  helperHighlight: {
    fontWeight: '600',
    color: '#1a73e8',
  },
  
  // Picker
  picker: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 10,
    backgroundColor: '#ffffff',
  },
  
  pickerText: {
    fontSize: 15,
    color: '#111827',
    flex: 1,
  },
  
  pickerPlaceholder: {
    fontSize: 15,
    color: '#9ca3af',
    flex: 1,
  },
  
  // Text Area
  textArea: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 10,
    padding: 14,
    fontSize: 15,
    color: '#111827',
    minHeight: 80,
    textAlignVertical: 'top',
  },
  
  charCount: {
    fontSize: 11,
    color: '#9ca3af',
    textAlign: 'right',
    marginTop: 4,
  },
  
  // Actions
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
    flexDirection: 'row',
    padding: 16,
    borderRadius: 10,
    backgroundColor: '#22c55e',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  
  submitButtonDeduct: {
    backgroundColor: '#ef4444',
  },
  
  submitButtonDisabled: {
    opacity: 0.7,
  },
  
  submitButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
  },
  
  // Picker Modal
  pickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  
  pickerModal: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '70%',
  },
  
  pickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  
  pickerTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
  },
  
  pickerList: {
    padding: 8,
  },
  
  pickerOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 8,
    marginVertical: 2,
  },
  
  pickerOptionSelected: {
    backgroundColor: '#eff6ff',
  },
  
  pickerOptionContent: {
    flex: 1,
  },
  
  pickerOptionName: {
    fontSize: 15,
    fontWeight: '500',
    color: '#111827',
  },
  
  pickerOptionPhone: {
    fontSize: 13,
    color: '#6b7280',
    marginTop: 2,
  },
  
  pickerOptionPoints: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1a73e8',
  },
  
  pickerOptionText: {
    fontSize: 15,
    color: '#374151',
  },
  
  pickerOptionTextSelected: {
    color: '#1a73e8',
    fontWeight: '600',
  },
  
  emptyText: {
    textAlign: 'center',
    color: '#9ca3af',
    padding: 20,
  },
});

// =============================================================================
// EXPORT
// =============================================================================

export default AdjustPointsModal;

export { AdjustPointsModal };
export type { AdjustPointsModalProps };