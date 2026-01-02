/**
 * Addresses Screen
 * Display all saved addresses with options to add, edit, delete, and set default
 * Accessed from Profile menu
 */

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius, shadows } from '../../styles/theme';
import { ProfileStackParamList } from '../../navigation/types';
import addressApi from '../../services/addressApi';
import { AddressResponse, AddressType } from '../../services/addressTypes';

type NavigationProp = NativeStackNavigationProp<ProfileStackParamList, 'Addresses'>;

// ============================================
// ADDRESS TYPE ICONS
// ============================================

const ADDRESS_TYPE_ICONS: Record<AddressType, keyof typeof Ionicons.glyphMap> = {
  home: 'home',
  office: 'business',
  other: 'location',
};

// ============================================
// ADDRESS CARD COMPONENT
// ============================================

interface AddressCardProps {
  address: AddressResponse;
  onEdit: () => void;
  onDelete: () => void;
  onSetDefault: () => void;
}

const AddressCard = ({ address, onEdit, onDelete, onSetDefault }: AddressCardProps) => {
  const icon = ADDRESS_TYPE_ICONS[address.address_type] || 'location';

  return (
    <View style={[styles.addressCard, address.is_default && styles.addressCardDefault]}>
      {/* Header with label and badges */}
      <View style={styles.cardHeader}>
        <View style={styles.labelContainer}>
          <View style={[styles.iconCircle, address.is_default && styles.iconCircleDefault]}>
            <Ionicons
              name={icon}
              size={18}
              color={address.is_default ? colors.white : colors.primary}
            />
          </View>
          <Text style={styles.addressLabel}>{address.label}</Text>
          {address.is_default && (
            <View style={styles.defaultBadge}>
              <Ionicons name="checkmark-circle" size={12} color={colors.white} />
              <Text style={styles.defaultBadgeText}>Default</Text>
            </View>
          )}
        </View>
      </View>

      {/* Recipient info */}
      {address.full_name && (
        <Text style={styles.recipientName}>{address.full_name}</Text>
      )}

      {/* Address text */}
      <Text style={styles.addressText}>{address.formatted_address}</Text>

      {/* Phone */}
      {address.phone && (
        <View style={styles.phoneRow}>
          <Ionicons name="call-outline" size={14} color={colors.textSecondary} />
          <Text style={styles.phoneText}>{address.phone}</Text>
        </View>
      )}

      {/* Delivery instructions */}
      {address.delivery_instructions && (
        <View style={styles.instructionsRow}>
          <Ionicons name="document-text-outline" size={14} color={colors.textSecondary} />
          <Text style={styles.instructionsText} numberOfLines={2}>
            {address.delivery_instructions}
          </Text>
        </View>
      )}

      {/* Action buttons */}
      <View style={styles.actionsRow}>
        <TouchableOpacity style={styles.actionButton} onPress={onEdit}>
          <Ionicons name="pencil-outline" size={16} color={colors.primary} />
          <Text style={styles.actionButtonText}>Edit</Text>
        </TouchableOpacity>

        {!address.is_default && (
          <TouchableOpacity style={styles.actionButton} onPress={onSetDefault}>
            <Ionicons name="star-outline" size={16} color={colors.orange} />
            <Text style={[styles.actionButtonText, { color: colors.orange }]}>
              Set Default
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity style={styles.actionButton} onPress={onDelete}>
          <Ionicons name="trash-outline" size={16} color={colors.red} />
          <Text style={[styles.actionButtonText, { color: colors.red }]}>Delete</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

// ============================================
// MAIN SCREEN
// ============================================

export default function AddressesScreen() {
  const navigation = useNavigation<NavigationProp>();

  const [addresses, setAddresses] = useState<AddressResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Load addresses
  const loadAddresses = useCallback(async () => {
    try {
      const response = await addressApi.getAddresses();
      setAddresses(response.addresses);
    } catch (error: any) {
      console.error('Failed to load addresses:', error);
      Alert.alert('Error', 'Failed to load addresses. Please try again.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadAddresses();
    }, [loadAddresses])
  );

  const handleRefresh = () => {
    setIsRefreshing(true);
    loadAddresses();
  };

  // Handle add new address
  const handleAddAddress = () => {
    navigation.navigate('AddAddress');
  };

  // Handle edit address
  const handleEditAddress = (address: AddressResponse) => {
    navigation.navigate('EditAddress', { addressId: address.id });
  };

  // Handle delete address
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
            setActionLoading(address.id);
            try {
              await addressApi.deleteAddress(address.id);
              // Remove from local state
              setAddresses(prev => prev.filter(a => a.id !== address.id));
            } catch (error: any) {
              Alert.alert('Error', error.message || 'Failed to delete address');
            } finally {
              setActionLoading(null);
            }
          },
        },
      ]
    );
  };

  // Handle set default
  const handleSetDefault = async (address: AddressResponse) => {
    setActionLoading(address.id);
    try {
      await addressApi.setDefaultAddress(address.id);
      // Reload to get updated default status
      await loadAddresses();
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to set default address');
    } finally {
      setActionLoading(null);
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
          <Text style={styles.headerTitle}>My Addresses</Text>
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
        <Text style={styles.headerTitle}>My Addresses</Text>
        <TouchableOpacity style={styles.addButton} onPress={handleAddAddress}>
          <Ionicons name="add" size={24} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {addresses.length === 0 ? (
        // Empty state
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIconContainer}>
            <Ionicons name="location-outline" size={64} color={colors.gray300} />
          </View>
          <Text style={styles.emptyTitle}>No saved addresses</Text>
          <Text style={styles.emptySubtitle}>
            Add your delivery addresses for faster checkout
          </Text>
          <TouchableOpacity style={styles.addFirstButton} onPress={handleAddAddress}>
            <Ionicons name="add-circle-outline" size={20} color={colors.white} />
            <Text style={styles.addFirstButtonText}>Add Your First Address</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              colors={[colors.primary]}
            />
          }
        >
          {/* Address count */}
          <Text style={styles.countText}>
            {addresses.length} saved address{addresses.length !== 1 ? 'es' : ''}
          </Text>

          {/* Address cards */}
          {addresses.map(address => (
            <AddressCard
              key={address.id}
              address={address}
              onEdit={() => handleEditAddress(address)}
              onDelete={() => handleDeleteAddress(address)}
              onSetDefault={() => handleSetDefault(address)}
            />
          ))}

          {/* Add new address button */}
          <TouchableOpacity style={styles.addNewCard} onPress={handleAddAddress}>
            <Ionicons name="add-circle-outline" size={24} color={colors.primary} />
            <Text style={styles.addNewText}>Add New Address</Text>
          </TouchableOpacity>
        </ScrollView>
      )}

      {/* Loading overlay for actions */}
      {actionLoading && (
        <View style={styles.actionLoadingOverlay}>
          <ActivityIndicator size="small" color={colors.primary} />
        </View>
      )}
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
  addButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-end',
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

  // Count text
  countText: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },

  // Empty state
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  emptyIconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: colors.gray100,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  emptySubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  addFirstButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.lg,
  },
  addFirstButtonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '600',
  },

  // Address card
  addressCard: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  addressCardDefault: {
    borderColor: colors.primary,
    borderWidth: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  labelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primaryLight + '30',
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconCircleDefault: {
    backgroundColor: colors.primary,
  },
  addressLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  defaultBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.success,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.sm,
  },
  defaultBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.white,
  },
  recipientName: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  addressText: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
    marginBottom: spacing.sm,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.xs,
  },
  phoneText: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  instructionsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  instructionsText: {
    flex: 1,
    fontSize: 13,
    color: colors.textSecondary,
    fontStyle: 'italic',
  },

  // Actions row
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    gap: spacing.lg,
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.gray100,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: spacing.xs,
  },
  actionButtonText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.primary,
  },

  // Add new card
  addNewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.primary,
    borderStyle: 'dashed',
  },
  addNewText: {
    fontSize: 15,
    fontWeight: '500',
    color: colors.primary,
  },

  // Action loading overlay
  actionLoadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255,255,255,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
});