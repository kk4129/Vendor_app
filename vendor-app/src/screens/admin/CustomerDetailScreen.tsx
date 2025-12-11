/**
 * CustomerDetailScreen Component
 *
 * File: src/screens/admin/CustomerDetailScreen.tsx
 * Purpose: Display full customer profile with all details
 * Used by: AdminPortal.tsx (rendered when a customer is selected)
 *
 * Features:
 * - Profile header with avatar, name, badges
 * - Stats cards (Orders, Spent, AOV, Days Since)
 * - Delivery addresses list
 * - Favorite items with order counts
 * - Activity timeline (first/last order)
 * - Action buttons (Call, WhatsApp)
 * - Loading, error states
 * - ScrollView for long content
 *
 * Dependencies:
 * - CustomerDetail type from types/customer.ts (Step 1)
 * - CustomerSegmentBadge from components/admin (Step 2)
 * - CustomerStatsCard from components/admin (Step 3)
 * - customerAPI from services/api
 *
 * API Endpoint Used:
 * - GET /api/v1/customers/detail/{customer_id}
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
  Alert,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { customerAPI } from '../../services/api';
import { CustomerDetail, FavoriteItem, DeliveryAddress } from '../../types/customer';
import { CustomerSegmentBadge } from './CustomerSegmentBadge';
import { CustomerStatsCard } from './CustomerStatsCard';

// =============================================================================
// TYPES
// =============================================================================

interface CustomerDetailScreenProps {
  /**
   * Customer ID to fetch and display
   */
  customerId: string;

  /**
   * Callback to navigate back to customer list
   */
  onBack: () => void;
}

// =============================================================================
// COMPONENT
// =============================================================================

