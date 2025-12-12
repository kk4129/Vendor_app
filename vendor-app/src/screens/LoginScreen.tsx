/**
 * Login Screen - X-style minimalist design
 * 
 * UPDATED: Now passes user data to login() for restaurantId support
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { authAPI } from '../services/api';
import { colors, spacing } from '../styles/theme';

// =============================================================================
// TYPES - Updated to accept login with token and user data
// =============================================================================

/**
 * User object from backend response
 */
interface User {
  id: string;
  phone: string;
  name: string | null;
  is_verified: boolean;
  restaurant_id: string | null;
  restaurant_name: string | null;
}

interface LoginScreenProps {
  /**
   * Called after successful OTP verification
   * Now accepts token and user data for proper storage
   */
  onLoginSuccess: (accessToken: string, userData: User) => Promise<void>;
}

// =============================================================================
// COMPONENT
// =============================================================================

export default function LoginScreen({ onLoginSuccess }: LoginScreenProps) {
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [loading, setLoading] = useState(false);

  const handleSendOTP = async () => {
    if (phone.length < 10) {
      Alert.alert('Error', 'Please enter a valid phone number');
      return;
    }

    setLoading(true);
    try {
      const response = await authAPI.sendOTP(phone);
      Alert.alert('Success', response.data.message);
      setStep('otp');
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async () => {
    if (otp.length !== 6) {
      Alert.alert('Error', 'Please enter 6-digit OTP');
      return;
    }

    setLoading(true);
    try {
      const response = await authAPI.verifyOTP(phone, otp);
      const { access_token, user } = response.data;

      // =======================================================================
      // UPDATED: Pass token and user data to onLoginSuccess
      // AuthContext.login() will handle storage and state update
      // =======================================================================
      console.log('✅ OTP verified, user data:', {
        userId: user.id,
        restaurantId: user.restaurant_id,
        restaurantName: user.restaurant_name,
      });
      
      await onLoginSuccess(access_token, user);
      
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Invalid OTP');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <View style={styles.content}>

        {/* Logo */}
        <View style={styles.logoContainer}>
          <Text style={styles.logo}>ShopInStreet</Text>
          <Text style={styles.logoSubtext}>Vendor Login</Text>
        </View>

        {/* Form */}
        <View style={styles.form}>
          {step === 'phone' ? (
            <>
              <TextInput
                style={styles.input}
                placeholder="Phone number"
                placeholderTextColor={colors.blackLight}
                keyboardType="phone-pad"
                maxLength={10}
                value={phone}
                onChangeText={setPhone}
                editable={!loading}
                autoFocus
              />

              <TouchableOpacity
                style={[styles.button, loading && styles.buttonDisabled]}
                onPress={handleSendOTP}
                disabled={loading}
                activeOpacity={0.8}
              >
                {loading ? (
                  <ActivityIndicator color={colors.white} size="small" />
                ) : (
                  <Text style={styles.buttonText}>Next</Text>
                )}
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.otpHint}>
                Enter the code we sent to{'\n'}
                <Text style={styles.phoneNumber}>+91 {phone}</Text>
              </Text>

              <TextInput
                style={styles.input}
                placeholder="6-digit code"
                placeholderTextColor={colors.blackLight}
                keyboardType="number-pad"
                maxLength={6}
                value={otp}
                onChangeText={setOtp}
                editable={!loading}
                autoFocus
              />

              <TouchableOpacity
                style={[styles.button, loading && styles.buttonDisabled]}
                onPress={handleVerifyOTP}
                disabled={loading}
                activeOpacity={0.8}
              >
                {loading ? (
                  <ActivityIndicator color={colors.white} size="small" />
                ) : (
                  <Text style={styles.buttonText}>Login</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.backButton}
                onPress={() => {
                  setStep('phone');
                  setOtp('');
                }}
              >
                <Text style={styles.backButtonText}>Use a different phone</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

      </View>
    </KeyboardAvoidingView>
  );
}

// =============================================================================
// STYLES
// =============================================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.white,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 32,
    maxWidth: 400,
    width: '100%',
    alignSelf: 'center',
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 64,
  },
  logo: {
    fontSize: 32,
    fontWeight: 'bold',
    color: colors.black,
    letterSpacing: -0.5,
  },
  logoSubtext: {
    fontSize: 15,
    color: colors.blackLight,
    marginTop: 8,
  },
  form: {
    width: '100%',
  },
  input: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.blackLighter,
    borderRadius: 4,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 17,
    color: colors.black,
    marginBottom: 16,
  },
  button: {
    backgroundColor: colors.blue,
    borderRadius: 24,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '700',
  },
  otpHint: {
    fontSize: 15,
    color: colors.black,
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 22,
  },
  phoneNumber: {
    fontWeight: '600',
  },
  backButton: {
    marginTop: 20,
    alignItems: 'center',
    paddingVertical: 8,
  },
  backButtonText: {
    color: colors.blue,
    fontSize: 14,
  },
});