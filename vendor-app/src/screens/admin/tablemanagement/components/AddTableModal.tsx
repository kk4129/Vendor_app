/**
 * AddTableModal Component
 * ShopInStreet Vendor App
 * 
 * 📁 FILE PATH: src/screens/admin/tablemanagement/components/AddTableModal.tsx
 * 
 * Created: December 10, 2025
 * Updated: December 11, 2025 - Fixed label visibility and mobile responsiveness
 * 
 * Modal for adding a new table or editing an existing table.
 * Features:
 * - Table number input
 * - Capacity quick-select buttons (2, 4, 6, 8) + custom
 * - Floor dropdown selection
 * - Active/Inactive status toggle
 * - Form validation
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
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  useWindowDimensions,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  TableListItem,
  AddTableModalProps,
  CreateTableRequest,
  UpdateTableRequest,
  CAPACITY_OPTIONS,
} from '../types';

// ============================================
// Constants
// ============================================

const COLORS = {
  white: '#FFFFFF',
  black: '#000000',
  blue: '#1DA1F2',
  blueLight: 'rgba(29, 161, 242, 0.1)',
  gray: '#6B7280',
  grayLight: '#E5E7EB',
  grayBg: '#F9FAFB',
  green: '#00C853',
  greenLight: '#E8F5E9',
  red: '#EF4444',
  overlay: 'rgba(0, 0, 0, 0.5)',
};

// ============================================
// AddTableModal Component
// ============================================

const AddTableModal: React.FC<AddTableModalProps & { existingTables?: string[] }> = ({
  visible,
  onClose,
  onSave,
  editTable,
  floors,
  restaurantId,
  existingTables = [],
}) => {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const isMobile = windowWidth < 640;

  // ==================
  // State
  // ==================
  const [tableNumber, setTableNumber] = useState('');
  const [capacity, setCapacity] = useState(4);
  const [customCapacity, setCustomCapacity] = useState('');
  const [showCustomCapacity, setShowCustomCapacity] = useState(false);
  const [selectedFloor, setSelectedFloor] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [showFloorPicker, setShowFloorPicker] = useState(false);

  // Validation errors
  const [errors, setErrors] = useState<{
    tableNumber?: string;
    capacity?: string;
    floor?: string;
    api?: string;
  }>({});

  // Calculate modal dimensions
  const modalWidth = isMobile ? windowWidth - 32 : Math.min(480, windowWidth - 40);
  const modalMaxHeight = windowHeight * 0.85;

  // ==================
  // Effects
  // ==================

  // Populate form when editing
  useEffect(() => {
    if (visible) {
      if (editTable) {
        // Edit mode - populate with existing data
        setTableNumber(editTable.number);
        setCapacity(editTable.capacity);
        setSelectedFloor(editTable.floor);
        setIsActive(editTable.is_active);
        
        // Check if capacity is custom
        if (!CAPACITY_OPTIONS.includes(editTable.capacity as any)) {
          setShowCustomCapacity(true);
          setCustomCapacity(editTable.capacity.toString());
        } else {
          setShowCustomCapacity(false);
          setCustomCapacity('');
        }
      } else {
        // Add mode - reset form
        resetForm();
      }
      setErrors({});
      setShowFloorPicker(false);
    }
  }, [visible, editTable]);

  // Set default floor if not selected
  useEffect(() => {
    if (visible && !selectedFloor && floors.length > 0) {
      setSelectedFloor(floors[0]);
    }
  }, [visible, floors, selectedFloor]);

  // ==================
  // Functions
  // ==================

  const resetForm = () => {
    setTableNumber('');
    setCapacity(4);
    setCustomCapacity('');
    setShowCustomCapacity(false);
    setSelectedFloor(floors.length > 0 ? floors[0] : '');
    setIsActive(true);
    setErrors({});
    setShowFloorPicker(false);
  };

  const validateForm = (): boolean => {
    const newErrors: typeof errors = {};

    const trimmedTableNumber = tableNumber.trim().toUpperCase();

    // Table number validation
    if (!trimmedTableNumber) {
      newErrors.tableNumber = 'Table number is required';
    } else {
      // Check for duplicate table number (local validation)
      const isDuplicate = existingTables.some((existingNumber) => {
        const normalizedExisting = existingNumber.toUpperCase();
        // If editing, allow the same table number (it's the current table)
        if (editTable && editTable.number.toUpperCase() === normalizedExisting) {
          return false;
        }
        return normalizedExisting === trimmedTableNumber;
      });

      if (isDuplicate) {
        newErrors.tableNumber = `Table "${trimmedTableNumber}" already exists`;
      }
    }

    // Capacity validation
    const finalCapacity = showCustomCapacity ? parseInt(customCapacity, 10) : capacity;
    if (!finalCapacity || finalCapacity < 1) {
      newErrors.capacity = 'Capacity must be at least 1';
    } else if (finalCapacity > 50) {
      newErrors.capacity = 'Capacity cannot exceed 50';
    }

    // Floor validation
    if (!selectedFloor.trim()) {
      newErrors.floor = 'Please select a floor';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    // Validate form (includes duplicate check)
    if (!validateForm()) {
      return;
    }

    setIsLoading(true);
    // Clear any previous API error
    setErrors((prev) => ({ ...prev, api: undefined }));

    try {
      const finalCapacity = showCustomCapacity ? parseInt(customCapacity, 10) : capacity;

      if (editTable) {
        // Update existing table
        const updateData: UpdateTableRequest = {
          number: tableNumber.trim(),
          capacity: finalCapacity,
          floor: selectedFloor,
          is_active: isActive,
        };
        await onSave(updateData);
      } else {
        // Create new table
        const createData: CreateTableRequest = {
          restaurant_id: restaurantId,
          number: tableNumber.trim(),
          capacity: finalCapacity,
          floor: selectedFloor,
        };
        await onSave(createData);
      }

      onClose();
    } catch (error: any) {
      // Show error in the modal
      const errorMessage = error.message || 'Failed to save table';
      setErrors((prev) => ({ ...prev, api: errorMessage }));
    } finally {
      setIsLoading(false);
    }
  };

  const handleCapacitySelect = (value: number) => {
    setCapacity(value);
    setShowCustomCapacity(false);
    setCustomCapacity('');
    setErrors((prev) => ({ ...prev, capacity: undefined }));
  };

  const handleCustomCapacityPress = () => {
    setShowCustomCapacity(true);
    setErrors((prev) => ({ ...prev, capacity: undefined }));
  };

  const handleFloorSelect = (floor: string) => {
    setSelectedFloor(floor);
    setShowFloorPicker(false);
    setErrors((prev) => ({ ...prev, floor: undefined }));
  };

  // ==================
  // Render
  // ==================

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={true}
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        {/* Backdrop - click to close */}
        <Pressable style={styles.backdrop} onPress={onClose} />

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardView}
        >
          <View
            style={[
              styles.modalContainer,
              {
                width: modalWidth,
                maxHeight: modalMaxHeight,
              },
            ]}
          >
            {/* Header */}
            <View style={styles.header}>
              <Text style={styles.title}>
                {editTable ? 'Edit Table' : 'Add New Table'}
              </Text>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={onClose}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={24} color={COLORS.gray} />
              </TouchableOpacity>
            </View>

            {/* API Error Banner */}
            {errors.api && (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle" size={20} color={COLORS.red} />
                <Text style={styles.errorBannerText}>{errors.api}</Text>
                <TouchableOpacity
                  onPress={() => setErrors((prev) => ({ ...prev, api: undefined }))}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons name="close" size={18} color={COLORS.red} />
                </TouchableOpacity>
              </View>
            )}

            {/* Scrollable Body */}
            <ScrollView
              style={styles.body}
              contentContainerStyle={styles.bodyContent}
              showsVerticalScrollIndicator={true}
              keyboardShouldPersistTaps="handled"
            >
              {/* Table Number Input */}
              <View style={styles.formGroup}>
                <Text style={styles.label}>
                  Table Number <Text style={styles.required}>*</Text>
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    errors.tableNumber && styles.inputError,
                  ]}
                  value={tableNumber}
                  onChangeText={(text) => {
                    setTableNumber(text);
                    setErrors((prev) => ({ ...prev, tableNumber: undefined }));
                  }}
                  placeholder="e.g., T1, Table 1, A1"
                  placeholderTextColor="#9CA3AF"
                  autoCapitalize="characters"
                />
                {errors.tableNumber && (
                  <Text style={styles.errorText}>{errors.tableNumber}</Text>
                )}
              </View>

              {/* Capacity Selection */}
              <View style={styles.formGroup}>
                <Text style={styles.label}>
                  Capacity (Seats) <Text style={styles.required}>*</Text>
                </Text>
                <View style={styles.capacityContainer}>
                  {CAPACITY_OPTIONS.map((option) => (
                    <TouchableOpacity
                      key={option}
                      style={[
                        styles.capacityButton,
                        capacity === option && !showCustomCapacity && styles.capacityButtonActive,
                      ]}
                      onPress={() => handleCapacitySelect(option)}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.capacityButtonText,
                          capacity === option && !showCustomCapacity && styles.capacityButtonTextActive,
                        ]}
                      >
                        {option}
                      </Text>
                    </TouchableOpacity>
                  ))}
                  <TouchableOpacity
                    style={[
                      styles.customCapacityButton,
                      showCustomCapacity && styles.customCapacityButtonActive,
                    ]}
                    onPress={handleCustomCapacityPress}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.customCapacityText,
                        showCustomCapacity && styles.customCapacityTextActive,
                      ]}
                    >
                      Custom
                    </Text>
                    <Ionicons
                      name="chevron-down"
                      size={16}
                      color={showCustomCapacity ? COLORS.white : COLORS.gray}
                    />
                  </TouchableOpacity>
                </View>

                {/* Custom Capacity Input */}
                {showCustomCapacity && (
                  <View style={styles.customInputContainer}>
                    <TextInput
                      style={[
                        styles.input,
                        styles.customInput,
                        errors.capacity && styles.inputError,
                      ]}
                      value={customCapacity}
                      onChangeText={(text) => {
                        setCustomCapacity(text.replace(/[^0-9]/g, ''));
                        setErrors((prev) => ({ ...prev, capacity: undefined }));
                      }}
                      placeholder="Enter number of seats (1-50)"
                      placeholderTextColor="#9CA3AF"
                      keyboardType="number-pad"
                      maxLength={2}
                      autoFocus
                    />
                  </View>
                )}

                {errors.capacity && (
                  <Text style={styles.errorText}>{errors.capacity}</Text>
                )}
              </View>

              {/* Floor Selection */}
              <View style={[styles.formGroup, { zIndex: 100 }]}>
                <Text style={styles.label}>
                  Floor / Section <Text style={styles.required}>*</Text>
                </Text>
                <TouchableOpacity
                  style={[
                    styles.selectButton,
                    errors.floor && styles.inputError,
                  ]}
                  onPress={() => setShowFloorPicker(!showFloorPicker)}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.selectButtonText,
                      !selectedFloor && styles.selectButtonPlaceholder,
                    ]}
                  >
                    {selectedFloor || 'Select a floor'}
                  </Text>
                  <Ionicons
                    name={showFloorPicker ? 'chevron-up' : 'chevron-down'}
                    size={20}
                    color={COLORS.gray}
                  />
                </TouchableOpacity>

                {/* Floor Picker Dropdown */}
                {showFloorPicker && (
                  <View style={styles.dropdown}>
                    {floors.length === 0 ? (
                      <View style={styles.dropdownItem}>
                        <Text style={styles.dropdownEmptyText}>
                          No floors available
                        </Text>
                      </View>
                    ) : (
                      floors.map((floor, index) => (
                        <TouchableOpacity
                          key={`${floor}-${index}`}
                          style={[
                            styles.dropdownItem,
                            selectedFloor === floor && styles.dropdownItemActive,
                            index === floors.length - 1 && styles.dropdownItemLast,
                          ]}
                          onPress={() => handleFloorSelect(floor)}
                        >
                          <Text
                            style={[
                              styles.dropdownItemText,
                              selectedFloor === floor && styles.dropdownItemTextActive,
                            ]}
                          >
                            {floor}
                          </Text>
                          {selectedFloor === floor && (
                            <Ionicons name="checkmark" size={18} color={COLORS.blue} />
                          )}
                        </TouchableOpacity>
                      ))
                    )}
                  </View>
                )}

                {errors.floor && (
                  <Text style={styles.errorText}>{errors.floor}</Text>
                )}
              </View>

              {/* Status Toggle (only for edit mode) */}
              {editTable && (
                <View style={styles.formGroup}>
                  <Text style={styles.label}>Status</Text>
                  <View style={styles.statusContainer}>
                    <TouchableOpacity
                      style={[
                        styles.statusOption,
                        isActive && styles.statusOptionActiveSelected,
                      ]}
                      onPress={() => setIsActive(true)}
                      activeOpacity={0.7}
                    >
                      <View
                        style={[
                          styles.radioOuter,
                          isActive && styles.radioOuterActive,
                        ]}
                      >
                        {isActive && <View style={styles.radioInner} />}
                      </View>
                      <Text style={[styles.statusText, isActive && styles.statusTextActive]}>
                        Active
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.statusOption,
                        !isActive && styles.statusOptionInactiveSelected,
                      ]}
                      onPress={() => setIsActive(false)}
                      activeOpacity={0.7}
                    >
                      <View
                        style={[
                          styles.radioOuter,
                          !isActive && styles.radioOuterInactive,
                        ]}
                      >
                        {!isActive && <View style={styles.radioInnerInactive} />}
                      </View>
                      <Text style={[styles.statusText, !isActive && styles.statusTextInactive]}>
                        Inactive
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {/* Bottom spacing */}
              <View style={{ height: 20 }} />
            </ScrollView>

            {/* Footer */}
            <View style={styles.footer}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={onClose}
                disabled={isLoading}
                activeOpacity={0.7}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.saveButton, isLoading && styles.saveButtonDisabled]}
                onPress={handleSave}
                disabled={isLoading}
                activeOpacity={0.7}
              >
                {isLoading ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <Text style={styles.saveButtonText}>
                    {editTable ? 'Save Changes' : 'Add Table'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
};

// ============================================
// Styles
// ============================================

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  keyboardView: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: COLORS.black,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 10,
  },

  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.grayLight,
    backgroundColor: COLORS.white,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.black,
  },
  closeButton: {
    padding: 4,
  },

  // Body
  body: {
    flexGrow: 0,
    flexShrink: 1,
  },
  bodyContent: {
    padding: 20,
  },
  formGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.black,
    marginBottom: 10,
  },
  required: {
    color: COLORS.red,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.grayLight,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 15,
    color: COLORS.black,
    backgroundColor: COLORS.white,
  },
  inputError: {
    borderColor: COLORS.red,
  },
  errorText: {
    fontSize: 12,
    color: COLORS.red,
    marginTop: 6,
  },
  
  // Error Banner
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#FECACA',
  },
  errorBannerText: {
    flex: 1,
    fontSize: 14,
    color: COLORS.red,
    fontWeight: '500',
  },

  // Capacity Buttons
  capacityContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  capacityButton: {
    width: 56,
    height: 48,
    borderWidth: 1,
    borderColor: COLORS.grayLight,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.white,
  },
  capacityButtonActive: {
    backgroundColor: COLORS.blue,
    borderColor: COLORS.blue,
  },
  capacityButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.black,
  },
  capacityButtonTextActive: {
    color: COLORS.white,
  },
  customCapacityButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    height: 48,
    borderWidth: 1,
    borderColor: COLORS.grayLight,
    borderRadius: 8,
    backgroundColor: COLORS.white,
    gap: 6,
  },
  customCapacityButtonActive: {
    backgroundColor: COLORS.blue,
    borderColor: COLORS.blue,
  },
  customCapacityText: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.gray,
  },
  customCapacityTextActive: {
    color: COLORS.white,
  },
  customInputContainer: {
    marginTop: 12,
  },
  customInput: {
    // inherits from input
  },

  // Floor Select
  selectButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.grayLight,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 14,
    backgroundColor: COLORS.white,
  },
  selectButtonText: {
    fontSize: 15,
    color: COLORS.black,
  },
  selectButtonPlaceholder: {
    color: '#9CA3AF',
  },
  dropdown: {
    marginTop: 4,
    borderWidth: 1,
    borderColor: COLORS.grayLight,
    borderRadius: 8,
    backgroundColor: COLORS.white,
    overflow: 'hidden',
    ...Platform.select({
      web: {
        boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
      },
      default: {
        shadowColor: COLORS.black,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
      },
    }),
  },
  dropdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.grayBg,
  },
  dropdownItemLast: {
    borderBottomWidth: 0,
  },
  dropdownItemActive: {
    backgroundColor: COLORS.blueLight,
  },
  dropdownItemText: {
    fontSize: 15,
    color: COLORS.black,
  },
  dropdownItemTextActive: {
    color: COLORS.blue,
    fontWeight: '500',
  },
  dropdownEmptyText: {
    fontSize: 14,
    color: COLORS.gray,
    fontStyle: 'italic',
  },

  // Status Toggle
  statusContainer: {
    flexDirection: 'row',
    gap: 20,
  },
  statusOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  statusOptionActiveSelected: {
    backgroundColor: COLORS.greenLight,
  },
  statusOptionInactiveSelected: {
    backgroundColor: COLORS.grayBg,
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: COLORS.grayLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioOuterActive: {
    borderColor: COLORS.green,
  },
  radioOuterInactive: {
    borderColor: COLORS.gray,
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: COLORS.green,
  },
  radioInnerInactive: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: COLORS.gray,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.gray,
  },
  statusTextActive: {
    color: COLORS.green,
  },
  statusTextInactive: {
    color: COLORS.gray,
  },

  // Footer
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.grayLight,
    backgroundColor: COLORS.grayBg,
  },
  cancelButton: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.grayLight,
    backgroundColor: COLORS.white,
    minWidth: 80,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.gray,
  },
  saveButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: COLORS.blue,
    minWidth: 130,
    alignItems: 'center',
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.white,
  },
});

export default AddTableModal;