export const CustomerDetailScreen: React.FC<CustomerDetailScreenProps> = ({
  customerId,
  onBack,
}) => {
  // ===========================================================================
  // STATE
  // ===========================================================================

  /** Customer data from API */
  const [customer, setCustomer] = useState<CustomerDetail | null>(null);

  /** Loading state */
  const [loading, setLoading] = useState(true);

  /** Error message */
  const [error, setError] = useState<string | null>(null);

  // Check if desktop (width >= 640)
  const { width } = useWindowDimensions();
  const isDesktop = width >= 640;

  // ===========================================================================
  // EFFECTS
  // ===========================================================================

  /**
   * Load customer detail on mount or when ID changes
   */
  useEffect(() => {
    loadCustomerDetail();
  }, [customerId]);

  // ===========================================================================
  // API FUNCTIONS
  // ===========================================================================

  /**
   * Fetch customer detail from API
   */
  const loadCustomerDetail = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await customerAPI.getCustomerById(customerId);
      setCustomer(response.data);
    } catch (err) {
      console.error('Failed to load customer:', err);
      setError('Failed to load customer details');
    } finally {
      setLoading(false);
    }
  };

  // ===========================================================================
  // HELPER FUNCTIONS
  // ===========================================================================

  /**
   * Format currency with ₹ symbol
   */
  const formatCurrency = (amount: number): string => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  /**
   * Format date string to readable format
   */
  const formatDate = (dateString: string | null): string => {
    if (!dateString) return 'N/A';

    return new Date(dateString).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  /**
   * Get activity status based on customer flags
   */
  const getActivityStatus = (): { label: string; color: string; icon: string } => {
    if (!customer) return { label: 'Unknown', color: '#9E9E9E', icon: '❓' };

    if (customer.is_churned) {
      return { label: 'Churned', color: '#616161', icon: '💤' };
    }
    if (customer.is_at_risk) {
      return { label: 'At Risk', color: '#F44336', icon: '⚠️' };
    }
    if (customer.is_active) {
      return { label: 'Active', color: '#4CAF50', icon: '✅' };
    }
    return { label: 'Inactive', color: '#9E9E9E', icon: '⏸️' };
  };

  /**
   * Get avatar text (first letter or emoji)
   */
  const getAvatarText = (): string => {
    if (customer?.name && customer.name.trim().length > 0) {
      return customer.name.trim().charAt(0).toUpperCase();
    }
    return '👤';
  };

  // ===========================================================================
  // ACTION HANDLERS
  // ===========================================================================

  /**
   * Handle call button press
   * Opens native phone dialer
   */
  const handleCall = () => {
    if (!customer?.phone) return;

    const phoneUrl = `tel:${customer.phone}`;

    Linking.canOpenURL(phoneUrl)
      .then((supported) => {
        if (supported) {
          Linking.openURL(phoneUrl);
        } else {
          Alert.alert('Error', 'Phone calls are not supported on this device');
        }
      })
      .catch((err) => {
        console.error('Failed to open phone:', err);
        Alert.alert('Error', 'Failed to open phone dialer');
      });
  };

  /**
   * Handle WhatsApp button press
   * Opens WhatsApp with pre-filled phone number
   */
  const handleWhatsApp = () => {
    if (!customer?.phone) return;

    // Add country code (91 for India) if not present
    const phoneWithCountry = customer.phone.startsWith('91')
      ? customer.phone
      : `91${customer.phone}`;

    const whatsappUrl = `whatsapp://send?phone=${phoneWithCountry}`;

    Linking.canOpenURL(whatsappUrl)
      .then((supported) => {
        if (supported) {
          Linking.openURL(whatsappUrl);
        } else {
          Alert.alert('Error', 'WhatsApp is not installed on this device');
        }
      })
      .catch((err) => {
        console.error('Failed to open WhatsApp:', err);
        Alert.alert('Error', 'Failed to open WhatsApp');
      });
  };

  // ===========================================================================
  // LOADING STATE
  // ===========================================================================

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1976D2" />
        <Text style={styles.loadingText}>Loading customer...</Text>
      </View>
    );
  }

  // ===========================================================================
  // ERROR STATE
  // ===========================================================================

  if (error || !customer) {
    return (
      <View style={styles.errorContainer}>
        <Ionicons name="alert-circle-outline" size={64} color="#F44336" />
        <Text style={styles.errorText}>{error || 'Customer not found'}</Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={loadCustomerDetail}
          activeOpacity={0.7}
        >
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.backButtonError}
          onPress={onBack}
          activeOpacity={0.7}
        >
          <Text style={styles.backButtonErrorText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ===========================================================================
  // MAIN RENDER
  // ===========================================================================

  const activityStatus = getActivityStatus();

 

  return (
    <View style={styles.container}>
      {/* ===== HEADER (Desktop Only) ===== */}
      {isDesktop && (
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={onBack}
            activeOpacity={0.7}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="arrow-back" size={24} color="#212121" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Customer Detail</Text>
          <View style={styles.headerSpacer} />
        </View>
      )}

      {/* ===== SCROLLABLE CONTENT ===== */}
      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.contentContainer}
      >
        {/* ----- PROFILE SECTION ----- */}
        <View style={styles.profileSection}>
          {/* Avatar */}
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{getAvatarText()}</Text>
          </View>

          {/* Name */}
          <Text style={styles.customerName}>
            {customer.name || 'Unknown Customer'}
          </Text>

          {/* Badges Row */}
          <View style={styles.badgeRow}>
            <CustomerSegmentBadge segment={customer.segment} size="large" />
            <View
              style={[
                styles.activityBadge,
                { backgroundColor: activityStatus.color + '20' },
              ]}
            >
              <Text style={[styles.activityText, { color: activityStatus.color }]}>
                {activityStatus.icon} {activityStatus.label}
              </Text>
            </View>
          </View>

          {/* Contact Info */}
          <View style={styles.contactInfo}>
            <Text style={styles.contactItem}>📱 {customer.phone}</Text>
            {customer.email && (
              <Text style={styles.contactItem}>✉️ {customer.email}</Text>
            )}
          </View>

          {/* Member Since */}
          <Text style={styles.memberSince}>
            Customer since {formatDate(customer.first_order_date)}
          </Text>
        </View>

        {/* ----- STATS SECTION ----- */}
        <View style={styles.statsSection}>
          <View style={styles.statsRow}>
            <CustomerStatsCard
              label="Orders"
              value={customer.total_orders}
              icon="🛒"
              color="#1976D2"
            />
            <CustomerStatsCard
              label="Total Spent"
              value={formatCurrency(customer.total_spent)}
              icon="💰"
              color="#4CAF50"
            />
          </View>
          <View style={styles.statsRow}>
            <CustomerStatsCard
              label="Avg Order"
              value={formatCurrency(customer.average_order_value)}
              icon="📊"
              color="#FF9800"
            />
            <CustomerStatsCard
              label="Days Since"
              value={customer.days_since_last_order}
              icon="📅"
              color={customer.days_since_last_order > 30 ? '#F44336' : '#757575'}
            />
          </View>
        </View>

        {/* ----- DELIVERY ADDRESSES SECTION ----- */}
        {customer.delivery_addresses && customer.delivery_addresses.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>📍 Delivery Addresses</Text>
            {customer.delivery_addresses.map((addr: DeliveryAddress, index: number) => (
              <View key={index} style={styles.addressCard}>
                <Text style={styles.addressText}>{addr.address}</Text>
                <Text style={styles.addressDate}>
                  Added: {formatDate(addr.added_at)}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* ----- FAVORITE ITEMS SECTION ----- */}
        {customer.favorite_items && customer.favorite_items.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>❤️ Favorite Items</Text>
            {customer.favorite_items.map((item: FavoriteItem, index: number) => (
              <View key={index} style={styles.favoriteItem}>
                <View style={styles.favoriteRank}>
                  <Text style={styles.favoriteRankText}>#{index + 1}</Text>
                </View>
                <View style={styles.favoriteInfo}>
                  <Text style={styles.favoriteName}>{item.name}</Text>
                  <Text style={styles.favoriteCount}>
                    Ordered {item.count} {item.count === 1 ? 'time' : 'times'}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* ----- TIMELINE SECTION ----- */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>📋 Timeline</Text>

          {/* Last Order */}
          <View style={styles.timelineItem}>
            <View style={[styles.timelineDot, { backgroundColor: '#1976D2' }]} />
            <View style={styles.timelineContent}>
              <Text style={styles.timelineTitle}>Last Order</Text>
              <Text style={styles.timelineDate}>
                {formatDate(customer.last_order_date)}
              </Text>
            </View>
          </View>

          {/* First Order */}
          <View style={styles.timelineItem}>
            <View style={[styles.timelineDot, { backgroundColor: '#4CAF50' }]} />
            <View style={styles.timelineContent}>
              <Text style={styles.timelineTitle}>First Order</Text>
              <Text style={styles.timelineDate}>
                {formatDate(customer.first_order_date)}
              </Text>
            </View>
          </View>

          {/* Account Created */}
          <View style={[styles.timelineItem, styles.timelineItemLast]}>
            <View style={[styles.timelineDot, { backgroundColor: '#9E9E9E' }]} />
            <View style={styles.timelineContent}>
              <Text style={styles.timelineTitle}>Profile Created</Text>
              <Text style={styles.timelineDate}>
                {formatDate(customer.created_at)}
              </Text>
            </View>
          </View>
        </View>

        {/* ----- ACTION BUTTONS ----- */}
        <View style={styles.actionSection}>
          {/* Call Button */}
          <TouchableOpacity
            style={styles.actionButton}
            onPress={handleCall}
            activeOpacity={0.7}
          >
            <Ionicons name="call" size={20} color="#FFFFFF" />
            <Text style={styles.actionButtonText}>Call Customer</Text>
          </TouchableOpacity>

          {/* WhatsApp Button */}
          <TouchableOpacity
            style={[styles.actionButton, styles.whatsappButton]}
            onPress={handleWhatsApp}
            activeOpacity={0.7}
          >
            <Ionicons name="logo-whatsapp" size={20} color="#FFFFFF" />
            <Text style={styles.actionButtonText}>WhatsApp</Text>
          </TouchableOpacity>
        </View>

        {/* Bottom Spacing */}
        <View style={styles.bottomSpacer} />
      </ScrollView>
    </View>
  );
};

// =============================================================================
// STYLES
// =============================================================================

const styles = StyleSheet.create({
  /**
   * Main container
   */
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },

  // ===========================================================================
  // LOADING STATE STYLES
  // ===========================================================================

  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
  },

  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#757575',
  },

  // ===========================================================================
  // ERROR STATE STYLES
  // ===========================================================================

  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    padding: 24,
  },

  errorText: {
    fontSize: 16,
    color: '#F44336',
    marginTop: 12,
    textAlign: 'center',
  },

  retryButton: {
    marginTop: 16,
    backgroundColor: '#1976D2',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },

  retryButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },

  backButtonError: {
    marginTop: 12,
    paddingVertical: 8,
  },

  backButtonErrorText: {
    color: '#1976D2',
    fontSize: 16,
    fontWeight: '500',
  },

  // ===========================================================================
  // HEADER STYLES
  // ===========================================================================

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },

  backButton: {
    padding: 8,
    marginLeft: -8,
  },

  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#212121',
  },

  headerSpacer: {
    width: 40, // Balance the back button
  },

  // ===========================================================================
  // CONTENT STYLES
  // ===========================================================================

  content: {
    flex: 1,
  },

  contentContainer: {
    paddingBottom: 24,
  },

  // ===========================================================================
  // PROFILE SECTION STYLES
  // ===========================================================================

  profileSection: {
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 16,
  },

  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#E3F2FD',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },

  avatarText: {
    fontSize: 32,
    fontWeight: '600',
    color: '#1976D2',
  },

  customerName: {
    fontSize: 24,
    fontWeight: '700',
    color: '#212121',
    marginBottom: 12,
    textAlign: 'center',
  },

  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },

  activityBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },

  activityText: {
    fontSize: 14,
    fontWeight: '600',
  },

  contactInfo: {
    alignItems: 'center',
    marginBottom: 8,
  },

  contactItem: {
    fontSize: 16,
    color: '#757575',
    marginVertical: 2,
  },

  memberSince: {
    fontSize: 12,
    color: '#9E9E9E',
    marginTop: 8,
  },

  // ===========================================================================
  // STATS SECTION STYLES
  // ===========================================================================

  statsSection: {
    padding: 16,
  },

  statsRow: {
    flexDirection: 'row',
    marginBottom: 8,
  },

  // ===========================================================================
  // SECTION STYLES (Addresses, Favorites, Timeline)
  // ===========================================================================

  section: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 12,
    padding: 16,
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#212121',
    marginBottom: 12,
  },

  // ===========================================================================
  // ADDRESS STYLES
  // ===========================================================================

  addressCard: {
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
  },

  addressText: {
    fontSize: 14,
    color: '#212121',
    lineHeight: 20,
  },

  addressDate: {
    fontSize: 12,
    color: '#9E9E9E',
    marginTop: 4,
  },

  // ===========================================================================
  // FAVORITE ITEMS STYLES
  // ===========================================================================

  favoriteItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },

  favoriteRank: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#E3F2FD',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },

  favoriteRankText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1976D2',
  },

  favoriteInfo: {
    flex: 1,
  },

  favoriteName: {
    fontSize: 14,
    fontWeight: '500',
    color: '#212121',
  },

  favoriteCount: {
    fontSize: 12,
    color: '#757575',
    marginTop: 2,
  },

  // ===========================================================================
  // TIMELINE STYLES
  // ===========================================================================

  timelineItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
  },

  timelineItemLast: {
    marginBottom: 0,
  },

  timelineDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginTop: 4,
    marginRight: 12,
  },

  timelineContent: {
    flex: 1,
  },

  timelineTitle: {
    fontSize: 14,
    fontWeight: '500',
    color: '#212121',
  },

  timelineDate: {
    fontSize: 12,
    color: '#757575',
    marginTop: 2,
  },

  // ===========================================================================
  // ACTION BUTTONS STYLES
  // ===========================================================================

  actionSection: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 12,
  },

  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1976D2',
    paddingVertical: 14,
    borderRadius: 8,
    gap: 8,
  },

  whatsappButton: {
    backgroundColor: '#25D366',
  },

  actionButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },

  // ===========================================================================
  // SPACING
  // ===========================================================================

  bottomSpacer: {
    height: 32,
  },
});

// =============================================================================
// DEFAULT EXPORT
// =============================================================================

export default CustomerDetailScreen;