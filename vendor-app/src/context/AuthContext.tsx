/**
 * AuthContext.tsx - Vendor App
 * 
 * Authentication context with user and restaurantId support.
 * 
 * USAGE:
 * const { isAuthenticated, user, restaurantId, login, logout } = useAuth();
 */

import React, { createContext, useState, useContext, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

// =============================================================================
// TYPES
// =============================================================================

/**
 * User object from backend /auth/verify-otp response
 */
interface User {
  id: string;
  phone: string;
  name: string | null;
  is_verified: boolean;
  restaurant_id: string | null;
  restaurant_name: string | null;
}

interface AuthContextType {
  /** Whether user is authenticated */
  isAuthenticated: boolean;
  
  /** Whether auth state is being loaded */
  isLoading: boolean;
  
  /** Current user object (null if not logged in) */
  user: User | null;
  
  /** Convenient access to restaurant ID */
  restaurantId: string | null;
  
  /** Call after successful OTP verification with token and user data */
  login: (accessToken: string, userData: User) => Promise<void>;
  
  /** Clear all auth data and logout */
  logout: () => Promise<void>;
}

// =============================================================================
// CONTEXT
// =============================================================================

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// =============================================================================
// PROVIDER
// =============================================================================

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);

  // Computed: easy access to restaurantId
  const restaurantId = user?.restaurant_id || null;

  // Check auth on mount
  useEffect(() => {
    checkAuth();
  }, []);

  /**
   * Check if user is already authenticated (on app start)
   */
  const checkAuth = async () => {
    try {
      const [token, storedUser] = await Promise.all([
        AsyncStorage.getItem('access_token'),
        AsyncStorage.getItem('user'),
      ]);

      if (token) {
        setIsAuthenticated(true);
        
        if (storedUser) {
          try {
            const userData: User = JSON.parse(storedUser);
            setUser(userData);
            console.log('✅ Auth restored:', { 
              userId: userData.id, 
              restaurantId: userData.restaurant_id 
            });
          } catch (parseError) {
            console.warn('⚠️ Could not parse stored user data');
          }
        } else {
          console.log('⚠️ Token found but no user data');
        }
      }
    } catch (error) {
      console.error('❌ Auth check failed:', error);
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Login - store token and user data
   * 
   * @param accessToken - JWT token from backend
   * @param userData - User object from backend (includes restaurant_id)
   */
  const login = async (accessToken: string, userData: User) => {
    try {
      // Store token and user data
      await AsyncStorage.setItem('access_token', accessToken);
      await AsyncStorage.setItem('user', JSON.stringify(userData));
      
      // Update state
      setUser(userData);
      setIsAuthenticated(true);
      
      console.log('✅ Login successful:', {
        userId: userData.id,
        restaurantId: userData.restaurant_id,
      });
    } catch (error) {
      console.error('❌ Login storage failed:', error);
      throw error;
    }
  };

  /**
   * Logout - clear all stored data
   */
  const logout = async () => {
    try {
      await AsyncStorage.multiRemove([
        'access_token',
        'refresh_token',
        'user',
      ]);
      
      setUser(null);
      setIsAuthenticated(false);
      
      console.log('✅ Logout successful');
    } catch (error) {
      console.error('❌ Logout failed:', error);
    }
  };

  return (
    <AuthContext.Provider 
      value={{ 
        isAuthenticated, 
        isLoading, 
        user,
        restaurantId,
        login, 
        logout 
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// =============================================================================
// HOOK
// =============================================================================

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}

// =============================================================================
// EXPORTS
// =============================================================================

export type { User, AuthContextType };