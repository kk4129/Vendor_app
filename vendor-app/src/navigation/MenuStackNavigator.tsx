/**
 * Menu Stack Navigator
 */

import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import MenuScreen from '../screens/MenuScreen';
import MenuCategoryScreen from '../screens/MenuCategoryScreen';
import MenuItemDetailScreen from '../screens/MenuItemDetailScreen';
import AddMenuItemScreen from '../screens/AddMenuItemScreen';
import EditMenuItemScreen from '../screens/EditMenuItemScreen';
import VoiceMenuEntryScreen from '../screens/VoiceMenuEntryScreen';
import { colors } from '../styles/theme';
const Stack = createNativeStackNavigator();

export default function MenuStackNavigator() {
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
        name="MenuList"
        component={MenuScreen}
        options={{ title: 'Menu Management' }}
      />
      <Stack.Screen
        name="Category"
        component={MenuCategoryScreen}
        options={{ title: 'Category Items' }}
      />
      <Stack.Screen
        name="ItemDetail"
        component={MenuItemDetailScreen}
        options={{ title: 'Item Details' }}
      />
      <Stack.Screen
        name="AddItem"
        component={AddMenuItemScreen}
        options={{ title: 'Add Menu Item' }}
      />
      <Stack.Screen
        name="EditItem"
        component={EditMenuItemScreen}
        options={{ title: 'Edit Menu Item' }}
      />
      <Stack.Screen
        name="VoiceEntry"
        component={VoiceMenuEntryScreen}
        options={{ title: 'Voice Menu Entry' }}
      />
    </Stack.Navigator>
  );
}