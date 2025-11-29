/**
 * Admin Dashboard Screen
 * Main admin screen with analytics, charts, and management options
 * Responsive: Mobile, Tablet, Desktop
 */

import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing, typography, borderRadius } from '../../styles/theme';

export default function AdminDashboardScreen({ navigation }: any) {
  const { width } = useWindowDimensions();
  
  // Responsive breakpoints
  const isMobile = width < 640;
  const isTablet = width >= 640 && width < 1024;
  const isDesktop = width >= 1024;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          isDesktop && styles.scrollContentDesktop,
        ]}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Admin Dashboard</Text>
          <Text style={styles.headerSubtitle}>
            {isMobile ? '📱 Mobile View' : isTablet ? '📱 Tablet View' : '🖥️ Desktop View'}
          </Text>
          <Text style={styles.screenWidth}>Screen Width: {width}px</Text>
        </View>

        {/* Placeholder Cards - Testing Responsive Layout */}
        <View style={[
          styles.cardGrid,
          isTablet && styles.cardGridTablet,
          isDesktop && styles.cardGridDesktop,
        ]}>
          {['Revenue', 'Orders', 'Customers', 'Tables'].map((item, index) => (
            <View 
              key={item} 
              style={[
                styles.placeholderCard,
                (isTablet || isDesktop) && styles.placeholderCardTablet,
              ]}
            >
              <Text style={styles.cardTitle}>{item}</Text>
              <Text style={styles.cardValue}>₹{(index + 1) * 10000}</Text>
            </View>
          ))}
        </View>

        {/* Menu Items for Navigation Test */}
        <View style={styles.menuSection}>
          <Text style={styles.sectionTitle}>Admin Sections</Text>
          {[
            { name: 'Reports', screen: 'Reports' },
            { name: 'Customers', screen: 'Customers' },
            { name: 'Loyalty Program', screen: 'Loyalty' },
            { name: 'AI Insights', screen: 'AIInsights' },
            { name: 'Settings', screen: 'Settings' },
          ].map((item) => (
            <View key={item.name} style={styles.menuItem}>
              <Text style={styles.menuItemText}>{item.name}</Text>
              <Text style={styles.menuItemArrow}>→</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.white,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xl,
  },
  scrollContentDesktop: {
    maxWidth: 1200,
    alignSelf: 'center',
    width: '100%',
  },
  header: {
    marginBottom: spacing.xl,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: colors.black,
    marginBottom: spacing.xs,
  },
  headerSubtitle: {
    fontSize: 16,
    color: colors.blue,
    marginBottom: spacing.xs,
  },
  screenWidth: {
    fontSize: 14,
    color: colors.blackLight,
  },
  cardGrid: {
    flexDirection: 'column',
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  cardGridTablet: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cardGridDesktop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  placeholderCard: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    borderWidth: 2,
    borderColor: colors.black,
    width: '100%',
  },
  placeholderCardTablet: {
    width: '48%',
  },
  cardTitle: {
    fontSize: 14,
    color: colors.blackLight,
    marginBottom: spacing.xs,
  },
  cardValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.blue,
  },
  menuSection: {
    marginTop: spacing.lg,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.black,
    marginBottom: spacing.md,
  },
  menuItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: borderRadius.md,
    padding: spacing.lg,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.blackLighter,
  },
  menuItemText: {
    fontSize: 16,
    color: colors.black,
  },
  menuItemArrow: {
    fontSize: 18,
    color: colors.blackLight,
  },
});