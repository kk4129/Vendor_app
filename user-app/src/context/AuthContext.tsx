/**
 * AuthContext.tsx
 * Authentication context for ShopInStreet Customer App
 * 
 * FIXED: Removed useCallback to avoid stale closure issues with state updates
 */

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  ReactNode,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../services/api';

// ============================================
// TYPES
// ============================================

export interface User {
  id: string;
  phone: string;
  name: string;
  email?: string;
  is_active: boolean;
  is_verified: boolean;
  loyalty_points?: number;
  created_at: string;
  last_login_at?: string;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  handleAuthSuccess: (user: User, token: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (userData: Partial<User>) => void;
  refreshUser: () => Promise<void>;
}

// ============================================
// STORAGE KEYS
// ============================================

const ACCESS_TOKEN_KEY = 'customer_access_token';
const USER_DATA_KEY = 'customer_user_data';

// ============================================
// CONTEXT
// ============================================

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// ============================================
// PROVIDER
// ============================================

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const isProcessingRef = useRef(false);
  const hasInitializedRef = useRef(false);

  // Derived state
  const isAuthenticated = user !== null;

  // ============================================
  // INITIALIZE
  // ============================================

  useEffect(() => {
    if (hasInitializedRef.current) return;
    hasInitializedRef.current = true;
    
    initAuth();
  }, []);

  const initAuth = async () => {
    try {
      console.log('[AuthContext] Initializing...');
      
      const [token, userData] = await Promise.all([
        AsyncStorage.getItem(ACCESS_TOKEN_KEY),
        AsyncStorage.getItem(USER_DATA_KEY),
      ]);

      if (token && userData) {
        try {
          const currentUser = await api.getCurrentUser();
          console.log('[AuthContext] Token valid, user:', currentUser.id);
          setUser(currentUser);
        } catch (error) {
          console.log('[AuthContext] Token invalid');
          await clearStorage();
        }
      }
    } catch (error) {
      console.error('[AuthContext] Init error:', error);
      await clearStorage();
    } finally {
      setIsLoading(false);
    }
  };

  const clearStorage = async () => {
    try {
      await AsyncStorage.multiRemove([ACCESS_TOKEN_KEY, USER_DATA_KEY]);
    } catch (error) {
      console.error('[AuthContext] Clear storage error:', error);
    }
  };

  // ============================================
  // HANDLE AUTH SUCCESS
  // NOT using useCallback - fresh function each render to avoid stale closures
  // ============================================

  const handleAuthSuccess = async (userData: User, token: string): Promise<void> => {
    console.log('[AuthContext] ====== handleAuthSuccess START ======');
    console.log('[AuthContext] userData.id:', userData?.id);
    console.log('[AuthContext] token received:', !!token);
    
    if (isProcessingRef.current) {
      console.log('[AuthContext] Already processing, skipping');
      return;
    }
    
    isProcessingRef.current = true;
    
    try {
      // Store to AsyncStorage first
      console.log('[AuthContext] Storing token...');
      await AsyncStorage.setItem(ACCESS_TOKEN_KEY, token);
      
      console.log('[AuthContext] Storing user data...');
      await AsyncStorage.setItem(USER_DATA_KEY, JSON.stringify(userData));
      
      // CRITICAL: Update React state to trigger re-render
      console.log('[AuthContext] Calling setUser() with:', userData.id);
      setUser(userData);
      console.log('[AuthContext] setUser() called - state update scheduled');
      
      console.log('[AuthContext] ====== handleAuthSuccess END ======');
      
    } catch (error) {
      console.error('[AuthContext] Error in handleAuthSuccess:', error);
      isProcessingRef.current = false;
      throw error;
    }
  };

  // ============================================
  // LOGOUT
  // ============================================

  const logout = async () => {
    console.log('[AuthContext] Logout called');
    isProcessingRef.current = false;
    
    try {
      await api.logout();
    } catch (error) {
      // Ignore logout API errors
    }
    
    await clearStorage();
    setUser(null);
  };

  // ============================================
  // UPDATE USER
  // ============================================

  const updateUser = (userData: Partial<User>) => {
    setUser((prev) => {
      if (!prev) return null;
      const updated = { ...prev, ...userData };
      AsyncStorage.setItem(USER_DATA_KEY, JSON.stringify(updated));
      return updated;
    });
  };

  // ============================================
  // REFRESH USER
  // ============================================

  const refreshUser = async () => {
    try {
      const currentUser = await api.getCurrentUser();
      setUser(currentUser);
      await AsyncStorage.setItem(USER_DATA_KEY, JSON.stringify(currentUser));
    } catch (error) {
      console.error('[AuthContext] Refresh error:', error);
    }
  };

  // ============================================
  // DEBUG: Log every state change
  // ============================================

  useEffect(() => {
    console.log('[AuthContext] ====== STATE CHANGED ======');
    console.log('[AuthContext] user:', user?.id || 'null');
    console.log('[AuthContext] isAuthenticated:', user !== null);
    console.log('[AuthContext] isLoading:', isLoading);
  }, [user, isLoading]);

  // ============================================
  // CONTEXT VALUE
  // ============================================

  const value: AuthContextType = {
    user,
    isLoading,
    isAuthenticated,
    handleAuthSuccess,
    logout,
    updateUser,
    refreshUser,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

// ============================================
// HOOK
// ============================================

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export default AuthContext;