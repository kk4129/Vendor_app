/**
 * Profile Screen
 * User profile and account settings
 * Updated with working navigation to Addresses screen
 */

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { ProfileStackParamList } from '../../navigation/types';
import { colors, spacing, borderRadius, shadows } from '../../styles/theme';
import api from '../../services/api';

type NavigationProp = NativeStackNavigationProp<ProfileStackParamList, 'Profile'>;

// Matches backend UserResponse schema
interface UserProfile {
  id: string;
  phone: string;
  name?: string;
  email?: string;
  is_active: boolean;
  is_verified: boolean;
  loyalty_points: number;
  created_at: string;
  last_login_at?: string;
}

// Matches backend ProfileResponse schema
interface ProfileData {
  user: UserProfile;
  restaurants_count: number;
  orders_count: number;
}

interface ProfileScreenProps {
  onLogout: () => void;
}

// Menu items with their navigation targets
const MENU_ITEMS: {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  screen: keyof ProfileStackParamList | null;
  color?: string;
}[] = [
  { id: 'orders', icon: 'receipt-outline', label: 'My Orders', screen: 'Orders' },
  { id: 'saved', icon: 'heart-outline', label: 'Saved Restaurants', screen: 'Saved' },
  { id: 'addresses', icon: 'location-outline', label: 'Addresses', screen: 'Addresses' },
  { id: 'payments', icon: 'card-outline', label: 'Payment Methods', screen: 'Payments' },
  { id: 'notifications', icon: 'notifications-outline', label: 'Notifications', screen: 'Notifications' },
  { id: 'help', icon: 'help-circle-outline', label: 'Help & Support', screen: 'Help' },
  { id: 'about', icon: 'information-circle-outline', label: 'About', screen: 'About' },
];

