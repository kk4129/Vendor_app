/**
 * =============================================================================
 * AdjustPointsModal.tsx - Adjust Customer Points Modal (Redesigned)
 * =============================================================================
 * 
 * Location: src/components/loyalty/AdjustPointsModal.tsx
 * 
 * Features:
 * - Clean, minimal design (white, black, blue)
 * - Add or Deduct points toggle
 * - Reason dropdown with predefined options
 * - Optional notes field
 * - Shows current balance and preview
 * - Proper API integration
 * - Success animation with checkmark
 * - Fully responsive (mobile/tablet/desktop)
 * - Proper validation and error handling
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
  useWindowDimensions,
  Platform,
  SafeAreaView,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// Types - adjust path based on your structure
import type { LoyaltyCustomer, AdjustmentReason } from '../../types/loyalty';

// Services - adjust path based on your structure
import { loyaltyAPI } from '../../services/loyaltyService';

// =============================================================================
// DESIGN TOKENS (Minimal: white, black, blue)
// =============================================================================

const COLORS = {
  blue: '#2563eb',
  blueLight: '#eff6ff',
  green: '#22c55e',
  greenLight: '#dcfce7',
  red: '#ef4444',
  redLight: '#fee2e2',
  white: '#ffffff',
  black: '#000000',
  gray50: '#f9fafb',
  gray100: '#f3f4f6',
  gray200: '#e5e7eb',
  gray300: '#d1d5db',
  gray400: '#9ca3af',
  gray500: '#6b7280',
  gray600: '#4b5563',
  gray700: '#374151',
  gray900: '#111827',
  overlay: 'rgba(0, 0, 0, 0.5)',
};

// =============================================================================
// TYPES
// =============================================================================

export interface AdjustPointsModalProps {
  visible: boolean;
  customer: LoyaltyCustomer | null;
  restaurantId: string;
  onClose: () => void;
  onSuccess?: (newBalance: number) => void;
  defaultType?: 'add' | 'deduct';
}

type AdjustmentType = 'add' | 'deduct';

// =============================================================================
// CONSTANTS
// =============================================================================

const ADJUSTMENT_REASONS: { value: AdjustmentReason; label: string }[] = [
  { value: 'promotional_bonus', label: 'Promotional Bonus' },
  { value: 'referral_bonus', label: 'Referral Bonus' },
  { value: 'special_occasion', label: 'Special Occasion' },
  { value: 'customer_complaint', label: 'Customer Complaint' },
  { value: 'order_issue', label: 'Order Issue' },
  { value: 'goodwill_gesture', label: 'Goodwill Gesture' },
  { value: 'manual_correction', label: 'Manual Correction' },
  { value: 'system_error_fix', label: 'System Error Fix' },
];

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

const getInitials = (name: string | null | undefined): string => {
  if (!name) return '?';
  const parts = name.trim().split(' ');
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.substring(0, 2).toUpperCase();
};

const formatNumber = (num: number): string => {
  return num.toLocaleString('en-IN');
};

// =============================================================================
// COMPONENT
// =============================================================================

const AdjustPointsModal: React.FC<AdjustPointsModalProps> = ({
  visible,
  customer,
  restaurantId,
  onClose,
  onSuccess,
  defaultType = 'add',
}) => {
  const { width, height } = useWindowDimensions();
  const isMobile = width < 640;
  
  // Form state
  const [adjustmentType, setAdjustmentType] = useState<AdjustmentType>(defaultType);
  const [points, setPoints] = useState('');
  const [reason, setReason] = useState<AdjustmentReason>('promotional_bonus');
  const [notes, setNotes] = useState('');
  const [showReasonPicker, setShowReasonPicker] = useState(false);
  
  // UI state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const [resultBalance, setResultBalance] = useState<number>(0);
  
  // Modal dimensions
  const modalWidth = isMobile ? width : Math.min(440, width - 48);
  
  // Reset form when modal opens
  useEffect(() => {
    if (visible) {
      setAdjustmentType(defaultType);
      setPoints('');
      setReason('promotional_bonus');
      setNotes('');
      setError(null);
      setShowSuccess(false);
      setShowReasonPicker(false);
    }
  }, [visible, defaultType]);
  
  // Early return if no customer
  if (!customer) {
    return null;
  }
  
  // Debug: log customer object to see its structure
  console.log('AdjustPointsModal - customer object:', customer);
  console.log('AdjustPointsModal - customer.id:', customer.id);
  console.log('AdjustPointsModal - customer keys:', Object.keys(customer));
  
  // Now TypeScript knows customer is not null
  const validCustomer: LoyaltyCustomer = customer;
  
  const currentBalance = validCustomer.loyalty_points || 0;
  const pointsValue = parseInt(points) || 0;
  const previewBalance = adjustmentType === 'add'
    ? currentBalance + pointsValue
    : Math.max(0, currentBalance - pointsValue);
  
  // Validation
  const canDeduct = adjustmentType === 'deduct' ? pointsValue <= currentBalance : true;
  const isValid = pointsValue > 0 && canDeduct;
  
  // Get selected reason label
  const selectedReasonLabel = ADJUSTMENT_REASONS.find(r => r.value === reason)?.label || 'Select reason';
  
  // Handle submit
  const handleSubmit = async () => {
    if (!isValid || isSubmitting) return;
    
    setIsSubmitting(true);
    setError(null);
    
    try {
      // Handle both 'id' and 'customer_id' field names from different API responses
      const customerId = (validCustomer as any).id || (validCustomer as any).customer_id;
      
      if (!customerId) {
        setError('Customer ID is missing. Please try again.');
        setIsSubmitting(false);
        return;
      }
      
      const requestData = {
        customer_id: customerId,
        adjustment_type: adjustmentType,
        points: pointsValue,
        reason: reason,
        notes: notes.trim() || '',  // Always send string, not undefined
      };
      
      console.log('Submitting adjustment:', requestData);
      
      const response = await loyaltyAPI.createAdjustment(restaurantId, requestData);
      
      const data = response.data || response;
      const newBalance = data.balance_after ?? previewBalance;
      
      setResultBalance(newBalance);
      setShowSuccess(true);
      
      onSuccess?.(newBalance);
      
      // Auto close after success
      setTimeout(() => {
        onClose();
      }, 2000);
      
    } catch (err: any) {
      console.error('Adjustment failed:', err);
      
      // Extract error message properly
      let errorMessage = 'Failed to adjust points. Please try again.';
      
      if (err.response?.data) {
        const errorData = err.response.data;
        
        // Handle FastAPI validation errors (array of {type, loc, msg, input, url})
        if (Array.isArray(errorData.detail)) {
          errorMessage = errorData.detail
            .map((e: any) => e.msg || e.message || String(e))
            .join(', ');
        } 
        // Handle simple detail string
        else if (typeof errorData.detail === 'string') {
          errorMessage = errorData.detail;
        }
        // Handle detail object with msg
        else if (errorData.detail?.msg) {
          errorMessage = errorData.detail.msg;
        }
        // Handle message field
        else if (errorData.message) {
          errorMessage = errorData.message;
        }
      } else if (err.message) {
        errorMessage = err.message;
      }
      
      setError(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };
  
  // Handle close
  const handleClose = () => {
    if (!isSubmitting) {
      onClose();
    }
  };
  
  // ============= SUCCESS VIEW =============
  if (showSuccess) {
    return (
      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={handleClose}
        statusBarTranslucent
      >
        <View style={styles.overlay}>
          <View style={[styles.successContainer, { width: modalWidth }]}>
            <View style={styles.successIcon}>
              <Ionicons name="checkmark-circle" size={64} color={COLORS.green} />
            </View>
            <Text style={styles.successTitle}>Points Updated!</Text>
            <Text style={styles.successMessage}>
              {adjustmentType === 'add' ? 'Added' : 'Deducted'} {formatNumber(pointsValue)} points
            </Text>
            <View style={styles.successBalance}>
              <Text style={styles.successBalanceLabel}>New Balance</Text>
              <Text style={styles.successBalanceValue}>{formatNumber(resultBalance)} pts</Text>
            </View>
          </View>
        </View>
      </Modal>
    );
  }
  
  // ============= MAIN FORM VIEW =============
  return (
    <Modal
      visible={visible}
      transparent={!isMobile}
      animationType={isMobile ? 'slide' : 'fade'}
      onRequestClose={handleClose}
      statusBarTranslucent
    >
      {isMobile ? (
        // Mobile: Full screen
        <SafeAreaView style={styles.mobileContainer}>
          <View style={styles.mobileHeader}>
            <TouchableOpacity
              style={styles.mobileCloseButton}
              onPress={handleClose}
              disabled={isSubmitting}
            >
              <Ionicons name="close" size={24} color={COLORS.gray900} />
            </TouchableOpacity>
            <Text style={styles.mobileTitle}>Adjust Points</Text>
            <View style={{ width: 44 }} />
          </View>
          
          <ScrollView
            style={styles.mobileScroll}
            contentContainerStyle={styles.mobileScrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {renderForm()}
          </ScrollView>
          
          {renderFooter()}
        </SafeAreaView>
      ) : (
        // Desktop/Tablet: Centered modal
        <Pressable style={styles.overlay} onPress={handleClose}>
          <Pressable 
            style={[styles.modalContainer, { width: modalWidth }]}
            onPress={() => {}}
          >
            {/* Header */}
            <View style={styles.header}>
              <Text style={styles.title}>Adjust Points</Text>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={handleClose}
                disabled={isSubmitting}
              >
                <Ionicons name="close" size={24} color={COLORS.gray500} />
              </TouchableOpacity>
            </View>
            
            <ScrollView
              style={styles.scrollView}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
            >
              {renderForm()}
            </ScrollView>
            
            {renderFooter()}
          </Pressable>
        </Pressable>
      )}
    </Modal>
  );
  
  // ============= FORM CONTENT =============
  function renderForm() {
    return (
      <>
        {/* Customer Card */}
        <View style={styles.customerCard}>
          <View style={styles.customerAvatar}>
            <Text style={styles.customerAvatarText}>{getInitials(validCustomer.name)}</Text>
          </View>
          <View style={styles.customerInfo}>
            <Text style={styles.customerName}>{validCustomer.name || 'Unknown'}</Text>
            <Text style={styles.customerPhone}>{validCustomer.phone}</Text>
          </View>
          <View style={styles.customerPoints}>
            <Text style={styles.customerPointsValue}>{formatNumber(currentBalance)}</Text>
            <Text style={styles.customerPointsLabel}>pts</Text>
          </View>
        </View>
        
        {/* Type Toggle */}
        <View style={styles.section}>
          <Text style={styles.label}>Type *</Text>
          <View style={styles.typeToggle}>
            <TouchableOpacity
              style={[
                styles.typeButton,
                adjustmentType === 'add' && styles.typeButtonActiveAdd,
              ]}
              onPress={() => setAdjustmentType('add')}
              activeOpacity={0.7}
            >
              <Ionicons 
                name="add-circle-outline" 
                size={20} 
                color={adjustmentType === 'add' ? COLORS.white : COLORS.green} 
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
              activeOpacity={0.7}
            >
              <Ionicons 
                name="remove-circle-outline" 
                size={20} 
                color={adjustmentType === 'deduct' ? COLORS.white : COLORS.red} 
              />
              <Text style={[
                styles.typeButtonText,
                adjustmentType === 'deduct' && styles.typeButtonTextActiveDeduct,
              ]}>
                Deduct Points
              </Text>
            </TouchableOpacity>
          </View>
        </View>
        
        {/* Points Input */}
        <View style={styles.section}>
          <Text style={styles.label}>Points *</Text>
          <View style={styles.inputContainer}>
            <Ionicons name="star-outline" size={20} color={COLORS.gray400} />
            <TextInput
              style={[styles.input, { outlineStyle: 'none' } as any]}
              placeholder="Enter points (e.g., 100)"
              placeholderTextColor={COLORS.gray400}
              value={points}
              onChangeText={setPoints}
              keyboardType="number-pad"
              returnKeyType="done"
            />
          </View>
          
          {/* Validation Error */}
          {adjustmentType === 'deduct' && pointsValue > currentBalance && (
            <Text style={styles.validationError}>
              Cannot deduct more than current balance ({formatNumber(currentBalance)} pts)
            </Text>
          )}
          
          {/* Preview */}
          {pointsValue > 0 && canDeduct && (
            <View style={styles.preview}>
              <Text style={styles.previewText}>
                New balance: <Text style={styles.previewValue}>{formatNumber(previewBalance)} pts</Text>
              </Text>
            </View>
          )}
        </View>
        
        {/* Reason Dropdown */}
        <View style={styles.section}>
          <Text style={styles.label}>Reason *</Text>
          <TouchableOpacity
            style={styles.dropdownButton}
            onPress={() => setShowReasonPicker(!showReasonPicker)}
            activeOpacity={0.7}
          >
            <Text style={styles.dropdownButtonText}>{selectedReasonLabel}</Text>
            <Ionicons 
              name={showReasonPicker ? 'chevron-up' : 'chevron-down'} 
              size={20} 
              color={COLORS.gray500} 
            />
          </TouchableOpacity>
          
          {showReasonPicker && (
            <View style={styles.dropdownList}>
              {ADJUSTMENT_REASONS.map((item) => (
                <TouchableOpacity
                  key={item.value}
                  style={[
                    styles.dropdownItem,
                    reason === item.value && styles.dropdownItemActive,
                  ]}
                  onPress={() => {
                    setReason(item.value);
                    setShowReasonPicker(false);
                  }}
                >
                  <Text style={[
                    styles.dropdownItemText,
                    reason === item.value && styles.dropdownItemTextActive,
                  ]}>
                    {item.label}
                  </Text>
                  {reason === item.value && (
                    <Ionicons name="checkmark" size={18} color={COLORS.blue} />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
        
        {/* Notes (Optional) */}
        <View style={styles.section}>
          <Text style={styles.label}>Notes (Optional)</Text>
          <TextInput
            style={[styles.textArea, { outlineStyle: 'none' } as any]}
            placeholder="Add any additional notes..."
            placeholderTextColor={COLORS.gray400}
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={3}
            textAlignVertical="top"
          />
        </View>
        
        {/* Error Message */}
        {error && (
          <View style={styles.errorContainer}>
            <Ionicons name="alert-circle" size={18} color={COLORS.red} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}
      </>
    );
  }
  
  // ============= FOOTER BUTTONS =============
  function renderFooter() {
    return (
      <View style={[styles.footer, isMobile && styles.footerMobile]}>
        <TouchableOpacity
          style={styles.cancelButton}
          onPress={handleClose}
          disabled={isSubmitting}
          activeOpacity={0.7}
        >
          <Text style={styles.cancelButtonText}>Cancel</Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[
            styles.submitButton,
            (!isValid || isSubmitting) && styles.submitButtonDisabled,
            adjustmentType === 'add' ? styles.submitButtonAdd : styles.submitButtonDeduct,
          ]}
          onPress={handleSubmit}
          disabled={!isValid || isSubmitting}
          activeOpacity={0.7}
        >
          {isSubmitting ? (
            <ActivityIndicator size="small" color={COLORS.white} />
          ) : (
            <>
              <Ionicons 
                name={adjustmentType === 'add' ? 'add-circle' : 'remove-circle'} 
                size={18} 
                color={COLORS.white} 
              />
              <Text style={styles.submitButtonText}>
                {adjustmentType === 'add' ? 'Add Points' : 'Deduct Points'}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    );
  }
};

// =============================================================================
// STYLES
// =============================================================================

const styles = StyleSheet.create({
  // Overlay
  overlay: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  
  // Modal Container (Desktop)
  modalContainer: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    maxHeight: '90%',
    ...Platform.select({
      web: { boxShadow: '0 4px 24px rgba(0, 0, 0, 0.15)' },
      default: { elevation: 10 },
    }),
  },
  
  // Mobile Container
  mobileContainer: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  
  mobileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gray100,
  },
  
  mobileCloseButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  mobileTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: COLORS.gray900,
  },
  
  mobileScroll: {
    flex: 1,
  },
  
  mobileScrollContent: {
    padding: 16,
  },
  
  // Header (Desktop)
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gray100,
  },
  
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.gray900,
  },
  
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.gray50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  // ScrollView
  scrollView: {
    flex: 1,
  },
  
  scrollContent: {
    padding: 20,
  },
  
  // Customer Card
  customerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.gray50,
    borderRadius: 12,
    padding: 14,
    marginBottom: 20,
  },
  
  customerAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.blueLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  customerAvatarText: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.blue,
  },
  
  customerInfo: {
    flex: 1,
    marginLeft: 12,
  },
  
  customerName: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.gray900,
  },
  
  customerPhone: {
    fontSize: 13,
    color: COLORS.gray500,
    marginTop: 2,
  },
  
  customerPoints: {
    alignItems: 'flex-end',
  },
  
  customerPointsValue: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.blue,
  },
  
  customerPointsLabel: {
    fontSize: 12,
    color: COLORS.gray500,
  },
  
  // Sections
  section: {
    marginBottom: 20,
  },
  
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.gray700,
    marginBottom: 8,
  },
  
  // Type Toggle
  typeToggle: {
    flexDirection: 'row',
    gap: 10,
  },
  
  typeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.gray200,
    backgroundColor: COLORS.white,
    gap: 6,
  },
  
  typeButtonActiveAdd: {
    backgroundColor: COLORS.green,
    borderColor: COLORS.green,
  },
  
  typeButtonActiveDeduct: {
    backgroundColor: COLORS.red,
    borderColor: COLORS.red,
  },
  
  typeButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.gray700,
  },
  
  typeButtonTextActive: {
    color: COLORS.white,
  },
  
  typeButtonTextActiveDeduct: {
    color: COLORS.white,
  },
  
  // Input
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.gray200,
    borderRadius: 10,
    paddingHorizontal: 14,
    backgroundColor: COLORS.white,
  },
  
  input: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 10,
    fontSize: 15,
    color: COLORS.gray900,
  },
  
  validationError: {
    fontSize: 12,
    color: COLORS.red,
    marginTop: 6,
  },
  
  preview: {
    marginTop: 8,
    padding: 10,
    backgroundColor: COLORS.blueLight,
    borderRadius: 8,
  },
  
  previewText: {
    fontSize: 13,
    color: COLORS.gray600,
  },
  
  previewValue: {
    fontWeight: '700',
    color: COLORS.blue,
  },
  
  // Dropdown
  dropdownButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: COLORS.gray200,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 14,
    backgroundColor: COLORS.white,
  },
  
  dropdownButtonText: {
    fontSize: 15,
    color: COLORS.gray900,
  },
  
  dropdownList: {
    marginTop: 8,
    borderWidth: 1,
    borderColor: COLORS.gray200,
    borderRadius: 10,
    backgroundColor: COLORS.white,
    overflow: 'hidden',
  },
  
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gray100,
  },
  
  dropdownItemActive: {
    backgroundColor: COLORS.blueLight,
  },
  
  dropdownItemText: {
    fontSize: 14,
    color: COLORS.gray700,
  },
  
  dropdownItemTextActive: {
    color: COLORS.blue,
    fontWeight: '600',
  },
  
  // Text Area
  textArea: {
    borderWidth: 1,
    borderColor: COLORS.gray200,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: COLORS.gray900,
    minHeight: 80,
    backgroundColor: COLORS.white,
  },
  
  // Error
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.redLight,
    padding: 12,
    borderRadius: 10,
    gap: 8,
  },
  
  errorText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.red,
  },
  
  // Footer
  footer: {
    flexDirection: 'row',
    gap: 12,
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: COLORS.gray100,
    backgroundColor: COLORS.white,
  },
  
  footerMobile: {
    paddingBottom: Platform.OS === 'ios' ? 24 : 16,
  },
  
  cancelButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 10,
    backgroundColor: COLORS.gray100,
  },
  
  cancelButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.gray700,
  },
  
  submitButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 10,
    gap: 6,
  },
  
  submitButtonAdd: {
    backgroundColor: COLORS.green,
  },
  
  submitButtonDeduct: {
    backgroundColor: COLORS.red,
  },
  
  submitButtonDisabled: {
    opacity: 0.5,
  },
  
  submitButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.white,
  },
  
  // Success
  successContainer: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
  },
  
  successIcon: {
    marginBottom: 16,
  },
  
  successTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.gray900,
    marginBottom: 8,
  },
  
  successMessage: {
    fontSize: 15,
    color: COLORS.gray600,
    marginBottom: 20,
  },
  
  successBalance: {
    backgroundColor: COLORS.greenLight,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  
  successBalanceLabel: {
    fontSize: 12,
    color: COLORS.gray600,
    marginBottom: 4,
  },
  
  successBalanceValue: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.green,
  },
});

export default AdjustPointsModal;