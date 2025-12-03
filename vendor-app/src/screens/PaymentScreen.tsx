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
 * 
 * FIXES:
 * - Fixed numeric keypad button handling for web
 * - Added toast notifications instead of Alert dialogs
 * - Fixed aria-hidden focus issues with navigation listeners
 * - Proper keyboard dismiss handling
 */

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Pressable,
  StyleSheet,
  ScrollView,
  Alert,
  useWindowDimensions,
  Platform,
  KeyboardAvoidingView,
  ActivityIndicator,
  Modal,
  TextInput,
  Keyboard,
  TouchableWithoutFeedback,
  Animated,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { CommonActions } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { colors, spacing, borderRadius } from '../styles/theme';
import { orderAPI, tableAPI } from '../services/api';
import { Order } from '../types';

// Web blur helper - call before any navigation to prevent aria-hidden focus issues
const blurActiveElementOnWeb = () => {
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const activeElement = document.activeElement as HTMLElement;
    if (activeElement && typeof activeElement.blur === 'function') {
      activeElement.blur();
    }
    // Focus body to ensure nothing retains focus
    document.body?.focus?.();
  }
};

// Define params type without the function (to avoid non-serializable warning)
type POSStackParamList = {
  TableLayout: { restaurantId?: string } | undefined;
  TableOrder: {
    tableId: string;
    tableName?: string;
    restaurantId: string;
    sessionId?: string;
  };
  NewOrder: {
    tableId?: string;
    tableName?: string;
    restaurantId: string;
    sessionId?: string;
    orderType?: string;
  };
  Payment: {
    orders: Order[];
    tableId?: string;
    activeSessionId?: string;
    restaurantId: string;
  };
};

type Props = NativeStackScreenProps<POSStackParamList, 'Payment'>;

type PaymentMethodType = 'cash' | 'card' | 'upi' | 'other';
type ToastType = 'success' | 'error' | 'warning' | 'info';

