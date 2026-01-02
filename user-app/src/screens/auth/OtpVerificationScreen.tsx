/**
 * OTP Verification Screen
 * Verify phone/email with OTP
 * 
 * FIXED: 
 * - Proper async/await flow
 * - Single API call with ref guards
 * - Correct onAuthSuccess callback
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { AuthStackParamList } from '../../navigation/types';
import { colors, spacing, borderRadius } from '../../styles/theme';
import api from '../../services/api';

type Props = NativeStackScreenProps<AuthStackParamList, 'OtpVerification'> & {
  onAuthSuccess: (user: any, token: string) => void;
};

const OTP_LENGTH = 6;
const RESEND_COOLDOWN = 60;

export default function OtpVerificationScreen({ navigation, route, onAuthSuccess }: Props) {
  const { phone, email, isNewUser } = route.params;
  
  // State
  const [otp, setOtp] = useState<string[]>(new Array(OTP_LENGTH).fill(''));
  const [isLoading, setIsLoading] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [error, setError] = useState('');
  const [resendCooldown, setResendCooldown] = useState(RESEND_COOLDOWN);
  const [canResend, setCanResend] = useState(false);
  const [isVerified, setIsVerified] = useState(false);

  // Refs
  const inputRefs = useRef<(TextInput | null)[]>([]);
  const isVerifyingRef = useRef(false);

  // Resend cooldown timer
  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown(prev => prev - 1), 1000);
      return () => clearTimeout(timer);
    } else {
      setCanResend(true);
    }
  }, [resendCooldown]);

  // Verify OTP function
  const verifyOtp = useCallback(async (otpValue: string) => {
    // Guards against multiple calls
    if (isVerifyingRef.current || isVerified || isLoading) {
      console.log('[OTP] Skipping - already verifying or verified');
      return;
    }

    if (otpValue.length !== OTP_LENGTH) {
      setError('Please enter the complete OTP');
      return;
    }

    console.log('[OTP] Starting verification...');
    isVerifyingRef.current = true;
    setIsLoading(true);
    setError('');

    try {
      let response;
      
      if (phone) {
        if (isNewUser) {
          console.log('[OTP] Calling verifySignup for new user');
          response = await api.verifySignup(phone, otpValue);
        } else {
          console.log('[OTP] Calling verifyOtp for existing user');
          response = await api.verifyOtp(phone, otpValue);
        }
      } else if (email) {
        console.log('[OTP] Calling verifyEmailOtp');
        response = await api.verifyEmailOtp(email, otpValue);
      } else {
        throw new Error('No phone or email provided');
      }

      console.log('[OTP] Verification successful!');
      console.log('[OTP] User:', response.user?.id);
      console.log('[OTP] Token received:', !!response.access_token);

      // Mark as verified to prevent any further calls
      setIsVerified(true);

      // CRITICAL: Call onAuthSuccess to update AuthContext
      // This triggers the state change that causes navigation
      console.log('[OTP] Calling onAuthSuccess...');
      await onAuthSuccess(response.user, response.access_token);
      console.log('[OTP] onAuthSuccess completed');

    } catch (err: any) {
      console.log('[OTP] Verification failed:', err.message);
      isVerifyingRef.current = false;
      
      const errorMessage = err.message || 'Invalid OTP. Please try again.';
      
      if (errorMessage.includes('expired')) {
        setError('OTP has expired. Please request a new one.');
      } else if (errorMessage.includes('attempts')) {
        setError(errorMessage);
      } else if (errorMessage.includes('not found') || errorMessage.includes('No pending')) {
        setError('Session expired. Please start over.');
        setTimeout(() => navigation.goBack(), 2000);
      } else {
        setError(errorMessage);
      }
      
      // Clear OTP on error
      setOtp(new Array(OTP_LENGTH).fill(''));
      setTimeout(() => inputRefs.current[0]?.focus(), 100);
      
    } finally {
      setIsLoading(false);
    }
  }, [phone, email, isNewUser, isVerified, isLoading, navigation, onAuthSuccess]);

  // Handle OTP input change
  const handleOtpChange = (value: string, index: number) => {
    if (isVerified || isLoading) return;
    if (!/^\d*$/.test(value)) return;

    const newOtp = [...otp];
    
    // Handle paste (multiple digits)
    if (value.length > 1) {
      const digits = value.replace(/\D/g, '').slice(0, OTP_LENGTH).split('');
      digits.forEach((digit, i) => {
        if (i < OTP_LENGTH) newOtp[i] = digit;
      });
      setOtp(newOtp);
      
      // Focus last filled or next empty
      const focusIndex = Math.min(digits.length, OTP_LENGTH - 1);
      inputRefs.current[focusIndex]?.focus();
      
      // Auto-verify if complete
      if (digits.length === OTP_LENGTH) {
        setTimeout(() => verifyOtp(digits.join('')), 100);
      }
      return;
    }

    // Single digit input
    newOtp[index] = value;
    setOtp(newOtp);
    setError('');

    if (value && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }

    // Auto-verify when last digit entered
    if (value && index === OTP_LENGTH - 1) {
      const fullOtp = newOtp.join('');
      if (fullOtp.length === OTP_LENGTH && !newOtp.includes('')) {
        setTimeout(() => verifyOtp(fullOtp), 100);
      }
    }
  };

  // Handle backspace
  const handleKeyPress = (key: string, index: number) => {
    if (key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  // Manual verify button press
  const handleVerifyPress = () => {
    const otpValue = otp.join('');
    verifyOtp(otpValue);
  };

  // Resend OTP
  const handleResend = async () => {
    if (!canResend || isResending) return;

    // Reset state for new OTP
    isVerifyingRef.current = false;
    setIsVerified(false);
    setIsResending(true);
    setCanResend(false);
    setResendCooldown(RESEND_COOLDOWN);
    setError('');
    setOtp(new Array(OTP_LENGTH).fill(''));

    try {
      if (phone) {
        await api.sendOtp(phone);
      } else if (email) {
        await api.sendEmailOtp(email);
      }
      inputRefs.current[0]?.focus();
    } catch (err: any) {
      setError(err.message || 'Failed to resend OTP');
      setCanResend(true);
      setResendCooldown(0);
    } finally {
      setIsResending(false);
    }
  };

  // Masked contact display
  const maskedContact = phone
    ? `+91 ${phone.slice(-10, -6)}****${phone.slice(-2)}`
    : email
    ? `${email.slice(0, 3)}***@${email.split('@')[1]}`
    : '';

  const isOtpComplete = otp.every(d => d !== '');

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            disabled={isLoading}
          >
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        {/* Content */}
        <View style={styles.content}>
          {/* Icon */}
          <View style={styles.iconContainer}>
            <Ionicons 
              name={isVerified ? "checkmark-circle" : "shield-checkmark"} 
              size={48} 
              color={isVerified ? colors.success : colors.primary} 
            />
          </View>

          {/* Title */}
          <Text style={styles.title}>
            {isVerified ? 'Verified!' : `Verify your ${phone ? 'phone' : 'email'}`}
          </Text>
          <Text style={styles.subtitle}>
            {isVerified 
              ? 'Redirecting to home...'
              : <>We've sent a 6-digit code to{'\n'}<Text style={styles.contactText}>{maskedContact}</Text></>
            }
          </Text>

          {/* OTP Input */}
          {!isVerified && (
            <>
              <View style={styles.otpContainer}>
                {otp.map((digit, index) => (
                  <TextInput
                    key={index}
                    ref={(ref) => {
                      inputRefs.current[index] = ref;
                    }}
                    style={[
                      styles.otpInput,
                      digit && styles.otpInputFilled,
                      error && styles.otpInputError,
                    ]}
                    value={digit}
                    onChangeText={(value) => handleOtpChange(value, index)}
                    onKeyPress={({ nativeEvent: { key } }) => handleKeyPress(key, index)}
                    keyboardType="number-pad"
                    maxLength={6}
                    selectTextOnFocus
                    autoFocus={index === 0}
                    editable={!isLoading && !isVerified}
                  />
                ))}
              </View>

              {/* Error */}
              {error ? <Text style={styles.errorText}>{error}</Text> : null}

              {/* Verify Button */}
              <TouchableOpacity
                style={[
                  styles.verifyButton,
                  (!isOtpComplete || isLoading) && styles.disabledButton,
                ]}
                onPress={handleVerifyPress}
                disabled={isLoading || !isOtpComplete || isVerified}
                activeOpacity={0.8}
              >
                {isLoading ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <Text style={styles.verifyButtonText}>
                    {isNewUser ? 'Create Account' : 'Verify & Login'}
                  </Text>
                )}
              </TouchableOpacity>

              {/* Resend */}
              <View style={styles.resendContainer}>
                <Text style={styles.resendText}>Didn't receive the code? </Text>
                {canResend ? (
                  <TouchableOpacity onPress={handleResend} disabled={isResending}>
                    {isResending ? (
                      <ActivityIndicator size="small" color={colors.primary} />
                    ) : (
                      <Text style={styles.resendLink}>Resend</Text>
                    )}
                  </TouchableOpacity>
                ) : (
                  <Text style={styles.cooldownText}>Resend in {resendCooldown}s</Text>
                )}
              </View>

              {/* Expiry Notice */}
              <Text style={styles.expiryText}>OTP expires in 5 minutes</Text>
            </>
          )}

          {/* Success State */}
          {isVerified && (
            <View style={styles.successContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.successText}>Setting up your account...</Text>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.white,
  },
  keyboardView: {
    flex: 1,
  },
  header: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.gray100,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.primaryLight + '30',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: spacing.xxxl,
  },
  contactText: {
    fontWeight: '600',
    color: colors.textPrimary,
  },
  otpContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  otpInput: {
    width: 48,
    height: 56,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: borderRadius.lg,
    fontSize: 24,
    fontWeight: '600',
    textAlign: 'center',
    color: colors.textPrimary,
    backgroundColor: colors.white,
  },
  otpInputFilled: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight + '10',
  },
  otpInputError: {
    borderColor: colors.error,
  },
  errorText: {
    color: colors.error,
    fontSize: 14,
    marginBottom: spacing.lg,
    textAlign: 'center',
  },
  verifyButton: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.lg,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    marginBottom: spacing.xl,
    width: '100%',
  },
  disabledButton: {
    backgroundColor: colors.gray300,
  },
  verifyButtonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '600',
  },
  resendContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  resendText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  resendLink: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
  cooldownText: {
    fontSize: 14,
    color: colors.gray400,
    fontWeight: '500',
  },
  expiryText: {
    fontSize: 12,
    color: colors.gray400,
    textAlign: 'center',
  },
  successContainer: {
    alignItems: 'center',
    gap: spacing.lg,
  },
  successText: {
    fontSize: 16,
    color: colors.textSecondary,
  },
});