/**
 * Saved Screen
 * User's saved/favorite restaurants
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius, shadows } from '../../styles/theme';

interface SavedRestaurant {
  id: string;
  name: string;
  address: string;
  city: string;
  cuisine_types: string[];
  logo_url?: string;
  savedAt: string;
}

// Mock data - will be replaced with actual API data
const MOCK_SAVED: SavedRestaurant[] = [];

export default function SavedScreen() {
  const [savedRestaurants] = useState<SavedRestaurant[]>(MOCK_SAVED);

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIconContainer}>
        <Ionicons name="heart-outline" size={48} color={colors.gray300} />
      </View>
      <Text style={styles.emptyTitle}>No saved restaurants</Text>
      <Text style={styles.emptyText}>
        Tap the heart icon on any restaurant to save it for later
      </Text>
      <TouchableOpacity style={styles.exploreButton}>
        <Text style={styles.exploreButtonText}>Explore Restaurants</Text>
      </TouchableOpacity>
    </View>
  );

  const renderRestaurant = ({ item }: { item: SavedRestaurant }) => (
    <TouchableOpacity style={styles.restaurantCard} activeOpacity={0.9}>
      <View style={styles.cardImage}>
        {item.logo_url ? (
          <Image
            source={{ uri: item.logo_url }}
            style={styles.image}
            resizeMode="cover"
          />
        ) : (
          <View style={styles.imagePlaceholder}>
            <Ionicons name="restaurant" size={28} color={colors.gray300} />
          </View>
        )}
      </View>
      <View style={styles.cardContent}>
        <Text style={styles.cardName} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={styles.cardAddress} numberOfLines={1}>
          {item.address}, {item.city}
        </Text>
        {item.cuisine_types?.length > 0 && (
          <Text style={styles.cardCuisine} numberOfLines={1}>
            {item.cuisine_types.slice(0, 3).join(' • ')}
          </Text>
        )}
      </View>
      <TouchableOpacity style={styles.heartButton}>
        <Ionicons name="heart" size={22} color={colors.red} />
      </TouchableOpacity>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Saved</Text>
        {savedRestaurants.length > 0 && (
          <Text style={styles.headerCount}>
            {savedRestaurants.length} restaurant{savedRestaurants.length !== 1 ? 's' : ''}
          </Text>
        )}
      </View>

      {/* Content */}
      {savedRestaurants.length === 0 ? (
        renderEmptyState()
      ) : (
        <FlatList
          data={savedRestaurants}
          keyExtractor={(item) => item.id}
          renderItem={renderRestaurant}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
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
  headerCount: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 2,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xxxl,
  },
  emptyIconContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: colors.gray100,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  emptyText: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: spacing.xl,
  },
  exploreButton: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xxxl,
    borderRadius: borderRadius.lg,
  },
  exploreButtonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '600',
  },
  listContent: {
    padding: spacing.lg,
    paddingBottom: 100,
  },
  restaurantCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    padding: spacing.md,
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  cardImage: {
    width: 72,
    height: 72,
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
    marginRight: spacing.md,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: colors.gray100,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardContent: {
    flex: 1,
  },
  cardName: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 2,
  },
  cardAddress: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  cardCuisine: {
    fontSize: 12,
    color: colors.gray400,
  },
  heartButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