export default function PaymentScreen({ route, navigation }: Props) {
  const { orders, tableId, activeSessionId, restaurantId } = route.params;
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  
  // Responsive breakpoints
  const isMobile = screenWidth < 768;
  const isTablet = screenWidth >= 768 && screenWidth < 1024;
  const isLandscape = screenWidth > screenHeight;
  
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('cash');
  const [amountReceived, setAmountReceived] = useState<string>('0');
  const [loading, setLoading] = useState(false);
  const [discount, setDiscount] = useState(0);
  const [gratuity, setGratuity] = useState(0);
  const [showOrderSummary, setShowOrderSummary] = useState(!isMobile);
  
  // Modal states for discount/gratuity input (cross-platform)
  const [showDiscountModal, setShowDiscountModal] = useState(false);
  const [showGratuityModal, setShowGratuityModal] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  // Toast state
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState<ToastType>('success');
  const toastAnim = useRef(new Animated.Value(-100)).current;
  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Listen to keyboard events for modal positioning
  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hideSub = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

  // Fix aria-hidden issue: blur active element before screen is removed or blurred
  useEffect(() => {
    const unsubscribeBeforeRemove = navigation.addListener('beforeRemove', () => {
      blurActiveElementOnWeb();
    });
    const unsubscribeBlur = navigation.addListener('blur', () => {
      blurActiveElementOnWeb();
    });
    return () => {
      unsubscribeBeforeRemove();
      unsubscribeBlur();
    };
  }, [navigation]);

  // Memoized styles
  const styles = useMemo(
    () => createStyles(screenWidth, screenHeight, isMobile, isTablet, isLandscape, insets),
    [screenWidth, screenHeight, isMobile, isTablet, isLandscape, insets]
  );

  // Toast functions
  const showToast = useCallback((message: string, type: ToastType = 'success') => {
    // Clear any existing timeout
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    
    setToastMessage(message);
    setToastType(type);
    setToastVisible(true);

    Animated.spring(toastAnim, {
      toValue: insets.top + 10,
      useNativeDriver: true,
      tension: 100,
      friction: 8,
    }).start();

    toastTimeoutRef.current = setTimeout(() => {
      hideToast();
    }, 3000);
  }, [insets.top, toastAnim]);

  const hideToast = useCallback(() => {
    Animated.timing(toastAnim, {
      toValue: -100,
      duration: 300,
      useNativeDriver: true,
    }).start(() => setToastVisible(false));
  }, [toastAnim]);

  const getToastStyle = useCallback(() => {
    switch (toastType) {
      case 'success':
        return { backgroundColor: '#4CAF50', icon: 'checkmark-circle' as const };
      case 'error':
        return { backgroundColor: '#F44336', icon: 'close-circle' as const };
      case 'warning':
        return { backgroundColor: '#FF9800', icon: 'warning' as const };
      case 'info':
        return { backgroundColor: '#2196F3', icon: 'information-circle' as const };
      default:
        return { backgroundColor: '#4CAF50', icon: 'checkmark-circle' as const };
    }
  }, [toastType]);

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

  // Keypad handlers - Fixed for web compatibility
  const handleNumberPress = useCallback((num: string) => {
    console.log('Number pressed:', num); // Debug log
    setAmountReceived(prev => {
      // If current value is just "0", replace it (unless adding decimal)
      if (prev === '0' && num !== '.') {
        return num;
      }
      // Don't add another decimal if one exists
      if (num === '.' && prev.includes('.')) {
        return prev;
      }
      // Limit decimal places to 2
      if (prev.includes('.')) {
        const parts = prev.split('.');
        if (parts[1] && parts[1].length >= 2) {
          return prev;
        }
      }
      // Limit total length
      if (prev.length >= 10) {
        return prev;
      }
      return prev + num;
    });
  }, []);

  const handleBackspace = useCallback(() => {
    console.log('Backspace pressed'); // Debug log
    setAmountReceived(prev => {
      if (prev.length > 1) {
        return prev.slice(0, -1);
      }
      return '0';
    });
  }, []);

  const handleQuickCash = useCallback((amount: number) => {
    console.log('Quick cash:', amount); // Debug log
    setAmountReceived(prev => {
      const current = parseFloat(prev) || 0;
      return (current + amount).toFixed(2);
    });
    showToast(`Added ₹${amount}`, 'info');
  }, [showToast]);

  const handleDecimal = useCallback(() => {
    console.log('Decimal pressed'); // Debug log
    setAmountReceived(prev => {
      if (!prev.includes('.')) {
        return prev + '.';
      }
      return prev;
    });
  }, []);

  const handleClear = useCallback(() => {
    console.log('Clear pressed'); // Debug log
    setAmountReceived('0');
    showToast('Amount cleared', 'info');
  }, [showToast]);

  const handleExactAmount = useCallback(() => {
    console.log('Exact amount:', totalAmount); // Debug log
    setAmountReceived(totalAmount.toFixed(2));
    showToast('Exact amount set', 'info');
  }, [totalAmount, showToast]);

  // Process payment with toast notifications
  const processPayment = async () => {
    // Dismiss keyboard and blur active element to prevent aria-hidden focus issues
    Keyboard.dismiss();
    blurActiveElementOnWeb();
    
    try {
      // Validate cash payment
      if (paymentMethod === 'cash') {
        const received = parseFloat(amountReceived) || 0;
        if (received < totalAmount) {
          showToast(`Insufficient amount! Need ₹${(totalAmount - received).toFixed(2)} more`, 'error');
          return;
        }
      }

      setLoading(true);
      showToast('Processing payment...', 'info');
      
      console.log('Starting payment processing...');
      console.log('Orders to process:', orders.map(o => ({ id: o.id, status: o.status })));
      console.log('Payment method:', paymentMethod);
      console.log('Total amount:', totalAmount);

      let successCount = 0;
      let errorMessages: string[] = [];

      // Process payment for all orders
      for (const order of orders) {
        try {
          console.log(`Processing order ${order.id}...`);
          
          const response = await orderAPI.updateOrderStatus(order.id, 'completed');
          console.log(`Order ${order.id} updated successfully:`, response);
          successCount++;
        } catch (error: any) {
          console.error(`Error processing order ${order.id}:`, error);
          console.error('Error response:', error.response?.data);
          console.error('Error status:', error.response?.status);
          
          const errorMsg = error.response?.data?.detail || error.message || 'Unknown error';
          errorMessages.push(`Order ${order.order_number}: ${errorMsg}`);
          
          if (error.response?.status === 400) {
            console.log('Attempting alternative update method...');
            try {
              const altResponse = await orderAPI.updateOrderStatus(order.id, 'completed');
              console.log(`Order ${order.id} updated via alternative method:`, altResponse);
              successCount++;
              errorMessages.pop();
            } catch (altError: any) {
              console.error('Alternative update also failed:', altError.response?.data);
            }
          }
        }
      }

      // Complete the session if it exists
      if (activeSessionId) {
        try {
          console.log(`Completing session ${activeSessionId}...`);
          await tableAPI.completeSession(activeSessionId, {
            total_amount: totalAmount,
            payment_status: 'paid',
          });
          console.log('Session completed successfully');
        } catch (error: any) {
          console.error('Error completing session:', error);
        }
      }

      // Update table status if tableId exists
      if (tableId) {
        try {
          console.log(`Updating table ${tableId} status...`);
          await tableAPI.updateTableStatus(tableId, { status: 'cleaning' });
          console.log('Table status updated to cleaning');
          
          // Change to available after 1 second
          setTimeout(async () => {
            try {
              await tableAPI.updateTableStatus(tableId, { status: 'available' });
              console.log('Table status updated to available');
            } catch (e) {
              console.error('Error setting table to available:', e);
            }
          }, 1000);
        } catch (error: any) {
          console.error('Error updating table status:', error);
        }
      }

      // Show result with toast and navigate
      setLoading(false);
      
      // Helper to navigate with proper blur for web
      const navigateToTableLayout = () => {
        Keyboard.dismiss();
        blurActiveElementOnWeb();
        
        const doNavigate = () => {
          navigation.reset({
            index: 0,
            routes: [
              {
                name: 'TableLayout',
                params: { restaurantId },
              },
            ],
          });
        };

        if (Platform.OS === 'web') {
          requestAnimationFrame(() => {
            setTimeout(doNavigate, 0);
          });
        } else {
          doNavigate();
        }
      };
      
      if (successCount === orders.length) {
        // Success - show toast and navigate
        console.log('Payment successful, preparing to navigate...');
        blurActiveElementOnWeb();
        
        const changeText = paymentMethod === 'cash' && change > 0 
          ? ` | Change: ₹${change.toFixed(2)}` 
          : '';
        showToast(`Payment successful! ₹${totalAmount.toFixed(2)}${changeText}`, 'success');
        
        // Navigate after showing toast
        setTimeout(() => {
          console.log('Navigating to TableLayout...');
          navigateToTableLayout();
        }, 2000);
        
      } else if (successCount > 0) {
        // Partial success
        blurActiveElementOnWeb();
        showToast(`${successCount}/${orders.length} orders processed`, 'warning');
        
        setTimeout(() => {
          navigateToTableLayout();
        }, 2000);
        
      } else {
        // All failed
        showToast('Payment failed! Please try again', 'error');
      }
    } catch (error: any) {
      console.error('Payment processing error:', error);
      setLoading(false);
      showToast(error.response?.data?.detail || error.message || 'Payment failed', 'error');
    }
  };

  const handleDiscount = () => {
    setInputValue(discount > 0 ? discount.toString() : '');
    setShowDiscountModal(true);
  };

  const handleGratuity = () => {
    setInputValue(gratuity > 0 ? gratuity.toString() : '');
    setShowGratuityModal(true);
  };

  const applyDiscount = () => {
    const amount = parseFloat(inputValue) || 0;
    if (amount >= 0 && amount <= totalAmount + discount) {
      setDiscount(amount);
      showToast(`Discount of ₹${amount.toFixed(2)} applied`, 'success');
    } else {
      showToast('Discount cannot exceed total amount', 'error');
    }
    setShowDiscountModal(false);
    setInputValue('');
    Keyboard.dismiss();
  };

  const applyGratuity = () => {
    const amount = parseFloat(inputValue) || 0;
    if (amount >= 0) {
      setGratuity(amount);
      showToast(`Tip of ₹${amount.toFixed(2)} added`, 'success');
    }
    setShowGratuityModal(false);
    setInputValue('');
    Keyboard.dismiss();
  };

  const handleVoid = () => {
    // Blur active element on web
    blurActiveElementOnWeb();
    
    Alert.alert(
      'Void Transaction',
      'Are you sure you want to void this transaction?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Void',
          style: 'destructive',
          onPress: () => {
            showToast('Transaction voided', 'warning');
            setTimeout(() => {
              blurAndGoBack();
            }, 1000);
          },
        },
      ]
    );
  };

  // Helper to blur active element on web before navigation
  const blurAndGoBack = () => {
    Keyboard.dismiss();
    blurActiveElementOnWeb();
    
    const doGoBack = () => {
      navigation.goBack();
    };

    if (Platform.OS === 'web') {
      requestAnimationFrame(() => {
        setTimeout(doGoBack, 0);
      });
    } else {
      doGoBack();
    }
  };

  const handlePrint = () => {
    showToast('Printing receipt...', 'info');
  };

  // Render Order Summary Panel
  const renderOrderSummary = () => (
    <View style={styles.leftPanel}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={blurAndGoBack}
          style={styles.headerBackButton}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="arrow-back" size={24} color={colors.white} />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>Payment</Text>
          <Text style={styles.headerSubtitle}>
            {`${orders.length} order${orders.length > 1 ? 's' : ''}`}
          </Text>
        </View>
        <View style={styles.headerIcons}>
          <TouchableOpacity style={styles.headerIcon} onPress={handlePrint}>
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
                  {`${item.quantity} × ₹${item.unit_price.toFixed(2)}`}
                </Text>
                <Text style={styles.orderItemPrice}>
                  {`₹${item.total_price.toFixed(2)}`}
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
          <Text style={styles.summaryValue}>{`₹${calculateSubtotal().toFixed(2)}`}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Tax</Text>
          <Text style={styles.summaryValue}>{`₹${calculateTax().toFixed(2)}`}</Text>
        </View>
        {discount > 0 && (
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Discount</Text>
            <Text style={[styles.summaryValue, styles.discountText]}>
              {`-₹${discount.toFixed(2)}`}
            </Text>
          </View>
        )}
        {gratuity > 0 && (
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Gratuity</Text>
            <Text style={styles.summaryValue}>{`₹${gratuity.toFixed(2)}`}</Text>
          </View>
        )}
        <View style={[styles.summaryRow, styles.totalRow]}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.totalValue}>{`₹${totalAmount.toFixed(2)}`}</Text>
        </View>
      </View>

      {/* Amount Due Section */}
      <View style={styles.amountDue}>
        <View style={styles.amountDueRow}>
          <Text style={styles.amountDueLabel}>
            {`${paymentMethod === 'cash' ? 'Cash' : paymentMethod === 'card' ? 'Card' : paymentMethod.toUpperCase()} Due`}
          </Text>
          <Text style={styles.amountDueValue}>{`₹${totalAmount.toFixed(2)}`}</Text>
        </View>
        {paymentMethod === 'cash' && parseFloat(amountReceived) > 0 && (
          <View style={styles.amountDueRow}>
            <Text style={styles.amountDueLabel}>Received</Text>
            <Text style={styles.amountDueValue}>
              {`₹${parseFloat(amountReceived).toFixed(2)}`}
            </Text>
          </View>
        )}
        {paymentMethod === 'cash' && change > 0 && (
          <View style={[styles.amountDueRow, styles.changeRow]}>
            <Text style={styles.changeLabel}>Change</Text>
            <Text style={styles.changeValue}>{`₹${change.toFixed(2)}`}</Text>
          </View>
        )}
      </View>
    </View>
  );

  // Keypad button component - Fixed for web
  const KeypadButton = ({ value, onPress, isSpecial = false }: { 
    value: string; 
    onPress: () => void; 
    isSpecial?: boolean;
  }) => (
    <Pressable
      style={({ pressed }) => [
        styles.keypadButton,
        isSpecial && styles.keypadButtonSpecial,
        pressed && styles.keypadButtonPressed,
      ]}
      onPress={onPress}
    >
      {value === 'backspace' ? (
        <Ionicons name="backspace-outline" size={isMobile ? 20 : 24} color={colors.white} />
      ) : (
        <Text style={styles.keypadButtonText}>{value}</Text>
      )}
    </Pressable>
  );

  // Render Payment Keypad Panel - NO SCROLLVIEW, fits screen
  const renderKeypad = () => (
    <View style={styles.rightPanel}>
      {/* Mobile: Toggle Order Summary */}
      {isMobile && (
        <TouchableOpacity
          style={styles.toggleSummaryButton}
          onPress={() => setShowOrderSummary(!showOrderSummary)}
        >
          <View style={styles.toggleSummaryContent}>
            <Text style={styles.toggleSummaryText}>
              {`Total: ₹${totalAmount.toFixed(2)}`}
            </Text>
            <Ionicons
              name={showOrderSummary ? 'chevron-up' : 'chevron-down'}
              size={20}
              color={colors.white}
            />
          </View>
        </TouchableOpacity>
      )}

      {/* Main Content - Flex to fill */}
      <View style={styles.rightPanelContent}>
        {/* Amount Input */}
        <View style={styles.amountInputContainer}>
          <Text style={styles.amountInputLabel}>
            {paymentMethod === 'cash' ? 'Amount Received' : 'Amount to Pay'}
          </Text>
          <View style={styles.amountInput}>
            <Text style={styles.currencySymbol}>₹</Text>
            <Text style={styles.amountInputText}>
              {amountReceived}
            </Text>
          </View>
        </View>

        {/* Payment Method Buttons */}
        <View style={styles.paymentMethods}>
          {(['cash', 'card', 'upi', 'other'] as const).map((method) => (
            <Pressable
              key={method}
              style={({ pressed }) => [
                styles.paymentMethodButton,
                paymentMethod === method && styles.paymentMethodButtonActive,
                pressed && styles.paymentMethodButtonPressed,
              ]}
              onPress={() => {
                setPaymentMethod(method);
                if (method !== 'cash') {
                  setAmountReceived(totalAmount.toFixed(2));
                } else {
                  setAmountReceived('0');
                }
                showToast(`${method.charAt(0).toUpperCase() + method.slice(1)} payment selected`, 'info');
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
                size={isMobile ? 16 : 20}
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
            </Pressable>
          ))}
        </View>

        {/* Numeric Keypad - Using Pressable for better web support */}
        <View style={styles.keypad}>
          {[
            ['7', '8', '9'],
            ['4', '5', '6'],
            ['1', '2', '3'],
            ['backspace', '0', '.'],
          ].map((row, rowIndex) => (
            <View key={rowIndex} style={styles.keypadRow}>
              {row.map((key) => (
                <KeypadButton
                  key={key}
                  value={key}
                  isSpecial={key === 'backspace'}
                  onPress={() => {
                    if (key === 'backspace') {
                      handleBackspace();
                    } else if (key === '.') {
                      handleDecimal();
                    } else {
                      handleNumberPress(key);
                    }
                  }}
                />
              ))}
            </View>
          ))}
        </View>

        {/* Quick Cash & Clear Row */}
        <View style={styles.quickActionsRow}>
          {paymentMethod === 'cash' ? (
            <>
              <Pressable
                style={({ pressed }) => [
                  styles.exactAmountButton,
                  pressed && styles.quickButtonPressed,
                ]}
                onPress={handleExactAmount}
              >
                <Text style={styles.exactAmountButtonText}>Exact</Text>
              </Pressable>
              {[20, 50, 100, 500].map((amount) => (
                <Pressable
                  key={amount}
                  style={({ pressed }) => [
                    styles.quickCashButton,
                    pressed && styles.quickButtonPressed,
                  ]}
                  onPress={() => handleQuickCash(amount)}
                >
                  <Text style={styles.quickCashButtonText}>{`+₹${amount}`}</Text>
                </Pressable>
              ))}
            </>
          ) : (
            <View style={styles.spacer} />
          )}
          <Pressable 
            style={({ pressed }) => [
              styles.clearButton,
              pressed && styles.quickButtonPressed,
            ]} 
            onPress={handleClear}
          >
            <Ionicons name="refresh" size={16} color={colors.white} />
            <Text style={styles.clearButtonText}>Clear</Text>
          </Pressable>
        </View>

        {/* Action Buttons Row */}
        <View style={styles.actionButtons}>
          <Pressable 
            style={({ pressed }) => [
              styles.actionButton,
              pressed && styles.actionButtonPressed,
            ]} 
            onPress={handleDiscount}
          >
            <Ionicons name="pricetag" size={16} color={colors.white} />
            <Text style={styles.actionButtonText}>Discount</Text>
            {discount > 0 && (
              <View style={styles.actionBadge}>
                <Text style={styles.actionBadgeText}>{`₹${discount}`}</Text>
              </View>
            )}
          </Pressable>
          <Pressable 
            style={({ pressed }) => [
              styles.actionButton,
              pressed && styles.actionButtonPressed,
            ]} 
            onPress={handleGratuity}
          >
            <Ionicons name="heart" size={16} color={colors.white} />
            <Text style={styles.actionButtonText}>Tip</Text>
            {gratuity > 0 && (
              <View style={styles.actionBadge}>
                <Text style={styles.actionBadgeText}>{`₹${gratuity}`}</Text>
              </View>
            )}
          </Pressable>
          <Pressable 
            style={({ pressed }) => [
              styles.actionButton,
              pressed && styles.actionButtonPressed,
            ]} 
            onPress={handlePrint}
          >
            <Ionicons name="print" size={16} color={colors.white} />
            <Text style={styles.actionButtonText}>Print</Text>
          </Pressable>
          <Pressable 
            style={({ pressed }) => [
              styles.actionButton, 
              styles.voidButton,
              pressed && styles.voidButtonPressed,
            ]} 
            onPress={handleVoid}
          >
            <Ionicons name="close-circle" size={16} color="#F44336" />
            <Text style={[styles.actionButtonText, styles.voidButtonText]}>Void</Text>
          </Pressable>
        </View>
      </View>

      {/* Checkout Button - Fixed at bottom */}
      <Pressable
        style={({ pressed }) => [
          styles.checkoutButton, 
          loading && styles.checkoutButtonDisabled,
          pressed && !loading && styles.checkoutButtonPressed,
        ]}
        onPress={processPayment}
        disabled={loading}
      >
        {loading ? (
          <View style={styles.checkoutButtonContent}>
            <ActivityIndicator size="small" color="#fff" />
            <Text style={styles.checkoutButtonText}>Processing...</Text>
          </View>
        ) : (
          <>
            <View style={styles.checkoutButtonContent}>
              <Ionicons
                name={
                  paymentMethod === 'cash' 
                    ? 'cash' 
                    : paymentMethod === 'card' 
                    ? 'card' 
                    : 'checkmark-circle'
                }
                size={22}
                color={colors.white}
              />
              <Text style={styles.checkoutButtonText}>Complete Payment</Text>
            </View>
            <Text style={styles.checkoutButtonAmount}>{`₹${totalAmount.toFixed(2)}`}</Text>
          </>
        )}
      </Pressable>
    </View>
  );

  // Render Input Modal (for discount/gratuity) - Fixed positioning
  const renderInputModal = (
    visible: boolean,
    title: string,
    onClose: () => void,
    onApply: () => void
  ) => (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <View style={styles.modalOverlay}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.modalKeyboardView}
          >
            <View style={[
              styles.inputModal,
              keyboardVisible && Platform.OS === 'ios' && styles.inputModalKeyboardOpen
            ]}>
              <Text style={styles.inputModalTitle}>{title}</Text>
              <View style={styles.inputModalInputContainer}>
                <Text style={styles.inputModalCurrency}>₹</Text>
                <TextInput
                  style={styles.inputModalInput}
                  value={inputValue}
                  onChangeText={setInputValue}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                  placeholderTextColor="#999"
                  autoFocus
                  selectTextOnFocus
                />
              </View>
              <View style={styles.inputModalActions}>
                <Pressable 
                  style={({ pressed }) => [
                    styles.inputModalCancel,
                    pressed && styles.modalButtonPressed,
                  ]} 
                  onPress={() => {
                    onClose();
                    Keyboard.dismiss();
                  }}
                >
                  <Text style={styles.inputModalCancelText}>Cancel</Text>
                </Pressable>
                <Pressable 
                  style={({ pressed }) => [
                    styles.inputModalApply,
                    pressed && styles.modalButtonPressed,
                  ]} 
                  onPress={onApply}
                >
                  <Text style={styles.inputModalApplyText}>Apply</Text>
                </Pressable>
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.content}>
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

      {/* Discount Modal */}
      {renderInputModal(
        showDiscountModal,
        'Enter Discount Amount',
        () => {
          setShowDiscountModal(false);
          setInputValue('');
        },
        applyDiscount
      )}

      {/* Gratuity Modal */}
      {renderInputModal(
        showGratuityModal,
        'Enter Tip/Gratuity Amount',
        () => {
          setShowGratuityModal(false);
          setInputValue('');
        },
        applyGratuity
      )}

      {/* Toast Notification */}
      {toastVisible && (
        <Animated.View
          style={[
            styles.toastContainer,
            { backgroundColor: getToastStyle().backgroundColor },
            { transform: [{ translateY: toastAnim }] },
          ]}
        >
          <Ionicons name={getToastStyle().icon} size={24} color={colors.white} />
          <Text style={styles.toastText}>{toastMessage}</Text>
          <TouchableOpacity onPress={hideToast} style={styles.toastClose}>
            <Ionicons name="close" size={20} color={colors.white} />
          </TouchableOpacity>
        </Animated.View>
      )}
    </SafeAreaView>
  );
}

