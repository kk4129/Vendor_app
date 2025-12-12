/**
 * AdminSidebar.tsx
 * 
 * 📁 FILE PATH: src/screens/admin/AdminSidebar.tsx
 * 
 * WHAT: Left sidebar navigation for Admin Portal
 * WHY: Provides quick navigation between admin sections on tablet/desktop
 * WHEN: Only shown on tablet (≥640px) and desktop (≥1024px)
 * 
 * DESIGN: White background, black text, blue accent (ShopInStreet theme)
 * 
 * UPDATED: Added Table Management menu item
 */

import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../../styles/theme';

// Menu item type
interface MenuItem {
  id: string;
  label: string;
  icon: string;
}

// Props type
interface AdminSidebarProps {
  activeScreen: string;
  onNavigate: (screenId: string) => void;
  onBackToPOS: () => void;
}

// Sidebar menu items
const MENU_ITEMS: MenuItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'grid-outline' },
  { id: 'reports', label: 'Reports', icon: 'bar-chart-outline' },
  { id: 'customers', label: 'Customers', icon: 'people-outline' },
  { id: 'loyalty', label: 'Loyalty Program', icon: 'gift-outline' },
  { id: 'menu', label: 'Menu Management', icon: 'restaurant-outline' },
  { id: 'tables', label: 'Table Management', icon: 'grid' },  // NEW - Table Management
  { id: 'inventory', label: 'Inventory', icon: 'cube-outline' },
  { id: 'ai-insights', label: 'AI Insights', icon: 'sparkles-outline' },
  { id: 'settings', label: 'Settings', icon: 'settings-outline' },
];

export default function AdminSidebar({
  activeScreen,
  onNavigate,
  onBackToPOS,
}: AdminSidebarProps) {
  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Admin Panel</Text>
        <Text style={styles.headerSubtitle}>ShopInStreet</Text>
      </View>

      {/* Menu Items */}
      <ScrollView
        style={styles.menuContainer}
        showsVerticalScrollIndicator={false}
      >
        {MENU_ITEMS.map((item) => {
          const isActive = activeScreen === item.id;

          return (
            <TouchableOpacity
              key={item.id}
              style={[
                styles.menuItem,
                isActive && styles.menuItemActive,
              ]}
              onPress={() => onNavigate(item.id)}
              activeOpacity={0.7}
            >
              <Ionicons
                name={item.icon as any}
                size={22}
                color={isActive ? colors.blue : colors.black}
              />
              <Text
                style={[
                  styles.menuItemLabel,
                  isActive && styles.menuItemLabelActive,
                ]}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Back to POS Button */}
      <TouchableOpacity
        style={styles.backButton}
        onPress={onBackToPOS}
        activeOpacity={0.7}
      >
        <Ionicons name="arrow-back" size={22} color={colors.blue} />
        <Text style={styles.backButtonText}>Back to POS</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 250,
    backgroundColor: colors.white,
    borderRightWidth: 1,
    borderRightColor: colors.blackLighter,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
  },
  header: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.blackLighter,
    marginBottom: spacing.md,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.black,
  },
  headerSubtitle: {
    fontSize: 13,
    color: colors.blackLight,
    marginTop: 2,
  },
  menuContainer: {
    flex: 1,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    marginHorizontal: spacing.sm,
    marginVertical: spacing.xs,
    borderRadius: borderRadius.md,
  },
  menuItemActive: {
    backgroundColor: colors.blueLight,
  },
  menuItemLabel: {
    fontSize: 15,
    fontWeight: '500',
    color: colors.black,
  },
  menuItemLabelActive: {
    color: colors.blue,
    fontWeight: '600',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    marginHorizontal: spacing.sm,
    marginTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.blackLighter,
    paddingTop: spacing.lg,
  },
  backButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.blue,
  },
});