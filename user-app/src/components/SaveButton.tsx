/**
 * Save Button Component
 * 
 * Reusable heart button for saving/unsaving restaurants.
 * Can be used on restaurant cards, detail screens, etc.
 */

import React, { useState, useEffect } from 'react';
import {
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../styles/theme';
import savedRestaurantsApi from '../services/savedRestaurantsApi';
import { useAuth } from '../context/AuthContext';

interface SaveButtonProps {
  restaurantId: string;
  initialSaved?: boolean;
  size?: number;
  style?: ViewStyle;
  onSaveChange?: (isSaved: boolean) => void;
  onLoginRequired?: () => void;
}

export default function SaveButton({
  restaurantId,
  initialSaved = false,
  size = 24,
  style,
  onSaveChange,
  onLoginRequired,
}: SaveButtonProps) {
  const { isAuthenticated } = useAuth();
  const [isSaved, setIsSaved] = useState(initialSaved);
  const [isLoading, setIsLoading] = useState(false);

  // Update state when initialSaved prop changes
  useEffect(() => {
    setIsSaved(initialSaved);
  }, [initialSaved]);

  const handlePress = async () => {
    console.log('[SaveButton] Pressed, restaurantId:', restaurantId, 'isAuthenticated:', isAuthenticated);
    
    if (!isAuthenticated) {
      console.log('[SaveButton] Not authenticated, calling onLoginRequired');
      if (onLoginRequired) {
        onLoginRequired();
      } else {
        Alert.alert('Login Required', 'Please login to save restaurants.');
      }
      return;
    }

    if (!restaurantId) {
      console.error('[SaveButton] No restaurantId provided');
      return;
    }

    setIsLoading(true);
    
    // Optimistic update
    const previousState = isSaved;
    setIsSaved(!isSaved);
    
    try {
      console.log('[SaveButton] Calling toggleSave API...');
      const response = await savedRestaurantsApi.toggleSave(restaurantId);
      console.log('[SaveButton] API Response:', response);
      
      setIsSaved(response.is_saved);
      onSaveChange?.(response.is_saved);
    } catch (error: any) {
      console.error('[SaveButton] Toggle failed:', error);
      // Revert on error
      setIsSaved(previousState);
      Alert.alert('Error', error.message || 'Failed to save restaurant. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <TouchableOpacity
      style={[styles.button, { width: size + 20, height: size + 20 }, style]}
      onPress={handlePress}
      disabled={isLoading}
      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      activeOpacity={0.7}
    >
      {isLoading ? (
        <ActivityIndicator size="small" color={colors.red} />
      ) : (
        <Ionicons
          name={isSaved ? 'heart' : 'heart-outline'}
          size={size}
          color={isSaved ? colors.red : colors.gray400}
        />
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    justifyContent: 'center',
    alignItems: 'center',
  },
});