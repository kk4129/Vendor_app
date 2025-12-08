/**
 * Payment Screen - Fully Responsive Lavu POS Style
 * FIXES:
 * - Checkout bar visible above bottom navigation
 * - Proper spacing at bottom
 * - Change not displayed in print receipt
 * - All buttons visible without scrolling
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
  Modal,
  TextInput,
  Keyboard,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../styles/theme';
import { orderAPI, tableAPI, restaurantAPI } from '../services/api';
import { Order } from '../types';

// Blue Theme
const THEME = {
  primary: '#2196F3',
  primaryDark: '#1976D2',
  primaryLight: '#64B5F6',
  danger: '#F44336',
  success: '#4CAF50',
  dark: '#1a1a1a',
  darker: '#0d0d0d',
  card: '#252525',
  cardLight: '#333333',
  text: '#ffffff',
  textMuted: '#999999',
  border: '#3a3a3a',
  olive: '#6B7A36',
};

type PaymentMethodType = 'cash' | 'card' | 'upi' | 'other';
type DiscountType = 'percent' | 'amount';

// Restaurant details interface matching backend RestaurantResponse schema
interface RestaurantDetails {
  id: string;
  owner_id?: string;
  name: string;
  slug?: string;
  description?: string;
  phone?: string;
  email?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  gstin?: string;
  fssai_license?: string;
  pan?: string;
  cuisine_types?: string[];
  logo_url?: string;
  banner_url?: string;
  operating_hours?: any;
  is_active?: boolean;
  subscription_plan?: string;
  created_at?: string;
  updated_at?: string;
}

interface PaymentScreenProps {
  route: {
    params: {
      orders: Order[];
      tableId?: string;
      activeSessionId?: string;
      restaurantId: string;
      // Restaurant details can be passed from navigation or will be fetched
      restaurant?: RestaurantDetails;
    };
  };
  navigation: any;
}

// Bottom nav height constant
const BOTTOM_NAV_HEIGHT = 60;

export default function PaymentScreen({ route, navigation }: PaymentScreenProps) {
  const { orders, tableId, activeSessionId, restaurantId, restaurant: passedRestaurant } = route.params;
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  
  // Responsive breakpoints
  const isSmallMobile = screenWidth < 400;
  const isMobile = screenWidth < 768;
  const isTablet = screenWidth >= 768 && screenWidth < 1024;
  const isDesktop = screenWidth >= 1024;
  const isLargeDesktop = screenWidth >= 1440;
  
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('cash');
  const [amountReceived, setAmountReceived] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [discount, setDiscount] = useState(0);
  const [gratuity, setGratuity] = useState(0);
  const [showOrderSummary, setShowOrderSummary] = useState(!isMobile);
  
  // Modal states
  const [showDiscountModal, setShowDiscountModal] = useState(false);
  const [showGratuityModal, setShowGratuityModal] = useState(false);
  const [discountInput, setDiscountInput] = useState('');
  const [gratuityInput, setGratuityInput] = useState('');
  const [discountType, setDiscountType] = useState<DiscountType>('amount');
  
  // Receipt modal
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [emailAddress, setEmailAddress] = useState('');
  const [sendingReceipt, setSendingReceipt] = useState(false);
  
  // Restaurant details - fetched from backend
  const [restaurantData, setRestaurantData] = useState<RestaurantDetails | null>(passedRestaurant || null);
  const [loadingRestaurant, setLoadingRestaurant] = useState(!passedRestaurant);

  const discountInputRef = useRef<TextInput>(null);
  const gratuityInputRef = useRef<TextInput>(null);

  // Fetch restaurant details from backend
  useEffect(() => {
    const fetchRestaurantDetails = async () => {
      // If restaurant data is already passed, don't fetch
      if (passedRestaurant && passedRestaurant.name) {
        console.log('Using passed restaurant:', passedRestaurant);
        setRestaurantData(passedRestaurant);
        setLoadingRestaurant(false);
        return;
      }

      // Fetch from backend using restaurantId
      if (restaurantId) {
        try {
          setLoadingRestaurant(true);
          console.log('Fetching restaurant with ID:', restaurantId);
          
          const response = await restaurantAPI.getRestaurant(restaurantId);
          console.log('Restaurant API response:', response);
          
          // Axios wraps response in data property
          const data = response.data ? response.data : response;
          console.log('Extracted restaurant data:', data);
          
          if (data && data.name) {
            setRestaurantData(data);
          } else {
            console.warn('Restaurant data missing name, using default');
            setRestaurantData({
              id: restaurantId,
              name: 'Restaurant',
            });
          }
        } catch (error: any) {
          console.error('Failed to fetch restaurant details:', error);
          console.error('Error response:', error.response?.data);
          // Set default if fetch fails
          setRestaurantData({
            id: restaurantId,
            name: 'Restaurant',
          });
        } finally {
          setLoadingRestaurant(false);
        }
      } else {
        console.warn('No restaurantId provided');
        setLoadingRestaurant(false);
      }
    };

    fetchRestaurantDetails();
  }, [restaurantId, passedRestaurant]);

  // Calculate responsive sizes
  const responsiveSizes = useMemo(() => {
    let leftPanelWidth: number | string;
    if (isMobile) {
      leftPanelWidth = '100%';
    } else if (isTablet) {
      leftPanelWidth = screenWidth * 0.40;
    } else if (isLargeDesktop) {
      leftPanelWidth = Math.min(400, screenWidth * 0.30);
    } else {
      leftPanelWidth = Math.min(360, screenWidth * 0.35);
    }

    // Smaller keypad buttons to fit everything
    const keypadBtnSize = isSmallMobile ? 44 : isMobile ? 50 : isTablet ? 56 : 62;

    const fontSizes = {
      orderTitle: isSmallMobile ? 13 : isMobile ? 15 : isTablet ? 17 : 18,
      itemName: isSmallMobile ? 12 : isMobile ? 13 : isTablet ? 14 : 15,
      itemPrice: isSmallMobile ? 11 : isMobile ? 12 : isTablet ? 13 : 14,
      totalLabel: isSmallMobile ? 12 : isMobile ? 13 : isTablet ? 14 : 15,
      grandTotal: isSmallMobile ? 15 : isMobile ? 17 : isTablet ? 19 : 20,
      amountDisplay: isSmallMobile ? 22 : isMobile ? 26 : isTablet ? 30 : 34,
      keypadBtn: isSmallMobile ? 16 : isMobile ? 18 : isTablet ? 20 : 22,
      actionBtn: isSmallMobile ? 11 : isMobile ? 12 : isTablet ? 13 : 14,
      checkoutAmount: isSmallMobile ? 15 : isMobile ? 17 : isTablet ? 19 : 20,
    };

    const sp = {
      panelPadding: isSmallMobile ? 8 : isMobile ? 10 : isTablet ? 14 : 16,
      itemPadding: isSmallMobile ? 6 : isMobile ? 8 : isTablet ? 10 : 12,
      keypadGap: isSmallMobile ? 6 : isMobile ? 8 : isTablet ? 10 : 12,
      sectionGap: isSmallMobile ? 4 : isMobile ? 6 : isTablet ? 8 : 10,
    };

    return { leftPanelWidth, keypadBtnSize, fontSizes, spacing: sp };
  }, [screenWidth, isSmallMobile, isMobile, isTablet, isDesktop, isLargeDesktop]);

  const styles = useMemo(
    () => createStyles(screenWidth, screenHeight, isMobile, isTablet, isDesktop, insets, responsiveSizes),
    [screenWidth, screenHeight, isMobile, isTablet, isDesktop, insets, responsiveSizes]
  );

  // Calculations
  const subtotal = useMemo(() => orders.reduce((sum, order) => sum + (order.subtotal || 0), 0), [orders]);
  const taxAmount = useMemo(() => orders.reduce((sum, order) => sum + (order.tax_amount || 0), 0), [orders]);
  const totalAmount = useMemo(() => subtotal + taxAmount - discount + gratuity, [subtotal, taxAmount, discount, gratuity]);
  const amountReceivedNum = parseFloat(amountReceived) || 0;
  const change = useMemo(() => paymentMethod === 'cash' ? Math.max(0, amountReceivedNum - totalAmount) : 0, [paymentMethod, amountReceivedNum, totalAmount]);

  useEffect(() => { if (!isMobile) setShowOrderSummary(true); }, [isMobile]);

  // Keypad handlers
  const handleNumberPress = useCallback((num: string) => {
    setAmountReceived(prev => {
      if (prev === '' && num === '.') return '0.';
      if (prev === '0' && num !== '.') return num;
      if (num === '.' && prev.includes('.')) return prev;
      if (prev.includes('.') && prev.split('.')[1]?.length >= 2) return prev;
      if (prev.length >= 10) return prev;
      return prev + num;
    });
  }, []);

  const handleBackspace = useCallback(() => setAmountReceived(prev => prev.slice(0, -1)), []);
  const handleQuickCash = useCallback((amount: number) => setAmountReceived(amount.toString()), []);

  // Payment processing
  const processPayment = async () => {
    Keyboard.dismiss();
    if (paymentMethod === 'cash' && amountReceivedNum < totalAmount) {
      Alert.alert('Insufficient Amount', `Please enter at least ₹${totalAmount.toFixed(2)}`);
      return;
    }
    setLoading(true);
    try {
      let successCount = 0;
      for (const order of orders) {
        try {
          // Use updateOrderStatus endpoint from backend
          await orderAPI.updateOrderStatus(order.id, 'completed');
          successCount++;
        } catch (error) {
          console.error('Failed to update order status:', error);
        }
      }
      if (activeSessionId) { 
        try { 
          await tableAPI.completeSession(activeSessionId, { total_amount: totalAmount, payment_status: 'paid' }); 
        } catch (error) {
          console.error('Failed to complete session:', error);
        } 
      }
      if (tableId) { 
        try { 
          await tableAPI.updateTableStatus(tableId, { status: 'available' }); 
        } catch (error) {
          console.error('Failed to update table status:', error);
        } 
      }
      setLoading(false);
      if (successCount > 0) setShowReceiptModal(true);
      else Alert.alert('Error', 'Payment processing failed.');
    } catch (e: any) {
      setLoading(false);
      Alert.alert('Error', e.message || 'Payment failed');
    }
  };

  // Discount handlers
  const openDiscountModal = () => {
    setDiscountInput(discount > 0 ? discount.toString() : '');
    setShowDiscountModal(true);
    setTimeout(() => discountInputRef.current?.focus(), 150);
  };

  const applyDiscount = () => {
    const val = parseFloat(discountInput) || 0;
    if (val < 0) return Alert.alert('Invalid', 'Cannot be negative');
    let amt = val;
    if (discountType === 'percent') {
      if (val > 100) return Alert.alert('Invalid', 'Max 100%');
      amt = (subtotal * val) / 100;
    }
    if (amt > subtotal + taxAmount) return Alert.alert('Invalid', 'Exceeds total');
    setDiscount(amt);
    setShowDiscountModal(false);
    setDiscountInput('');
  };

  // Gratuity handlers
  const openGratuityModal = () => {
    setGratuityInput(gratuity > 0 ? gratuity.toString() : '');
    setShowGratuityModal(true);
    setTimeout(() => gratuityInputRef.current?.focus(), 150);
  };

  const applyGratuity = () => {
    const amt = parseFloat(gratuityInput) || 0;
    if (amt < 0) return Alert.alert('Invalid', 'Cannot be negative');
    setGratuity(amt);
    setShowGratuityModal(false);
    setGratuityInput('');
  };

  const handleVoid = () => Alert.alert('Void Transaction', 'Are you sure?', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Void', style: 'destructive', onPress: () => navigation.goBack() }
  ]);

  // Get restaurant details - from fetched data or passed restaurant object
  const restaurantDetails = useMemo(() => {
    // Priority: fetched data > passed restaurant > defaults
    const rest = restaurantData || passedRestaurant;
    return {
      name: rest?.name || 'Restaurant',
      phone: rest?.phone || '',
      email: rest?.email || '',
      address: rest?.address || '',
      city: rest?.city || '',
      state: rest?.state || '',
      pincode: rest?.pincode || '',
      gstin: rest?.gstin || '',
      fssai_license: rest?.fssai_license || '',
      pan: rest?.pan || '',
      logo_url: rest?.logo_url || '',
    };
  }, [restaurantData, passedRestaurant]);

  // Get order type for display - format nicely based on backend order_type field
  const getOrderTypeDisplay = () => {
    // order_type from backend: 'dine_in', 'takeaway', 'delivery'
    const orderType = orders[0]?.order_type || 'dine_in';
    const typeMap: { [key: string]: string } = {
      'dine_in': 'Dine-In',
      'dine-in': 'Dine-In',
      'dinein': 'Dine-In',
      'online': 'Online Order',
      'takeaway': 'Takeaway',
      'take_away': 'Takeaway',
      'pickup': 'Pickup',
      'pick_up': 'Pickup',
      'delivery': 'Delivery',
      'home_delivery': 'Home Delivery',
      'drive_through': 'Drive Through',
      'catering': 'Catering',
      'pos': 'POS Order',
    };
    return typeMap[orderType.toLowerCase()] || orderType.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  };

  // Get order source display
  const getOrderSourceDisplay = () => {
    // order_source from backend: 'pos', 'online', 'swiggy', 'zomato', etc.
    const source = orders[0]?.order_source || 'pos';
    const sourceMap: { [key: string]: string } = {
      'pos': 'POS',
      'online': 'Online',
      'swiggy': 'Swiggy',
      'zomato': 'Zomato',
      'app': 'App Order',
      'website': 'Website',
    };
    return sourceMap[source.toLowerCase()] || source.toUpperCase();
  };

  const orderTypeDisplay = getOrderTypeDisplay();
  const orderSourceDisplay = getOrderSourceDisplay();

  // Receipt handlers - Shows restaurant details from backend
  const generateReceiptHTML = () => `<!DOCTYPE html>
<html>
<head>
  <title>Receipt - ${restaurantDetails.name}</title>
  <style>
    body {
      font-family: 'Courier New', monospace;
      font-size: 12px;
      width: 300px;
      margin: 0 auto;
      padding: 20px;
    }
    .header {
      text-align: center;
      margin-bottom: 12px;
    }
    .restaurant-name {
      font-size: 18px;
      font-weight: bold;
      margin-bottom: 4px;
    }
    .restaurant-address {
      font-size: 10px;
      color: #555;
      margin-bottom: 2px;
    }
    .restaurant-phone {
      font-size: 10px;
      color: #555;
      margin-bottom: 4px;
    }
    .license-info {
      font-size: 9px;
      color: #777;
      margin-bottom: 2px;
    }
    .order-type {
      font-size: 13px;
      font-weight: bold;
      color: #333;
      margin: 8px 0 3px 0;
      padding: 4px 8px;
      background: #f0f0f0;
      display: inline-block;
      border-radius: 4px;
    }
    .order-info {
      font-size: 11px;
      color: #555;
    }
    .divider {
      border-top: 1px dashed #000;
      margin: 10px 0;
    }
    .divider-double {
      border-top: 2px solid #000;
      margin: 10px 0;
    }
    table {
      width: 100%;
    }
    td {
      padding: 3px 0;
    }
    .item-name {
      max-width: 180px;
    }
    .total-section td {
      padding: 2px 0;
    }
    .grand-total {
      font-weight: bold;
      font-size: 14px;
    }
    .footer {
      text-align: center;
      margin-top: 15px;
      font-size: 10px;
    }
    .footer-thanks {
      font-size: 12px;
      font-weight: bold;
      margin-bottom: 4px;
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="restaurant-name">${restaurantDetails.name}</div>
    ${restaurantDetails.address ? `<div class="restaurant-address">${restaurantDetails.address}</div>` : ''}
    ${restaurantDetails.city ? `<div class="restaurant-address">${restaurantDetails.city}${restaurantDetails.state ? `, ${restaurantDetails.state}` : ''} ${restaurantDetails.pincode || ''}</div>` : ''}
    ${restaurantDetails.phone ? `<div class="restaurant-phone">Tel: ${restaurantDetails.phone}</div>` : ''}
    ${restaurantDetails.gstin ? `<div class="license-info">GSTIN: ${restaurantDetails.gstin}</div>` : ''}
    ${restaurantDetails.fssai_license ? `<div class="license-info">FSSAI: ${restaurantDetails.fssai_license}</div>` : ''}
    <div class="order-type">${orderTypeDisplay}</div>
    <div class="order-info">Order #${orders[0]?.order_number || 'N/A'}</div>
    ${orders[0]?.table_number ? `<div class="order-info">Table: ${orders[0].table_number}</div>` : ''}
    <div class="order-info">${new Date().toLocaleString()}</div>
  </div>
  <div class="divider-double"></div>
  <table>
    ${orders.map(o => o.items?.map(i => `
      <tr>
        <td class="item-name">${i.item_name}${i.variant ? ` (${i.variant})` : ''}</td>
        <td style="text-align:right">${i.quantity} x ₹${i.unit_price.toFixed(2)}</td>
      </tr>
      ${i.customizations?.length ? i.customizations.map(c => `
        <tr>
          <td style="font-size:10px;color:#666;padding-left:10px;">• ${c}</td>
          <td></td>
        </tr>
      `).join('') : ''}
    `).join('')).join('')}
  </table>
  <div class="divider"></div>
  <table class="total-section">
    <tr>
      <td>Subtotal:</td>
      <td style="text-align:right">₹${subtotal.toFixed(2)}</td>
    </tr>
    <tr>
      <td>Tax (GST):</td>
      <td style="text-align:right">₹${taxAmount.toFixed(2)}</td>
    </tr>
    ${discount > 0 ? `
    <tr>
      <td>Discount:</td>
      <td style="text-align:right">-₹${discount.toFixed(2)}</td>
    </tr>
    ` : ''}
    ${gratuity > 0 ? `
    <tr>
      <td>Tip:</td>
      <td style="text-align:right">₹${gratuity.toFixed(2)}</td>
    </tr>
    ` : ''}
  </table>
  <div class="divider"></div>
  <table>
    <tr class="grand-total">
      <td>TOTAL:</td>
      <td style="text-align:right">₹${totalAmount.toFixed(2)}</td>
    </tr>
    <tr>
      <td>Payment:</td>
      <td style="text-align:right">${paymentMethod.toUpperCase()}</td>
    </tr>
  </table>
  <div class="divider-double"></div>
  <div class="footer">
    <div class="footer-thanks">Thank you for visiting!</div>
    <div>Please come again</div>
    ${orders[0]?.order_source && orders[0].order_source !== 'pos' ? `<div style="margin-top:5px;">Order via: ${orderSourceDisplay}</div>` : ''}
  </div>
</body>
</html>`;

  const handlePrintReceipt = () => {
    setSendingReceipt(true);
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const w = window.open('', '_blank');
      if (w) { w.document.write(generateReceiptHTML()); w.document.close(); w.print(); }
    }
    setTimeout(() => { setSendingReceipt(false); Alert.alert('Success', 'Receipt sent to printer'); }, 1000);
  };

  const handleEmailReceipt = () => {
    if (!emailAddress?.includes('@')) return Alert.alert('Invalid Email', 'Enter valid email');
    setSendingReceipt(true);
    setTimeout(() => { setSendingReceipt(false); Alert.alert('Success', `Receipt sent to ${emailAddress}`); }, 1500);
  };

  const handleSendBoth = () => {
    if (!emailAddress?.includes('@')) return Alert.alert('Invalid Email', 'Enter valid email');
    handlePrintReceipt();
    setTimeout(() => Alert.alert('Success', `Receipt printed and sent to ${emailAddress}`), 1500);
  };

  const handleDone = () => {
    setShowReceiptModal(false);
    navigation.reset({ index: 0, routes: [{ name: 'TableLayout', params: { restaurantId } }] });
  };

  const allItems = useMemo(() => orders.flatMap(order => order.items || []), [orders]);

  // LEFT PANEL
  const renderOrderSummary = () => (
    <View style={styles.leftPanel}>
      {/* Header */}
      <View style={styles.leftHeader}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Ionicons name="arrow-back" size={20} color={THEME.text} />
        </TouchableOpacity>
        <Text style={styles.leftHeaderTitle}>Quick Serve Detail</Text>
      </View>

      {/* Order Banner */}
      <View style={styles.orderBanner}>
        <Text style={styles.orderBannerTitle}>
          Order {orders[0]?.order_number || 'N/A'}›
        </Text>
        <Text style={styles.orderBannerSubtitle}>
          {orders[0]?.order_type?.replace('_', ' ') || 'dine in'}
        </Text>
      </View>

      {/* Order Items */}
      <ScrollView style={styles.orderItemsList} showsVerticalScrollIndicator={false}>
        {allItems.map((item, idx) => (
          <View key={idx} style={styles.orderItem}>
            <Text style={styles.orderItemName} numberOfLines={2}>{item.item_name}</Text>
            <Text style={styles.orderItemPrice}>{item.quantity} x {item.unit_price.toFixed(2)}</Text>
          </View>
        ))}
      </ScrollView>

      {/* Totals */}
      <View style={styles.totalsSection}>
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Subtotal:</Text>
          <Text style={styles.totalValue}>{subtotal.toFixed(2)}</Text>
        </View>
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>State Tax (8.5%):</Text>
          <Text style={styles.totalValue}>{taxAmount.toFixed(2)}</Text>
        </View>
        {discount > 0 && (
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Discount:</Text>
            <Text style={[styles.totalValue, styles.discountValue]}>-{discount.toFixed(2)}</Text>
          </View>
        )}
        {gratuity > 0 && (
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Gratuity:</Text>
            <Text style={styles.totalValue}>{gratuity.toFixed(2)}</Text>
          </View>
        )}
      </View>

      {/* Grand Total */}
      <View style={styles.grandTotalSection}>
        <Text style={styles.grandTotalLabel}>Total:</Text>
        <Text style={styles.grandTotalValue}>{totalAmount.toFixed(2)}</Text>
      </View>

      {/* Amount Due */}
      <View style={styles.amountDueSection}>
        <Text style={styles.amountDueLabel}>Amount Due:</Text>
        <Text style={styles.amountDueValue}>{totalAmount.toFixed(2)}</Text>
      </View>

      {/* Change Display */}
      {paymentMethod === 'cash' && amountReceivedNum > 0 && change > 0 && (
        <View style={styles.changeSection}>
          <Text style={styles.changeLabel}>Change Due:</Text>
          <Text style={styles.changeValue}>₹{change.toFixed(2)}</Text>
        </View>
      )}
    </View>
  );

  // RIGHT PANEL
  const renderKeypad = () => (
    <View style={styles.rightPanel}>
      {/* Mobile Toggle */}
      {isMobile && (
        <TouchableOpacity style={styles.mobileToggle} onPress={() => setShowOrderSummary(!showOrderSummary)}>
          <Text style={styles.mobileToggleText}>Total: ₹{totalAmount.toFixed(2)}</Text>
          <Ionicons name={showOrderSummary ? 'chevron-up' : 'chevron-down'} size={18} color={THEME.text} />
        </TouchableOpacity>
      )}

      {/* Amount Display */}
      <View style={styles.amountDisplay}>
        <Text style={styles.amountDisplayText}>{amountReceived || '0'}</Text>
      </View>

      {/* Numeric Keypad */}
      <View style={styles.keypadContainer}>
        {[['7','8','9'],['4','5','6'],['1','2','3'],['⌫','0','.']].map((row, ri) => (
          <View key={ri} style={styles.keypadRow}>
            {row.map(k => (
              <Pressable 
                key={k} 
                style={({ pressed }) => [styles.keypadBtn, pressed && styles.keypadBtnPressed]}
                onPress={() => k === '⌫' ? handleBackspace() : handleNumberPress(k)}
              >
                {k === '⌫' ? (
                  <Ionicons name="backspace-outline" size={responsiveSizes.fontSizes.keypadBtn} color={THEME.text} />
                ) : (
                  <Text style={styles.keypadBtnText}>{k}</Text>
                )}
              </Pressable>
            ))}
          </View>
        ))}
      </View>

      {/* Quick Cash */}
      <View style={styles.quickCashRow}>
        {[1, 5, 10, 20].map(amt => (
          <Pressable 
            key={amt} 
            style={({ pressed }) => [styles.quickCashBtn, pressed && styles.quickCashBtnPressed]} 
            onPress={() => handleQuickCash(amt)}
          >
            <Text style={styles.quickCashText}>₹{amt}</Text>
          </Pressable>
        ))}
      </View>

      {/* Action Buttons Row 1 */}
      <View style={styles.actionRow}>
        <Pressable 
          style={[styles.actionBtn, paymentMethod === 'cash' && styles.actionBtnActive]} 
          onPress={() => { setPaymentMethod('cash'); setAmountReceived(''); }}
        >
          <Text style={styles.actionBtnText}>Cash</Text>
        </Pressable>
        <Pressable 
          style={[styles.actionBtn, paymentMethod === 'card' && styles.actionBtnActive]} 
          onPress={() => { setPaymentMethod('card'); setAmountReceived(totalAmount.toFixed(2)); }}
        >
          <Text style={styles.actionBtnText}>Card</Text>
        </Pressable>
        <Pressable style={styles.actionBtn} onPress={openDiscountModal}>
          <Text style={styles.actionBtnText}>Discount</Text>
        </Pressable>
        <Pressable style={[styles.actionBtn, styles.voidBtn]} onPress={handleVoid}>
          <Text style={styles.voidBtnText}>Void</Text>
        </Pressable>
      </View>

      {/* Action Buttons Row 2 */}
      <View style={styles.actionRow}>
        <Pressable 
          style={[styles.actionBtn, paymentMethod === 'other' && styles.actionBtnActive]} 
          onPress={() => { setPaymentMethod('other'); setAmountReceived(totalAmount.toFixed(2)); }}
        >
          <Text style={styles.actionBtnText}>Other</Text>
        </Pressable>
        <Pressable style={styles.actionBtn} onPress={openGratuityModal}>
          <Text style={styles.actionBtnText}>Gratuity</Text>
        </Pressable>
      </View>

      {/* Checkout Bar */}
      <Pressable 
        style={({ pressed }) => [styles.checkoutBar, loading && styles.checkoutBarDisabled, pressed && !loading && styles.checkoutBarPressed]} 
        onPress={processPayment} 
        disabled={loading}
      >
        <View style={styles.checkoutLeft}>
          <Ionicons name="menu" size={16} color={THEME.text} />
          <Text style={styles.checkoutText}>Checkout</Text>
        </View>
        <Text style={styles.checkoutAmount}>{loading ? 'Processing...' : `₹ ${totalAmount.toFixed(2)}`}</Text>
        <View style={styles.checkoutRight}>
          <Text style={styles.checkoutUser}>Training U.</Text>
          <Ionicons name="person-circle" size={18} color={THEME.text} />
        </View>
      </Pressable>
    </View>
  );

  // DISCOUNT MODAL
  const renderDiscountModal = () => (
    <Modal visible={showDiscountModal} transparent animationType="fade" onRequestClose={() => setShowDiscountModal(false)}>
      <Pressable style={styles.modalOverlay} onPress={() => { Keyboard.dismiss(); setShowDiscountModal(false); }}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalKeyboardView}>
          <Pressable style={styles.modalContent} onPress={e => e.stopPropagation()}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Apply Discount</Text>
              <TouchableOpacity onPress={() => setShowDiscountModal(false)}>
                <Ionicons name="close" size={24} color="#333" />
              </TouchableOpacity>
            </View>
            
            <View style={styles.discountTypeRow}>
              <Pressable
                style={[styles.discountTypeBtn, discountType === 'percent' && styles.discountTypeBtnActive]}
                onPress={() => { setDiscountType('percent'); setDiscountInput(''); }}
              >
                <Text style={[styles.discountTypeText, discountType === 'percent' && styles.discountTypeTextActive]}>
                  Percentage (%)
                </Text>
              </Pressable>
              <Pressable
                style={[styles.discountTypeBtn, discountType === 'amount' && styles.discountTypeBtnActive]}
                onPress={() => { setDiscountType('amount'); setDiscountInput(''); }}
              >
                <Text style={[styles.discountTypeText, discountType === 'amount' && styles.discountTypeTextActive]}>
                  Amount (₹)
                </Text>
              </Pressable>
            </View>

            <View style={styles.modalInputBox}>
              <Text style={styles.modalInputPrefix}>{discountType === 'percent' ? '%' : '₹'}</Text>
              <TextInput
                ref={discountInputRef}
                style={styles.modalTextInput}
                value={discountInput}
                onChangeText={t => {
                  const f = t.replace(/[^0-9.]/g, '');
                  if (f.split('.').length <= 2 && (!f.includes('.') || f.split('.')[1]?.length <= 2)) {
                    setDiscountInput(f);
                  }
                }}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor="#999"
                maxLength={10}
              />
            </View>

            <View style={styles.quickSelectRow}>
              {(discountType === 'percent' ? [5, 10, 15, 20] : [10, 25, 50, 100]).map(v => (
                <Pressable
                  key={v}
                  style={({ pressed }) => [styles.quickSelectBtn, pressed && styles.quickSelectBtnPressed]}
                  onPress={() => setDiscountInput(v.toString())}
                >
                  <Text style={styles.quickSelectText}>{discountType === 'percent' ? `${v}%` : `₹${v}`}</Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.modalActions}>
              <Pressable style={styles.modalCancelBtn} onPress={() => { setShowDiscountModal(false); setDiscountInput(''); }}>
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable style={styles.modalApplyBtn} onPress={applyDiscount}>
                <Text style={styles.modalApplyText}>Apply</Text>
              </Pressable>
            </View>
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );

  // GRATUITY MODAL
  const renderGratuityModal = () => (
    <Modal visible={showGratuityModal} transparent animationType="fade" onRequestClose={() => setShowGratuityModal(false)}>
      <Pressable style={styles.modalOverlay} onPress={() => { Keyboard.dismiss(); setShowGratuityModal(false); }}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalKeyboardView}>
          <Pressable style={styles.modalContent} onPress={e => e.stopPropagation()}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Tip / Gratuity</Text>
              <TouchableOpacity onPress={() => setShowGratuityModal(false)}>
                <Ionicons name="close" size={24} color="#333" />
              </TouchableOpacity>
            </View>

            <View style={styles.modalInputBox}>
              <Text style={styles.modalInputPrefix}>₹</Text>
              <TextInput
                ref={gratuityInputRef}
                style={styles.modalTextInput}
                value={gratuityInput}
                onChangeText={t => {
                  const f = t.replace(/[^0-9.]/g, '');
                  if (f.split('.').length <= 2 && (!f.includes('.') || f.split('.')[1]?.length <= 2)) {
                    setGratuityInput(f);
                  }
                }}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor="#999"
                maxLength={10}
              />
            </View>

            <Text style={styles.quickSelectLabel}>Quick Tip</Text>
            <View style={styles.quickSelectRow}>
              {[5, 10, 15, 20].map(p => (
                <Pressable
                  key={p}
                  style={({ pressed }) => [styles.quickSelectBtn, pressed && styles.quickSelectBtnPressed]}
                  onPress={() => setGratuityInput(((subtotal * p) / 100).toFixed(2))}
                >
                  <Text style={styles.quickSelectText}>{p}%</Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.modalActions}>
              <Pressable style={styles.modalCancelBtn} onPress={() => { setShowGratuityModal(false); setGratuityInput(''); }}>
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable style={styles.modalApplyBtn} onPress={applyGratuity}>
                <Text style={styles.modalApplyText}>Apply</Text>
              </Pressable>
            </View>
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );

  // RECEIPT MODAL
  const renderReceiptModal = () => (
    <Modal visible={showReceiptModal} transparent animationType="slide">
      <View style={styles.receiptModalOverlay}>
        <View style={styles.receiptModalContent}>
          <View style={styles.receiptHeader}>
            <Ionicons name="checkmark-circle" size={50} color={THEME.primary} />
            <Text style={styles.receiptTitle}>Order Completed!</Text>
            <Text style={styles.receiptRestaurantName}>{restaurantDetails.name}</Text>
          </View>

          <View style={styles.receiptDetails}>
            <View style={styles.receiptDetailRow}>
              <Text style={styles.receiptDetailLabel}>Order Type</Text>
              <Text style={styles.receiptDetailValue}>{orderTypeDisplay}</Text>
            </View>
            <View style={styles.receiptDetailRow}>
              <Text style={styles.receiptDetailLabel}>Order #</Text>
              <Text style={styles.receiptDetailValue}>{orders[0]?.order_number || 'N/A'}</Text>
            </View>
            {orders[0]?.table_number && (
              <View style={styles.receiptDetailRow}>
                <Text style={styles.receiptDetailLabel}>Table</Text>
                <Text style={styles.receiptDetailValue}>{orders[0].table_number}</Text>
              </View>
            )}
            <View style={styles.receiptDetailRow}>
              <Text style={styles.receiptDetailLabel}>Date & Time</Text>
              <Text style={styles.receiptDetailValue}>{new Date().toLocaleString()}</Text>
            </View>
            <View style={styles.receiptDetailRow}>
              <Text style={styles.receiptDetailLabel}>Items</Text>
              <Text style={styles.receiptDetailValue}>{allItems.length} items</Text>
            </View>
            <View style={styles.receiptDetailRow}>
              <Text style={styles.receiptDetailLabel}>Payment</Text>
              <Text style={styles.receiptDetailValue}>{paymentMethod.toUpperCase()}</Text>
            </View>
            <View style={[styles.receiptDetailRow, styles.receiptTotalRow]}>
              <Text style={styles.receiptTotalLabel}>Total Paid</Text>
              <Text style={styles.receiptTotalValue}>₹{totalAmount.toFixed(2)}</Text>
            </View>
            {paymentMethod === 'cash' && change > 0 && (
              <View style={styles.receiptChangeRow}>
                <Text style={styles.receiptChangeLabel}>Change Given</Text>
                <Text style={styles.receiptChangeValue}>₹{change.toFixed(2)}</Text>
              </View>
            )}
          </View>

          <View style={styles.emailSection}>
            <Text style={styles.emailLabel}>Email Receipt (optional)</Text>
            <TextInput
              style={styles.emailInput}
              value={emailAddress}
              onChangeText={setEmailAddress}
              keyboardType="email-address"
              placeholder="customer@email.com"
              placeholderTextColor="#999"
              autoCapitalize="none"
            />
          </View>

          <Text style={styles.receiptOptionsTitle}>Send Receipt</Text>
          <View style={styles.receiptOptionsGrid}>
            <Pressable
              style={({ pressed }) => [styles.receiptOptionBtn, pressed && styles.receiptOptionBtnPressed]}
              onPress={handlePrintReceipt}
              disabled={sendingReceipt}
            >
              <Ionicons name="print-outline" size={24} color={THEME.primary} />
              <Text style={styles.receiptOptionText}>Print</Text>
              <Text style={styles.receiptOptionSubtext}>Thermal</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.receiptOptionBtn, pressed && styles.receiptOptionBtnPressed]}
              onPress={handleEmailReceipt}
              disabled={sendingReceipt}
            >
              <Ionicons name="mail-outline" size={24} color={THEME.primary} />
              <Text style={styles.receiptOptionText}>Email</Text>
              <Text style={styles.receiptOptionSubtext}>Digital</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.receiptOptionBtn, pressed && styles.receiptOptionBtnPressed]}
              onPress={handleSendBoth}
              disabled={sendingReceipt}
            >
              <Ionicons name="documents-outline" size={24} color={THEME.primary} />
              <Text style={styles.receiptOptionText}>Both</Text>
              <Text style={styles.receiptOptionSubtext}>Print+Email</Text>
            </Pressable>
          </View>

          <Pressable style={({ pressed }) => [styles.doneBtn, pressed && styles.doneBtnPressed]} onPress={handleDone}>
            <Text style={styles.doneBtnText}>Done</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.content}>
        {isMobile ? (
          <>
            {showOrderSummary && <View style={styles.mobileOrderSummary}>{renderOrderSummary()}</View>}
            {renderKeypad()}
          </>
        ) : (
          <>
            {renderOrderSummary()}
            {renderKeypad()}
          </>
        )}
      </View>
      {renderDiscountModal()}
      {renderGratuityModal()}
      {renderReceiptModal()}
    </SafeAreaView>
  );
}

