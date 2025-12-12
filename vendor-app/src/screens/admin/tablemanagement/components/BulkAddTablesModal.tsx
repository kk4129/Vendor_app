/**
 * BulkAddTablesModal Component
 * ShopInStreet Vendor App
 * 
 * 📁 FILE PATH: src/screens/admin/tablemanagement/components/BulkAddTablesModal.tsx
 * 
 * Created: December 10, 2025
 * Updated: December 11, 2025 - Fixed header visibility and mobile responsiveness
 * 
 * Modal for adding multiple tables at once.
 * Features:
 * - Prefix input (T, Table, A, etc.)
 * - Start and End number inputs
 * - Capacity selection for all tables
 * - Floor selection
 * - Preview of tables to be created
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
  BulkAddTablesModalProps,
  BulkCreateTablesRequest,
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
// BulkAddTablesModal Component
// ============================================

const BulkAddTablesModal: React.FC<BulkAddTablesModalProps> = ({
  visible,
  onClose,
  onSave,
  floors,
  restaurantId,
}) => {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const isMobile = windowWidth < 640;

  // ==================
  // State
  // ==================
  const [prefix, setPrefix] = useState('T');
  const [startNumber, setStartNumber] = useState('1');
  const [endNumber, setEndNumber] = useState('10');
  const [capacity, setCapacity] = useState(4);
  const [selectedFloor, setSelectedFloor] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showFloorPicker, setShowFloorPicker] = useState(false);

  // Validation errors
  const [errors, setErrors] = useState<{
    prefix?: string;
    startNumber?: string;
    endNumber?: string;
    floor?: string;
  }>({});

  // ==================
  // Computed Values
  // ==================

  const startNum = parseInt(startNumber, 10) || 0;
  const endNum = parseInt(endNumber, 10) || 0;
  const tableCount = endNum >= startNum ? endNum - startNum + 1 : 0;
  const totalSeats = tableCount * capacity;

  // Calculate modal dimensions
  const modalWidth = isMobile ? windowWidth - 32 : Math.min(480, windowWidth - 40);
  const modalMaxHeight = windowHeight * 0.85;

  // Generate preview list (max 10 items shown)
  const getPreviewList = (): string => {
    if (tableCount <= 0) return '';
    
    const tables: string[] = [];
    const maxPreview = Math.min(tableCount, 10);
    
    for (let i = 0; i < maxPreview; i++) {
      tables.push(`${prefix}${startNum + i}`);
    }
    
    if (tableCount > 10) {
      tables.push('...');
    }
    
    return tables.join(', ');
  };

  // ==================
  // Effects
  // ==================

  // Reset form when modal opens
  useEffect(() => {
    if (visible) {
      resetForm();
    }
  }, [visible]);

  // Set default floor
  useEffect(() => {
    if (visible && !selectedFloor && floors.length > 0) {
      setSelectedFloor(floors[0]);
    }
  }, [visible, floors, selectedFloor]);

  // ==================
  // Functions
  // ==================

  const resetForm = () => {
    setPrefix('T');
    setStartNumber('1');
    setEndNumber('10');
    setCapacity(4);
    setSelectedFloor(floors.length > 0 ? floors[0] : '');
    setErrors({});
    setShowFloorPicker(false);
  };

  const validateForm = (): boolean => {
    const newErrors: typeof errors = {};

    // Prefix validation
    if (!prefix.trim()) {
      newErrors.prefix = 'Prefix is required';
    }

    // Start number validation
    if (!startNumber || startNum < 1) {
      newErrors.startNumber = 'Start number must be at least 1';
    }

    // End number validation
    if (!endNumber || endNum < 1) {
      newErrors.endNumber = 'End number must be at least 1';
    } else if (endNum < startNum) {
      newErrors.endNumber = 'End number must be ≥ start number';
    } else if (tableCount > 50) {
      newErrors.endNumber = 'Cannot create more than 50 tables at once';
    }

    // Floor validation
    if (!selectedFloor.trim()) {
      newErrors.floor = 'Please select a floor';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validateForm()) return;

    setIsLoading(true);

    try {
      const bulkData: BulkCreateTablesRequest = {
        restaurant_id: restaurantId,
        prefix: prefix.trim(),
        start_number: startNum,
        end_number: endNum,
        capacity: capacity,
        floor: selectedFloor,
      };

      await onSave(bulkData);
      onClose();
    } catch (error) {
      console.error('Error in bulk create:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCapacitySelect = (value: number) => {
    setCapacity(value);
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
              }
            ]}
          >
            {/* Header - Fixed at top */}
            <View style={styles.header}>
              <Text style={styles.title}>Add Multiple Tables</Text>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={onClose}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={24} color={COLORS.gray} />
              </TouchableOpacity>
            </View>

            {/* Scrollable Body */}
            <ScrollView 
              style={styles.body} 
              contentContainerStyle={styles.bodyContent}
              showsVerticalScrollIndicator={true}
              keyboardShouldPersistTaps="handled"
            >
              {/* Prefix Input */}
              <View style={styles.formGroup}>
                <Text style={styles.label}>
                  Prefix <Text style={styles.required}>*</Text>
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    styles.prefixInput,
                    errors.prefix && styles.inputError,
                  ]}
                  value={prefix}
                  onChangeText={(text) => {
                    setPrefix(text.toUpperCase());
                    setErrors((prev) => ({ ...prev, prefix: undefined }));
                  }}
                  placeholder="T"
                  placeholderTextColor="#9CA3AF"
                  autoCapitalize="characters"
                  maxLength={10}
                />
                <Text style={styles.hint}>e.g., T, Table, A, Booth</Text>
                {errors.prefix && (
                  <Text style={styles.errorText}>{errors.prefix}</Text>
                )}
              </View>

              {/* Number Range */}
              <View style={styles.rowGroup}>
                <View style={[styles.formGroup, styles.halfWidth]}>
                  <Text style={styles.label}>
                    Start Number <Text style={styles.required}>*</Text>
                  </Text>
                  <TextInput
                    style={[
                      styles.input,
                      errors.startNumber && styles.inputError,
                    ]}
                    value={startNumber}
                    onChangeText={(text) => {
                      setStartNumber(text.replace(/[^0-9]/g, ''));
                      setErrors((prev) => ({ ...prev, startNumber: undefined }));
                    }}
                    placeholder="1"
                    placeholderTextColor="#9CA3AF"
                    keyboardType="number-pad"
                    maxLength={3}
                  />
                  {errors.startNumber && (
                    <Text style={styles.errorText}>{errors.startNumber}</Text>
                  )}
                </View>

                <View style={[styles.formGroup, styles.halfWidth]}>
                  <Text style={styles.label}>
                    End Number <Text style={styles.required}>*</Text>
                  </Text>
                  <TextInput
                    style={[
                      styles.input,
                      errors.endNumber && styles.inputError,
                    ]}
                    value={endNumber}
                    onChangeText={(text) => {
                      setEndNumber(text.replace(/[^0-9]/g, ''));
                      setErrors((prev) => ({ ...prev, endNumber: undefined }));
                    }}
                    placeholder="10"
                    placeholderTextColor="#9CA3AF"
                    keyboardType="number-pad"
                    maxLength={3}
                  />
                  {errors.endNumber && (
                    <Text style={styles.errorText}>{errors.endNumber}</Text>
                  )}
                </View>
              </View>

              {/* Capacity Selection */}
              <View style={styles.formGroup}>
                <Text style={styles.label}>
                  Capacity (all tables) <Text style={styles.required}>*</Text>
                </Text>
                <View style={styles.capacityContainer}>
                  {CAPACITY_OPTIONS.map((option) => (
                    <TouchableOpacity
                      key={option}
                      style={[
                        styles.capacityButton,
                        capacity === option && styles.capacityButtonActive,
                      ]}
                      onPress={() => handleCapacitySelect(option)}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.capacityButtonText,
                          capacity === option && styles.capacityButtonTextActive,
                        ]}
                      >
                        {option}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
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

              {/* Preview Box */}
              {tableCount > 0 && (
                <View style={styles.previewBox}>
                  <View style={styles.previewHeader}>
                    <Ionicons name="list-outline" size={20} color={COLORS.green} />
                    <Text style={styles.previewTitle}>Preview</Text>
                  </View>
                  <Text style={styles.previewText}>
                    Will create: {getPreviewList()}
                  </Text>
                  <View style={styles.previewStats}>
                    <View style={styles.previewStat}>
                      <Text style={styles.previewStatValue}>{tableCount}</Text>
                      <Text style={styles.previewStatLabel}>tables</Text>
                    </View>
                    <Text style={styles.previewMultiply}>×</Text>
                    <View style={styles.previewStat}>
                      <Text style={styles.previewStatValue}>{capacity}</Text>
                      <Text style={styles.previewStatLabel}>seats</Text>
                    </View>
                    <Text style={styles.previewEquals}>=</Text>
                    <View style={styles.previewStat}>
                      <Text style={[styles.previewStatValue, styles.previewStatTotal]}>
                        {totalSeats}
                      </Text>
                      <Text style={styles.previewStatLabel}>total seats</Text>
                    </View>
                  </View>
                </View>
              )}

              {/* Bottom spacing for scroll */}
              <View style={{ height: 20 }} />
            </ScrollView>

            {/* Footer - Fixed at bottom */}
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
                style={[
                  styles.saveButton,
                  (isLoading || tableCount <= 0) && styles.saveButtonDisabled,
                ]}
                onPress={handleSave}
                disabled={isLoading || tableCount <= 0}
                activeOpacity={0.7}
              >
                {isLoading ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <Text style={styles.saveButtonText}>
                    Create {tableCount > 0 ? tableCount : ''} Table{tableCount !== 1 ? 's' : ''}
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
  rowGroup: {
    flexDirection: 'row',
    gap: 12,
  },
  halfWidth: {
    flex: 1,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.black,
    marginBottom: 8,
  },
  required: {
    color: COLORS.red,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.grayLight,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: COLORS.black,
    backgroundColor: COLORS.white,
  },
  prefixInput: {
    width: 120,
  },
  inputError: {
    borderColor: COLORS.red,
  },
  hint: {
    fontSize: 12,
    color: COLORS.gray,
    marginTop: 6,
  },
  errorText: {
    fontSize: 12,
    color: COLORS.red,
    marginTop: 4,
  },

  // Capacity Buttons
  capacityContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  capacityButton: {
    width: 60,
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

  // Floor Select
  selectButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.grayLight,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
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

  // Preview Box
  previewBox: {
    backgroundColor: COLORS.greenLight,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#C8E6C9',
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  previewTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.green,
  },
  previewText: {
    fontSize: 14,
    color: '#2E7D32',
    marginBottom: 14,
    lineHeight: 22,
  },
  previewStats: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#C8E6C9',
  },
  previewStat: {
    alignItems: 'center',
  },
  previewStatValue: {
    fontSize: 22,
    fontWeight: '700',
    color: '#2E7D32',
  },
  previewStatTotal: {
    color: COLORS.green,
  },
  previewStatLabel: {
    fontSize: 12,
    color: '#558B2F',
    marginTop: 2,
  },
  previewMultiply: {
    fontSize: 18,
    color: '#558B2F',
    fontWeight: '500',
  },
  previewEquals: {
    fontSize: 18,
    color: '#558B2F',
    fontWeight: '500',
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
    minWidth: 150,
    alignItems: 'center',
  },
  saveButtonDisabled: {
    opacity: 0.5,
  },
  saveButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.white,
  },
});

export default BulkAddTablesModal;