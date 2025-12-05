/**
 * POS Stack Navigator
 */

import React from 'react';
import { createNativeStackNavigator, NativeStackScreenProps } from '@react-navigation/native-stack';
import TableLayoutScreen from '../screens/TableLayoutScreen';
import TableOrderScreen from '../screens/TableOrderScreen';
import NewOrderScreen from '../screens/NewOrderScreen';
import PaymentScreen from '../screens/PaymentScreen';
import { colors } from '../styles/theme';
import { Order } from '../types';

// Define the param list for POS stack
export type POSStackParamList = {
  TableLayout: {
    restaurantId?: string;
  } | undefined;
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
    // Note: Don't pass functions via navigation params (non-serializable)
    // The PaymentScreen will handle navigation back to TableLayout directly
  };
};

// Export screen props types for use in screens
export type TableLayoutScreenProps = NativeStackScreenProps<POSStackParamList, 'TableLayout'>;
export type TableOrderScreenProps = NativeStackScreenProps<POSStackParamList, 'TableOrder'>;
export type NewOrderScreenProps = NativeStackScreenProps<POSStackParamList, 'NewOrder'>;
export type PaymentScreenProps = NativeStackScreenProps<POSStackParamList, 'Payment'>;

const Stack = createNativeStackNavigator<POSStackParamList>();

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
      <Stack.Screen
        name="Payment"
        component={PaymentScreen}
        options={{
          headerShown: false,
          presentation: 'fullScreenModal',
        }}
      />
    </Stack.Navigator>
  );
}