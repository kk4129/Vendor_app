/**
 * About Screen
 * App information, version, and legal links
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius, shadows } from '../../styles/theme';

const APP_VERSION = '1.0.0';
const BUILD_NUMBER = '1';

interface LinkItem {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  url?: string;
  onPress?: () => void;
}

const LEGAL_LINKS: LinkItem[] = [
  {
    id: 'terms',
    icon: 'document-text-outline',
    label: 'Terms of Service',
    url: 'https://shopinstreet.com/terms',
  },
  {
    id: 'privacy',
    icon: 'shield-checkmark-outline',
    label: 'Privacy Policy',
    url: 'https://shopinstreet.com/privacy',
  },
  {
    id: 'licenses',
    icon: 'code-slash-outline',
    label: 'Open Source Licenses',
    url: 'https://shopinstreet.com/licenses',
  },
];

const SOCIAL_LINKS: LinkItem[] = [
  {
    id: 'website',
    icon: 'globe-outline',
    label: 'Visit Website',
    url: 'https://shopinstreet.com',
  },
  {
    id: 'instagram',
    icon: 'logo-instagram',
    label: 'Instagram',
    url: 'https://instagram.com/shopinstreet',
  },
  {
    id: 'twitter',
    icon: 'logo-twitter',
    label: 'Twitter',
    url: 'https://twitter.com/shopinstreet',
  },
  {
    id: 'facebook',
    icon: 'logo-facebook',
    label: 'Facebook',
    url: 'https://facebook.com/shopinstreet',
  },
];

export default function AboutScreen() {
  const navigation = useNavigation();

  const handleOpenLink = async (url: string) => {
    try {
      const canOpen = await Linking.canOpenURL(url);
      if (canOpen) {
        await Linking.openURL(url);
      }
    } catch (error) {
      console.error('Failed to open URL:', error);
    }
  };

  const renderLinkItem = (item: LinkItem, isLast: boolean = false) => (
    <TouchableOpacity
      key={item.id}
      style={[styles.linkItem, isLast && styles.linkItemLast]}
      onPress={() => item.url && handleOpenLink(item.url)}
    >
      <View style={styles.linkItemLeft}>
        <View style={styles.linkIconContainer}>
          <Ionicons name={item.icon} size={20} color={colors.textSecondary} />
        </View>
        <Text style={styles.linkItemLabel}>{item.label}</Text>
      </View>
      <Ionicons name="open-outline" size={18} color={colors.gray400} />
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>About</Text>
        <View style={styles.headerRight} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* App Logo & Info */}
        <View style={styles.appInfoSection}>
          <View style={styles.logoContainer}>
            <Ionicons name="storefront" size={48} color={colors.white} />
          </View>
          <Text style={styles.appName}>ShopInStreet</Text>
          <Text style={styles.appTagline}>
            Discover & Order from Local Restaurants
          </Text>
          <View style={styles.versionBadge}>
            <Text style={styles.versionText}>
              Version {APP_VERSION} ({BUILD_NUMBER})
            </Text>
          </View>
        </View>

        {/* Description */}
        <View style={styles.descriptionCard}>
          <Text style={styles.descriptionTitle}>About ShopInStreet</Text>
          <Text style={styles.descriptionText}>
            ShopInStreet connects you with the best local restaurants in your area. 
            Browse menus, place orders, and enjoy delicious food delivered to your 
            doorstep or ready for pickup.
          </Text>
          <Text style={styles.descriptionText}>
            We're committed to supporting local businesses and providing you with 
            a seamless food ordering experience.
          </Text>
        </View>

        {/* Features */}
        <View style={styles.featuresCard}>
          <Text style={styles.sectionTitle}>Features</Text>
          <View style={styles.featuresList}>
            <View style={styles.featureItem}>
              <Ionicons name="search" size={20} color={colors.primary} />
              <Text style={styles.featureText}>Discover restaurants nearby</Text>
            </View>
            <View style={styles.featureItem}>
              <Ionicons name="restaurant" size={20} color={colors.primary} />
              <Text style={styles.featureText}>Browse detailed menus</Text>
            </View>
            <View style={styles.featureItem}>
              <Ionicons name="cart" size={20} color={colors.primary} />
              <Text style={styles.featureText}>Easy ordering & checkout</Text>
            </View>
            <View style={styles.featureItem}>
              <Ionicons name="location" size={20} color={colors.primary} />
              <Text style={styles.featureText}>Real-time order tracking</Text>
            </View>
            <View style={styles.featureItem}>
              <Ionicons name="gift" size={20} color={colors.primary} />
              <Text style={styles.featureText}>Earn loyalty rewards</Text>
            </View>
          </View>
        </View>

        {/* Legal Links */}
        <View style={styles.linksSection}>
          <Text style={styles.sectionTitle}>Legal</Text>
          <View style={styles.linksCard}>
            {LEGAL_LINKS.map((item, index) =>
              renderLinkItem(item, index === LEGAL_LINKS.length - 1)
            )}
          </View>
        </View>

        {/* Social Links */}
        <View style={styles.linksSection}>
          <Text style={styles.sectionTitle}>Connect With Us</Text>
          <View style={styles.linksCard}>
            {SOCIAL_LINKS.map((item, index) =>
              renderLinkItem(item, index === SOCIAL_LINKS.length - 1)
            )}
          </View>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>Made with ❤️ in India</Text>
          <Text style={styles.copyrightText}>
            © {new Date().getFullYear()} ShopInStreet. All rights reserved.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.gray50,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.white,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  headerRight: {
    width: 40,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: 40,
  },
  appInfoSection: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  logoContainer: {
    width: 100,
    height: 100,
    borderRadius: 24,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
    ...shadows.md,
  },
  appName: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  appTagline: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  versionBadge: {
    backgroundColor: colors.gray100,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
  },
  versionText: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  descriptionCard: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    ...shadows.sm,
  },
  descriptionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  descriptionText: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 22,
    marginBottom: spacing.sm,
  },
  featuresCard: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    ...shadows.sm,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: spacing.md,
  },
  featuresList: {
    gap: spacing.md,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  featureText: {
    fontSize: 14,
    color: colors.textPrimary,
  },
  linksSection: {
    marginBottom: spacing.lg,
  },
  linksCard: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    ...shadows.sm,
  },
  linkItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.gray100,
  },
  linkItemLast: {
    borderBottomWidth: 0,
  },
  linkItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  linkIconContainer: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.md,
    backgroundColor: colors.gray100,
    justifyContent: 'center',
    alignItems: 'center',
  },
  linkItemLabel: {
    fontSize: 15,
    color: colors.textPrimary,
    fontWeight: '500',
  },
  footer: {
    alignItems: 'center',
    marginTop: spacing.lg,
  },
  footerText: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  copyrightText: {
    fontSize: 12,
    color: colors.gray400,
  },
});