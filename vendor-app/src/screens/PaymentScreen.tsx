/**
 * Payment Screen
 * Full-screen payment interface similar to Lavu POS
 * Left: Order summary
 * Right: Numeric keypad, payment methods, and actions
 * 
 * RESPONSIVE DESIGN:
 * - Mobile: Stacked layout with collapsible order summary
 * - Tablet: Side-by-side with adjusted proportions
 * - Desktop: Full side-by-side layout
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  useWindowDimensions,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../styles/theme';
import { orderAPI, tableAPI } from '../services/api';
import { Order } from '../types';

interface PaymentScreenProps {
  route: {
    params: {
      orders: Order[];
      tableId?: string;
      activeSessionId?: string;
      restaurantId: string;
      onPaymentComplete?: () => void;
    };
  };
  navigation: any;
}

export default function PaymentScreen({ route, navigation }: PaymentScreenProps) {
  const { orders, tableId, activeSessionId, restaurantId, onPaymentComplete } = route.params;
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  
  // Responsive breakpoints
  const isMobile = screenWidth < 768;
  const isTablet = screenWidth >= 768 && screenWidth < 1024;
  const isLandscape = screenWidth > screenHeight;
  
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'upi' | 'other'>('cash');
  const [amountReceived, setAmountReceived] = useState<string>('0');
  const [loading, setLoading] = useState(false);
  const [discount, setDiscount] = useState(0);
  const [gratuity, setGratuity] = useState(0);
  const [showOrderSummary, setShowOrderSummary] = useState(!isMobile);

  // Memoized styles
  const styles = useMemo(
    () => createStyles(screenWidth, screenHeight, isMobile, isTablet, isLandscape, insets),
    [screenWidth, screenHeight, isMobile, isTablet, isLandscape, insets]
  );

  // Calculate totals
  const calculateSubtotal = useCallback(() => {
    return orders.reduce((sum, order) => sum + (order.subtotal || 0), 0);
  }, [orders]);

  const calculateTax = useCallback(() => {
    return orders.reduce((sum, order) => sum + (order.tax_amount || 0), 0);
  }, [orders]);

  const calculateTotal = useCallback(() => {
    const subtotal = calculateSubtotal();
    const tax = calculateTax();
    return subtotal + tax - discount + gratuity;
  }, [calculateSubtotal, calculateTax, discount, gratuity]);

  const calculateChange = useCallback(() => {
    if (paymentMethod !== 'cash') return 0;
    const received = parseFloat(amountReceived) || 0;
    const total = calculateTotal();
    return Math.max(0, received - total);
  }, [paymentMethod, amountReceived, calculateTotal]);

  const totalAmount = calculateTotal();
  const change = calculateChange();

  // Set initial amount based on payment method
  useEffect(() => {
    if (paymentMethod !== 'cash') {
      setAmountReceived(totalAmount.toFixed(2));
    }
  }, [paymentMethod, totalAmount]);

  // Update showOrderSummary when screen size changes
  useEffect(() => {
    if (!isMobile) {
      setShowOrderSummary(true);
    }
  }, [isMobile]);

  const handleNumberPress = useCallback((num: string) => {
    setAmountReceived(prev => {
      if (prev === '0' && num !== '.') {
        return num;
      }
      // Prevent multiple decimals
      if (num === '.' && prev.includes('.')) {
        return prev;
      }
      // Limit decimal places to 2
      if (prev.includes('.')) {
        const parts = prev.split('.');
        if (parts[1].length >= 2) {
          return prev;
        }
      }
      return prev + num;
    });
  }, []);

  const handleBackspace = useCallback(() => {
    setAmountReceived(prev => {
      if (prev.length > 1) {
        return prev.slice(0, -1);
      }
      return '0';
    });
  }, []);

  const handleQuickCash = useCallback((amount: number) => {
    setAmountReceived(prev => {
      const current = parseFloat(prev) || 0;
      return (current + amount).toFixed(2);
    });
  }, []);

  const handleDecimal = useCallback(() => {
    setAmountReceived(prev => {
      if (!prev.includes('.')) {
        return prev + '.';
      }
      return prev;
    });
  }, []);

  const handleClear = useCallback(() => {
    setAmountReceived('0');
  }, []);

  const handleExactAmount = useCallback(() => {
    setAmountReceived(totalAmount.toFixed(2));
  }, [totalAmount]);

  const processPayment = async () => {
    try {
      if (paymentMethod === 'cash') {
        const received = parseFloat(amountReceived) || 0;
        if (received < totalAmount) {
          Alert.alert(
            'Insufficient Amount',
            `Amount received (₹${received.toFixed(2)}) is less than total (₹${totalAmount.toFixed(2)})`
          );
          return;
        }
      }

      setLoading(true);

      // Process payment for all orders
      for (const order of orders) {
        try {
          await orderAPI.updateOrderStatus(order.id, 'completed');
        } catch (error) {
          console.error(`Error processing payment for order ${order.id}:`, error);
        }
      }

      // Complete the session if it exists
      if (activeSessionId) {
        try {
          await tableAPI.completeSession(activeSessionId, {
            total_amount: totalAmount,
            payment_status: 'paid',
          });
        } catch (error) {
          console.error('Error completing session:', error);
        }
      }

      // Show success message
      Alert.alert(
        'Payment Successful',
        `Payment of ₹${totalAmount.toFixed(2)} processed successfully${
          paymentMethod === 'cash' && change > 0 ? `\nChange: ₹${change.toFixed(2)}` : ''
        }`,
        [
          {
            text: 'OK',
            onPress: () => {
              if (onPaymentComplete) {
                onPaymentComplete();
              }
              navigation.goBack();
            },
          },
        ]
      );
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to process payment');
    } finally {
      setLoading(false);
    }
  };

  const handleDiscount = () => {
    // Use a simple prompt for discount
    if (Platform.OS === 'ios') {
      Alert.prompt(
        'Discount',
        'Enter discount amount',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Apply',
            onPress: (value: string | undefined) => {
              const discountAmount = parseFloat(value || '0');
              if (!isNaN(discountAmount) && discountAmount >= 0) {
                setDiscount(discountAmount);
              }
            },
          },
        ],
        'plain-text',
        discount > 0 ? discount.toString() : ''
      );
    } else {
      // For Android, show a simple alert (you could use a modal instead)
      Alert.alert('Discount', 'Enter discount in the input field and tap Apply');
    }
  };

  const handleGratuity = () => {
    if (Platform.OS === 'ios') {
      Alert.prompt(
        'Gratuity',
        'Enter gratuity/tip amount',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Apply',
            onPress: (value: string | undefined) => {
              const gratuityAmount = parseFloat(value || '0');
              if (!isNaN(gratuityAmount) && gratuityAmount >= 0) {
                setGratuity(gratuityAmount);
              }
            },
          },
        ],
        'plain-text',
        gratuity > 0 ? gratuity.toString() : ''
      );
    } else {
      Alert.alert('Gratuity', 'Enter gratuity in the input field and tap Apply');
    }
  };

  const handleVoid = () => {
    Alert.alert(
      'Void Transaction',
      'Are you sure you want to void this transaction?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Void',
          style: 'destructive',
          onPress: () => navigation.goBack(),
        },
      ]
    );
  };

  // Render Order Summary Panel
  const renderOrderSummary = () => (
    <View style={styles.leftPanel}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.headerBackButton}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="arrow-back" size={24} color={colors.white} />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>Payment</Text>
          <Text style={styles.headerSubtitle}>
            {orders.length} order{orders.length > 1 ? 's' : ''}
          </Text>
        </View>
        <View style={styles.headerIcons}>
          <TouchableOpacity style={styles.headerIcon}>
            <Ionicons name="print-outline" size={22} color={colors.white} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Order Info */}
      <View style={styles.orderInfo}>
        <View style={styles.orderInfoRow}>
          <Text style={styles.orderNumber}>
            {orders[0]?.table_number
              ? `Table ${orders[0].table_number}`
              : `Order ${orders[0]?.order_number || 'N/A'}`}
          </Text>
          <View style={styles.orderTypeBadge}>
            <Text style={styles.orderTypeText}>
              {orders[0]?.order_type?.replace('_', ' ').toUpperCase() || 'DINE IN'}
            </Text>
          </View>
        </View>
      </View>

      {/* Order Items */}
      <ScrollView
        style={styles.orderItems}
        contentContainerStyle={styles.orderItemsContent}
        showsVerticalScrollIndicator={false}
      >
        {orders.map((order) =>
          order.items?.map((item, idx) => (
            <View key={`${order.id}-${idx}`} style={styles.orderItem}>
              <View style={styles.orderItemLeft}>
                <Text style={styles.orderItemName}>{item.item_name}</Text>
                {item.variant && (
                  <Text style={styles.orderItemModifier}>{item.variant}</Text>
                )}
                {item.customizations?.map((mod, modIdx) => (
                  <Text key={modIdx} style={styles.orderItemModifier}>
                    {mod}
                  </Text>
                ))}
              </View>
              <View style={styles.orderItemRight}>
                <Text style={styles.orderItemQty}>
                  {item.quantity} × ₹{item.unit_price.toFixed(2)}
                </Text>
                <Text style={styles.orderItemPrice}>
                  ₹{item.total_price.toFixed(2)}
                </Text>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Summary */}
      <View style={styles.summary}>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Subtotal</Text>
          <Text style={styles.summaryValue}>₹{calculateSubtotal().toFixed(2)}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Tax</Text>
          <Text style={styles.summaryValue}>₹{calculateTax().toFixed(2)}</Text>
        </View>
        {discount > 0 && (
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Discount</Text>
            <Text style={[styles.summaryValue, styles.discountText]}>
              -₹{discount.toFixed(2)}
            </Text>
          </View>
        )}
        {gratuity > 0 && (
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Gratuity</Text>
            <Text style={styles.summaryValue}>₹{gratuity.toFixed(2)}</Text>
          </View>
        )}
        <View style={[styles.summaryRow, styles.totalRow]}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.totalValue}>₹{totalAmount.toFixed(2)}</Text>
        </View>
      </View>

      {/* Amount Due Section */}
      <View style={styles.amountDue}>
        <View style={styles.amountDueRow}>
          <Text style={styles.amountDueLabel}>
            {paymentMethod === 'cash' ? 'Cash' : paymentMethod === 'card' ? 'Card' : 'Amount'} Due
          </Text>
          <Text style={styles.amountDueValue}>₹{totalAmount.toFixed(2)}</Text>
        </View>
        {paymentMethod === 'cash' && parseFloat(amountReceived) > 0 && (
          <View style={styles.amountDueRow}>
            <Text style={styles.amountDueLabel}>Received</Text>
            <Text style={styles.amountDueValue}>
              ₹{parseFloat(amountReceived).toFixed(2)}
            </Text>
          </View>
        )}
        {paymentMethod === 'cash' && change > 0 && (
          <View style={[styles.amountDueRow, styles.changeRow]}>
            <Text style={styles.changeLabel}>Change</Text>
            <Text style={styles.changeValue}>₹{change.toFixed(2)}</Text>
          </View>
        )}
      </View>
    </View>
  );

  // Render Payment Keypad Panel
  const renderKeypad = () => (
    <View style={styles.rightPanel}>
      <ScrollView
        style={styles.rightPanelScroll}
        contentContainerStyle={styles.rightPanelContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Mobile: Toggle Order Summary */}
        {isMobile && (
          <TouchableOpacity
            style={styles.toggleSummaryButton}
            onPress={() => setShowOrderSummary(!showOrderSummary)}
          >
            <View style={styles.toggleSummaryContent}>
              <Text style={styles.toggleSummaryText}>
                Total: ₹{totalAmount.toFixed(2)}
              </Text>
              <Ionicons
                name={showOrderSummary ? 'chevron-up' : 'chevron-down'}
                size={20}
                color={colors.white}
              />
            </View>
          </TouchableOpacity>
        )}

        {/* Amount Input */}
        <View style={styles.amountInputContainer}>
          <Text style={styles.amountInputLabel}>
            {paymentMethod === 'cash' ? 'Amount Received' : 'Amount to Pay'}
          </Text>
          <View style={styles.amountInput}>
            <Text style={styles.currencySymbol}>₹</Text>
            <Text style={styles.amountInputText}>
              {parseFloat(amountReceived).toFixed(2)}
            </Text>
          </View>
        </View>

        {/* Payment Method Buttons */}
        <View style={styles.paymentMethods}>
          {(['cash', 'card', 'upi', 'other'] as const).map((method) => (
            <TouchableOpacity
              key={method}
              style={[
                styles.paymentMethodButton,
                paymentMethod === method && styles.paymentMethodButtonActive,
              ]}
              onPress={() => {
                setPaymentMethod(method);
                if (method !== 'cash') {
                  setAmountReceived(totalAmount.toFixed(2));
                } else {
                  setAmountReceived('0');
                }
              }}
            >
              <Ionicons
                name={
                  method === 'cash'
                    ? 'cash'
                    : method === 'card'
                    ? 'card'
                    : method === 'upi'
                    ? 'phone-portrait'
                    : 'ellipsis-horizontal'
                }
                size={20}
                color={paymentMethod === method ? '#4CAF50' : colors.white}
              />
              <Text
                style={[
                  styles.paymentMethodButtonText,
                  paymentMethod === method && styles.paymentMethodButtonTextActive,
                ]}
              >
                {method.charAt(0).toUpperCase() + method.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Numeric Keypad */}
        <View style={styles.keypad}>
          {[
            ['7', '8', '9'],
            ['4', '5', '6'],
            ['1', '2', '3'],
            ['backspace', '0', '.'],
          ].map((row, rowIndex) => (
            <View key={rowIndex} style={styles.keypadRow}>
              {row.map((key) => (
                <TouchableOpacity
                  key={key}
                  style={[
                    styles.keypadButton,
                    key === 'backspace' && styles.keypadButtonSpecial,
                  ]}
                  onPress={() => {
                    if (key === 'backspace') {
                      handleBackspace();
                    } else if (key === '.') {
                      handleDecimal();
                    } else {
                      handleNumberPress(key);
                    }
                  }}
                >
                  {key === 'backspace' ? (
                    <Ionicons name="backspace-outline" size={24} color={colors.white} />
                  ) : (
                    <Text style={styles.keypadButtonText}>{key}</Text>
                  )}
                </TouchableOpacity>
              ))}
            </View>
          ))}
        </View>

        {/* Quick Cash Buttons - Only show for cash payment */}
        {paymentMethod === 'cash' && (
          <View style={styles.quickCashContainer}>
            <TouchableOpacity
              style={styles.exactAmountButton}
              onPress={handleExactAmount}
            >
              <Text style={styles.exactAmountButtonText}>Exact</Text>
            </TouchableOpacity>
            {[10, 20, 50, 100, 500].map((amount) => (
              <TouchableOpacity
                key={amount}
                style={styles.quickCashButton}
                onPress={() => handleQuickCash(amount)}
              >
                <Text style={styles.quickCashButtonText}>+₹{amount}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Clear Button */}
        <TouchableOpacity style={styles.clearButton} onPress={handleClear}>
          <Ionicons name="refresh" size={18} color={colors.white} />
          <Text style={styles.clearButtonText}>Clear</Text>
        </TouchableOpacity>

        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          <TouchableOpacity style={styles.actionButton} onPress={handleDiscount}>
            <Ionicons name="pricetag" size={18} color={colors.white} />
            <Text style={styles.actionButtonText}>Discount</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton} onPress={handleGratuity}>
            <Ionicons name="heart" size={18} color={colors.white} />
            <Text style={styles.actionButtonText}>Gratuity</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton} onPress={() => Alert.alert('Print', 'Printing receipt...')}>
            <Ionicons name="print" size={18} color={colors.white} />
            <Text style={styles.actionButtonText}>Print</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionButton, styles.voidButton]} onPress={handleVoid}>
            <Ionicons name="close-circle" size={18} color="#F44336" />
            <Text style={[styles.actionButtonText, styles.voidButtonText]}>Void</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Checkout Button */}
      <TouchableOpacity
        style={[styles.checkoutButton, loading && styles.checkoutButtonDisabled]}
        onPress={processPayment}
        disabled={loading}
      >
        <View style={styles.checkoutButtonContent}>
          <Ionicons
            name={paymentMethod === 'cash' ? 'cash' : paymentMethod === 'card' ? 'card' : 'checkmark-circle'}
            size={24}
            color={colors.white}
          />
          <Text style={styles.checkoutButtonText}>
            {loading ? 'Processing...' : 'Complete Payment'}
          </Text>
        </View>
        <Text style={styles.checkoutButtonAmount}>₹{totalAmount.toFixed(2)}</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.content}>
          {/* Mobile: Collapsible Order Summary */}
          {isMobile ? (
            <>
              {showOrderSummary && (
                <View style={styles.mobileOrderSummary}>{renderOrderSummary()}</View>
              )}
              {renderKeypad()}
            </>
          ) : (
            <>
              {renderOrderSummary()}
              {renderKeypad()}
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// Create responsive styles
const createStyles = (
  screenWidth: number,
  screenHeight: number,
  isMobile: boolean,
  isTablet: boolean,
  isLandscape: boolean,
  insets: { top: number; bottom: number; left: number; right: number }
) => {
  const leftPanelWidth = isMobile ? '100%' : isTablet ? '40%' : '35%';
  const keypadButtonSize = isMobile ? 56 : isTablet ? 64 : 72;

  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: '#1a1a1a',
    },
    keyboardAvoid: {
      flex: 1,
    },
    content: {
      flex: 1,
      flexDirection: isMobile ? 'column' : 'row',
    },

    // Mobile Order Summary (collapsible)
    mobileOrderSummary: {
      maxHeight: screenHeight * 0.4,
      borderBottomWidth: 1,
      borderBottomColor: '#333',
    },

    // Left Panel - Order Summary
    leftPanel: {
      width: leftPanelWidth as any,
      backgroundColor: '#f8f9fa',
      ...(isMobile ? { flex: 1 } : { minWidth: 300, maxWidth: 450 }),
    },

    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      backgroundColor: '#4CAF50',
    },
    headerBackButton: {
      padding: spacing.xs,
    },
    headerTitleContainer: {
      flex: 1,
      marginLeft: spacing.sm,
    },
    headerTitle: {
      fontSize: isMobile ? 18 : 20,
      fontWeight: '700',
      color: colors.white,
    },
    headerSubtitle: {
      fontSize: 12,
      color: 'rgba(255,255,255,0.8)',
      marginTop: 2,
    },
    headerIcons: {
      flexDirection: 'row',
      gap: spacing.xs,
    },
    headerIcon: {
      padding: spacing.sm,
    },

    orderInfo: {
      padding: spacing.md,
      backgroundColor: '#43a047',
    },
    orderInfoRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    orderNumber: {
      fontSize: isMobile ? 16 : 18,
      fontWeight: '700',
      color: colors.white,
    },
    orderTypeBadge: {
      backgroundColor: 'rgba(255,255,255,0.2)',
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
      borderRadius: borderRadius.sm,
    },
    orderTypeText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.white,
    },

    orderItems: {
      flex: 1,
    },
    orderItemsContent: {
      padding: spacing.md,
    },
    orderItem: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingVertical: spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: '#e0e0e0',
    },
    orderItemLeft: {
      flex: 1,
      paddingRight: spacing.sm,
    },
    orderItemName: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.black,
    },
    orderItemModifier: {
      fontSize: 12,
      color: colors.blackLight,
      marginTop: 2,
    },
    orderItemRight: {
      alignItems: 'flex-end',
    },
    orderItemQty: {
      fontSize: 12,
      color: colors.blackLight,
    },
    orderItemPrice: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.black,
      marginTop: 2,
    },

    summary: {
      padding: spacing.md,
      backgroundColor: '#fff',
      borderTopWidth: 1,
      borderTopColor: '#e0e0e0',
    },
    summaryRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: spacing.xs,
    },
    summaryLabel: {
      fontSize: 14,
      color: colors.blackLight,
    },
    summaryValue: {
      fontSize: 14,
      fontWeight: '500',
      color: colors.black,
    },
    discountText: {
      color: '#F44336',
    },
    totalRow: {
      marginTop: spacing.sm,
      paddingTop: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: '#e0e0e0',
    },
    totalLabel: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.black,
    },
    totalValue: {
      fontSize: 18,
      fontWeight: '700',
      color: colors.black,
    },

    amountDue: {
      padding: spacing.md,
      backgroundColor: '#e8f5e9',
    },
    amountDueRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: spacing.xs,
    },
    amountDueLabel: {
      fontSize: 14,
      color: '#2e7d32',
    },
    amountDueValue: {
      fontSize: 14,
      fontWeight: '600',
      color: '#2e7d32',
    },
    changeRow: {
      marginTop: spacing.sm,
      paddingTop: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: '#c8e6c9',
    },
    changeLabel: {
      fontSize: 16,
      fontWeight: '700',
      color: '#1b5e20',
    },
    changeValue: {
      fontSize: 18,
      fontWeight: '700',
      color: '#1b5e20',
    },

    // Right Panel - Keypad
    rightPanel: {
      flex: 1,
      backgroundColor: '#2a2a2a',
    },
    rightPanelScroll: {
      flex: 1,
    },
    rightPanelContent: {
      padding: spacing.md,
      paddingBottom: spacing.xl,
    },

    // Mobile: Toggle Summary Button
    toggleSummaryButton: {
      backgroundColor: '#333',
      borderRadius: borderRadius.md,
      padding: spacing.md,
      marginBottom: spacing.md,
    },
    toggleSummaryContent: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    toggleSummaryText: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.white,
    },

    // Amount Input
    amountInputContainer: {
      marginBottom: spacing.md,
    },
    amountInputLabel: {
      fontSize: 14,
      color: colors.blackLight,
      marginBottom: spacing.xs,
    },
    amountInput: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#1a1a1a',
      borderRadius: borderRadius.md,
      padding: spacing.md,
      borderWidth: 2,
      borderColor: '#4CAF50',
    },
    currencySymbol: {
      fontSize: isMobile ? 24 : 32,
      fontWeight: '600',
      color: '#4CAF50',
      marginRight: spacing.xs,
    },
    amountInputText: {
      fontSize: isMobile ? 28 : 36,
      fontWeight: '700',
      color: colors.white,
    },

    // Payment Methods
    paymentMethods: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginBottom: spacing.md,
    },
    paymentMethodButton: {
      flex: 1,
      minWidth: isMobile ? '22%' : 80,
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#1a1a1a',
      borderRadius: borderRadius.md,
      padding: spacing.sm,
      borderWidth: 2,
      borderColor: 'transparent',
      gap: 4,
    },
    paymentMethodButtonActive: {
      borderColor: '#4CAF50',
      backgroundColor: 'rgba(76, 175, 80, 0.1)',
    },
    paymentMethodButtonText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.white,
    },
    paymentMethodButtonTextActive: {
      color: '#4CAF50',
    },

    // Keypad
    keypad: {
      marginBottom: spacing.md,
    },
    keypadRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: spacing.sm,
      gap: spacing.sm,
    },
    keypadButton: {
      flex: 1,
      height: keypadButtonSize,
      backgroundColor: '#1a1a1a',
      borderRadius: borderRadius.md,
      justifyContent: 'center',
      alignItems: 'center',
    },
    keypadButtonSpecial: {
      backgroundColor: '#333',
    },
    keypadButtonText: {
      fontSize: isMobile ? 22 : 26,
      fontWeight: '700',
      color: colors.white,
    },

    // Quick Cash
    quickCashContainer: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginBottom: spacing.md,
    },
    exactAmountButton: {
      backgroundColor: '#4CAF50',
      borderRadius: borderRadius.md,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      minWidth: isMobile ? 60 : 70,
      alignItems: 'center',
    },
    exactAmountButtonText: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.white,
    },
    quickCashButton: {
      backgroundColor: '#1a1a1a',
      borderRadius: borderRadius.md,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      minWidth: isMobile ? 55 : 65,
      alignItems: 'center',
    },
    quickCashButtonText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.white,
    },

    // Clear Button
    clearButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#333',
      borderRadius: borderRadius.md,
      padding: spacing.md,
      marginBottom: spacing.md,
      gap: spacing.xs,
    },
    clearButtonText: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.white,
    },

    // Action Buttons
    actionButtons: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    actionButton: {
      flex: 1,
      minWidth: isMobile ? '45%' : '22%',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#1a1a1a',
      borderRadius: borderRadius.md,
      padding: spacing.md,
      gap: spacing.xs,
    },
    actionButtonText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.white,
    },
    voidButton: {
      backgroundColor: 'rgba(244, 67, 54, 0.1)',
      borderWidth: 1,
      borderColor: '#F44336',
    },
    voidButtonText: {
      color: '#F44336',
    },

    // Checkout Button
    checkoutButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: spacing.md,
      paddingBottom: spacing.md + insets.bottom,
      backgroundColor: '#4CAF50',
    },
    checkoutButtonDisabled: {
      opacity: 0.6,
    },
    checkoutButtonContent: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    checkoutButtonText: {
      fontSize: isMobile ? 16 : 18,
      fontWeight: '700',
      color: colors.white,
    },
    checkoutButtonAmount: {
      fontSize: isMobile ? 20 : 24,
      fontWeight: '700',
      color: colors.white,
    },
  });
};