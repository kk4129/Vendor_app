/**
 * Checkout Screen - FIXED VERSION
 * 
 * KEY FIX: Now properly loads the specific cart using the cartId from route params
 * instead of using whatever cart happens to be in context.
 * 
 * Uses: setCurrentCartById(route.params.cartId) on mount
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp, useFocusEffect } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../../styles/theme';
import { useCart } from '../../context/CartContext';
import addressApi from '../../services/addressApi';
import paymentApi from '../../services/paymentApi';
// import RazorpayWebView from '../../components/payment/RazorpayWebView';
import RazorpayPayment from '../../components/payment/RazorpayPayment'
import { HomeStackParamList } from '../../navigation/types';

// ============================================
// TYPES
// ============================================

type CheckoutScreenRouteProp = RouteProp<HomeStackParamList, 'Checkout'>;
type CheckoutScreenNavigationProp = NativeStackNavigationProp<HomeStackParamList, 'Checkout'>;

interface RazorpayOrderData {
  key: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  prefill: {
    name?: string;
    email?: string;
    contact?: string;
  };
}

// ============================================
// HELPERS
// ============================================

const toNumber = (value: string | number | undefined | null): number => {
  if (value === undefined || value === null) return 0;
  if (typeof value === 'number') return value;
  const parsed = parseFloat(value);
  return isNaN(parsed) ? 0 : parsed;
};

const formatCurrency = (value: string | number | undefined | null): string => {
  return `₹${toNumber(value).toFixed(2)}`;
};

// ============================================
// COMPONENTS
// ============================================

const OrderSummaryRow = ({
  label,
  value,
  isTotal = false,
  isDiscount = false,
}: {
  label: string;
  value: string;
  isTotal?: boolean;
  isDiscount?: boolean;
}) => (
  <View style={[styles.summaryRow, isTotal && styles.summaryRowTotal]}>
    <Text
      style={[
        styles.summaryLabel,
        isTotal && styles.summaryLabelTotal,
        isDiscount && styles.summaryLabelDiscount,
      ]}
    >
      {label}
    </Text>
    <Text
      style={[
        styles.summaryValue,
        isTotal && styles.summaryValueTotal,
        isDiscount && styles.summaryValueDiscount,
      ]}
    >
      {value}
    </Text>
  </View>
);

// ============================================
// MAIN COMPONENT
// ============================================

export default function CheckoutScreen() {
  const navigation = useNavigation<CheckoutScreenNavigationProp>();
  const route = useRoute<CheckoutScreenRouteProp>();
  
  // ============================================
  // KEY FIX: Get cartId from route params
  // ============================================
  const { cartId } = route.params;
  
  const { 
    cart, 
    setCurrentCartById,  // NEW: Set current cart by ID
    refreshCart, 
    updateDeliveryAddress,
    isLoading: cartLoading,
  } = useCart();

  const [isProcessing, setIsProcessing] = useState(false);
  const [isLoadingAddress, setIsLoadingAddress] = useState(false);
  const [hasLoadedDefaultAddress, setHasLoadedDefaultAddress] = useState(false);
  const [processingStep, setProcessingStep] = useState<string>('');
  const [isInitialized, setIsInitialized] = useState(false);
  
  // Razorpay WebView state
  const [showRazorpay, setShowRazorpay] = useState(false);
  const [razorpayData, setRazorpayData] = useState<RazorpayOrderData | null>(null);

  // ============================================
  // KEY FIX: Load the specific cart on mount
  // ============================================
  useEffect(() => {
    const initializeCart = async () => {
      if (!cartId) {
        console.error('[Checkout] No cartId provided!');
        Alert.alert('Error', 'No cart selected', [
          { text: 'OK', onPress: () => navigation.goBack() }
        ]);
        return;
      }
      
      console.log('[Checkout] Initializing with cartId:', cartId);
      
      try {
        // Set this specific cart as the current cart
        await setCurrentCartById(cartId);
        setIsInitialized(true);
      } catch (error) {
        console.error('[Checkout] Failed to load cart:', error);
        Alert.alert('Error', 'Failed to load cart', [
          { text: 'OK', onPress: () => navigation.goBack() }
        ]);
      }
    };
    
    initializeCart();
  }, [cartId, setCurrentCartById]);

  // Refresh cart when returning from SelectAddress screen
  useFocusEffect(
    useCallback(() => {
      if (isInitialized) {
        console.log('[Checkout] Screen focused - refreshing cart');
        refreshCart();
      }
    }, [isInitialized, refreshCart])
  );

  // Load default address when cart is available and needs an address
  useEffect(() => {
    const loadDefaultAddress = async () => {
      if (!cart || hasLoadedDefaultAddress || !isInitialized) return;
      if (cart.order_type !== 'delivery') {
        setHasLoadedDefaultAddress(true);
        return;
      }
      if (cart.delivery_address) {
        setHasLoadedDefaultAddress(true);
        return;
      }

      setIsLoadingAddress(true);
      try {
        const defaultAddr = await addressApi.getDefaultAddress();
        if (defaultAddr) {
          console.log('[Checkout] Loading default address:', defaultAddr.formatted_address);
          await updateDeliveryAddress(
            defaultAddr.formatted_address,
            defaultAddr.delivery_instructions || undefined
          );
          await refreshCart();
        }
      } catch (error) {
        console.log('[Checkout] No default address found:', error);
      } finally {
        setIsLoadingAddress(false);
        setHasLoadedDefaultAddress(true);
      }
    };

    loadDefaultAddress();
  }, [cart, hasLoadedDefaultAddress, isInitialized, updateDeliveryAddress, refreshCart]);

  const handleSelectAddress = () => {
    if (!cart) return;
    navigation.navigate('SelectAddress', {
      cartId: cart.id,
      returnTo: 'Checkout',
    });
  };

  // ============================================
  // RAZORPAY PAYMENT FLOW
  // ============================================

  const handlePayNow = async () => {
    if (!cart) return;

    // Validate delivery address for delivery orders
    if (cart.order_type === 'delivery' && !cart.delivery_address) {
      Alert.alert(
        'Address Required',
        'Please add a delivery address before placing your order.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Add Address', onPress: handleSelectAddress },
        ]
      );
      return;
    }

    setIsProcessing(true);
    setProcessingStep('Creating payment...');

    try {
      // Step 1: Create Razorpay order
      console.log('[Checkout] Creating payment order for cart:', cart.id);
      const paymentOrder = await paymentApi.createPaymentOrder({
        cart_id: cart.id,
      });

      if (!paymentOrder.success) {
        throw new Error('Failed to create payment order');
      }

      console.log('[Checkout] Payment order created:', paymentOrder.order_id);

      // Step 2: Set Razorpay data and open WebView
      setRazorpayData({
        key: paymentOrder.key_id,
        order_id: paymentOrder.order_id,
        amount: paymentOrder.amount,
        currency: paymentOrder.currency,
        name: paymentOrder.restaurant_name,
        description: `Order from ${paymentOrder.restaurant_name}`,
        prefill: {
          name: paymentOrder.prefill.name || undefined,
          email: paymentOrder.prefill.email || undefined,
          contact: paymentOrder.prefill.contact || undefined,
        },
      });
      
      setIsProcessing(false);
      setProcessingStep('');
      setShowRazorpay(true);

    } catch (error: any) {
      console.error('[Checkout] Payment error:', error);
      Alert.alert(
        'Payment Failed',
        error.message || 'Failed to create payment order. Please try again.',
        [{ text: 'OK' }]
      );
      setIsProcessing(false);
      setProcessingStep('');
    }
  };

  const handlePaymentSuccess = async (response: {
    razorpay_payment_id: string;
    razorpay_order_id: string;
    razorpay_signature: string;
  }) => {
    setShowRazorpay(false);
    setIsProcessing(true);
    setProcessingStep('Verifying payment...');

    try {
      console.log('[Checkout] Payment successful, verifying...');
      
      const verifyResponse = await paymentApi.verifyPayment({
        razorpay_order_id: response.razorpay_order_id,
        razorpay_payment_id: response.razorpay_payment_id,
        razorpay_signature: response.razorpay_signature,
        cart_id: cart!.id,
        delivery_address: cart!.delivery_address,
        delivery_instructions: cart!.delivery_instructions,
      });

      if (!verifyResponse.success) {
        throw new Error(verifyResponse.message || 'Payment verification failed');
      }

      console.log('[Checkout] Order created:', verifyResponse.order_number);

      // Navigate to order confirmation
      navigation.reset({
        index: 0,
        routes: [
          { name: 'Home' },
          {
            name: 'OrderConfirmation',
            params: {
              orderId: verifyResponse.order_id,
              orderNumber: verifyResponse.order_number,
            },
          },
        ],
      });

    } catch (error: any) {
      console.error('[Checkout] Verification error:', error);
      Alert.alert(
        'Verification Failed',
        error.message || 'Payment verification failed. Please contact support.',
        [{ text: 'OK' }]
      );
    } finally {
      setIsProcessing(false);
      setProcessingStep('');
    }
  };

  const handlePaymentError = async (error: { code?: string; description: string }) => {
    setShowRazorpay(false);
    
    console.error('[Checkout] Payment failed:', error);
    
    // Record failed payment
    if (razorpayData) {
      try {
        await paymentApi.recordFailedPayment({
          razorpay_order_id: razorpayData.order_id,
          cart_id: cart!.id,
          error_code: error.code,
          error_description: error.description,
        });
      } catch (e) {
        console.error('[Checkout] Failed to record payment failure:', e);
      }
    }

    Alert.alert(
      'Payment Failed',
      error.description || 'Payment could not be completed. Please try again.',
      [{ text: 'OK' }]
    );
  };

  const handlePaymentClose = () => {
    setShowRazorpay(false);
    console.log('[Checkout] Payment modal closed');
  };

  // ============================================
  // LOADING STATE
  // ============================================
  
  if (!isInitialized || cartLoading || !cart) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity 
            style={styles.backButton} 
            onPress={() => navigation.goBack()}
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Checkout</Text>
          <View style={{ width: 44 }} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading cart...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const subtotal = toNumber(cart.subtotal);
  const discount = toNumber(cart.discount_amount);
  const delivery = toNumber(cart.delivery_charges);
  const tax = toNumber(cart.tax_amount);
  const total = toNumber(cart.total_amount);
  const itemsCount = cart.items_count || cart.items?.length || 0;
  const needsAddress = cart.order_type === 'delivery' && !cart.delivery_address;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton} 
          onPress={() => navigation.goBack()}
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Checkout</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Restaurant Info Banner */}
        <View style={styles.restaurantBanner}>
          <Ionicons name="storefront" size={20} color={colors.primary} />
          <Text style={styles.restaurantBannerText}>
            {cart.restaurant?.name || 'Restaurant'}
          </Text>
        </View>

        {/* Delivery/Pickup Info */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons
              name={cart.order_type === 'delivery' ? 'location' : 'storefront'}
              size={20}
              color={colors.primary}
            />
            <Text style={styles.sectionTitle}>
              {cart.order_type === 'delivery' ? 'Delivery Address' : 'Pickup From'}
            </Text>
          </View>

          {cart.order_type === 'delivery' ? (
            <TouchableOpacity 
              style={styles.addressCard} 
              onPress={handleSelectAddress}
            >
              {isLoadingAddress ? (
                <View style={styles.addressLoading}>
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text style={styles.loadingText}>Loading address...</Text>
                </View>
              ) : cart.delivery_address ? (
                <View style={styles.addressContent}>
                  <View style={styles.addressIcon}>
                    <Ionicons name="location" size={20} color={colors.primary} />
                  </View>
                  <View style={styles.addressTextContainer}>
                    <Text style={styles.addressText}>{cart.delivery_address}</Text>
                    {cart.delivery_instructions && (
                      <Text style={styles.instructionsText}>
                        📝 {cart.delivery_instructions}
                      </Text>
                    )}
                  </View>
                  <View style={styles.changeButton}>
                    <Text style={styles.changeButtonText}>Change</Text>
                    <Ionicons name="chevron-forward" size={16} color={colors.primary} />
                  </View>
                </View>
              ) : (
                <View style={styles.addAddressContent}>
                  <Ionicons name="add-circle" size={24} color={colors.primary} />
                  <Text style={styles.addAddressText}>Add Delivery Address</Text>
                  <Ionicons name="chevron-forward" size={20} color={colors.gray400} />
                </View>
              )}
            </TouchableOpacity>
          ) : (
            <View style={styles.pickupContainer}>
              <View style={styles.addressIcon}>
                <Ionicons name="storefront" size={20} color={colors.primary} />
              </View>
              <View style={styles.addressTextContainer}>
                <Text style={styles.restaurantName}>{cart.restaurant?.name}</Text>
                <Text style={styles.addressText}>
                  {cart.restaurant?.address}, {cart.restaurant?.city}
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* Order Items Summary */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="fast-food-outline" size={20} color={colors.primary} />
            <Text style={styles.sectionTitle}>Order Items ({itemsCount})</Text>
          </View>
          
          <View style={styles.itemsList}>
            {cart.items.map((item, index) => (
              <View key={item.id} style={[
                styles.itemRow,
                index < cart.items.length - 1 && styles.itemRowBorder
              ]}>
                <View style={styles.itemInfo}>
                  <Text style={styles.itemName}>{item.item_name}</Text>
                  {item.variant_name && (
                    <Text style={styles.itemVariant}>{item.variant_name}</Text>
                  )}
                </View>
                <Text style={styles.itemQuantity}>×{item.quantity}</Text>
                <Text style={styles.itemPrice}>{formatCurrency(item.total_price)}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Order Summary */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="receipt-outline" size={20} color={colors.primary} />
            <Text style={styles.sectionTitle}>Bill Summary</Text>
          </View>

          <View style={styles.summaryContainer}>
            <OrderSummaryRow label="Item Total" value={formatCurrency(subtotal)} />

            {discount > 0 && (
              <OrderSummaryRow
                label="Discount"
                value={`-${formatCurrency(discount)}`}
                isDiscount
              />
            )}

            <OrderSummaryRow
              label="Delivery Charges"
              value={delivery > 0 ? formatCurrency(delivery) : 'FREE'}
            />

            <OrderSummaryRow label="Taxes & Charges" value={formatCurrency(tax)} />

            <OrderSummaryRow label="To Pay" value={formatCurrency(total)} isTotal />
          </View>
        </View>

        {/* Payment Method */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="wallet-outline" size={20} color={colors.primary} />
            <Text style={styles.sectionTitle}>Payment Method</Text>
          </View>

          <View style={styles.paymentOption}>
            <View style={styles.paymentOptionLeft}>
              <View style={styles.paymentIconContainer}>
                <Ionicons name="shield-checkmark-outline" size={24} color={colors.primary} />
              </View>
              <View style={styles.paymentInfo}>
                <Text style={styles.paymentName}>Pay Online</Text>
                <Text style={styles.paymentDescription}>UPI, Cards, Net Banking, Wallets</Text>
              </View>
            </View>
            <Ionicons name="checkmark-circle" size={24} color={colors.primary} />
          </View>

          {/* Secure Badge */}
          <View style={styles.securePaymentBadge}>
            <Ionicons name="lock-closed" size={14} color={colors.green} />
            <Text style={styles.securePaymentText}>100% Secure Payment via Razorpay</Text>
          </View>
        </View>

        {/* Cancellation Policy */}
        <View style={styles.policyContainer}>
          <Ionicons name="information-circle-outline" size={16} color={colors.gray400} />
          <Text style={styles.policyText}>
            By placing this order, you agree to our Terms of Service and Cancellation Policy.
            Orders can be cancelled within 2 minutes of placing.
          </Text>
        </View>
      </ScrollView>

      {/* Bottom Bar */}
      <SafeAreaView style={styles.bottomBar} edges={['bottom']}>
        <View style={styles.totalContainer}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.totalAmount}>{formatCurrency(total)}</Text>
        </View>

        <TouchableOpacity
          style={[
            styles.payButton,
            (isProcessing || needsAddress) && styles.payButtonDisabled,
          ]}
          onPress={needsAddress ? handleSelectAddress : handlePayNow}
          disabled={isProcessing}
        >
          {isProcessing ? (
            <View style={styles.processingContainer}>
              <ActivityIndicator color={colors.white} size="small" />
              <Text style={styles.processingText}>{processingStep || 'Processing...'}</Text>
            </View>
          ) : (
            <View style={styles.payButtonContent}>
              {needsAddress ? (
                <Text style={styles.payButtonText}>Add Address to Continue</Text>
              ) : (
                <>
                  <Ionicons name="lock-closed" size={18} color={colors.white} style={styles.lockIcon} />
                  <Text style={styles.payButtonText}>Pay {formatCurrency(total)}</Text>
                </>
              )}
            </View>
          )}
        </TouchableOpacity>
      </SafeAreaView>

      {/* Razorpay WebView Modal */}
      {razorpayData && (
        <RazorpayPayment
          visible={showRazorpay}
          onClose={handlePaymentClose}
          onPaymentSuccess={handlePaymentSuccess}
          onPaymentError={handlePaymentError}
          options={{
            key: razorpayData.key,
            amount: razorpayData.amount,
            currency: razorpayData.currency,
            name: razorpayData.name,
            description: razorpayData.description,
            order_id: razorpayData.order_id,
            prefill: razorpayData.prefill,
            theme: {
              color: colors.primary,
            },
          }}
        />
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.md,
  },
  loadingText: {
    fontSize: 14,
    color: colors.textSecondary,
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
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: spacing.xl,
  },

  // Restaurant Banner
  restaurantBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primaryLight + '20',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  restaurantBannerText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },

  // Sections
  section: {
    backgroundColor: colors.white,
    marginTop: spacing.sm,
    padding: spacing.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },

  // Items List
  itemsList: {
    backgroundColor: colors.gray50,
    borderRadius: borderRadius.md,
    padding: spacing.md,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  itemRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.gray200,
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    fontSize: 14,
    color: colors.textPrimary,
  },
  itemVariant: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  itemQuantity: {
    fontSize: 14,
    color: colors.textSecondary,
    marginHorizontal: spacing.md,
  },
  itemPrice: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.textPrimary,
    minWidth: 70,
    textAlign: 'right',
  },

  // Address Card
  addressCard: {
    backgroundColor: colors.gray50,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: 60,
  },
  addressLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  addressContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  addressIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primaryLight + '30',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  addressTextContainer: {
    flex: 1,
    marginRight: spacing.sm,
  },
  addressText: {
    fontSize: 14,
    color: colors.textPrimary,
    lineHeight: 20,
  },
  instructionsText: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    fontStyle: 'italic',
  },
  changeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: spacing.xs,
  },
  changeButtonText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.primary,
  },
  addAddressContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  addAddressText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
    color: colors.primary,
  },
  pickupContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  restaurantName: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 4,
  },

  // Order Summary
  summaryContainer: {
    marginLeft: spacing.xl + spacing.sm,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  summaryRowTotal: {
    borderTopWidth: 1,
    borderTopColor: colors.gray200,
    marginTop: spacing.sm,
    paddingTop: spacing.md,
  },
  summaryLabel: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  summaryLabelTotal: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  summaryLabelDiscount: {
    color: colors.green,
  },
  summaryValue: {
    fontSize: 14,
    color: colors.textPrimary,
  },
  summaryValueTotal: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  summaryValueDiscount: {
    color: colors.green,
    fontWeight: '500',
  },

  // Payment Options
  paymentOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderWidth: 2,
    borderColor: colors.primary,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.primaryLight + '10',
  },
  paymentOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
  },
  paymentIconContainer: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primaryLight + '30',
    justifyContent: 'center',
    alignItems: 'center',
  },
  paymentInfo: {
    flex: 1,
  },
  paymentName: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  paymentDescription: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },

  // Secure Payment Badge
  securePaymentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.green + '10',
    borderRadius: borderRadius.md,
  },
  securePaymentText: {
    fontSize: 13,
    color: colors.green,
    fontWeight: '500',
  },

  // Policy
  policyContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.lg,
  },
  policyText: {
    flex: 1,
    fontSize: 12,
    color: colors.gray400,
    lineHeight: 18,
  },

  // Bottom Bar
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.lg,
  },
  totalContainer: {
    flex: 1,
  },
  totalLabel: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  totalAmount: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  payButton: {
    flex: 2,
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
  },
  payButtonDisabled: {
    opacity: 0.7,
  },
  payButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockIcon: {
    marginRight: spacing.xs,
  },
  payButtonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '600',
  },
  processingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  processingText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '500',
  },
});