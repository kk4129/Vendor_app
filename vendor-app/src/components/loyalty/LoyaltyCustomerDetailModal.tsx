/**
 * =============================================================================
 * LoyaltyCustomerDetailModal.tsx - Customer Detail Modal Component
 * =============================================================================
 * 
 * Location: src/components/loyalty/LoyaltyCustomerDetailModal.tsx
 * 
 * Features:
 * - Customer profile header with avatar, name, phone, status
 * - Points summary with current balance
 * - Stats grid (Orders, Spent, Avg Order, Last Order)
 * - Recent transactions list (last 5)
 * - Action buttons: Add Points, Deduct Points
 * - Fully responsive (mobile/tablet/desktop)
 * - Mobile-first design with proper touch targets
 * 
 * =============================================================================
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  useWindowDimensions,
  Platform,
  SafeAreaView,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// Types - adjust path based on your structure
import type { LoyaltyCustomer, LoyaltyTransaction, CustomerStatus } from '../../types/loyalty';

// Services - adjust path based on your structure
import { loyaltyAPI } from '../../services/loyaltyService';

// =============================================================================
// DESIGN TOKENS
// =============================================================================

const COLORS = {
  blue: '#2563eb',
  blueLight: '#eff6ff',
  green: '#22c55e',
  greenLight: '#dcfce7',
  yellow: '#eab308',
  yellowLight: '#fef9c3',
  red: '#ef4444',
  redLight: '#fee2e2',
  orange: '#f97316',
  orangeLight: '#ffedd5',
  purple: '#8b5cf6',
  purpleLight: '#ede9fe',
  white: '#ffffff',
  gray50: '#f9fafb',
  gray100: '#f3f4f6',
  gray200: '#e5e7eb',
  gray300: '#d1d5db',
  gray400: '#9ca3af',
  gray500: '#6b7280',
  gray600: '#4b5563',
  gray700: '#374151',
  gray900: '#111827',
  overlay: 'rgba(0, 0, 0, 0.5)',
};

// =============================================================================
// TYPES
// =============================================================================

export interface LoyaltyCustomerDetailModalProps {
  /** Whether the modal is visible */
  visible: boolean;
  
  /** Customer data to display */
  customer: LoyaltyCustomer | null;
  
  /** Restaurant ID for API calls */
  restaurantId: string;
  
  /** Called when modal should close */
  onClose: () => void;
  
  /** Called when Add Points is pressed */
  onAddPoints?: (customer: LoyaltyCustomer) => void;
  
  /** Called when Deduct Points is pressed */
  onDeductPoints?: (customer: LoyaltyCustomer) => void;
  
  /** Called when View All History is pressed */
  onViewHistory?: (customer: LoyaltyCustomer) => void;
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

const getInitials = (name: string | null | undefined): string => {
  if (!name) return '?';
  const parts = name.trim().split(' ');
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.substring(0, 2).toUpperCase();
};

const formatCurrency = (amount: number | null | undefined): string => {
  if (amount === null || amount === undefined) return '₹0';
  return `₹${amount.toLocaleString('en-IN')}`;
};

const formatNumber = (num: number | null | undefined): string => {
  if (num === null || num === undefined) return '0';
  return num.toLocaleString('en-IN');
};

