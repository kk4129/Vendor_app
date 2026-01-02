/**
 * Select Address Screen
 * Choose, add, or edit delivery address for cart
 * 
 * Integrated with backend address API endpoints
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Modal,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp, useFocusEffect } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../../styles/theme';
import { useCart } from '../../context/CartContext';
import { HomeStackParamList } from '../../navigation/types';
import addressApi from '../../services/addressApi';
import { AddressResponse, AddressCreateRequest, AddressUpdateRequest, AddressType } from '../../services/addressTypes';

// ============================================
// TYPES
// ============================================

type SelectAddressRouteProp = RouteProp<HomeStackParamList, 'SelectAddress'>;
type SelectAddressNavigationProp = NativeStackNavigationProp<HomeStackParamList, 'SelectAddress'>;

interface AddressFormData {
  label: string;
  address_type: AddressType;
  full_name: string;
  phone: string;
  address_line1: string;
  address_line2: string;
  city: string;
  state: string;
  pincode: string;
  delivery_instructions: string;
  is_default: boolean;
}

const INITIAL_FORM_DATA: AddressFormData = {
  label: '',
  address_type: 'home',
  full_name: '',
  phone: '',
  address_line1: '',
  address_line2: '',
  city: '',
  state: '',
  pincode: '',
  delivery_instructions: '',
  is_default: false,
};

const ADDRESS_TYPE_OPTIONS: { value: AddressType; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { value: 'home', label: 'Home', icon: 'home' },
  { value: 'office', label: 'Office', icon: 'business' },
  { value: 'other', label: 'Other', icon: 'location' },
];

// ============================================
// ADDRESS CARD COMPONENT
// ============================================

const AddressCard = ({
  address,
  isSelected,
  onSelect,
  onEdit,
  onDelete,
  onSetDefault,
}: {
  address: AddressResponse;
  isSelected: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onSetDefault: () => void;
}) => {
  const typeIcon = ADDRESS_TYPE_OPTIONS.find(t => t.value === address.address_type)?.icon || 'location';

  return (
    <TouchableOpacity
      style={[styles.addressCard, isSelected && styles.addressCardSelected]}
      onPress={onSelect}
      activeOpacity={0.7}
    >
      <View style={styles.addressCardLeft}>
        <View style={styles.radioContainer}>
          <View style={[styles.radioOuter, isSelected && styles.radioOuterSelected]}>
            {isSelected && <View style={styles.radioInner} />}
          </View>
        </View>
        
        <View style={styles.addressInfo}>
          <View style={styles.labelRow}>
            <Ionicons name={typeIcon} size={16} color={colors.primary} />
            <Text style={styles.addressLabel}>{address.label}</Text>
            {address.is_default && (
              <View style={styles.defaultBadge}>
                <Text style={styles.defaultBadgeText}>Default</Text>
              </View>
            )}
          </View>
          
          {address.full_name && (
            <Text style={styles.recipientName}>{address.full_name}</Text>
          )}
          
          <Text style={styles.addressText}>{address.formatted_address}</Text>
          
          {address.phone && (
            <Text style={styles.phoneText}>📞 {address.phone}</Text>
          )}
          
          {address.delivery_instructions && (
            <Text style={styles.instructionsPreview} numberOfLines={1}>
              📝 {address.delivery_instructions}
            </Text>
          )}
        </View>
      </View>

      {/* Action Buttons */}
      <View style={styles.addressActions}>
        <TouchableOpacity style={styles.actionButton} onPress={onEdit}>
          <Ionicons name="pencil" size={16} color={colors.primary} />
        </TouchableOpacity>
        
        {!address.is_default && (
          <TouchableOpacity style={styles.actionButton} onPress={onSetDefault}>
            <Ionicons name="star-outline" size={16} color={colors.orange} />
          </TouchableOpacity>
        )}
        
        <TouchableOpacity style={styles.actionButton} onPress={onDelete}>
          <Ionicons name="trash-outline" size={16} color={colors.red} />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
};

// ============================================
// ADDRESS FORM MODAL
// ============================================

