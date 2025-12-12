/**
 * DeleteConfirmModal Component
 * ShopInStreet Vendor App
 * 
 * 📁 FILE PATH: src/screens/admin/tablemanagement/components/DeleteConfirmModal.tsx
 * 
 * Created: December 10, 2025
 * 
 * Simple confirmation modal for deleting a table.
 * Features:
 * - Warning icon and message
 * - Table name display
 * - Cancel and Delete buttons
 * - Loading state during deletion
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DeleteConfirmationProps } from '../types';

// ============================================
// Constants
// ============================================

const COLORS = {
  white: '#FFFFFF',
  black: '#000000',
  gray: '#6B7280',
  grayLight: '#E5E7EB',
  grayBg: '#F9FAFB',
  red: '#EF4444',
  redLight: '#FEE2E2',
  redDark: '#DC2626',
  overlay: 'rgba(0, 0, 0, 0.5)',
};

// ============================================
// DeleteConfirmModal Component
// ============================================

const DeleteConfirmModal: React.FC<DeleteConfirmationProps> = ({
  visible,
  onClose,
  onConfirm,
  tableName,
  isLoading = false,
}) => {
  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={true}
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={styles.overlay}
        activeOpacity={1}
        onPress={!isLoading ? onClose : undefined}
      >
        <TouchableOpacity activeOpacity={1} onPress={() => {}}>
          <View style={styles.modalContainer}>
            {/* Warning Icon */}
            <View style={styles.iconContainer}>
              <Ionicons name="warning" size={32} color={COLORS.red} />
            </View>

            {/* Title */}
            <Text style={styles.title}>Delete Table</Text>

            {/* Message */}
            <Text style={styles.message}>
              Are you sure you want to delete{' '}
              <Text style={styles.tableName}>"{tableName}"</Text>?
            </Text>

            <Text style={styles.warning}>
              This action cannot be undone. Any active sessions or reservations 
              for this table will also be removed.
            </Text>

            {/* Buttons */}
            <View style={styles.buttonContainer}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={onClose}
                disabled={isLoading}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.deleteButton,
                  isLoading && styles.deleteButtonDisabled,
                ]}
                onPress={onConfirm}
                disabled={isLoading}
              >
                {isLoading ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <>
                    <Ionicons name="trash-outline" size={18} color={COLORS.white} />
                    <Text style={styles.deleteButtonText}>Delete</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </TouchableOpacity>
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
    padding: 20,
  },
  modalContainer: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    width: '100%',
    maxWidth: 360,
    padding: 24,
    alignItems: 'center',
    shadowColor: COLORS.black,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 10,
  },

  // Icon
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.redLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },

  // Text
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.black,
    marginBottom: 8,
  },
  message: {
    fontSize: 15,
    color: COLORS.gray,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 8,
  },
  tableName: {
    fontWeight: '600',
    color: COLORS.black,
  },
  warning: {
    fontSize: 13,
    color: COLORS.gray,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 24,
    paddingHorizontal: 8,
  },

  // Buttons
  buttonContainer: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.grayLight,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButtonText: {
    fontSize: 15,
    fontWeight: '500',
    color: COLORS.gray,
  },
  deleteButton: {
    flex: 1,
    flexDirection: 'row',
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: COLORS.red,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  deleteButtonDisabled: {
    opacity: 0.7,
  },
  deleteButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.white,
  },
});

export default DeleteConfirmModal;