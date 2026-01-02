/**
 * Customer Navigator
 * Main navigation for authenticated customers
 * Updated with Address management screens
 * 
 * FIXED: CartTab now uses CartStackNavigator with SelectAddress screen
 */

import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { View, Text, StyleSheet } from 'react-native';
import { colors } from '../styles/theme';
import { useCart } from '../context/CartContext';

// Types
import {
  CustomerTabParamList,
  HomeStackParamList,
  ProfileStackParamList,
} from './types';

// Re-export types for convenience
export type { CustomerTabParamList, HomeStackParamList, ProfileStackParamList };

// Home Stack Screens
import HomeScreen from '../screens/customer/HomeScreen';
import SearchScreen from '../screens/customer/SearchScreen';
import SavedScreen from '../screens/customer/SavedScreen';
import ProfileScreen from '../screens/customer/ProfileScreen';
import RestaurantDetailsScreen from '../screens/customer/RestaurantDetailsScreen';
import EditProfileScreen from '../screens/customer/EditProfileScreen';
import CartScreen from '../screens/customer/CartScreen';
import CheckoutScreen from '../screens/customer/CheckoutScreen';
import OrderConfirmationScreen from '../screens/customer/OrderConfirmationScreen';
import OrderTrackingScreen from '../screens/customer/OrderTrackingScreen';
import SelectAddressScreen from '../screens/customer/SelectAddressScreen';

// Profile Stack Screens
import HelpScreen from '../screens/customer/HelpScreen';
import AboutScreen from '../screens/customer/AboutScreen';
import AddressesScreen from '../screens/customer/AddressesScreen';
import AddEditAddressScreen from '../screens/customer/AddEditAddressScreen';
import OrdersScreen from '../screens/customer/OrdersScreen';
import OrderDetailScreen from '../screens/customer/OrderDetailScreen';

// ============================================
// NAVIGATORS
// ============================================

const Tab = createBottomTabNavigator<CustomerTabParamList>();
const HomeStack = createNativeStackNavigator<HomeStackParamList>();
const CartStack = createNativeStackNavigator<HomeStackParamList>();
const ProfileStack = createNativeStackNavigator<ProfileStackParamList>();

// ============================================
// CART BADGE COMPONENT
// ============================================

const CartBadge = () => {
  const { itemsCount } = useCart();

  if (itemsCount === 0) return null;

  return (
    <View style={styles.badge}>
      <Text style={styles.badgeText}>
        {itemsCount > 99 ? '99+' : itemsCount}
      </Text>
    </View>
  );
};

// ============================================
// HOME STACK NAVIGATOR
// ============================================

function HomeStackNavigator() {
  return (
    <HomeStack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      <HomeStack.Screen name="Home" component={HomeScreen} />
      <HomeStack.Screen
        name="RestaurantDetails"
        component={RestaurantDetailsScreen}
      />
      <HomeStack.Screen name="Cart" component={CartScreen} />
      <HomeStack.Screen name="Checkout" component={CheckoutScreen} />
      <HomeStack.Screen
        name="OrderConfirmation"
        component={OrderConfirmationScreen}
      />
      <HomeStack.Screen
        name="OrderTracking"
        component={OrderTrackingScreen}
      />
      <HomeStack.Screen
        name="SelectAddress"
        component={SelectAddressScreen}
      />
    </HomeStack.Navigator>
  );
}

// ============================================
// CART STACK NAVIGATOR
// Has same screens as HomeStack but starts at Cart
// This ensures SelectAddress is accessible from Cart tab
// ============================================

function CartStackNavigator() {
  return (
    <CartStack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      <CartStack.Screen name="Cart" component={CartScreen} />
      <CartStack.Screen name="Checkout" component={CheckoutScreen} />
      <CartStack.Screen
        name="SelectAddress"
        component={SelectAddressScreen}
      />
      <CartStack.Screen
        name="OrderConfirmation"
        component={OrderConfirmationScreen}
      />
      <CartStack.Screen
        name="OrderTracking"
        component={OrderTrackingScreen}
      />
      {/* Allow navigating to restaurant from cart if needed */}
      <CartStack.Screen
        name="RestaurantDetails"
        component={RestaurantDetailsScreen}
      />
      <CartStack.Screen name="Home" component={HomeScreen} />
    </CartStack.Navigator>
  );
}