const AddressFormModal = ({
  visible,
  onClose,
  onSubmit,
  initialData,
  isEditing,
  isLoading,
}: {
  visible: boolean;
  onClose: () => void;
  onSubmit: (data: AddressFormData) => void;
  initialData?: AddressFormData;
  isEditing: boolean;
  isLoading: boolean;
}) => {
  const [formData, setFormData] = useState<AddressFormData>(initialData || INITIAL_FORM_DATA);
  const [errors, setErrors] = useState<Partial<Record<keyof AddressFormData, string>>>({});

  useEffect(() => {
    if (visible) {
      setFormData(initialData || INITIAL_FORM_DATA);
      setErrors({});
    }
  }, [visible, initialData]);

  const updateField = (field: keyof AddressFormData, value: string | boolean) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    // Clear error when user types
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: undefined }));
    }
  };

  const validateForm = (): boolean => {
    const newErrors: Partial<Record<keyof AddressFormData, string>> = {};

    if (!formData.label.trim()) {
      newErrors.label = 'Label is required';
    }
    if (!formData.address_line1.trim()) {
      newErrors.address_line1 = 'Address is required';
    }
    if (!formData.city.trim()) {
      newErrors.city = 'City is required';
    }
    if (!formData.state.trim()) {
      newErrors.state = 'State is required';
    }
    if (!formData.pincode.trim()) {
      newErrors.pincode = 'Pincode is required';
    } else if (!/^\d{6}$/.test(formData.pincode)) {
      newErrors.pincode = 'Pincode must be 6 digits';
    }
    if (formData.phone && !/^(\+91)?[6-9]\d{9}$/.test(formData.phone.replace(/[\s-]/g, ''))) {
      newErrors.phone = 'Invalid phone number';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = () => {
    if (validateForm()) {
      onSubmit(formData);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.modalContainer}>
        {/* Modal Header */}
        <View style={styles.modalHeader}>
          <TouchableOpacity onPress={onClose} disabled={isLoading}>
            <Text style={styles.cancelButton}>Cancel</Text>
          </TouchableOpacity>
          <Text style={styles.modalTitle}>
            {isEditing ? 'Edit Address' : 'Add New Address'}
          </Text>
          <View style={{ width: 60 }} />
        </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1 }}
        >
          <ScrollView
            style={styles.modalContent}
            contentContainerStyle={styles.modalScrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {/* Address Type Selection */}
            <Text style={styles.fieldLabel}>Address Type</Text>
            <View style={styles.typeSelector}>
              {ADDRESS_TYPE_OPTIONS.map(option => (
                <TouchableOpacity
                  key={option.value}
                  style={[
                    styles.typeOption,
                    formData.address_type === option.value && styles.typeOptionSelected,
                  ]}
                  onPress={() => {
                    updateField('address_type', option.value);
                    if (!formData.label || ADDRESS_TYPE_OPTIONS.some(t => t.label === formData.label)) {
                      updateField('label', option.label);
                    }
                  }}
                >
                  <Ionicons
                    name={option.icon}
                    size={20}
                    color={formData.address_type === option.value ? colors.white : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.typeOptionText,
                      formData.address_type === option.value && styles.typeOptionTextSelected,
                    ]}
                  >
                    {option.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Label */}
            <Text style={styles.fieldLabel}>Label *</Text>
            <TextInput
              style={[styles.textInput, errors.label && styles.textInputError]}
              placeholder="E.g., Home, Office, Mom's House"
              placeholderTextColor={colors.gray400}
              value={formData.label}
              onChangeText={v => updateField('label', v)}
              maxLength={50}
            />
            {errors.label && <Text style={styles.errorText}>{errors.label}</Text>}

            {/* Full Name */}
            <Text style={styles.fieldLabel}>Recipient Name</Text>
            <TextInput
              style={styles.textInput}
              placeholder="Name of person receiving delivery"
              placeholderTextColor={colors.gray400}
              value={formData.full_name}
              onChangeText={v => updateField('full_name', v)}
              maxLength={100}
            />

            {/* Phone */}
            <Text style={styles.fieldLabel}>Contact Phone</Text>
            <TextInput
              style={[styles.textInput, errors.phone && styles.textInputError]}
              placeholder="10-digit mobile number"
              placeholderTextColor={colors.gray400}
              value={formData.phone}
              onChangeText={v => updateField('phone', v)}
              keyboardType="phone-pad"
              maxLength={15}
            />
            {errors.phone && <Text style={styles.errorText}>{errors.phone}</Text>}

            {/* Address Line 1 */}
            <Text style={styles.fieldLabel}>Address Line 1 *</Text>
            <TextInput
              style={[styles.textInput, errors.address_line1 && styles.textInputError]}
              placeholder="House/Flat No., Building, Street"
              placeholderTextColor={colors.gray400}
              value={formData.address_line1}
              onChangeText={v => updateField('address_line1', v)}
              maxLength={255}
            />
            {errors.address_line1 && <Text style={styles.errorText}>{errors.address_line1}</Text>}

            {/* Address Line 2 */}
            <Text style={styles.fieldLabel}>Address Line 2</Text>
            <TextInput
              style={styles.textInput}
              placeholder="Area, Landmark (optional)"
              placeholderTextColor={colors.gray400}
              value={formData.address_line2}
              onChangeText={v => updateField('address_line2', v)}
              maxLength={255}
            />

            {/* City & State Row */}
            <View style={styles.row}>
              <View style={styles.halfField}>
                <Text style={styles.fieldLabel}>City *</Text>
                <TextInput
                  style={[styles.textInput, errors.city && styles.textInputError]}
                  placeholder="City"
                  placeholderTextColor={colors.gray400}
                  value={formData.city}
                  onChangeText={v => updateField('city', v)}
                  maxLength={100}
                />
                {errors.city && <Text style={styles.errorText}>{errors.city}</Text>}
              </View>
              
              <View style={styles.halfField}>
                <Text style={styles.fieldLabel}>State *</Text>
                <TextInput
                  style={[styles.textInput, errors.state && styles.textInputError]}
                  placeholder="State"
                  placeholderTextColor={colors.gray400}
                  value={formData.state}
                  onChangeText={v => updateField('state', v)}
                  maxLength={100}
                />
                {errors.state && <Text style={styles.errorText}>{errors.state}</Text>}
              </View>
            </View>

            {/* Pincode */}
            <Text style={styles.fieldLabel}>Pincode *</Text>
            <TextInput
              style={[styles.textInput, errors.pincode && styles.textInputError]}
              placeholder="6-digit pincode"
              placeholderTextColor={colors.gray400}
              value={formData.pincode}
              onChangeText={v => updateField('pincode', v)}
              keyboardType="number-pad"
              maxLength={6}
            />
            {errors.pincode && <Text style={styles.errorText}>{errors.pincode}</Text>}

            {/* Delivery Instructions */}
            <Text style={styles.fieldLabel}>Delivery Instructions</Text>
            <TextInput
              style={[styles.textInput, styles.textArea]}
              placeholder="E.g., Ring doorbell twice, call before delivery..."
              placeholderTextColor={colors.gray400}
              value={formData.delivery_instructions}
              onChangeText={v => updateField('delivery_instructions', v)}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              maxLength={500}
            />

            {/* Set as Default */}
            <TouchableOpacity
              style={styles.defaultToggle}
              onPress={() => updateField('is_default', !formData.is_default)}
            >
              <View style={[styles.checkbox, formData.is_default && styles.checkboxChecked]}>
                {formData.is_default && (
                  <Ionicons name="checkmark" size={14} color={colors.white} />
                )}
              </View>
              <Text style={styles.defaultToggleText}>Set as default address</Text>
            </TouchableOpacity>
          </ScrollView>

          {/* Submit Button */}
          <View style={styles.modalFooter}>
            <TouchableOpacity
              style={[styles.submitButton, isLoading && styles.submitButtonDisabled]}
              onPress={handleSubmit}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <Text style={styles.submitButtonText}>
                  {isEditing ? 'Update Address' : 'Save Address'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
};

// ============================================
// MAIN COMPONENT
// ============================================

export default function SelectAddressScreen() {
  const navigation = useNavigation<SelectAddressNavigationProp>();
  const route = useRoute<SelectAddressRouteProp>();
  const { cartId } = route.params;
  const { cart, updateDeliveryAddress } = useCart();

  // State
  const [addresses, setAddresses] = useState<AddressResponse[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [deliveryInstructions, setDeliveryInstructions] = useState('');

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [editingAddress, setEditingAddress] = useState<AddressResponse | null>(null);
  const [isSubmittingForm, setIsSubmittingForm] = useState(false);

  // Load addresses
  const loadAddresses = useCallback(async () => {
    try {
      const response = await addressApi.getAddresses();
      setAddresses(response.addresses);

      // Auto-select: current cart address > default address > first address
      if (!selectedAddressId) {
        if (cart?.delivery_address) {
          const matching = response.addresses.find(
            a => a.formatted_address === cart.delivery_address
          );
          if (matching) {
            setSelectedAddressId(matching.id);
          } else if (response.default_address_id) {
            setSelectedAddressId(response.default_address_id);
          } else if (response.addresses.length > 0) {
            setSelectedAddressId(response.addresses[0].id);
          }
        } else if (response.default_address_id) {
          setSelectedAddressId(response.default_address_id);
        } else if (response.addresses.length > 0) {
          setSelectedAddressId(response.addresses[0].id);
        }
      }

      if (cart?.delivery_instructions) {
        setDeliveryInstructions(cart.delivery_instructions);
      }
    } catch (error: any) {
      console.error('Failed to load addresses:', error);
      Alert.alert('Error', 'Failed to load addresses. Please try again.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [cart, selectedAddressId]);

  useFocusEffect(
    useCallback(() => {
      loadAddresses();
    }, [loadAddresses])
  );

  const handleRefresh = () => {
    setIsRefreshing(true);
    loadAddresses();
  };

  // Address CRUD handlers
  const handleAddAddress = () => {
    setEditingAddress(null);
    setShowModal(true);
  };

  const handleEditAddress = (address: AddressResponse) => {
    setEditingAddress(address);
    setShowModal(true);
  };

  const handleDeleteAddress = (address: AddressResponse) => {
    Alert.alert(
      'Delete Address',
      `Are you sure you want to delete "${address.label}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await addressApi.deleteAddress(address.id);
              
              // If deleted address was selected, clear selection
              if (selectedAddressId === address.id) {
                setSelectedAddressId(null);
              }
              
              // Reload addresses
              loadAddresses();
            } catch (error: any) {
              Alert.alert('Error', error.message || 'Failed to delete address');
            }
          },
        },
      ]
    );
  };

  const handleSetDefault = async (address: AddressResponse) => {
    try {
      await addressApi.setDefaultAddress(address.id);
      loadAddresses();
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to set default address');
    }
  };

  const handleFormSubmit = async (formData: AddressFormData) => {
    setIsSubmittingForm(true);

    try {
      if (editingAddress) {
        // Update existing address
        const updateData: AddressUpdateRequest = {
          label: formData.label,
          address_type: formData.address_type,
          full_name: formData.full_name || undefined,
          phone: formData.phone || undefined,
          address_line1: formData.address_line1,
          address_line2: formData.address_line2 || undefined,
          city: formData.city,
          state: formData.state,
          pincode: formData.pincode,
          delivery_instructions: formData.delivery_instructions || undefined,
          is_default: formData.is_default,
        };

        await addressApi.updateAddress(editingAddress.id, updateData);
      } else {
        // Create new address
        const createData: AddressCreateRequest = {
          label: formData.label,
          address_type: formData.address_type,
          full_name: formData.full_name || undefined,
          phone: formData.phone || undefined,
          address_line1: formData.address_line1,
          address_line2: formData.address_line2 || undefined,
          city: formData.city,
          state: formData.state,
          pincode: formData.pincode,
          delivery_instructions: formData.delivery_instructions || undefined,
          is_default: formData.is_default,
        };

        const newAddress = await addressApi.createAddress(createData);
        
        // Auto-select the new address
        setSelectedAddressId(newAddress.id);
      }

      setShowModal(false);
      loadAddresses();
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to save address');
    } finally {
      setIsSubmittingForm(false);
    }
  };

  // Confirm selection and update cart
  const handleConfirmAddress = async () => {
    if (!selectedAddressId) {
      Alert.alert('Error', 'Please select an address');
      return;
    }

    const selectedAddress = addresses.find(a => a.id === selectedAddressId);
    if (!selectedAddress) {
      Alert.alert('Error', 'Selected address not found');
      return;
    }

    setIsSaving(true);

    try {
      // Combine formatted address with any additional instructions
      const fullInstructions = [
        selectedAddress.delivery_instructions,
        deliveryInstructions,
      ].filter(Boolean).join(' | ');

      await updateDeliveryAddress(
        selectedAddress.formatted_address,
        fullInstructions || undefined
      );
      
      // Navigate based on where we came from
      const returnTo = route.params?.returnTo;
      
      if (returnTo === 'Checkout') {
        // Go to Checkout with the cart
        navigation.navigate('Checkout', { cartId: route.params.cartId });
      } else if (returnTo === 'Cart') {
        // Go back to Cart
        navigation.goBack();
      } else {
        // Default: go to Checkout
        navigation.navigate('Checkout', { cartId: route.params.cartId });
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to update delivery address');
    } finally {
      setIsSaving(false);
    }
  };

  // Convert AddressResponse to form data for editing
  const getFormDataFromAddress = (address: AddressResponse): AddressFormData => ({
    label: address.label,
    address_type: address.address_type,
    full_name: address.full_name || '',
    phone: address.phone || '',
    address_line1: address.address_line1,
    address_line2: address.address_line2 || '',
    city: address.city,
    state: address.state,
    pincode: address.pincode,
    delivery_instructions: address.delivery_instructions || '',
    is_default: address.is_default,
  });

  // Loading state
  if (isLoading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Select Address</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Select Address</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            colors={[colors.primary]}
          />
        }
      >
        {/* Saved Addresses */}
        {addresses.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Saved Addresses</Text>

            {addresses.map(address => (
              <AddressCard
                key={address.id}
                address={address}
                isSelected={selectedAddressId === address.id}
                onSelect={() => setSelectedAddressId(address.id)}
                onEdit={() => handleEditAddress(address)}
                onDelete={() => handleDeleteAddress(address)}
                onSetDefault={() => handleSetDefault(address)}
              />
            ))}
          </View>
        ) : (
          <View style={styles.emptyState}>
            <Ionicons name="location-outline" size={64} color={colors.gray300} />
            <Text style={styles.emptyTitle}>No saved addresses</Text>
            <Text style={styles.emptySubtitle}>
              Add a delivery address to continue
            </Text>
          </View>
        )}

        {/* Add New Address Button */}
        <View style={styles.section}>
          <TouchableOpacity style={styles.addNewButton} onPress={handleAddAddress}>
            <Ionicons name="add-circle-outline" size={20} color={colors.primary} />
            <Text style={styles.addNewButtonText}>Add New Address</Text>
          </TouchableOpacity>
        </View>

        {/* Additional Delivery Instructions */}
        {selectedAddressId && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Additional Instructions (Optional)</Text>
            <TextInput
              style={styles.instructionsInput}
              placeholder="Any special instructions for this delivery..."
              placeholderTextColor={colors.gray400}
              value={deliveryInstructions}
              onChangeText={setDeliveryInstructions}
              multiline
              numberOfLines={2}
              textAlignVertical="top"
            />
          </View>
        )}
      </ScrollView>

      {/* Bottom Button */}
      <SafeAreaView style={styles.bottomBar} edges={['bottom']}>
        <TouchableOpacity
          style={[
            styles.confirmButton,
            (!selectedAddressId || isSaving) && styles.confirmButtonDisabled,
          ]}
          onPress={handleConfirmAddress}
          disabled={!selectedAddressId || isSaving}
        >
          {isSaving ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.confirmButtonText}>
              {selectedAddressId ? 'Confirm Address' : 'Select an Address'}
            </Text>
          )}
        </TouchableOpacity>
      </SafeAreaView>

      {/* Address Form Modal */}
      <AddressFormModal
        visible={showModal}
        onClose={() => setShowModal(false)}
        onSubmit={handleFormSubmit}
        initialData={editingAddress ? getFormDataFromAddress(editingAddress) : undefined}
        isEditing={!!editingAddress}
        isLoading={isSubmittingForm}
      />
    </SafeAreaView>
  );
}

// ============================================
// STYLES
// ============================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.gray50,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  content: {
    flex: 1,
  },

  // Section
  section: {
    backgroundColor: colors.white,
    padding: spacing.lg,
    marginTop: spacing.sm,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },

  // Empty State
  emptyState: {
    alignItems: 'center',
    padding: spacing.xl * 2,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
    marginTop: spacing.lg,
  },
  emptySubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: spacing.sm,
    textAlign: 'center',
  },

  // Address Card
  addressCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.md,
  },
  addressCardSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight + '10',
  },
  addressCardLeft: {
    flexDirection: 'row',
    flex: 1,
  },
  radioContainer: {
    marginRight: spacing.md,
    paddingTop: 2,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.gray300,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioOuterSelected: {
    borderColor: colors.primary,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  addressInfo: {
    flex: 1,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.xs,
    flexWrap: 'wrap',
  },
  addressLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  defaultBadge: {
    backgroundColor: colors.success + '20',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
    marginLeft: spacing.xs,
  },
  defaultBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.success,
  },
  recipientName: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textPrimary,
    marginBottom: 2,
  },
  addressText: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  phoneText: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 4,
  },
  instructionsPreview: {
    fontSize: 12,
    color: colors.gray400,
    fontStyle: 'italic',
    marginTop: 4,
  },
  addressActions: {
    flexDirection: 'column',
    gap: spacing.xs,
  },
  actionButton: {
    width: 32,
    height: 32,
    borderRadius: borderRadius.md,
    backgroundColor: colors.gray100,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Add New Button
  addNewButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderColor: colors.primary,
    borderStyle: 'dashed',
    borderRadius: borderRadius.lg,
  },
  addNewButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.primary,
  },

  // Instructions Input
  instructionsInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    fontSize: 14,
    color: colors.textPrimary,
    minHeight: 60,
  },

  // Bottom Bar
  bottomBar: {
    backgroundColor: colors.white,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  confirmButton: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
  },
  confirmButtonDisabled: {
    opacity: 0.5,
  },
  confirmButtonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '600',
  },

  // Modal Styles
  modalContainer: {
    flex: 1,
    backgroundColor: colors.gray50,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  cancelButton: {
    fontSize: 16,
    color: colors.primary,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  modalContent: {
    flex: 1,
  },
  modalScrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xl * 2,
  },
  modalFooter: {
    backgroundColor: colors.white,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },

  // Form Fields
  fieldLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
    marginTop: spacing.md,
  },
  textInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    fontSize: 15,
    color: colors.textPrimary,
    backgroundColor: colors.white,
  },
  textInputError: {
    borderColor: colors.red,
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  errorText: {
    fontSize: 12,
    color: colors.red,
    marginTop: 4,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  halfField: {
    flex: 1,
  },

  // Type Selector
  typeSelector: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  typeOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.gray100,
  },
  typeOptionSelected: {
    backgroundColor: colors.primary,
  },
  typeOptionText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  typeOptionTextSelected: {
    color: colors.white,
  },

  // Default Toggle
  defaultToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.lg,
    paddingVertical: spacing.sm,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: borderRadius.sm,
    borderWidth: 2,
    borderColor: colors.gray300,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxChecked: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  defaultToggleText: {
    fontSize: 14,
    color: colors.textPrimary,
  },

  // Submit Button
  submitButton: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '600',
  },
});