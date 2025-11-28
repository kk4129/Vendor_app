/**
 * POS Stack Navigator
 */

import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import TableLayoutScreen from '../screens/TableLayoutScreen';
import TableOrderScreen from '../screens/TableOrderScreen';
import NewOrderScreen from '../screens/NewOrderScreen';
import { colors } from '../styles/theme';

const Stack = createNativeStackNavigator();

export default function POSStackNavigator() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen
        name="TableLayout"
        component={TableLayoutScreen}
      />
      <Stack.Screen
        name="TableOrder"
        component={TableOrderScreen}
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="NewOrder"
        component={NewOrderScreen}
        options={{
          headerShown: false,
        }}
      />
    </Stack.Navigator>
  );
}

