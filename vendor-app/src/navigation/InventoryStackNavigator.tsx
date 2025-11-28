/**
 * Inventory Stack Navigator
 */

import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import InventoryScreen from '../screens/InventoryScreen';
import InventoryItemDetailScreen from '../screens/InventoryItemDetailScreen';
import AddInventoryItemScreen from '../screens/AddInventoryItemScreen';
import { colors } from '../styles/theme';

const Stack = createNativeStackNavigator();

export default function InventoryStackNavigator() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: {
          backgroundColor: colors.white,
        },
        headerTintColor: colors.black,
        headerTitleStyle: {
          fontWeight: 'bold',
          fontSize: 18,
        },
        headerShadowVisible: true,
      }}
    >
      <Stack.Screen
        name="InventoryList"
        component={InventoryScreen}
        options={{ title: 'Inventory' }}
      />
      <Stack.Screen
        name="ItemDetail"
        component={InventoryItemDetailScreen}
        options={{ title: 'Item Details' }}
      />
      <Stack.Screen
        name="AddItem"
        component={AddInventoryItemScreen}
        options={{ title: 'Add Stock Item' }}
      />
    </Stack.Navigator>
  );
}

