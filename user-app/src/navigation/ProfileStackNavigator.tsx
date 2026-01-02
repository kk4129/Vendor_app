/**
 * Profile Stack Navigator
 * Complete navigator with Orders and OrderDetail screens
 * 
 * File: src/navigation/ProfileStackNavigator.tsx
 */

import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

// Import screens
import ProfileScreen from '../screens/customer/ProfileScreen';
import EditProfileScreen from '../screens/customer/EditProfileScreen';
import HelpScreen from '../screens/customer/HelpScreen';
import AboutScreen from '../screens/customer/AboutScreen';
import AddressesScreen from '../screens/customer/AddressesScreen';
import OrdersScreen from '../screens/customer/OrdersScreen';
import OrderDetailScreen from '../screens/customer/OrderDetailScreen';

// ============================================
// NAVIGATION TYPES
// ============================================

export type ProfileStackParamList = {
  Profile: undefined;
  EditProfile: undefined;
  Help: undefined;
  About: undefined;
  Orders: undefined;
  OrderDetail: { orderId: string };  // ← Accepts orderId param
  Saved: undefined;
  Addresses: undefined;
  Payments: undefined;
  Notifications: undefined;
};

const Stack = createNativeStackNavigator<ProfileStackParamList>();

// ============================================
// NAVIGATOR COMPONENT
// ============================================

interface ProfileStackNavigatorProps {
  onLogout: () => void;
}

export default function ProfileStackNavigator({ onLogout }: ProfileStackNavigatorProps) {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false, // Using custom headers in each screen
      }}
    >
      <Stack.Screen name="Profile">
        {(props) => <ProfileScreen {...props} onLogout={onLogout} />}
      </Stack.Screen>
      
      <Stack.Screen 
        name="EditProfile" 
        component={EditProfileScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
      
      {/* =============================================
          ORDERS SCREENS
          ============================================= */}
      <Stack.Screen 
        name="Orders" 
        component={OrdersScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
      
      <Stack.Screen 
        name="OrderDetail" 
        component={OrderDetailScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
      
      <Stack.Screen 
        name="Help" 
        component={HelpScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
      
      <Stack.Screen 
        name="About" 
        component={AboutScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />
      
      <Stack.Screen 
        name="Addresses" 
        component={AddressesScreen}
        options={{
          animation: 'slide_from_right',
        }}
      />

      {/* Add other screens as you implement them */}
      {/*
      <Stack.Screen 
        name="Saved" 
        component={SavedScreen}
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen 
        name="Payments" 
        component={PaymentsScreen}
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen 
        name="Notifications" 
        component={NotificationsScreen}
        options={{ animation: 'slide_from_right' }}
      />
      */}
    </Stack.Navigator>
  );
}