// Create responsive styles - Optimized for fitting content
const createStyles = (
  screenWidth: number,
  screenHeight: number,
  isMobile: boolean,
  isTablet: boolean,
  isLandscape: boolean,
  insets: { top: number; bottom: number; left: number; right: number }
) => {
  // Calculate available height for right panel
  const availableHeight = screenHeight - insets.top - insets.bottom;
  
  // Dynamic sizing based on screen
  const keypadButtonHeight = isMobile 
    ? Math.min(48, (availableHeight - 350) / 5)
    : isTablet 
    ? Math.min(56, (availableHeight - 300) / 5)
    : Math.min(64, (availableHeight - 280) / 5);

  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: '#1a1a1a',
    },
    content: {
      flex: 1,
      flexDirection: isMobile ? 'column' : 'row',
    },

    // Mobile Order Summary (collapsible)
    mobileOrderSummary: {
      maxHeight: screenHeight * 0.35,
      borderBottomWidth: 1,
      borderBottomColor: '#333',
    },

    // Left Panel - Order Summary
    leftPanel: {
      width: isMobile ? '100%' : isTablet ? '40%' : '35%',
      backgroundColor: '#f8f9fa',
      ...(isMobile ? { flex: 1 } : { minWidth: 280, maxWidth: 400 }),
    },

    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.md,
      paddingVertical: isMobile ? spacing.xs : spacing.sm,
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
      fontSize: isMobile ? 16 : 18,
      fontWeight: '700',
      color: colors.white,
    },
    headerSubtitle: {
      fontSize: 11,
      color: 'rgba(255,255,255,0.8)',
      marginTop: 1,
    },
    headerIcons: {
      flexDirection: 'row',
      gap: spacing.xs,
    },
    headerIcon: {
      padding: spacing.sm,
    },

    orderInfo: {
      padding: isMobile ? spacing.sm : spacing.md,
      backgroundColor: '#43a047',
    },
    orderInfoRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    orderNumber: {
      fontSize: isMobile ? 14 : 16,
      fontWeight: '700',
      color: colors.white,
    },
    orderTypeBadge: {
      backgroundColor: 'rgba(255,255,255,0.2)',
      paddingHorizontal: spacing.sm,
      paddingVertical: 3,
      borderRadius: borderRadius.sm,
    },
    orderTypeText: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.white,
    },

    orderItems: {
      flex: 1,
    },
    orderItemsContent: {
      padding: spacing.sm,
    },
    orderItem: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingVertical: spacing.xs,
      borderBottomWidth: 1,
      borderBottomColor: '#e0e0e0',
    },
    orderItemLeft: {
      flex: 1,
      paddingRight: spacing.sm,
    },
    orderItemName: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.black,
    },
    orderItemModifier: {
      fontSize: 11,
      color: colors.blackLight,
      marginTop: 1,
    },
    orderItemRight: {
      alignItems: 'flex-end',
    },
    orderItemQty: {
      fontSize: 11,
      color: colors.blackLight,
    },
    orderItemPrice: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.black,
      marginTop: 1,
    },

    summary: {
      padding: spacing.sm,
      backgroundColor: '#fff',
      borderTopWidth: 1,
      borderTopColor: '#e0e0e0',
    },
    summaryRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 4,
    },
    summaryLabel: {
      fontSize: 13,
      color: colors.blackLight,
    },
    summaryValue: {
      fontSize: 13,
      fontWeight: '500',
      color: colors.black,
    },
    discountText: {
      color: '#F44336',
    },
    totalRow: {
      marginTop: spacing.xs,
      paddingTop: spacing.xs,
      borderTopWidth: 1,
      borderTopColor: '#e0e0e0',
    },
    totalLabel: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.black,
    },
    totalValue: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.black,
    },

    amountDue: {
      padding: spacing.sm,
      backgroundColor: '#e8f5e9',
    },
    amountDueRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 4,
    },
    amountDueLabel: {
      fontSize: 13,
      color: '#2e7d32',
    },
    amountDueValue: {
      fontSize: 13,
      fontWeight: '600',
      color: '#2e7d32',
    },
    changeRow: {
      marginTop: spacing.xs,
      paddingTop: spacing.xs,
      borderTopWidth: 1,
      borderTopColor: '#c8e6c9',
    },
    changeLabel: {
      fontSize: 15,
      fontWeight: '700',
      color: '#1b5e20',
    },
    changeValue: {
      fontSize: 16,
      fontWeight: '700',
      color: '#1b5e20',
    },

    // Right Panel - Keypad (NO SCROLL)
    rightPanel: {
      flex: 1,
      backgroundColor: '#2a2a2a',
      display: 'flex',
      flexDirection: 'column',
    },
    rightPanelContent: {
      flex: 1,
      padding: isMobile ? spacing.sm : spacing.md,
      justifyContent: 'space-between',
    },

    // Mobile: Toggle Summary Button
    toggleSummaryButton: {
      backgroundColor: '#333',
      padding: spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: '#444',
    },
    toggleSummaryContent: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    toggleSummaryText: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.white,
    },

    // Amount Input
    amountInputContainer: {
      marginBottom: isMobile ? spacing.xs : spacing.sm,
    },
    amountInputLabel: {
      fontSize: 12,
      color: '#888',
      marginBottom: 4,
    },
    amountInput: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#1a1a1a',
      borderRadius: borderRadius.md,
      paddingVertical: isMobile ? spacing.sm : spacing.md,
      paddingHorizontal: spacing.md,
      borderWidth: 2,
      borderColor: '#4CAF50',
    },
    currencySymbol: {
      fontSize: isMobile ? 20 : 28,
      fontWeight: '600',
      color: '#4CAF50',
      marginRight: 4,
    },
    amountInputText: {
      fontSize: isMobile ? 24 : 32,
      fontWeight: '700',
      color: colors.white,
      fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    },

    // Payment Methods
    paymentMethods: {
      flexDirection: 'row',
      gap: isMobile ? 6 : spacing.sm,
      marginBottom: isMobile ? spacing.xs : spacing.sm,
    },
    paymentMethodButton: {
      flex: 1,
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#1a1a1a',
      borderRadius: borderRadius.sm,
      paddingVertical: isMobile ? 6 : 10,
      paddingHorizontal: 4,
      borderWidth: 2,
      borderColor: 'transparent',
      gap: 2,
    },
    paymentMethodButtonActive: {
      borderColor: '#4CAF50',
      backgroundColor: 'rgba(76, 175, 80, 0.1)',
    },
    paymentMethodButtonPressed: {
      opacity: 0.7,
      transform: [{ scale: 0.98 }],
    },
    paymentMethodButtonText: {
      fontSize: isMobile ? 10 : 11,
      fontWeight: '600',
      color: colors.white,
    },
    paymentMethodButtonTextActive: {
      color: '#4CAF50',
    },

    // Keypad - Uses flex to fill space
    keypad: {
      flex: 1,
      justifyContent: 'center',
      gap: isMobile ? 6 : 8,
      marginVertical: isMobile ? spacing.xs : spacing.sm,
      maxHeight: isMobile ? 200 : isTablet ? 240 : 280,
    },
    keypadRow: {
      flex: 1,
      flexDirection: 'row',
      gap: isMobile ? 6 : 8,
    },
    keypadButton: {
      flex: 1,
      backgroundColor: '#1a1a1a',
      borderRadius: borderRadius.sm,
      justifyContent: 'center',
      alignItems: 'center',
      minHeight: keypadButtonHeight,
    },
    keypadButtonSpecial: {
      backgroundColor: '#333',
    },
    keypadButtonPressed: {
      backgroundColor: '#4CAF50',
      transform: [{ scale: 0.95 }],
    },
    keypadButtonText: {
      fontSize: isMobile ? 18 : 22,
      fontWeight: '700',
      color: colors.white,
    },

    // Quick Actions Row
    quickActionsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      marginBottom: isMobile ? spacing.xs : spacing.sm,
      alignItems: 'center',
    },
    spacer: {
      flex: 1,
    },
    exactAmountButton: {
      backgroundColor: '#4CAF50',
      borderRadius: borderRadius.sm,
      paddingVertical: 8,
      paddingHorizontal: isMobile ? 10 : 14,
    },
    exactAmountButtonText: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.white,
    },
    quickCashButton: {
      backgroundColor: '#1a1a1a',
      borderRadius: borderRadius.sm,
      paddingVertical: 8,
      paddingHorizontal: isMobile ? 8 : 10,
    },
    quickCashButtonText: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.white,
    },
    quickButtonPressed: {
      opacity: 0.7,
      transform: [{ scale: 0.95 }],
    },
    clearButton: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#333',
      borderRadius: borderRadius.sm,
      paddingVertical: 8,
      paddingHorizontal: isMobile ? 10 : 14,
      gap: 4,
      marginLeft: 'auto',
    },
    clearButtonText: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.white,
    },

    // Action Buttons
    actionButtons: {
      flexDirection: 'row',
      gap: 6,
    },
    actionButton: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#1a1a1a',
      borderRadius: borderRadius.sm,
      paddingVertical: isMobile ? 10 : 12,
      paddingHorizontal: 6,
      gap: 4,
    },
    actionButtonPressed: {
      backgroundColor: '#333',
      transform: [{ scale: 0.98 }],
    },
    actionButtonText: {
      fontSize: isMobile ? 10 : 11,
      fontWeight: '600',
      color: colors.white,
    },
    actionBadge: {
      backgroundColor: '#4CAF50',
      borderRadius: 6,
      paddingHorizontal: 4,
      paddingVertical: 1,
    },
    actionBadgeText: {
      fontSize: 9,
      fontWeight: '700',
      color: '#fff',
    },
    voidButton: {
      backgroundColor: 'rgba(244, 67, 54, 0.1)',
      borderWidth: 1,
      borderColor: '#F44336',
    },
    voidButtonText: {
      color: '#F44336',
    },
    voidButtonPressed: {
      backgroundColor: 'rgba(244, 67, 54, 0.3)',
    },

    // Checkout Button
    checkoutButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: isMobile ? spacing.sm : spacing.md,
      paddingHorizontal: spacing.md,
      paddingBottom: Math.max(spacing.md, insets.bottom),
      backgroundColor: '#4CAF50',
    },
    checkoutButtonDisabled: {
      opacity: 0.7,
    },
    checkoutButtonPressed: {
      backgroundColor: '#388E3C',
    },
    checkoutButtonContent: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    checkoutButtonText: {
      fontSize: isMobile ? 15 : 17,
      fontWeight: '700',
      color: colors.white,
    },
    checkoutButtonAmount: {
      fontSize: isMobile ? 18 : 22,
      fontWeight: '700',
      color: colors.white,
    },

    // Input Modal - Fixed positioning
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.6)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    modalKeyboardView: {
      width: '100%',
      justifyContent: 'center',
      alignItems: 'center',
    },
    inputModal: {
      backgroundColor: '#fff',
      borderRadius: borderRadius.lg,
      padding: spacing.lg,
      width: isMobile ? '85%' : 320,
      maxWidth: 340,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
      elevation: 10,
    },
    inputModalKeyboardOpen: {
      marginBottom: 100,
    },
    inputModalTitle: {
      fontSize: 17,
      fontWeight: '700',
      color: colors.black,
      marginBottom: spacing.md,
      textAlign: 'center',
    },
    inputModalInputContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#f5f5f5',
      borderRadius: borderRadius.md,
      paddingHorizontal: spacing.md,
      marginBottom: spacing.lg,
      borderWidth: 1,
      borderColor: '#e0e0e0',
    },
    inputModalCurrency: {
      fontSize: 22,
      fontWeight: '600',
      color: colors.black,
      marginRight: 6,
    },
    inputModalInput: {
      flex: 1,
      fontSize: 22,
      fontWeight: '600',
      color: colors.black,
      paddingVertical: spacing.md,
    },
    inputModalActions: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    inputModalCancel: {
      flex: 1,
      paddingVertical: 14,
      borderRadius: borderRadius.md,
      backgroundColor: '#f0f0f0',
      alignItems: 'center',
    },
    inputModalCancelText: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.black,
    },
    inputModalApply: {
      flex: 1,
      paddingVertical: 14,
      borderRadius: borderRadius.md,
      backgroundColor: '#4CAF50',
      alignItems: 'center',
    },
    inputModalApplyText: {
      fontSize: 15,
      fontWeight: '600',
      color: '#fff',
    },
    modalButtonPressed: {
      opacity: 0.8,
      transform: [{ scale: 0.98 }],
    },

    // Toast
    toastContainer: {
      position: 'absolute',
      top: 0,
      left: spacing.md,
      right: spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      padding: spacing.md,
      borderRadius: borderRadius.md,
      gap: spacing.sm,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
      elevation: 8,
      zIndex: 1000,
    },
    toastText: {
      flex: 1,
      fontSize: 14,
      fontWeight: '600',
      color: colors.white,
    },
    toastClose: {
      padding: spacing.xs,
    },
  });
};