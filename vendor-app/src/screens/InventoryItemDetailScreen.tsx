/**
 * Inventory Item Detail Screen - Placeholder
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing } from '../styles/theme';
import { commonStyles } from '../styles/common';

export default function InventoryItemDetailScreen({ route }: any) {
  const { itemId } = route.params || {};

  return (
    <SafeAreaView style={commonStyles.container} edges={['top']}>
      <View style={styles.container}>
        <Text style={styles.text}>Inventory Item Details</Text>
        <Text style={styles.subtext}>Item ID: {itemId || 'N/A'}</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  text: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.black,
    marginBottom: spacing.sm,
  },
  subtext: {
    fontSize: 16,
    color: colors.blackLight,
  },
});