export default function ProfileScreen({ onLogout }: ProfileScreenProps) {
  const navigation = useNavigation<NavigationProp>();
  const [profileData, setProfileData] = useState<ProfileData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Fetch profile on mount and when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      fetchProfile();
    }, [])
  );

  const fetchProfile = async () => {
    try {
      const data = await api.getProfile();
      setProfileData(data);
    } catch (err: any) {
      console.error('Failed to fetch profile:', err);

      if (err.message?.includes('credentials') || err.message?.includes('401')) {
        Alert.alert('Session Expired', 'Please login again.', [
          { text: 'OK', onPress: onLogout }
        ]);
      }
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchProfile();
  };

  const handleMenuPress = (item: typeof MENU_ITEMS[0]) => {
    if (item.screen) {
      // Check if screen exists (some may not be implemented yet)
      const implementedScreens: (keyof ProfileStackParamList)[] = [
        'EditProfile',
        'Help',
        'About',
        'Addresses',
        'Orders',
        'Saved'
      ];

      if (implementedScreens.includes(item.screen)) {
        navigation.navigate(item.screen as any);
      } else {
        Alert.alert('Coming Soon', `${item.label} feature is coming soon!`);
      }
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            setIsLoggingOut(true);
            try {
              await api.logout();
            } catch (err) {
              console.error('Logout API error:', err);
            } finally {
              setIsLoggingOut(false);
              onLogout();
            }
          }
        },
      ]
    );
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'This action will deactivate your account. You will not be able to login until you contact support.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.deleteAccount();
              Alert.alert('Account Deleted', 'Your account has been deactivated.', [
                { text: 'OK', onPress: onLogout }
              ]);
            } catch (err: any) {
              const message = err.message || 'Failed to delete account';

              if (message.includes('active restaurant')) {
                Alert.alert('Cannot Delete Account', message, [{ text: 'OK' }]);
              } else {
                Alert.alert('Error', message);
              }
            }
          },
        },
      ]
    );
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </SafeAreaView>
    );
  }

  const user = profileData?.user;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Profile</Text>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
      >
        {/* Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.avatarContainer}>
            {user?.name ? (
              <Text style={styles.avatarText}>
                {user.name.charAt(0).toUpperCase()}
              </Text>
            ) : (
              <Ionicons name="person" size={32} color={colors.white} />
            )}
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>
              {user?.name || 'Add your name'}
            </Text>
            <Text style={styles.profilePhone}>{user?.phone}</Text>
            {user?.email && (
              <Text style={styles.profileEmail}>{user.email}</Text>
            )}
          </View>
          <TouchableOpacity
            style={styles.editButton}
            onPress={() => navigation.navigate('EditProfile')}
          >
            <Ionicons name="pencil" size={18} color={colors.primary} />
          </TouchableOpacity>
        </View>

        {/* Stats Cards */}
        <View style={styles.statsRow}>
          <View style={[styles.statCard, styles.statCardPrimary]}>
            <Ionicons name="gift" size={24} color={colors.primary} />
            <Text style={styles.statValue}>{user?.loyalty_points || 0}</Text>
            <Text style={styles.statLabel}>Loyalty Points</Text>
          </View>

          <View style={styles.statCard}>
            <Ionicons name="receipt" size={24} color={colors.orange} />
            <Text style={styles.statValue}>{profileData?.orders_count || 0}</Text>
            <Text style={styles.statLabel}>Orders</Text>
          </View>

          {(profileData?.restaurants_count ?? 0) > 0 && (
            <View style={styles.statCard}>
              <Ionicons name="storefront" size={24} color={colors.green} />
              <Text style={styles.statValue}>{profileData?.restaurants_count}</Text>
              <Text style={styles.statLabel}>Restaurants</Text>
            </View>
          )}
        </View>

        {/* Verification Status */}
        {user && !user.is_verified && (
          <View style={styles.verificationBanner}>
            <Ionicons name="alert-circle" size={20} color={colors.orange} />
            <Text style={styles.verificationText}>
              Verify your account to unlock all features
            </Text>
            <TouchableOpacity>
              <Text style={styles.verifyLink}>Verify</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Menu Items */}
        <View style={styles.menuSection}>
          {MENU_ITEMS.map((item, index) => (
            <TouchableOpacity
              key={item.id}
              style={[
                styles.menuItem,
                index === MENU_ITEMS.length - 1 && styles.menuItemLast,
              ]}
              onPress={() => handleMenuPress(item)}
            >
              <View style={styles.menuItemLeft}>
                <View style={styles.menuIconContainer}>
                  <Ionicons
                    name={item.icon}
                    size={20}
                    color={item.color || colors.textSecondary}
                  />
                </View>
                <Text style={styles.menuItemLabel}>{item.label}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.gray400} />
            </TouchableOpacity>
          ))}
        </View>

        {/* Logout Button */}
        <TouchableOpacity
          style={[styles.logoutButton, isLoggingOut && styles.disabledButton]}
          onPress={handleLogout}
          disabled={isLoggingOut}
        >
          {isLoggingOut ? (
            <ActivityIndicator size="small" color={colors.red} />
          ) : (
            <>
              <Ionicons name="log-out-outline" size={20} color={colors.red} />
              <Text style={styles.logoutText}>Logout</Text>
            </>
          )}
        </TouchableOpacity>

        {/* Delete Account */}
        <TouchableOpacity
          style={styles.deleteButton}
          onPress={handleDeleteAccount}
        >
          <Text style={styles.deleteText}>Delete Account</Text>
        </TouchableOpacity>

        {/* App Version */}
        <Text style={styles.versionText}>ShopInStreet v1.0.0</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.gray50,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.gray50,
  },
  header: {
    backgroundColor: colors.white,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: 100,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  avatarContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  avatarText: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.white,
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 2,
  },
  profilePhone: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  profileEmail: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 2,
  },
  editButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primaryLight + '20',
    justifyContent: 'center',
    alignItems: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  statCard: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    alignItems: 'center',
    ...shadows.sm,
  },
  statCardPrimary: {
    backgroundColor: colors.primaryLight + '15',
  },
  statValue: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: spacing.xs,
  },
  statLabel: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  verificationBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.orange + '15',
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  verificationText: {
    flex: 1,
    fontSize: 13,
    color: colors.textSecondary,
  },
  verifyLink: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
  menuSection: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    marginBottom: spacing.xl,
    ...shadows.sm,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.gray100,
  },
  menuItemLast: {
    borderBottomWidth: 0,
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  menuIconContainer: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.md,
    backgroundColor: colors.gray100,
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuItemLabel: {
    fontSize: 15,
    color: colors.textPrimary,
    fontWeight: '500',
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    paddingVertical: spacing.md,
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  disabledButton: {
    opacity: 0.7,
  },
  logoutText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.red,
  },
  deleteButton: {
    alignItems: 'center',
    paddingVertical: spacing.md,
    marginBottom: spacing.lg,
  },
  deleteText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  versionText: {
    textAlign: 'center',
    fontSize: 12,
    color: colors.gray400,
  },
});