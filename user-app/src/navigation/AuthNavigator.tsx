/**
 * Auth Navigator
 * Handles login, signup, and OTP verification flow
 * 
 * FIXED: Pass onAuthSuccess directly without wrapping in render function
 */

import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AuthStackParamList } from './types';
import { colors } from '../styles/theme';

// Screens
import WelcomeScreen from '../screens/auth/WelcomeScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import SignupScreen from '../screens/auth/SignupScreen';
import OtpVerificationScreen from '../screens/auth/OtpVerificationScreen';

// Re-export types
export type { AuthStackParamList };

const Stack = createNativeStackNavigator<AuthStackParamList>();

interface AuthNavigatorProps {
  onAuthSuccess: (user: any, token: string) => Promise<void>;
}

export default function AuthNavigator({ onAuthSuccess }: AuthNavigatorProps) {
  console.log('[AuthNavigator] Render, onAuthSuccess:', typeof onAuthSuccess);
  
  return (
    <Stack.Navigator
      initialRouteName="Welcome"
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.white },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="Welcome" component={WelcomeScreen} />
      
      <Stack.Screen name="Login">
        {(props) => {
          console.log('[AuthNavigator] Rendering LoginScreen');
          return <LoginScreen {...props} onAuthSuccess={onAuthSuccess} />;
        }}
      </Stack.Screen>
      
      <Stack.Screen name="Signup">
        {(props) => {
          console.log('[AuthNavigator] Rendering SignupScreen');
          return <SignupScreen {...props} onAuthSuccess={onAuthSuccess} />;
        }}
      </Stack.Screen>
      
      <Stack.Screen name="OtpVerification">
        {(props) => {
          console.log('[AuthNavigator] Rendering OtpVerificationScreen');
          return <OtpVerificationScreen {...props} onAuthSuccess={onAuthSuccess} />;
        }}
      </Stack.Screen>
    </Stack.Navigator>
  );
}