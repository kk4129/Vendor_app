/**
 * Add/Edit Address Screen
 * Form for adding or editing a delivery address
 * Used from Profile > Addresses
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../../styles/theme';
import { ProfileStackParamList } from '../../navigation/types';
import addressApi from '../../services/addressApi';
import {
  AddressResponse,
  AddressCreateRequest,
  AddressUpdateRequest,
  AddressType,
} from '../../services/addressTypes';

// ============================================
// TYPES
// ============================================

type AddAddressRouteProp = RouteProp<ProfileStackParamList, 'AddAddress'>;
type EditAddressRouteProp = RouteProp<ProfileStackParamList, 'EditAddress'>;
type NavigationProp = NativeStackNavigationProp<ProfileStackParamList>;

interface FormData {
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

const INITIAL_FORM: FormData = {
  label: 'Home',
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

const ADDRESS_TYPES: { value: AddressType; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { value: 'home', label: 'Home', icon: 'home' },
  { value: 'office', label: 'Office', icon: 'business' },
  { value: 'other', label: 'Other', icon: 'location' },
];

// ============================================
// MAIN COMPONENT
// ============================================

export default function AddEditAddressScreen() {
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<AddAddressRouteProp | EditAddressRouteProp>();

  // Check if we're editing
  const isEditing = route.name === 'EditAddress';
  const addressId = isEditing ? (route.params as { addressId: string }).addressId : null;

  const [formData, setFormData] = useState<FormData>(INITIAL_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});
  const [isLoading, setIsLoading] = useState(isEditing);
  const [isSaving, setIsSaving] = useState(false);

  // Load address data if editing
  useEffect(() => {
    if (isEditing && addressId) {
      loadAddress();
    }
  }, [isEditing, addressId]);

  const loadAddress = async () => {
    try {
      const address = await addressApi.getAddress(addressId!);
      setFormData({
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
    } catch (error: any) {
      Alert.alert('Error', 'Failed to load address', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const updateField = (field: keyof FormData, value: string | boolean) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: undefined }));
    }
  };

  const validateForm = (): boolean => {
    const newErrors: Partial<Record<keyof FormData, string>> = {};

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

  const handleSave = async () => {
    if (!validateForm()) return;

    setIsSaving(true);

    try {
      if (isEditing && addressId) {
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

        await addressApi.updateAddress(addressId, updateData);
        // Navigate back immediately - AddressesScreen will refresh on focus
        navigation.goBack();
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

        await addressApi.createAddress(createData);
        // Navigate back immediately - AddressesScreen will refresh on focus
        navigation.goBack();
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to save address');
      setIsSaving(false);
    }
  };

  // Loading state
  if (isLoading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{isEditing ? 'Edit Address' : 'Add Address'}</Text>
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
        <Text style={styles.headerTitle}>{isEditing ? 'Edit Address' : 'Add Address'}</Text>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Address Type Selection */}
          <Text style={styles.sectionTitle}>Address Type</Text>
          <View style={styles.typeSelector}>
            {ADDRESS_TYPES.map(type => (
              <TouchableOpacity
                key={type.value}
                style={[
                  styles.typeOption,
                  formData.address_type === type.value && styles.typeOptionSelected,
                ]}
                onPress={() => {
                  updateField('address_type', type.value);
                  // Auto-update label if it matches a type
                  if (ADDRESS_TYPES.some(t => t.label === formData.label)) {
                    updateField('label', type.label);
                  }
                }}
              >
                <Ionicons
                  name={type.icon}
                  size={20}
                  color={formData.address_type === type.value ? colors.white : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.typeOptionText,
                    formData.address_type === type.value && styles.typeOptionTextSelected,
                  ]}
                >
                  {type.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Form Fields */}
          <View style={styles.formSection}>
            {/* Label */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Label *</Text>
              <TextInput
                style={[styles.textInput, errors.label && styles.textInputError]}
                placeholder="E.g., Home, Office, Mom's Place"
                placeholderTextColor={colors.gray400}
                value={formData.label}
                onChangeText={v => updateField('label', v)}
                maxLength={50}
              />
              {errors.label && <Text style={styles.errorText}>{errors.label}</Text>}
            </View>

            {/* Full Name */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Recipient Name</Text>
              <TextInput
                style={styles.textInput}
                placeholder="Name of person receiving delivery"
                placeholderTextColor={colors.gray400}
                value={formData.full_name}
                onChangeText={v => updateField('full_name', v)}
                maxLength={100}
              />
            </View>

            {/* Phone */}
            <View style={styles.fieldGroup}>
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
            </View>

            {/* Address Line 1 */}
            <View style={styles.fieldGroup}>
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
            </View>

            {/* Address Line 2 */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Address Line 2</Text>
              <TextInput
                style={styles.textInput}
                placeholder="Area, Landmark (optional)"
                placeholderTextColor={colors.gray400}
                value={formData.address_line2}
                onChangeText={v => updateField('address_line2', v)}
                maxLength={255}
              />
            </View>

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
            <View style={styles.fieldGroup}>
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
            </View>

            {/* Delivery Instructions */}
            <View style={styles.fieldGroup}>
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
            </View>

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
          </View>
        </ScrollView>

        {/* Save Button */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.saveButton, isSaving && styles.saveButtonDisabled]}
            onPress={handleSave}
            disabled={isSaving}
          >
            {isSaving ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={styles.saveButtonText}>
                {isEditing ? 'Update Address' : 'Save Address'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xl * 2,
  },

  // Section title
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },

  // Type selector
  typeSelector: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  typeOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  typeOptionSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  typeOptionText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  typeOptionTextSelected: {
    color: colors.white,
  },

  // Form section
  formSection: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
  },

  // Field group
  fieldGroup: {
    marginBottom: spacing.md,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  textInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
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

  // Row layout
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  halfField: {
    flex: 1,
  },

  // Default toggle
  defaultToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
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

  // Footer
  footer: {
    backgroundColor: colors.white,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  saveButton: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveButtonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '600',
  },
});