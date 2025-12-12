/**
 * ManageFloorsModal Component
 * ShopInStreet Vendor App
 * 
 * 📁 FILE PATH: src/screens/admin/tablemanagement/components/ManageFloorsModal.tsx
 * 
 * Created: December 10, 2025
 * Updated: December 11, 2025 - Fixed UI styling and mobile responsiveness
 * 
 * Modal for managing floors/sections.
 * Features:
 * - View list of existing floors with table counts
 * - Add new floor
 * - Edit floor name
 * - Delete floor (with warning about tables)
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
  Alert,
  Platform,
  useWindowDimensions,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Floor, ManageFloorsModalProps } from '../types';

// ============================================
// Constants
// ============================================

const COLORS = {
  white: '#FFFFFF',
  black: '#000000',
  blue: '#1DA1F2',
  blueLight: 'rgba(29, 161, 242, 0.1)',
  blueDark: '#1A91DA',
  gray: '#6B7280',
  grayLight: '#E5E7EB',
  grayBg: '#F9FAFB',
  green: '#00C853',
  red: '#EF4444',
  redLight: '#FEE2E2',
  overlay: 'rgba(0, 0, 0, 0.5)',
};

// ============================================
// ManageFloorsModal Component
// ============================================

const ManageFloorsModal: React.FC<ManageFloorsModalProps> = ({
  visible,
  onClose,
  floors,
  onAddFloor,
  onEditFloor,
  onDeleteFloor,
  restaurantId,
}) => {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const isMobile = windowWidth < 640;

  // ==================
  // State
  // ==================
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [newFloorName, setNewFloorName] = useState('');
  const [editingFloorId, setEditingFloorId] = useState<string | null>(null);
  const [editFloorName, setEditFloorName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [loadingFloorId, setLoadingFloorId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Calculate modal dimensions
  const modalWidth = isMobile ? windowWidth - 32 : Math.min(440, windowWidth - 40);
  const modalMaxHeight = windowHeight * 0.8;

  // ==================
  // Effects
  // ==================

  // Reset state when modal opens/closes
  useEffect(() => {
    if (visible) {
      resetState();
    }
  }, [visible]);

  // ==================
  // Functions
  // ==================

  const resetState = () => {
    setIsAddingNew(false);
    setNewFloorName('');
    setEditingFloorId(null);
    setEditFloorName('');
    setError(null);
  };

  const handleAddFloor = async () => {
    const trimmedName = newFloorName.trim();
    
    if (!trimmedName) {
      setError('Floor name cannot be empty');
      return;
    }

    // Check for duplicate
    const exists = floors.some(
      (f) => f.name.toLowerCase() === trimmedName.toLowerCase()
    );
    if (exists) {
      setError('A floor with this name already exists');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      await onAddFloor(trimmedName);
      setNewFloorName('');
      setIsAddingNew(false);
    } catch (err: any) {
      setError(err.message || 'Failed to add floor');
    } finally {
      setIsLoading(false);
    }
  };

  const handleStartEdit = (floor: Floor) => {
    setEditingFloorId(floor.id);
    setEditFloorName(floor.name);
    setIsAddingNew(false);
    setError(null);
  };

  const handleCancelEdit = () => {
    setEditingFloorId(null);
    setEditFloorName('');
    setError(null);
  };

  const handleSaveEdit = async (floorId: string, oldName: string) => {
    const trimmedName = editFloorName.trim();
    
    if (!trimmedName) {
      setError('Floor name cannot be empty');
      return;
    }

    // Check for duplicate (excluding current floor)
    const exists = floors.some(
      (f) => f.id !== floorId && f.name.toLowerCase() === trimmedName.toLowerCase()
    );
    if (exists) {
      setError('A floor with this name already exists');
      return;
    }

    // No change
    if (trimmedName === oldName) {
      handleCancelEdit();
      return;
    }

    setLoadingFloorId(floorId);
    setError(null);

    try {
      await onEditFloor(floorId, trimmedName);
      setEditingFloorId(null);
      setEditFloorName('');
    } catch (err: any) {
      setError(err.message || 'Failed to rename floor');
    } finally {
      setLoadingFloorId(null);
    }
  };

  const handleDeleteFloor = (floor: Floor) => {
    const tableCount = floor.table_count || 0;
    
    const message = tableCount > 0
      ? `"${floor.name}" has ${tableCount} table${tableCount !== 1 ? 's' : ''}. Deleting this floor will also delete all tables on it. This action cannot be undone.`
      : `Are you sure you want to delete "${floor.name}"?`;

    if (Platform.OS === 'web') {
      const confirmed = window.confirm(message);
      if (confirmed) {
        confirmDeleteFloor(floor.id);
      }
    } else {
      Alert.alert(
        'Delete Floor',
        message,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Delete', style: 'destructive', onPress: () => confirmDeleteFloor(floor.id) },
        ]
      );
    }
  };

  const confirmDeleteFloor = async (floorId: string) => {
    setLoadingFloorId(floorId);
    setError(null);

    try {
      await onDeleteFloor(floorId);
    } catch (err: any) {
      setError(err.message || 'Failed to delete floor');
    } finally {
      setLoadingFloorId(null);
    }
  };

  const handleCancelAdd = () => {
    setIsAddingNew(false);
    setNewFloorName('');
    setError(null);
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
        {/* Backdrop */}
        <Pressable style={styles.backdrop} onPress={onClose} />

        <View 
          style={[
            styles.modalContainer,
            { width: modalWidth, maxHeight: modalMaxHeight }
          ]}
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Manage Floors</Text>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={onClose}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="close" size={24} color={COLORS.gray} />
            </TouchableOpacity>
          </View>

          {/* Error Message */}
          {error && (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle" size={18} color={COLORS.red} />
              <Text style={styles.errorBannerText}>{error}</Text>
              <TouchableOpacity 
                onPress={() => setError(null)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close" size={18} color={COLORS.red} />
              </TouchableOpacity>
            </View>
          )}

          {/* Body */}
          <ScrollView 
            style={styles.body} 
            contentContainerStyle={styles.bodyContent}
            showsVerticalScrollIndicator={true}
            keyboardShouldPersistTaps="handled"
          >
            {/* Floor List */}
            {floors.length === 0 && !isAddingNew ? (
              <View style={styles.emptyState}>
                <View style={styles.emptyIconContainer}>
                  <Ionicons name="layers-outline" size={48} color={COLORS.gray} />
                </View>
                <Text style={styles.emptyText}>No floors configured</Text>
                <Text style={styles.emptySubtext}>
                  Add your first floor to organize your tables
                </Text>
              </View>
            ) : (
              <View style={styles.floorList}>
                {floors.map((floor, index) => (
                  <View 
                    key={floor.id} 
                    style={[
                      styles.floorItem,
                      index === floors.length - 1 && !isAddingNew && styles.floorItemLast,
                    ]}
                  >
                    {editingFloorId === floor.id ? (
                      // Edit Mode
                      <View style={styles.editContainer}>
                        <View style={styles.editInputWrapper}>
                          <TextInput
                            style={styles.editInput}
                            value={editFloorName}
                            onChangeText={setEditFloorName}
                            placeholder="Floor name"
                            placeholderTextColor="#9CA3AF"
                            autoFocus
                            selectTextOnFocus
                          />
                        </View>
                        <View style={styles.editActions}>
                          <TouchableOpacity
                            style={styles.editCancelButton}
                            onPress={handleCancelEdit}
                            disabled={loadingFloorId === floor.id}
                          >
                            <Text style={styles.editCancelText}>Cancel</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[
                              styles.editSaveButton,
                              loadingFloorId === floor.id && styles.buttonDisabled,
                            ]}
                            onPress={() => handleSaveEdit(floor.id, floor.name)}
                            disabled={loadingFloorId === floor.id}
                          >
                            {loadingFloorId === floor.id ? (
                              <ActivityIndicator size="small" color={COLORS.white} />
                            ) : (
                              <Text style={styles.editSaveText}>Save</Text>
                            )}
                          </TouchableOpacity>
                        </View>
                      </View>
                    ) : (
                      // View Mode
                      <View style={styles.floorItemContent}>
                        <View style={styles.floorInfo}>
                          <View style={styles.floorIconContainer}>
                            <Ionicons name="layers" size={20} color={COLORS.blue} />
                          </View>
                          <View style={styles.floorDetails}>
                            <Text style={styles.floorName}>{floor.name}</Text>
                            <Text style={styles.floorTableCount}>
                              {floor.table_count || 0} table{(floor.table_count || 0) !== 1 ? 's' : ''}
                            </Text>
                          </View>
                        </View>
                        <View style={styles.floorActions}>
                          {loadingFloorId === floor.id ? (
                            <ActivityIndicator size="small" color={COLORS.gray} />
                          ) : (
                            <>
                              <TouchableOpacity
                                style={styles.floorActionButton}
                                onPress={() => handleStartEdit(floor)}
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                              >
                                <Ionicons name="pencil-outline" size={18} color={COLORS.blue} />
                              </TouchableOpacity>
                              <TouchableOpacity
                                style={[styles.floorActionButton, styles.floorActionButtonDelete]}
                                onPress={() => handleDeleteFloor(floor)}
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                              >
                                <Ionicons name="trash-outline" size={18} color={COLORS.red} />
                              </TouchableOpacity>
                            </>
                          )}
                        </View>
                      </View>
                    )}
                  </View>
                ))}
              </View>
            )}

            {/* Add New Floor Section */}
            {isAddingNew ? (
              <View style={styles.addNewContainer}>
                <Text style={styles.addNewLabel}>New Floor Name</Text>
                <TextInput
                  style={styles.addNewInput}
                  value={newFloorName}
                  onChangeText={setNewFloorName}
                  placeholder="e.g., Terrace, Outdoor, VIP Room"
                  placeholderTextColor="#9CA3AF"
                  autoFocus
                />
                <View style={styles.addNewActions}>
                  <TouchableOpacity
                    style={styles.addNewCancelButton}
                    onPress={handleCancelAdd}
                    disabled={isLoading}
                  >
                    <Text style={styles.addNewCancelText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.addNewSaveButton,
                      isLoading && styles.buttonDisabled,
                    ]}
                    onPress={handleAddFloor}
                    disabled={isLoading}
                  >
                    {isLoading ? (
                      <ActivityIndicator size="small" color={COLORS.white} />
                    ) : (
                      <Text style={styles.addNewSaveText}>Add</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.addFloorButton}
                onPress={() => {
                  setIsAddingNew(true);
                  setEditingFloorId(null);
                  setError(null);
                }}
                activeOpacity={0.7}
              >
                <Ionicons name="add-circle-outline" size={22} color={COLORS.blue} />
                <Text style={styles.addFloorButtonText}>Add New Floor</Text>
              </TouchableOpacity>
            )}

            {/* Bottom spacing */}
            <View style={{ height: 16 }} />
          </ScrollView>

          {/* Footer */}
          <View style={styles.footer}>
            <TouchableOpacity 
              style={styles.doneButton} 
              onPress={onClose}
              activeOpacity={0.8}
            >
              <Text style={styles.doneButtonText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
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

  // Error Banner
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.redLight,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.red,
    lineHeight: 18,
  },

  // Body
  body: {
    flexGrow: 0,
    flexShrink: 1,
  },
  bodyContent: {
    padding: 20,
  },

  // Empty State
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.grayBg,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.black,
  },
  emptySubtext: {
    fontSize: 14,
    color: COLORS.gray,
    marginTop: 4,
    textAlign: 'center',
  },

  // Floor List
  floorList: {
    marginBottom: 16,
  },

  // Floor Item
  floorItem: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.grayLight,
  },
  floorItemLast: {
    borderBottomWidth: 0,
  },
  floorItemContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  floorInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  floorIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: COLORS.blueLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  floorDetails: {
    flex: 1,
  },
  floorName: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.black,
  },
  floorTableCount: {
    fontSize: 13,
    color: COLORS.gray,
    marginTop: 2,
  },
  floorActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  floorActionButton: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: COLORS.grayBg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  floorActionButtonDelete: {
    backgroundColor: COLORS.redLight,
  },

  // Edit Mode
  editContainer: {
    gap: 12,
  },
  editInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  editInput: {
    flex: 1,
    borderWidth: 2,
    borderColor: COLORS.blue,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: COLORS.black,
    backgroundColor: COLORS.white,
  },
  editActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  editCancelButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: COLORS.grayBg,
  },
  editCancelText: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.gray,
  },
  editSaveButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: COLORS.blue,
    minWidth: 70,
    alignItems: 'center',
  },
  editSaveText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.white,
  },

  // Add New Floor
  addNewContainer: {
    padding: 16,
    backgroundColor: COLORS.blueLight,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.blue,
    borderStyle: 'dashed',
  },
  addNewLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.black,
    marginBottom: 10,
  },
  addNewInput: {
    borderWidth: 1,
    borderColor: COLORS.grayLight,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: COLORS.black,
    backgroundColor: COLORS.white,
    marginBottom: 14,
  },
  addNewActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  addNewCancelButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.grayLight,
  },
  addNewCancelText: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.gray,
  },
  addNewSaveButton: {
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: COLORS.blue,
    minWidth: 70,
    alignItems: 'center',
  },
  addNewSaveText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.white,
  },

  buttonDisabled: {
    opacity: 0.6,
  },

  // Add Floor Button
  addFloorButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 16,
    borderWidth: 2,
    borderColor: COLORS.blue,
    borderStyle: 'dashed',
    borderRadius: 12,
    backgroundColor: COLORS.blueLight,
  },
  addFloorButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.blue,
  },

  // Footer
  footer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.grayLight,
    backgroundColor: COLORS.grayBg,
  },
  doneButton: {
    backgroundColor: COLORS.blue,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  doneButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.white,
  },
});

export default ManageFloorsModal;