// ============================================
// PROFILE STACK NAVIGATOR
// ============================================

interface ProfileStackNavigatorProps {
  onLogout: () => void;
}

function ProfileStackNavigator({ onLogout }: ProfileStackNavigatorProps) {
  return (
    <ProfileStack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      <ProfileStack.Screen name="Profile">
        {(props) => <ProfileScreen {...props} onLogout={onLogout} />}
      </ProfileStack.Screen>

      <ProfileStack.Screen
        name="EditProfile"
        component={EditProfileScreen}
        options={{ animation: 'slide_from_right' }}
      />

      <ProfileStack.Screen
        name="Help"
        component={HelpScreen}
        options={{ animation: 'slide_from_right' }}
      />

      <ProfileStack.Screen
        name="Orders"
        component={OrdersScreen}
        options={{ animation: 'slide_from_right' }}
      />

      <ProfileStack.Screen
        name="OrderDetail"
        component={OrderDetailScreen}
        options={{ animation: 'slide_from_right' }}
      />
      <ProfileStack.Screen
        name="Saved"
        component={SavedScreen}
        options={{ animation: 'slide_from_right' }}
      />
      <ProfileStack.Screen
        name="About"
        component={AboutScreen}
        options={{ animation: 'slide_from_right' }}
      />

      {/* Address Management Screens */}
      <ProfileStack.Screen
        name="Addresses"
        component={AddressesScreen}
        options={{ animation: 'slide_from_right' }}
      />

      <ProfileStack.Screen
        name="AddAddress"
        component={AddEditAddressScreen}
        options={{ animation: 'slide_from_right' }}
      />

      <ProfileStack.Screen
        name="EditAddress"
        component={AddEditAddressScreen}
        options={{ animation: 'slide_from_right' }}
      />
    </ProfileStack.Navigator>
  );
}

// ============================================
// MAIN CUSTOMER NAVIGATOR
// ============================================

interface CustomerNavigatorProps {
  user: any;
  onLogout: () => void;
}

export default function CustomerNavigator({ user, onLogout }: CustomerNavigatorProps) {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.gray400,
        tabBarStyle: {
          backgroundColor: colors.white,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          paddingBottom: 8,
          paddingTop: 8,
          height: 65,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
          marginTop: 2,
        },
      }}
    >
      <Tab.Screen
        name="HomeTab"
        component={HomeStackNavigator}
        options={{
          tabBarLabel: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'home' : 'home-outline'}
              size={24}
              color={color}
            />
          ),
        }}
      />
      <Tab.Screen
        name="SearchTab"
        component={SearchScreen}
        options={{
          tabBarLabel: 'Search',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'search' : 'search-outline'}
              size={24}
              color={color}
            />
          ),
        }}
      />
      <Tab.Screen
        name="CartTab"
        component={CartStackNavigator}
        options={{
          tabBarLabel: 'Cart',
          tabBarIcon: ({ color, focused }) => (
            <View>
              <Ionicons
                name={focused ? 'cart' : 'cart-outline'}
                size={24}
                color={color}
              />
              <CartBadge />
            </View>
          ),
        }}
      />
      {/* <Tab.Screen
        name="SavedTab"
        component={SavedScreen}
        options={{
          tabBarLabel: 'Saved',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'heart' : 'heart-outline'}
              size={24}
              color={color}
            />
          ),
        }}
      /> */}
      <Tab.Screen
        name="ProfileTab"
        options={{
          tabBarLabel: 'Profile',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'person' : 'person-outline'}
              size={24}
              color={color}
            />
          ),
        }}
      >
        {() => <ProfileStackNavigator onLogout={onLogout} />}
      </Tab.Screen>
    </Tab.Navigator>
  );
}

// ============================================
// STYLES
// ============================================

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    right: -8,
    top: -4,
    backgroundColor: colors.error,
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: colors.white,
    fontSize: 10,
    fontWeight: '700',
  },
});