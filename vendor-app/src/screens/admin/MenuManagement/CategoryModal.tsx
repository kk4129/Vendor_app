/**
 * CategoryModal.tsx
 * 
 * Simple modal for adding and editing menu categories.
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// API & Types
import { menuAPI } from '../../../services/api';
import { MenuCategory } from '../../../types/menu';

// =============================================================================
// Constants
// =============================================================================

const COLORS = {
  white: '#FFFFFF',
  black: '#000000',
  blue: '#1DA1F2',
  gray: '#F9FAFB',
  grayDark: '#6B7280',
  grayLight: '#E5E7EB',
  red: '#EF4444',
};

// =============================================================================
// Props
// =============================================================================

interface CategoryModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (category: MenuCategory) => void;
  onDelete?: (categoryId: string) => void;  // ADD THIS
  editCategory?: MenuCategory | null;
  restaurantId: string;
  existingCategories: MenuCategory[];
}

// =============================================================================
// Component
// =============================================================================

export default function CategoryModal({
  visible,
  onClose,
  onSave,
  onDelete,  // ADD THIS
  editCategory,
  restaurantId,
  existingCategories,
}: CategoryModalProps) {
  // Form State
  const [name, setName] = useState('');
  const [displayOrder, setDisplayOrder] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  // Initialize form when modal opens
  useEffect(() => {
    if (visible) {
      if (editCategory) {
        // Edit mode
        setName(editCategory.name);
        setDisplayOrder(editCategory.display_order?.toString() || '');
      } else {
        // Add mode - suggest next display order
        const nextOrder = existingCategories.length + 1;
        setName('');
        setDisplayOrder(nextOrder.toString());
      }
      setError('');
    }
  }, [visible, editCategory, existingCategories]);

  // Validation
  const validate = (): boolean => {
    if (!name.trim()) {
      setError('Category name is required');
      return false;
    }
    if (name.length > 100) {
      setError('Name must be less than 100 characters');
      return false;
    }
    
    // Check for duplicate names
    const duplicate = existingCategories.find(
      c => c.name.toLowerCase() === name.trim().toLowerCase() && c.id !== editCategory?.id
    );
    if (duplicate) {
      setError('A category with this name already exists');
      return false;
    }
    
    setError('');
    return true;
  };

  // Submit
  const handleSubmit = async () => {
    if (!validate()) return;

    setIsLoading(true);

    try {
      if (editCategory) {
        // Update existing
        const response = await menuAPI.updateCategory(editCategory.id, {
          name: name.trim(),
          display_order: displayOrder ? parseInt(displayOrder) : undefined,
        });
        onSave(response.data);
        Alert.alert('Success', 'Category updated');
      } else {
        // Create new
        const response = await menuAPI.createCategory({
          restaurant_id: restaurantId,
          name: name.trim(),
          display_order: displayOrder ? parseInt(displayOrder) : existingCategories.length + 1,
        });
        onSave(response.data);
        Alert.alert('Success', 'Category created');
      }
      onClose();
    } catch (err) {
      console.error('Failed to save category:', err);
      Alert.alert('Error', 'Failed to save category. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = () => {
  if (!editCategory || !onDelete) return;
  
  if (Platform.OS === 'web') {
    const confirmed = window.confirm(
      `Delete "${editCategory.name}"? Items in this category will become uncategorized.`
    );
    if (confirmed) {
      onDelete(editCategory.id);
      onClose();
    }
  } else {
    Alert.alert(
      'Delete Category',
      `Delete "${editCategory.name}"? Items in this category will become uncategorized.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            onDelete(editCategory.id);
            onClose();
          },
        },
      ]
    );
  }
};

  const modalTitle = editCategory ? 'Edit Category' : 'Add Category';

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.overlay}
      >
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={onClose}
        />

        <View style={styles.modal}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>{modalTitle}</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color={COLORS.grayDark} />
            </TouchableOpacity>
          </View>

          {/* Form */}
          <View style={styles.form}>
            {/* Name Field */}
            <View style={styles.field}>
              <Text style={styles.label}>
                Name <Text style={styles.required}>*</Text>
              </Text>
              <TextInput
                style={[styles.input, error && styles.inputError]}
                value={name}
                onChangeText={(text) => {
                  setName(text);
                  setError('');
                }}
                placeholder="e.g., Appetizers, Main Course, Desserts"
                placeholderTextColor={COLORS.grayDark}
                maxLength={100}
                autoFocus
              />
              {error ? <Text style={styles.errorText}>{error}</Text> : null}
            </View>

            {/* Display Order Field */}
            <View style={styles.field}>
              <Text style={styles.label}>Display Order</Text>
              <TextInput
                style={styles.input}
                value={displayOrder}
                onChangeText={setDisplayOrder}
                placeholder="1"
                placeholderTextColor={COLORS.grayDark}
                keyboardType="numeric"
              />
              <Text style={styles.hint}>
                Controls the order categories appear in the menu
              </Text>
            </View>
          </View>

          {/* Delete Button - Only in Edit Mode */}
{editCategory && onDelete && (
  <TouchableOpacity
    style={styles.deleteButton}
    onPress={handleDelete}
  >
    <Ionicons name="trash-outline" size={18} color="#EF4444" />
    <Text style={styles.deleteButtonText}>Delete Category</Text>
  </TouchableOpacity>
)}

          {/* Actions */}
          <View style={styles.actions}>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={onClose}
              disabled={isLoading}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.saveButton, isLoading && styles.saveButtonDisabled]}
              onPress={handleSubmit}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Text style={styles.saveButtonText}>
                  {editCategory ? 'Update' : 'Create'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// =============================================================================
// Styles
// =============================================================================

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modal: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    width: '90%',
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  
  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.grayLight,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.black,
  },
  closeButton: {
    padding: 4,
  },

  // Form
  form: {
    padding: 16,
  },
  field: {
    marginBottom: 16,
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
  errorText: {
    fontSize: 12,
    color: COLORS.red,
    marginTop: 4,
  },
  hint: {
    fontSize: 12,
    color: COLORS.grayDark,
    marginTop: 4,
  },

  // Actions
  actions: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.grayLight,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 12,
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
  saveButton: {
    flex: 1,
    backgroundColor: COLORS.blue,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.white,
  },
  deleteButton: {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  paddingVertical: 12,
  marginHorizontal: 16,
  marginBottom: 8,
  borderRadius: 8,
  backgroundColor: '#FEE2E2',
  gap: 8,
},
deleteButtonText: {
  fontSize: 14,
  fontWeight: '500',
  color: '#EF4444',
},
});