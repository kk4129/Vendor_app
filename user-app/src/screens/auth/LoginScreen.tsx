/**
 * Login Screen
 * Phone-based OTP login
 * 
 * Backend Flow:
 * 1. POST /user/login - Sends phone → Backend sends OTP
 * 2. Navigate to OTP screen for verification
 * 
 * Note: Email login requires separate backend endpoints not in current user router
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { AuthStackParamList } from '../../navigation/AuthNavigator';
import { colors, spacing, borderRadius } from '../../styles/theme';
import api from '../../services/api';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'> & {
  onAuthSuccess: (user: any, token: string) => void;
};

type LoginMethod = 'phone' | 'email';

export default function LoginScreen({ navigation, onAuthSuccess }: Props) {
  const [loginMethod, setLoginMethod] = useState<LoginMethod>('phone');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const validatePhone = (value: string): boolean => {
    const cleaned = value.replace(/\D/g, '');
    // Indian mobile: 10 digits starting with 6/7/8/9
    return cleaned.length === 10 && /^[6-9]/.test(cleaned);
  };

  const validateEmail = (value: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(value);
  };

  const handleSendOtp = async () => {
    setError('');

    if (loginMethod === 'phone') {
      if (!validatePhone(phone)) {
        setError('Please enter a valid 10-digit phone number');
        return;
      }
    } else {
      if (!validateEmail(email)) {
        setError('Please enter a valid email address');
        return;
      }
    }

    setIsLoading(true);

    try {
      if (loginMethod === 'phone') {
        // Format phone with country code
        const formattedPhone = phone.startsWith('+91') 
          ? phone 
          : `+91${phone.replace(/\D/g, '')}`;
        
        // Call login endpoint - sends OTP to registered phone
        await api.sendOtp(formattedPhone);
        
        // Navigate to OTP verification
        // isNewUser: false tells OTP screen to call verify-login
        navigation.navigate('OtpVerification', { 
          phone: formattedPhone, 
          isNewUser: false 
        });
      } else {
        // Email login - requires backend support
        try {
          await api.sendEmailOtp(email);
          navigation.navigate('OtpVerification', { 
            email, 
            isNewUser: false 
          });
        } catch (emailErr: any) {
          // If email endpoint not supported, show helpful message
          if (emailErr.message.includes('404') || emailErr.message.includes('Not Found')) {
            setError('Email login is not currently supported. Please use phone number.');
          } else {
            throw emailErr;
          }
        }
      }
    } catch (err: any) {
      const errorMessage = err.message || 'Failed to send OTP. Please try again.';
      
      // Handle specific backend errors
      if (errorMessage.includes('not registered')) {
        setError('Phone number not registered. Please signup first.');
      } else if (errorMessage.includes('deactivated')) {
        setError('Account is deactivated. Please contact support.');
      } else if (errorMessage.includes('wait')) {
        // Rate limit error - extract seconds if possible
        setError(errorMessage);
      } else {
        setError(errorMessage);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const formatPhoneInput = (text: string): string => {
    // Remove all non-digits
    const cleaned = text.replace(/\D/g, '');
    // Format as XXX XXX XXXX
    if (cleaned.length <= 3) return cleaned;
    if (cleaned.length <= 6) return `${cleaned.slice(0, 3)} ${cleaned.slice(3)}`;
    return `${cleaned.slice(0, 3)} ${cleaned.slice(3, 6)} ${cleaned.slice(6, 10)}`;
  };

  const isValid = loginMethod === 'phone' ? validatePhone(phone) : validateEmail(email);

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => navigation.goBack()}
            >
              <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>

          {/* Title */}
          <View style={styles.titleSection}>
            <Text style={styles.title}>Welcome back!</Text>
            <Text style={styles.subtitle}>
              Enter your {loginMethod === 'phone' ? 'phone number' : 'email'} to continue
            </Text>
          </View>

          {/* Login Method Tabs */}
          <View style={styles.tabContainer}>
            <TouchableOpacity
              style={[styles.tab, loginMethod === 'phone' && styles.activeTab]}
              onPress={() => {
                setLoginMethod('phone');
                setError('');
              }}
            >
              <Ionicons
                name="call"
                size={18}
                color={loginMethod === 'phone' ? colors.primary : colors.gray400}
              />
              <Text style={[styles.tabText, loginMethod === 'phone' && styles.activeTabText]}>
                Phone
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tab, loginMethod === 'email' && styles.activeTab]}
              onPress={() => {
                setLoginMethod('email');
                setError('');
              }}
            >
              <Ionicons
                name="mail"
                size={18}
                color={loginMethod === 'email' ? colors.primary : colors.gray400}
              />
              <Text style={[styles.tabText, loginMethod === 'email' && styles.activeTabText]}>
                Email
              </Text>
            </TouchableOpacity>
          </View>

          {/* Input Field */}
          <View style={styles.inputSection}>
            {loginMethod === 'phone' ? (
              <View style={[styles.phoneInputContainer, error && styles.inputError]}>
                <View style={styles.countryCode}>
                  <Text style={styles.countryCodeText}>+91</Text>
                </View>
                <TextInput
                  style={styles.phoneInput}
                  placeholder="Enter phone number"
                  placeholderTextColor={colors.gray400}
                  keyboardType="phone-pad"
                  value={formatPhoneInput(phone)}
                  onChangeText={(text) => {
                    setPhone(text.replace(/\D/g, ''));
                    setError('');
                  }}
                  maxLength={12}
                />
              </View>
            ) : (
              <TextInput
                style={[styles.emailInput, error && styles.inputError]}
                placeholder="Enter your email"
                placeholderTextColor={colors.gray400}
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={(text) => {
                  setEmail(text);
                  setError('');
                }}
              />
            )}

            {error ? <Text style={styles.errorText}>{error}</Text> : null}
          </View>

          {/* Continue Button */}
          <TouchableOpacity
            style={[
              styles.continueButton,
              !isValid && styles.disabledButton,
            ]}
            onPress={handleSendOtp}
            disabled={isLoading || !isValid}
            activeOpacity={0.8}
          >
            {isLoading ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={styles.continueButtonText}>Continue</Text>
            )}
          </TouchableOpacity>

          {/* Signup Link */}
          <View style={styles.signupSection}>
            <Text style={styles.signupText}>Don't have an account? </Text>
            <TouchableOpacity onPress={() => navigation.navigate('Signup')}>
              <Text style={styles.signupLink}>Sign up</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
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
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
  },
  header: {
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.gray100,
    justifyContent: 'center',
    alignItems: 'center',
  },
  titleSection: {
    marginBottom: spacing.xxxl,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  subtitle: {
    fontSize: 16,
    color: colors.textSecondary,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: colors.gray100,
    borderRadius: borderRadius.lg,
    padding: 4,
    marginBottom: spacing.xl,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
  },
  activeTab: {
    backgroundColor: colors.white,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.gray400,
  },
  activeTabText: {
    color: colors.primary,
    fontWeight: '600',
  },
  inputSection: {
    marginBottom: spacing.xl,
  },
  phoneInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
  },
  countryCode: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    backgroundColor: colors.gray50,
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  countryCodeText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  phoneInput: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    fontSize: 16,
    color: colors.textPrimary,
  },
  emailInput: {
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    fontSize: 16,
    color: colors.textPrimary,
  },
  inputError: {
    borderColor: colors.error,
  },
  errorText: {
    color: colors.error,
    fontSize: 13,
    marginTop: spacing.sm,
    marginLeft: spacing.xs,
  },
  continueButton: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.lg,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  disabledButton: {
    backgroundColor: colors.gray300,
  },
  continueButtonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '600',
  },
  signupSection: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  signupText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  signupLink: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
});