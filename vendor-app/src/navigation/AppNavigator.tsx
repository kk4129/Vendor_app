/**
 * Main App Navigator
 * Bottom tab navigation for easy access
 * 
 * CHANGE: Replaced "Settings" (More) tab with "Admin" tab
 */

import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../styles/theme';

// Screens
import DashboardScreen from '../screens/DashboardScreen';
import AdminPortal from '../screens/admin/AdminPortal';

// Stack navigators for nested screens
import MenuStackNavigator from './MenuStackNavigator';
import OrdersStackNavigator from './OrdersStackNavigator';
import InventoryStackNavigator from './InventoryStackNavigator';
import POSStackNavigator from './POSStackNavigator';

const Tab = createBottomTabNavigator();

export default function AppNavigator() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.blue,
        tabBarInactiveTintColor: colors.blackLight,
        tabBarStyle: {
          borderTopWidth: 1,
          borderTopColor: colors.blackLighter,
          paddingBottom: 8,
          paddingTop: 8,
          height: 70,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
          marginTop: 4,
        },
        tabBarIconStyle: {
          marginTop: 4,
        },
      }}
    >
      <Tab.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home" size={size} color={color} />
          ),
          tabBarLabel: 'Home',
        }}
      />
      <Tab.Screen
        name="Menu"
        component={MenuStackNavigator}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="restaurant" size={size} color={color} />
          ),
          tabBarLabel: 'Menu',
        }}
      />
      <Tab.Screen
        name="POS"
        component={POSStackNavigator}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="cash" size={size} color={color} />
          ),
          tabBarLabel: 'POS',
        }}
      />
      <Tab.Screen
        name="Orders"
        component={OrdersStackNavigator}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="receipt" size={size} color={color} />
          ),
          tabBarLabel: 'Orders',
          tabBarBadge: undefined,
        }}
      />
      <Tab.Screen
        name="Inventory"
        component={InventoryStackNavigator}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="cube" size={size} color={color} />
          ),
          tabBarLabel: 'Stock',
        }}
      />
      <Tab.Screen
        name="Admin"
        component={AdminPortal}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="analytics" size={size} color={color} />
          ),
          tabBarLabel: 'Admin',
        }}
      />
    </Tab.Navigator>
  );
}