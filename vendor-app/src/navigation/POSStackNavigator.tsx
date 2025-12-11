/**
 * POS Stack Navigator
 * 
 * Flow:
 * POSMain (Dine-In tables / Quick Serve menu - both embedded)
 *   ├── TableOrder (after selecting table in Dine-In)
 *   └── Payment
 * 
 * Note: TableLayout is now embedded in POSScreen (Dine-In mode)
 *       QuickServe is now embedded in POSScreen (Quick Serve mode)
 */

import React from 'react';
import { createNativeStackNavigator, NativeStackScreenProps } from '@react-navigation/native-stack';
import POSScreen from '../screens/POSScreen';
import TableOrderScreen from '../screens/TableOrderScreen';
import PaymentScreen from '../screens/PaymentScreen';
import { Order } from '../types';

// Define the param list for POS stack
export type POSStackParamList = {
  POSMain: undefined;
  TableOrder: {
    tableId: string;
    tableName?: string;
    restaurantId?: string;
    sessionId?: string;
    table?: any;
  };
  Payment: {
    orders: Order[];
    tableId?: string;
    activeSessionId?: string;
    restaurantId: string;
  };
};

// Export screen props types
export type POSScreenProps = NativeStackScreenProps<POSStackParamList, 'POSMain'>;
export type TableOrderScreenProps = NativeStackScreenProps<POSStackParamList, 'TableOrder'>;
export type PaymentScreenProps = NativeStackScreenProps<POSStackParamList, 'Payment'>;

const Stack = createNativeStackNavigator<POSStackParamList>();

export default function POSStackNavigator() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="POSMain" component={POSScreen} />
      <Stack.Screen name="TableOrder" component={TableOrderScreen} />
      <Stack.Screen
        name="Payment"
        component={PaymentScreen}
        options={{
          presentation: 'fullScreenModal',
        }}
      />
    </Stack.Navigator>
  );
}