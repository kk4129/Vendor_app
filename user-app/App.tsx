/**
 * App.tsx - Root Application Component
 * 
 * Navigation flow:
 * - isLoading: true → Show loading screen
 * - isAuthenticated: false → Show AuthNavigator
 * - isAuthenticated: true → Show CustomerNavigator
 */

import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { View, ActivityIndicator, StyleSheet, Text } from 'react-native';

// Providers
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { CartProvider } from './src/context/CartContext';

// Navigators
import AuthNavigator from './src/navigation/AuthNavigator';
import CustomerNavigator from './src/navigation/CustomerNavigator';

// Theme
import { colors } from './src/styles/theme';

// ============================================
// APP CONTENT - Decides which navigator to show
// ============================================

function AppContent() {
  const { user, isLoading, isAuthenticated, handleAuthSuccess, logout } = useAuth();

  // Debug: Log every render
  console.log('[AppContent] ====== RENDER ======');
  console.log('[AppContent] isLoading:', isLoading);
  console.log('[AppContent] isAuthenticated:', isAuthenticated);
  console.log('[AppContent] user:', user?.id || 'null');

  // Also log on mount and state changes
  useEffect(() => {
    console.log('[AppContent] useEffect - state changed');
    console.log('[AppContent] → isLoading:', isLoading);
    console.log('[AppContent] → isAuthenticated:', isAuthenticated);
    console.log('[AppContent] → user:', user?.id || 'null');
  }, [isLoading, isAuthenticated, user]);

  // Loading state
  if (isLoading) {
    console.log('[AppContent] → Rendering: LOADING SCREEN');
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  // Not authenticated - show auth flow
  if (!isAuthenticated || !user) {
    console.log('[AppContent] → Rendering: AUTH NAVIGATOR');
    return <AuthNavigator onAuthSuccess={handleAuthSuccess} />;
  }

  // Authenticated - show main app
  console.log('[AppContent] → Rendering: CUSTOMER NAVIGATOR');
  return (
    <CartProvider>
      <CustomerNavigator user={user} onLogout={logout} />
    </CartProvider>
  );
}

// ============================================
// ROOT APP
// ============================================

export default function App() {
  console.log('[App] Root render');
  
  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <AuthProvider>
          <StatusBar style="dark" />
          <AppContent />
        </AuthProvider>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

// ============================================
// STYLES
// ============================================

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.white,
    gap: 16,
  },
  loadingText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
});