const formatDate = (dateString: string | null | undefined): string => {
  if (!dateString) return 'N/A';
  const date = new Date(dateString);
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const formatRelativeDate = (dateString: string | null | undefined): string => {
  if (!dateString) return 'Never';
  
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`;
  if (diffDays < 365) return `${Math.floor(diffDays / 30)}mo ago`;
  return `${Math.floor(diffDays / 365)}y ago`;
};

const getStatusConfig = (status: CustomerStatus | string | undefined) => {
  switch (status) {
    case 'active':
      return {
        label: 'Active',
        color: COLORS.green,
        bgColor: COLORS.greenLight,
        icon: 'checkmark-circle' as const,
      };
    case 'inactive':
      return {
        label: 'Inactive',
        color: COLORS.gray500,
        bgColor: COLORS.gray100,
        icon: 'pause-circle' as const,
      };
    case 'at_risk':
      return {
        label: 'At Risk',
        color: COLORS.orange,
        bgColor: COLORS.orangeLight,
        icon: 'warning' as const,
      };
    default:
      return {
        label: 'Unknown',
        color: COLORS.gray400,
        bgColor: COLORS.gray100,
        icon: 'help-circle' as const,
      };
  }
};

const getTransactionConfig = (type: string) => {
  switch (type) {
    case 'earn':
      return {
        label: 'Earned',
        color: COLORS.green,
        bgColor: COLORS.greenLight,
        icon: 'add-circle' as const,
      };
    case 'redeem':
      return {
        label: 'Redeemed',
        color: COLORS.blue,
        bgColor: COLORS.blueLight,
        icon: 'gift' as const,
      };
    case 'adjust':
      return {
        label: 'Adjusted',
        color: COLORS.purple,
        bgColor: COLORS.purpleLight,
        icon: 'create' as const,
      };
    case 'bonus':
      return {
        label: 'Bonus',
        color: COLORS.yellow,
        bgColor: COLORS.yellowLight,
        icon: 'star' as const,
      };
    case 'expire':
      return {
        label: 'Expired',
        color: COLORS.red,
        bgColor: COLORS.redLight,
        icon: 'time' as const,
      };
    case 'refund':
      return {
        label: 'Refund',
        color: COLORS.orange,
        bgColor: COLORS.orangeLight,
        icon: 'refresh' as const,
      };
    default:
      return {
        label: type,
        color: COLORS.gray500,
        bgColor: COLORS.gray100,
        icon: 'ellipse' as const,
      };
  }
};

// =============================================================================
// COMPONENT
// =============================================================================

const LoyaltyCustomerDetailModal: React.FC<LoyaltyCustomerDetailModalProps> = ({
  visible,
  customer,
  restaurantId,
  onClose,
  onAddPoints,
  onDeductPoints,
  onViewHistory,
}) => {
  const { width, height } = useWindowDimensions();
  const isMobile = width < 640;
  const isTablet = width >= 640 && width < 1024;
  
  // State
  const [transactions, setTransactions] = useState<LoyaltyTransaction[]>([]);
  const [isLoadingTransactions, setIsLoadingTransactions] = useState(false);
  const [transactionsError, setTransactionsError] = useState<string | null>(null);
  
  // Calculate modal dimensions - full screen on mobile
  const modalWidth = isMobile ? width : isTablet ? Math.min(500, width - 48) : 560;
  const modalMaxHeight = isMobile ? height : height * 0.9;
  
  // Load transactions when modal opens
  const loadTransactions = useCallback(async () => {
    if (!customer || !restaurantId) return;
    
    setIsLoadingTransactions(true);
    setTransactionsError(null);
    
    try {
      const response = await loyaltyAPI.getTransactions(restaurantId, {
        customer_id: customer.id,
        limit: 10,
      });
      
      const data = response.data || response;
      const txList = data.transactions || data || [];
      
      setTransactions(Array.isArray(txList) ? txList : []);
    } catch (error: any) {
      console.error('Failed to load transactions:', error);
      setTransactionsError('Unable to load transactions');
      setTransactions([]);
    } finally {
      setIsLoadingTransactions(false);
    }
  }, [customer, restaurantId]);
  
  // Load transactions when modal becomes visible
  useEffect(() => {
    if (visible && customer) {
      loadTransactions();
    } else {
      setTransactions([]);
      setTransactionsError(null);
    }
  }, [visible, customer, loadTransactions]);
  
  // Early return if no customer - don't render modal at all
  if (!customer) {
    return null;
  }
  
  // Now TypeScript knows customer is not null
  const validCustomer: LoyaltyCustomer = customer;
  
  const statusConfig = getStatusConfig(validCustomer.status);
  const initials = getInitials(validCustomer.name);
  const avgOrderValue = validCustomer.total_orders && validCustomer.total_orders > 0
    ? validCustomer.total_spent / validCustomer.total_orders
    : 0;

  // Mobile: Use full screen modal
  const ModalWrapper = isMobile ? SafeAreaView : View;
  
  return (
    <Modal
      visible={visible}
      transparent={!isMobile}
      animationType={isMobile ? 'slide' : 'fade'}
      onRequestClose={onClose}
      statusBarTranslucent
    >
      {isMobile ? (
        // Mobile: Full screen
        <ModalWrapper style={styles.mobileContainer}>
          <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />
          
          {/* Mobile Header */}
          <View style={styles.mobileHeader}>
            <TouchableOpacity
              style={styles.mobileBackButton}
              onPress={onClose}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityLabel="Go back"
              accessibilityRole="button"
            >
              <Ionicons name="arrow-back" size={24} color={COLORS.gray900} />
            </TouchableOpacity>
            <Text style={styles.mobileHeaderTitle}>Customer Details</Text>
            <View style={{ width: 44 }} />
          </View>
          
          <ScrollView 
            style={styles.mobileScrollView}
            contentContainerStyle={styles.mobileScrollContent}
            showsVerticalScrollIndicator={false}
          >
            {renderContent(validCustomer)}
          </ScrollView>
          
          {renderActions(validCustomer)}
        </ModalWrapper>
      ) : (
        // Tablet/Desktop: Centered modal with overlay
        <TouchableOpacity 
          style={styles.overlay} 
          activeOpacity={1}
          onPress={onClose}
        >
          <TouchableOpacity 
            style={[
              styles.modalContainer, 
              { width: modalWidth, maxHeight: modalMaxHeight }
            ]}
            activeOpacity={1}
            onPress={() => {}} // Prevent closing when clicking inside
          >
            {/* Header */}
            <View style={styles.header}>
              <Text style={styles.headerTitle}>Customer Details</Text>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={onClose}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityLabel="Close modal"
                accessibilityRole="button"
              >
                <Ionicons name="close" size={24} color={COLORS.gray500} />
              </TouchableOpacity>
            </View>
            
            <ScrollView 
              style={styles.scrollView}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
            >
              {renderContent(validCustomer)}
            </ScrollView>
            
            {renderActions(validCustomer)}
          </TouchableOpacity>
        </TouchableOpacity>
      )}
    </Modal>
  );
  
  // Render main content (shared between mobile and desktop)
  function renderContent(customerData: LoyaltyCustomer) {
    return (
      <>
        {/* Customer Profile Section */}
        <View style={styles.profileSection}>
          {/* Avatar */}
          <View style={styles.avatarLarge}>
            <Text style={styles.avatarTextLarge}>{initials}</Text>
          </View>
          
          {/* Name & Contact */}
          <Text style={styles.customerName}>
            {customerData.name || 'Unknown Customer'}
          </Text>
          
          <View style={styles.contactRow}>
            <Ionicons name="call-outline" size={14} color={COLORS.gray500} />
            <Text style={styles.contactText}>{customerData.phone || 'No phone'}</Text>
          </View>
          
          {customerData.email && (
            <View style={styles.contactRow}>
              <Ionicons name="mail-outline" size={14} color={COLORS.gray500} />
              <Text style={styles.contactText}>{customerData.email}</Text>
            </View>
          )}
          
          {/* Status Badge */}
          <View style={[styles.statusBadgeLarge, { backgroundColor: statusConfig.bgColor }]}>
            <Ionicons name={statusConfig.icon} size={14} color={statusConfig.color} />
            <Text style={[styles.statusTextLarge, { color: statusConfig.color }]}>
              {statusConfig.label}
            </Text>
          </View>
        </View>
        
        {/* Points Summary */}
        <View style={styles.pointsSummary}>
          <View style={styles.pointsMain}>
            <Ionicons name="star" size={28} color={COLORS.yellow} />
            <Text style={styles.pointsValueLarge}>
              {formatNumber(customerData.loyalty_points)}
            </Text>
            <Text style={styles.pointsLabelLarge}>points</Text>
          </View>
        </View>
        
        {/* Stats Grid */}
        <View style={[styles.statsGrid, isMobile && styles.statsGridMobile]}>
          <View style={[styles.statCard, isMobile && styles.statCardMobile]}>
            <Ionicons name="receipt-outline" size={20} color={COLORS.blue} />
            <Text style={styles.statValue}>{customerData.total_orders || 0}</Text>
            <Text style={styles.statLabel}>Orders</Text>
          </View>
          
          <View style={[styles.statCard, isMobile && styles.statCardMobile]}>
            <Ionicons name="wallet-outline" size={20} color={COLORS.green} />
            <Text style={styles.statValue}>{formatCurrency(customerData.total_spent)}</Text>
            <Text style={styles.statLabel}>Total Spent</Text>
          </View>
          
          <View style={[styles.statCard, isMobile && styles.statCardMobile]}>
            <Ionicons name="trending-up-outline" size={20} color={COLORS.purple} />
            <Text style={styles.statValue}>{formatCurrency(avgOrderValue)}</Text>
            <Text style={styles.statLabel}>Avg Order</Text>
          </View>
          
          <View style={[styles.statCard, isMobile && styles.statCardMobile]}>
            <Ionicons name="calendar-outline" size={20} color={COLORS.orange} />
            <Text style={styles.statValue}>
              {formatRelativeDate(customerData.last_order_date)}
            </Text>
            <Text style={styles.statLabel}>Last Order</Text>
          </View>
        </View>
        
        {/* Recent Transactions */}
        <View style={styles.transactionsSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent Transactions</Text>
            {onViewHistory && (
              <TouchableOpacity
                onPress={() => onViewHistory(customerData)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                style={styles.viewAllButton}
              >
                <Text style={styles.viewAllLink}>View All</Text>
              </TouchableOpacity>
            )}
          </View>
          
          {isLoadingTransactions ? (
            <View style={styles.transactionsLoading}>
              <ActivityIndicator size="small" color={COLORS.blue} />
              <Text style={styles.loadingText}>Loading transactions...</Text>
            </View>
          ) : transactionsError ? (
            <View style={styles.transactionsEmpty}>
              <Ionicons name="alert-circle-outline" size={24} color={COLORS.gray400} />
              <Text style={styles.emptyText}>{transactionsError}</Text>
            </View>
          ) : transactions.length === 0 ? (
            <View style={styles.transactionsEmpty}>
              <Ionicons name="receipt-outline" size={24} color={COLORS.gray400} />
              <Text style={styles.emptyText}>No transactions yet</Text>
            </View>
          ) : (
            <View style={styles.transactionsList}>
              {transactions.slice(0, 5).map((tx) => {
                const txConfig = getTransactionConfig(tx.transaction_type);
                const pointsDisplay = tx.points > 0 
                  ? `+${formatNumber(tx.points)}`
                  : formatNumber(tx.points);
                
                return (
                  <View key={tx.id} style={styles.transactionItem}>
                    <View style={[styles.txIcon, { backgroundColor: txConfig.bgColor }]}>
                      <Ionicons name={txConfig.icon} size={16} color={txConfig.color} />
                    </View>
                    
                    <View style={styles.txContent}>
                      <Text style={styles.txDescription} numberOfLines={1}>
                        {tx.description || txConfig.label}
                      </Text>
                      <Text style={styles.txDate}>
                        {formatRelativeDate(tx.created_at)}
                      </Text>
                    </View>
                    
                    <View style={styles.txPoints}>
                      <Text style={[
                        styles.txPointsValue,
                        { color: tx.points >= 0 ? COLORS.green : COLORS.gray700 }
                      ]}>
                        {pointsDisplay}
                      </Text>
                      <Text style={styles.txPointsLabel}>pts</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </>
    );
  }
  
  // Render action buttons (shared between mobile and desktop)
  function renderActions(customerData: LoyaltyCustomer) {
    return (
      <View style={[styles.actionsContainer, isMobile && styles.actionsContainerMobile]}>
        <TouchableOpacity
          style={[styles.actionButton, styles.addButton]}
          onPress={() => onAddPoints?.(customerData)}
          activeOpacity={0.7}
          accessibilityLabel="Add points"
          accessibilityRole="button"
        >
          <Ionicons name="add-circle-outline" size={18} color={COLORS.white} />
          <Text style={styles.addButtonText}>Add Points</Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.actionButton, styles.deductButton]}
          onPress={() => onDeductPoints?.(customerData)}
          activeOpacity={0.7}
          accessibilityLabel="Deduct points"
          accessibilityRole="button"
        >
          <Ionicons name="remove-circle-outline" size={18} color={COLORS.red} />
          <Text style={styles.deductButtonText}>Deduct Points</Text>
        </TouchableOpacity>
      </View>
    );
  }
};

// =============================================================================
// STYLES
// =============================================================================

const styles = StyleSheet.create({
  // Overlay (tablet/desktop)
  overlay: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  
  modalContainer: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 16,
      },
      android: {
        elevation: 10,
      },
      web: {
        boxShadow: '0 4px 24px rgba(0, 0, 0, 0.15)',
      },
    }),
  },
  
  // Mobile container (full screen)
  mobileContainer: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  
  mobileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gray100,
    backgroundColor: COLORS.white,
  },
  
  mobileBackButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  mobileHeaderTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: COLORS.gray900,
  },
  
  mobileScrollView: {
    flex: 1,
  },
  
  mobileScrollContent: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    paddingBottom: 24,
  },
  
  // Header (tablet/desktop)
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gray100,
  },
  
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.gray900,
  },
  
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.gray50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  // ScrollView (tablet/desktop)
  scrollView: {
    flex: 1,
  },
  
  scrollContent: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  
  // Profile Section
  profileSection: {
    alignItems: 'center',
    marginBottom: 20,
  },
  
  avatarLarge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.blueLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  
  avatarTextLarge: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.blue,
  },
  
  customerName: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.gray900,
    marginBottom: 6,
    textAlign: 'center',
  },
  
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  
  contactText: {
    fontSize: 14,
    color: COLORS.gray500,
  },
  
  statusBadgeLarge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 6,
    marginTop: 8,
  },
  
  statusTextLarge: {
    fontSize: 13,
    fontWeight: '600',
  },
  
  // Points Summary
  pointsSummary: {
    backgroundColor: COLORS.gray50,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginBottom: 16,
  },
  
  pointsMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  
  pointsValueLarge: {
    fontSize: 32,
    fontWeight: '700',
    color: COLORS.gray900,
  },
  
  pointsLabelLarge: {
    fontSize: 16,
    color: COLORS.gray500,
  },
  
  // Stats Grid
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16,
  },
  
  statsGridMobile: {
    gap: 8,
  },
  
  statCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: COLORS.gray50,
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
  },
  
  statCardMobile: {
    minWidth: '47%',
    padding: 10,
  },
  
  statValue: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.gray900,
    marginTop: 6,
    textAlign: 'center',
  },
  
  statLabel: {
    fontSize: 11,
    color: COLORS.gray400,
    marginTop: 2,
    textAlign: 'center',
  },
  
  // Transactions Section
  transactionsSection: {
    marginBottom: 8,
  },
  
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  
  sectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.gray900,
  },
  
  viewAllButton: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  
  viewAllLink: {
    fontSize: 13,
    color: COLORS.blue,
    fontWeight: '500',
  },
  
  transactionsLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
    gap: 8,
  },
  
  loadingText: {
    fontSize: 13,
    color: COLORS.gray500,
  },
  
  transactionsEmpty: {
    alignItems: 'center',
    paddingVertical: 24,
    gap: 8,
  },
  
  emptyText: {
    fontSize: 13,
    color: COLORS.gray400,
  },
  
  transactionsList: {
    gap: 8,
  },
  
  transactionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.gray50,
    borderRadius: 10,
    padding: 12,
  },
  
  txIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  
  txContent: {
    flex: 1,
  },
  
  txDescription: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.gray900,
  },
  
  txDate: {
    fontSize: 11,
    color: COLORS.gray400,
    marginTop: 2,
  },
  
  txPoints: {
    alignItems: 'flex-end',
  },
  
  txPointsValue: {
    fontSize: 14,
    fontWeight: '700',
  },
  
  txPointsLabel: {
    fontSize: 10,
    color: COLORS.gray400,
  },
  
  // Actions Container
  actionsContainer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.gray100,
    backgroundColor: COLORS.white,
  },
  
  actionsContainerMobile: {
    paddingHorizontal: 16,
    paddingBottom: Platform.OS === 'ios' ? 24 : 16,
  },
  
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 10,
    gap: 6,
    minHeight: 48, // Minimum touch target
  },
  
  addButton: {
    backgroundColor: COLORS.blue,
  },
  
  addButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.white,
  },
  
  deductButton: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.red,
  },
  
  deductButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.red,
  },
});

// =============================================================================
// EXPORT
// =============================================================================

export default LoyaltyCustomerDetailModal;