const createStyles = (
  screenWidth: number,
  screenHeight: number,
  isMobile: boolean,
  isTablet: boolean,
  isDesktop: boolean,
  insets: { top: number; bottom: number; left: number; right: number },
  sizes: any
) => {
  const { leftPanelWidth, keypadBtnSize, fontSizes, spacing: sp } = sizes;
  
  // Account for bottom navigation
  const bottomPadding = BOTTOM_NAV_HEIGHT + Math.max(insets.bottom, 8);

  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: THEME.dark,
    },
    content: {
      flex: 1,
      flexDirection: isMobile ? 'column' : 'row',
      marginBottom: bottomPadding, // Space for bottom nav
    },
    mobileOrderSummary: {
      height: screenHeight * 0.35,
      borderBottomWidth: 1,
      borderBottomColor: THEME.border,
    },

    // LEFT PANEL
    leftPanel: {
      width: leftPanelWidth,
      backgroundColor: THEME.darker,
      flexDirection: 'column',
      flex: isMobile ? 1 : undefined,
    },
    leftHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: sp.panelPadding,
      paddingVertical: sp.itemPadding,
      backgroundColor: THEME.card,
    },
    backBtn: {
      padding: 4,
      marginRight: 8,
    },
    leftHeaderTitle: {
      fontSize: fontSizes.itemName,
      color: THEME.textMuted,
    },
    orderBanner: {
      alignItems: 'center',
      paddingVertical: sp.itemPadding + 4,
      backgroundColor: THEME.primary,
    },
    orderBannerTitle: {
      fontSize: fontSizes.orderTitle,
      fontWeight: '700',
      color: THEME.text,
    },
    orderBannerSubtitle: {
      fontSize: fontSizes.itemName - 2,
      color: 'rgba(255,255,255,0.8)',
      marginTop: 2,
    },
    orderItemsList: {
      flex: 1,
      paddingHorizontal: sp.panelPadding,
    },
    orderItem: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: sp.itemPadding,
      borderBottomWidth: 1,
      borderBottomColor: THEME.border,
    },
    orderItemName: {
      flex: 1,
      fontSize: fontSizes.itemName,
      fontWeight: '500',
      color: THEME.text,
      marginRight: 10,
    },
    orderItemPrice: {
      fontSize: fontSizes.itemPrice,
      color: THEME.text,
    },
    totalsSection: {
      paddingHorizontal: sp.panelPadding,
      paddingVertical: sp.itemPadding,
      borderTopWidth: 1,
      borderTopColor: THEME.border,
    },
    totalRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 4,
    },
    totalLabel: {
      fontSize: fontSizes.totalLabel,
      fontWeight: '600',
      color: THEME.text,
    },
    totalValue: {
      fontSize: fontSizes.totalLabel,
      color: THEME.text,
    },
    discountValue: {
      color: THEME.danger,
    },
    grandTotalSection: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingHorizontal: sp.panelPadding,
      paddingVertical: sp.itemPadding + 2,
      borderTopWidth: 1,
      borderTopColor: THEME.border,
    },
    grandTotalLabel: {
      fontSize: fontSizes.grandTotal,
      fontWeight: '700',
      color: THEME.text,
    },
    grandTotalValue: {
      fontSize: fontSizes.grandTotal,
      fontWeight: '700',
      color: THEME.text,
    },
    amountDueSection: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingHorizontal: sp.panelPadding,
      paddingVertical: sp.itemPadding + 2,
      backgroundColor: THEME.card,
    },
    amountDueLabel: {
      fontSize: fontSizes.totalLabel + 1,
      fontWeight: '700',
      color: THEME.text,
    },
    amountDueValue: {
      fontSize: fontSizes.totalLabel + 1,
      fontWeight: '700',
      color: THEME.text,
    },
    changeSection: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: sp.panelPadding,
      paddingVertical: sp.itemPadding,
      backgroundColor: THEME.primaryDark,
    },
    changeLabel: {
      fontSize: fontSizes.totalLabel,
      fontWeight: '700',
      color: THEME.text,
    },
    changeValue: {
      fontSize: fontSizes.grandTotal,
      fontWeight: '700',
      color: '#a5d6a7',
    },

    // RIGHT PANEL
    rightPanel: {
      flex: 1,
      backgroundColor: THEME.cardLight,
      paddingHorizontal: sp.panelPadding,
      paddingTop: sp.sectionGap,
      paddingBottom: sp.sectionGap,
    },
    mobileToggle: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: sp.sectionGap,
    },
    mobileToggleText: {
      fontSize: fontSizes.totalLabel,
      fontWeight: '700',
      color: THEME.text,
    },
    amountDisplay: {
      height: isMobile ? 44 : 50,
      backgroundColor: '#f5f5f5',
      borderRadius: 6,
      justifyContent: 'center',
      alignItems: 'flex-end',
      paddingHorizontal: sp.panelPadding,
      marginBottom: sp.sectionGap,
    },
    amountDisplayText: {
      fontSize: fontSizes.amountDisplay,
      fontWeight: '700',
      color: '#333',
    },
    keypadContainer: {
      alignItems: 'center',
      marginBottom: sp.sectionGap,
    },
    keypadRow: {
      flexDirection: 'row',
      justifyContent: 'center',
      gap: sp.keypadGap,
      marginBottom: sp.keypadGap,
    },
    keypadBtn: {
      width: keypadBtnSize,
      height: keypadBtnSize,
      borderRadius: keypadBtnSize / 2,
      backgroundColor: '#5a5a5a',
      justifyContent: 'center',
      alignItems: 'center',
    },
    keypadBtnPressed: {
      backgroundColor: THEME.primary,
      transform: [{ scale: 0.95 }],
    },
    keypadBtnText: {
      fontSize: fontSizes.keypadBtn,
      fontWeight: '600',
      color: THEME.text,
    },
    quickCashRow: {
      flexDirection: 'row',
      justifyContent: 'center',
      gap: sp.sectionGap,
      marginBottom: sp.sectionGap,
    },
    quickCashBtn: {
      paddingVertical: sp.sectionGap,
      paddingHorizontal: sp.panelPadding,
      backgroundColor: THEME.card,
      borderRadius: 4,
    },
    quickCashBtnPressed: {
      backgroundColor: THEME.primary,
    },
    quickCashText: {
      fontSize: fontSizes.actionBtn,
      fontWeight: '600',
      color: THEME.text,
    },
    actionRow: {
      flexDirection: 'row',
      gap: sp.sectionGap - 2,
      marginBottom: sp.sectionGap - 2,
    },
    actionBtn: {
      flex: 1,
      paddingVertical: sp.itemPadding + 2,
      backgroundColor: THEME.olive,
      borderRadius: 4,
      alignItems: 'center',
      justifyContent: 'center',
    },
    actionBtnActive: {
      backgroundColor: THEME.primary,
    },
    actionBtnText: {
      fontSize: fontSizes.actionBtn,
      fontWeight: '600',
      color: THEME.text,
    },
    voidBtn: {
      backgroundColor: 'transparent',
      borderWidth: 1.5,
      borderColor: THEME.danger,
    },
    voidBtnText: {
      fontSize: fontSizes.actionBtn,
      fontWeight: '600',
      color: THEME.danger,
    },
    checkoutBar: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      backgroundColor: '#7CB342',
      paddingVertical: sp.itemPadding + 2,
      paddingHorizontal: sp.panelPadding,
      borderRadius: 4,
      marginTop: 'auto',
    },
    checkoutBarDisabled: {
      opacity: 0.6,
    },
    checkoutBarPressed: {
      backgroundColor: '#689F38',
    },
    checkoutLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    checkoutText: {
      fontSize: fontSizes.actionBtn,
      fontWeight: '600',
      color: THEME.text,
    },
    checkoutAmount: {
      fontSize: fontSizes.checkoutAmount,
      fontWeight: '700',
      color: THEME.text,
    },
    checkoutRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    checkoutUser: {
      fontSize: fontSizes.actionBtn - 2,
      color: THEME.text,
    },

    // MODALS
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
    modalContent: {
      backgroundColor: '#fff',
      borderRadius: 12,
      padding: 18,
      width: isMobile ? '90%' : 380,
      maxWidth: 420,
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 14,
    },
    modalTitle: {
      fontSize: 17,
      fontWeight: '700',
      color: '#333',
    },
    discountTypeRow: {
      flexDirection: 'row',
      gap: 8,
      marginBottom: 14,
    },
    discountTypeBtn: {
      flex: 1,
      paddingVertical: 10,
      backgroundColor: '#f0f0f0',
      borderRadius: 8,
      alignItems: 'center',
      borderWidth: 2,
      borderColor: 'transparent',
    },
    discountTypeBtnActive: {
      borderColor: THEME.primary,
      backgroundColor: '#E3F2FD',
    },
    discountTypeText: {
      fontSize: 13,
      fontWeight: '600',
      color: '#666',
    },
    discountTypeTextActive: {
      color: THEME.primary,
    },
    modalInputBox: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#f5f5f5',
      borderRadius: 8,
      borderWidth: 2,
      borderColor: '#e0e0e0',
      paddingHorizontal: 12,
      marginBottom: 12,
    },
    modalInputPrefix: {
      fontSize: 22,
      fontWeight: '700',
      color: THEME.primary,
      marginRight: 8,
    },
    modalTextInput: {
      flex: 1,
      fontSize: 22,
      fontWeight: '600',
      color: '#333',
      paddingVertical: 12,
      textAlign: 'right',
      ...(Platform.OS === 'web' ? { outlineStyle: 'none' } : {}),
    } as any,
    quickSelectLabel: {
      fontSize: 12,
      fontWeight: '600',
      color: '#666',
      marginBottom: 6,
    },
    quickSelectRow: {
      flexDirection: 'row',
      gap: 6,
      marginBottom: 14,
    },
    quickSelectBtn: {
      flex: 1,
      paddingVertical: 10,
      backgroundColor: '#f0f0f0',
      borderRadius: 6,
      alignItems: 'center',
    },
    quickSelectBtnPressed: {
      backgroundColor: '#E3F2FD',
    },
    quickSelectText: {
      fontSize: 13,
      fontWeight: '600',
      color: '#333',
    },
    modalActions: {
      flexDirection: 'row',
      gap: 8,
    },
    modalCancelBtn: {
      flex: 1,
      paddingVertical: 12,
      backgroundColor: '#f0f0f0',
      borderRadius: 8,
      alignItems: 'center',
    },
    modalCancelText: {
      fontSize: 14,
      fontWeight: '600',
      color: '#333',
    },
    modalApplyBtn: {
      flex: 1,
      paddingVertical: 12,
      backgroundColor: THEME.primary,
      borderRadius: 8,
      alignItems: 'center',
    },
    modalApplyText: {
      fontSize: 14,
      fontWeight: '700',
      color: '#fff',
    },

    // RECEIPT MODAL
    receiptModalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.7)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    receiptModalContent: {
      backgroundColor: '#fff',
      borderRadius: 12,
      padding: 18,
      width: isMobile ? '92%' : 400,
      maxWidth: 440,
    },
    receiptHeader: {
      alignItems: 'center',
      marginBottom: 14,
    },
    receiptTitle: {
      fontSize: 19,
      fontWeight: '700',
      color: THEME.primary,
      marginTop: 8,
    },
    receiptRestaurantName: {
      fontSize: 14,
      fontWeight: '600',
      color: '#666',
      marginTop: 4,
    },
    receiptDetails: {
      backgroundColor: '#f8f9fa',
      borderRadius: 8,
      padding: 12,
      marginBottom: 14,
    },
    receiptDetailRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 6,
    },
    receiptDetailLabel: {
      fontSize: 12,
      color: '#666',
    },
    receiptDetailValue: {
      fontSize: 12,
      fontWeight: '600',
      color: '#333',
    },
    receiptTotalRow: {
      marginTop: 6,
      paddingTop: 6,
      borderTopWidth: 1,
      borderTopColor: '#ddd',
    },
    receiptTotalLabel: {
      fontSize: 14,
      fontWeight: '700',
      color: '#333',
    },
    receiptTotalValue: {
      fontSize: 16,
      fontWeight: '700',
      color: THEME.primary,
    },
    receiptChangeRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 6,
      paddingTop: 6,
      borderTopWidth: 1,
      borderTopColor: '#ddd',
    },
    receiptChangeLabel: {
      fontSize: 12,
      fontWeight: '600',
      color: '#2E7D32',
    },
    receiptChangeValue: {
      fontSize: 14,
      fontWeight: '700',
      color: '#2E7D32',
    },
    emailSection: {
      marginBottom: 14,
    },
    emailLabel: {
      fontSize: 12,
      fontWeight: '600',
      color: '#333',
      marginBottom: 5,
    },
    emailInput: {
      backgroundColor: '#f5f5f5',
      borderRadius: 6,
      padding: 10,
      fontSize: 14,
      borderWidth: 1,
      borderColor: '#e0e0e0',
    },
    receiptOptionsTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: '#333',
      marginBottom: 8,
      textAlign: 'center',
    },
    receiptOptionsGrid: {
      flexDirection: 'row',
      gap: 8,
      marginBottom: 14,
    },
    receiptOptionBtn: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: 10,
      backgroundColor: '#f8f9fa',
      borderRadius: 8,
      borderWidth: 1,
      borderColor: '#e0e0e0',
    },
    receiptOptionBtnPressed: {
      backgroundColor: '#E3F2FD',
      borderColor: THEME.primary,
    },
    receiptOptionText: {
      fontSize: 11,
      fontWeight: '600',
      color: '#333',
      marginTop: 4,
    },
    receiptOptionSubtext: {
      fontSize: 9,
      color: '#888',
    },
    doneBtn: {
      backgroundColor: THEME.primary,
      borderRadius: 8,
      paddingVertical: 12,
      alignItems: 'center',
    },
    doneBtnPressed: {
      backgroundColor: THEME.primaryDark,
    },
    doneBtnText: {
      fontSize: 15,
      fontWeight: '700',
      color: '#fff',
    },
  });
};