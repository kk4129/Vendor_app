/**
 * ItemFormModal.tsx
 * 
 * Modal form for adding and editing menu items.
 * 
 * Features:
 * - Full screen on mobile, slide-out panel on desktop
 * - All item fields (name, description, price, variants, etc.)
 * - Dynamic variants and add-ons lists
 * - Form validation
 * - Create and Edit modes
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  useWindowDimensions,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// API & Types
import { menuAPI } from '../../../services/api';
import {
  MenuItem,
  MenuCategory,
  ItemType,
  SpiceLevel,
  Variant,
  Addon,
  CreateMenuItemRequest,
  UpdateMenuItemRequest,
} from '../../../types/menu';

// =============================================================================
// Constants
// =============================================================================

const COLORS = {
  white: '#FFFFFF',
  black: '#000000',
  blue: '#1DA1F2',
  blueLight: 'rgba(29, 161, 242, 0.1)',
  gray: '#F9FAFB',
  grayDark: '#6B7280',
  grayLight: '#E5E7EB',
  green: '#10B981',
  greenLight: 'rgba(16, 185, 129, 0.1)',
  red: '#EF4444',
  redLight: 'rgba(239, 68, 68, 0.1)',
  orange: '#F59E0B',
  orangeLight: 'rgba(245, 158, 11, 0.1)',
};

const ITEM_TYPES: { value: ItemType; label: string; color: string }[] = [
  { value: 'veg', label: 'Veg', color: COLORS.green },
  { value: 'non_veg', label: 'Non-Veg', color: COLORS.red },
  { value: 'egg', label: 'Egg', color: COLORS.orange },
];

const SPICE_LEVELS: { value: SpiceLevel; label: string }[] = [
  { value: 1, label: '1' },
  { value: 2, label: '2' },
  { value: 3, label: '3' },
  { value: 4, label: '4' },
  { value: 5, label: '5' },
];

// =============================================================================
// Props
// =============================================================================

interface ItemFormModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (item: MenuItem) => void;
  editItem?: MenuItem | null;  // null = Add mode, item = Edit mode
  categories: MenuCategory[];
  restaurantId: string;
}

// =============================================================================
// Component
// =============================================================================

export default function ItemFormModal({
  visible,
  onClose,
  onSave,
  editItem,
  categories,
  restaurantId,
}: ItemFormModalProps) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const isMobile = width < 640;

  // =========================================================================
  // Form State
  // =========================================================================
  
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [basePrice, setBasePrice] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [type, setType] = useState<ItemType | null>(null);
  const [spiceLevel, setSpiceLevel] = useState<SpiceLevel | null>(null);
  const [isBestseller, setIsBestseller] = useState(false);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [addons, setAddons] = useState<Addon[]>([]);
  
  // UI State
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);

  // =========================================================================
  // Initialize Form (Edit Mode)
  // =========================================================================
  
  useEffect(() => {
    if (editItem) {
      // Edit mode - populate form
      setName(editItem.name);
      setDescription(editItem.description || '');
      setBasePrice(editItem.base_price?.toString() || '');
      setCategoryId(editItem.category_id);
      setType(editItem.type as ItemType | null);
      setSpiceLevel(editItem.spice_level as SpiceLevel | null);
      setIsBestseller(editItem.is_bestseller);
      setVariants(editItem.variants || []);
      setAddons(editItem.addons || []);
    } else {
      // Add mode - reset form
      resetForm();
    }
  }, [editItem, visible]);

  const resetForm = () => {
    setName('');
    setDescription('');
    setBasePrice('');
    setCategoryId(null);
    setType(null);
    setSpiceLevel(null);
    setIsBestseller(false);
    setVariants([]);
    setAddons([]);
    setErrors({});
  };

  // =========================================================================
  // Validation
  // =========================================================================
  
  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};
    
    // Name required
    if (!name.trim()) {
      newErrors.name = 'Name is required';
    } else if (name.length > 255) {
      newErrors.name = 'Name must be less than 255 characters';
    }
    
    // Price required if no variants
    if (variants.length === 0) {
      if (!basePrice.trim()) {
        newErrors.basePrice = 'Price is required (or add variants)';
      } else if (isNaN(Number(basePrice)) || Number(basePrice) < 0) {
        newErrors.basePrice = 'Please enter a valid price';
      }
    }
    
    // Description length
    if (description.length > 500) {
      newErrors.description = 'Description must be less than 500 characters';
    }
    
    // Validate variants
    variants.forEach((v, i) => {
      if (!v.name.trim()) {
        newErrors[`variant_${i}_name`] = 'Variant name required';
      }
      if (v.price < 0) {
        newErrors[`variant_${i}_price`] = 'Invalid price';
      }
    });
    
    // Validate addons
    addons.forEach((a, i) => {
      if (!a.name.trim()) {
        newErrors[`addon_${i}_name`] = 'Add-on name required';
      }
      if (a.price < 0) {
        newErrors[`addon_${i}_price`] = 'Invalid price';
      }
    });
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // =========================================================================
  // Submit
  // =========================================================================
  
  const handleSubmit = async () => {
    if (!validate()) {
      Alert.alert('Validation Error', 'Please check the form for errors');
      return;
    }
    
    setIsLoading(true);
    
    try {
      if (editItem) {
        // Update existing item
        const updateData: UpdateMenuItemRequest = {
          name: name.trim(),
          description: description.trim() || null,
          base_price: basePrice ? Number(basePrice) : null,
          category_id: categoryId,
          type: type,
          spice_level: spiceLevel,
          is_bestseller: isBestseller,
          variants: variants.length > 0 ? variants : null,
          addons: addons.length > 0 ? addons : null,
        };
        
        const response = await menuAPI.updateMenuItem(editItem.id, updateData);
        onSave(response.data);
        Alert.alert('Success', 'Item updated successfully');
      } else {
        // Create new item
        const createData: CreateMenuItemRequest = {
          restaurant_id: restaurantId,
          name: name.trim(),
          description: description.trim() || null,
          base_price: basePrice ? Number(basePrice) : null,
          category_id: categoryId,
          type: type,
          spice_level: spiceLevel,
          is_bestseller: isBestseller,
          variants: variants.length > 0 ? variants : null,
          addons: addons.length > 0 ? addons : null,
          is_available: true,
        };
        
        const response = await menuAPI.createMenuItem(createData);
        onSave(response.data);
        Alert.alert('Success', 'Item created successfully');
      }
      
      onClose();
    } catch (error) {
      console.error('Failed to save item:', error);
      Alert.alert('Error', 'Failed to save item. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // =========================================================================
  // Variants & Addons Helpers
  // =========================================================================
  
  const addVariant = () => {
    setVariants([...variants, { name: '', price: 0 }]);
  };
  
  const updateVariant = (index: number, field: 'name' | 'price', value: string) => {
    const updated = [...variants];
    if (field === 'name') {
      updated[index].name = value;
    } else {
      updated[index].price = Number(value) || 0;
    }
    setVariants(updated);
  };
  
  const removeVariant = (index: number) => {
    setVariants(variants.filter((_, i) => i !== index));
  };
  
  const addAddon = () => {
    setAddons([...addons, { name: '', price: 0 }]);
  };
  
  const updateAddon = (index: number, field: 'name' | 'price', value: string) => {
    const updated = [...addons];
    if (field === 'name') {
      updated[index].name = value;
    } else {
      updated[index].price = Number(value) || 0;
    }
    setAddons(updated);
  };
  
  const removeAddon = (index: number) => {
    setAddons(addons.filter((_, i) => i !== index));
  };

  // =========================================================================
  // Render
  // =========================================================================
  
  const modalTitle = editItem ? 'Edit Item' : 'Add New Item';
  const submitLabel = editItem ? 'Update Item' : 'Save Item';
  const selectedCategory = categories.find(c => c.id === categoryId);

  return (
    <Modal
      visible={visible}
      animationType={isMobile ? 'slide' : 'fade'}
      transparent={!isMobile}
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.modalContainer}
      >
        {/* Backdrop (desktop only) */}
        {!isMobile && (
          <TouchableOpacity
            style={styles.backdrop}
            activeOpacity={1}
            onPress={onClose}
          />
        )}
        
        {/* Form Panel */}
        <View style={[
          styles.formPanel,
          isMobile && styles.formPanelMobile,
          isDesktop && styles.formPanelDesktop,
        ]}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color={COLORS.black} />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>{modalTitle}</Text>
            <TouchableOpacity
              onPress={handleSubmit}
              disabled={isLoading}
              style={[styles.saveButton, isLoading && styles.saveButtonDisabled]}
            >
              {isLoading ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Text style={styles.saveButtonText}>Save</Text>
              )}
            </TouchableOpacity>
          </View>
          
          {/* Form Content */}
          <ScrollView
            style={styles.formContent}
            contentContainerStyle={styles.formContentContainer}
            showsVerticalScrollIndicator={false}
          >
            {/* Name */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>
                Name <Text style={styles.required}>*</Text>
              </Text>
              <TextInput
                style={[styles.input, errors.name && styles.inputError]}
                value={name}
                onChangeText={setName}
                placeholder="e.g., Chicken Biryani"
                placeholderTextColor={COLORS.grayDark}
                maxLength={255}
              />
              {errors.name && <Text style={styles.errorText}>{errors.name}</Text>}
            </View>
            
            {/* Description */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Description</Text>
              <TextInput
                style={[styles.input, styles.textArea, errors.description && styles.inputError]}
                value={description}
                onChangeText={setDescription}
                placeholder="Describe your dish..."
                placeholderTextColor={COLORS.grayDark}
                multiline
                numberOfLines={3}
                maxLength={500}
              />
              <Text style={styles.charCount}>{description.length}/500</Text>
              {errors.description && <Text style={styles.errorText}>{errors.description}</Text>}
            </View>
            
            {/* Price */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>
                Price {variants.length === 0 && <Text style={styles.required}>*</Text>}
              </Text>
              <View style={styles.priceInputContainer}>
                <Text style={styles.currencySymbol}>₹</Text>
                <TextInput
                  style={[styles.input, styles.priceInput, errors.basePrice && styles.inputError]}
                  value={basePrice}
                  onChangeText={setBasePrice}
                  placeholder="0"
                  placeholderTextColor={COLORS.grayDark}
                  keyboardType="numeric"
                />
              </View>
              {variants.length > 0 && (
                <Text style={styles.hintText}>Price is optional when using variants</Text>
              )}
              {errors.basePrice && <Text style={styles.errorText}>{errors.basePrice}</Text>}
            </View>
            
            {/* Category */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Category</Text>
              <TouchableOpacity
                style={styles.selectButton}
                onPress={() => setShowCategoryPicker(!showCategoryPicker)}
              >
                <Text style={[
                  styles.selectButtonText,
                  !selectedCategory && styles.selectButtonPlaceholder,
                ]}>
                  {selectedCategory?.name || 'Select Category'}
                </Text>
                <Ionicons
                  name={showCategoryPicker ? 'chevron-up' : 'chevron-down'}
                  size={20}
                  color={COLORS.grayDark}
                />
              </TouchableOpacity>
              
              {showCategoryPicker && (
                <View style={styles.pickerDropdown}>
                  <TouchableOpacity
                    style={[
                      styles.pickerItem,
                      categoryId === null && styles.pickerItemActive,
                    ]}
                    onPress={() => {
                      setCategoryId(null);
                      setShowCategoryPicker(false);
                    }}
                  >
                    <Text style={styles.pickerItemText}>No Category</Text>
                  </TouchableOpacity>
                  {categories.map(cat => (
                    <TouchableOpacity
                      key={cat.id}
                      style={[
                        styles.pickerItem,
                        categoryId === cat.id && styles.pickerItemActive,
                      ]}
                      onPress={() => {
                        setCategoryId(cat.id);
                        setShowCategoryPicker(false);
                      }}
                    >
                      <Text style={styles.pickerItemText}>{cat.name}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
            
            {/* Type */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Type</Text>
              <View style={styles.typeContainer}>
                {ITEM_TYPES.map(t => (
                  <TouchableOpacity
                    key={t.value}
                    style={[
                      styles.typeButton,
                      type === t.value && { backgroundColor: t.color + '20', borderColor: t.color },
                    ]}
                    onPress={() => setType(type === t.value ? null : t.value)}
                  >
                    <View style={[
                      styles.typeIndicator,
                      { borderColor: t.color },
                      type === t.value && { backgroundColor: t.color },
                    ]} />
                    <Text style={[
                      styles.typeLabel,
                      type === t.value && { color: t.color, fontWeight: '600' },
                    ]}>
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            
            {/* Spice Level */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Spice Level</Text>
              <View style={styles.spiceContainer}>
                {SPICE_LEVELS.map(s => (
                  <TouchableOpacity
                    key={s.value}
                    style={[
                      styles.spiceButton,
                      spiceLevel === s.value && styles.spiceButtonActive,
                    ]}
                    onPress={() => setSpiceLevel(spiceLevel === s.value ? null : s.value)}
                  >
                    <Text style={[
                      styles.spiceLabel,
                      spiceLevel === s.value && styles.spiceLabelActive,
                    ]}>
                      {s.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.hintText}>1 = Mild, 5 = Very Hot</Text>
            </View>
            
            {/* Bestseller Toggle */}
            <View style={styles.fieldGroup}>
              <TouchableOpacity
                style={styles.toggleRow}
                onPress={() => setIsBestseller(!isBestseller)}
              >
                <View>
                  <Text style={styles.label}>★ Bestseller</Text>
                  <Text style={styles.hintText}>Highlight this item as popular</Text>
                </View>
                <View style={[
                  styles.toggleTrack,
                  isBestseller ? styles.toggleTrackOn : styles.toggleTrackOff,
                ]}>
                  <View style={[
                    styles.toggleThumb,
                    isBestseller ? styles.toggleThumbOn : styles.toggleThumbOff,
                  ]} />
                </View>
              </TouchableOpacity>
            </View>
            
            {/* Divider */}
            <View style={styles.divider} />
            
            {/* Variants */}
            <View style={styles.fieldGroup}>
              <Text style={styles.sectionTitle}>Variants</Text>
              <Text style={styles.hintText}>
                Add size options like Half/Full, Small/Medium/Large
              </Text>
              
              {variants.map((variant, index) => (
                <View key={index} style={styles.dynamicRow}>
                  <TextInput
                    style={[styles.input, styles.dynamicInput, errors[`variant_${index}_name`] && styles.inputError]}
                    value={variant.name}
                    onChangeText={(v) => updateVariant(index, 'name', v)}
                    placeholder="Name"
                    placeholderTextColor={COLORS.grayDark}
                  />
                  <View style={styles.dynamicPriceContainer}>
                    <Text style={styles.currencySymbolSmall}>₹</Text>
                    <TextInput
                      style={[styles.input, styles.dynamicPriceInput]}
                      value={variant.price.toString()}
                      onChangeText={(v) => updateVariant(index, 'price', v)}
                      placeholder="0"
                      placeholderTextColor={COLORS.grayDark}
                      keyboardType="numeric"
                    />
                  </View>
                  <TouchableOpacity
                    style={styles.removeButton}
                    onPress={() => removeVariant(index)}
                  >
                    <Ionicons name="close-circle" size={24} color={COLORS.red} />
                  </TouchableOpacity>
                </View>
              ))}
              
              <TouchableOpacity style={styles.addButton} onPress={addVariant}>
                <Ionicons name="add" size={20} color={COLORS.blue} />
                <Text style={styles.addButtonText}>Add Variant</Text>
              </TouchableOpacity>
            </View>
            
            {/* Divider */}
            <View style={styles.divider} />
            
            {/* Add-ons */}
            <View style={styles.fieldGroup}>
              <Text style={styles.sectionTitle}>Add-ons</Text>
              <Text style={styles.hintText}>
                Optional extras like Extra Cheese, Extra Spicy
              </Text>
              
              {addons.map((addon, index) => (
                <View key={index} style={styles.dynamicRow}>
                  <TextInput
                    style={[styles.input, styles.dynamicInput, errors[`addon_${index}_name`] && styles.inputError]}
                    value={addon.name}
                    onChangeText={(v) => updateAddon(index, 'name', v)}
                    placeholder="Name"
                    placeholderTextColor={COLORS.grayDark}
                  />
                  <View style={styles.dynamicPriceContainer}>
                    <Text style={styles.currencySymbolSmall}>₹</Text>
                    <TextInput
                      style={[styles.input, styles.dynamicPriceInput]}
                      value={addon.price.toString()}
                      onChangeText={(v) => updateAddon(index, 'price', v)}
                      placeholder="0"
                      placeholderTextColor={COLORS.grayDark}
                      keyboardType="numeric"
                    />
                  </View>
                  <TouchableOpacity
                    style={styles.removeButton}
                    onPress={() => removeAddon(index)}
                  >
                    <Ionicons name="close-circle" size={24} color={COLORS.red} />
                  </TouchableOpacity>
                </View>
              ))}
              
              <TouchableOpacity style={styles.addButton} onPress={addAddon}>
                <Ionicons name="add" size={20} color={COLORS.blue} />
                <Text style={styles.addButtonText}>Add Add-on</Text>
              </TouchableOpacity>
            </View>
            
            {/* Bottom Padding */}
            <View style={{ height: 40 }} />
          </ScrollView>
          
          {/* Footer (Mobile) */}
          {isMobile && (
            <View style={styles.footer}>
              <TouchableOpacity style={styles.cancelButton} onPress={onClose}>
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.submitButton, isLoading && styles.submitButtonDisabled]}
                onPress={handleSubmit}
                disabled={isLoading}
              >
                {isLoading ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <Text style={styles.submitButtonText}>{submitLabel}</Text>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// =============================================================================
// Styles
// =============================================================================

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  
  // Form Panel
  formPanel: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '95%',
  },
  formPanelMobile: {
    flex: 1,
    borderRadius: 0,
    maxHeight: '100%',
  },
  formPanelDesktop: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 480,
    borderRadius: 0,
    maxHeight: '100%',
  },
  
  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.grayLight,
  },
  closeButton: {
    padding: 8,
    marginLeft: -8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.black,
  },
  saveButton: {
    backgroundColor: COLORS.blue,
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 8,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: COLORS.white,
    fontWeight: '600',
    fontSize: 14,
  },
  
  // Form Content
  formContent: {
    flex: 1,
  },
  formContentContainer: {
    padding: 16,
  },
  
  // Field Group
  fieldGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.black,
    marginBottom: 8,
  },
  required: {
    color: COLORS.red,
  },
  hintText: {
    fontSize: 12,
    color: COLORS.grayDark,
    marginTop: 4,
  },
  charCount: {
    fontSize: 12,
    color: COLORS.grayDark,
    textAlign: 'right',
    marginTop: 4,
  },
  
  // Input
  input: {
    backgroundColor: COLORS.gray,
    borderWidth: 1,
    borderColor: COLORS.grayLight,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    color: COLORS.black,
  },
  inputError: {
    borderColor: COLORS.red,
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  errorText: {
    fontSize: 12,
    color: COLORS.red,
    marginTop: 4,
  },
  
  // Price Input
  priceInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  currencySymbol: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.black,
    marginRight: 8,
  },
  priceInput: {
    flex: 1,
  },
  
  // Select Button
  selectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.gray,
    borderWidth: 1,
    borderColor: COLORS.grayLight,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  selectButtonText: {
    fontSize: 16,
    color: COLORS.black,
  },
  selectButtonPlaceholder: {
    color: COLORS.grayDark,
  },
  
  // Picker Dropdown
  pickerDropdown: {
    marginTop: 4,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.grayLight,
    borderRadius: 8,
    overflow: 'hidden',
  },
  pickerItem: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.grayLight,
  },
  pickerItemActive: {
    backgroundColor: COLORS.blueLight,
  },
  pickerItemText: {
    fontSize: 16,
    color: COLORS.black,
  },
  
  // Type Buttons
  typeContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  typeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.grayLight,
    gap: 8,
  },
  typeIndicator: {
    width: 16,
    height: 16,
    borderRadius: 4,
    borderWidth: 2,
  },
  typeLabel: {
    fontSize: 14,
    color: COLORS.grayDark,
  },
  
  // Spice Buttons
  spiceContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  spiceButton: {
    width: 44,
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.grayLight,
    backgroundColor: COLORS.gray,
    justifyContent: 'center',
    alignItems: 'center',
  },
  spiceButtonActive: {
    backgroundColor: COLORS.orange,
    borderColor: COLORS.orange,
  },
  spiceLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.grayDark,
  },
  spiceLabelActive: {
    color: COLORS.white,
  },
  
  // Toggle
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  toggleTrack: {
    width: 50,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  toggleTrackOn: {
    backgroundColor: COLORS.orange,
  },
  toggleTrackOff: {
    backgroundColor: COLORS.grayLight,
  },
  toggleThumb: {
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
  toggleThumbOn: {
    alignSelf: 'flex-end',
  },
  toggleThumbOff: {
    alignSelf: 'flex-start',
  },
  
  // Divider
  divider: {
    height: 1,
    backgroundColor: COLORS.grayLight,
    marginVertical: 20,
  },
  
  // Section Title
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.black,
    marginBottom: 4,
  },
  
  // Dynamic Rows (Variants & Addons)
  dynamicRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  dynamicInput: {
    flex: 1,
  },
  dynamicPriceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 100,
  },
  currencySymbolSmall: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.black,
    marginRight: 4,
  },
  dynamicPriceInput: {
    flex: 1,
  },
  removeButton: {
    padding: 4,
  },
  
  // Add Button
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 12,
    marginTop: 8,
  },
  addButtonText: {
    fontSize: 14,
    color: COLORS.blue,
    fontWeight: '500',
  },
  
  // Footer (Mobile)
  footer: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.grayLight,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.grayLight,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.grayDark,
  },
  submitButton: {
    flex: 2,
    backgroundColor: COLORS.blue,
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.white,
  },
});