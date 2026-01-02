/**
 * Saved Screen
 * User's saved/favorite restaurants with API integration
 */

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius, shadows } from '../../styles/theme';
import savedRestaurantsApi, { SavedRestaurant } from '../../services/savedRestaurantsApi';
import { useAuth } from '../../context/AuthContext';
import { HomeStackParamList } from '../../navigation/types';

// ============================================
// TYPES
// ============================================

type SavedScreenNavigationProp = NativeStackNavigationProp<HomeStackParamList>;

// ============================================
// MAIN COMPONENT
// ============================================

export default function SavedScreen() {
  const navigation = useNavigation<SavedScreenNavigationProp>();
  const { isAuthenticated } = useAuth();
  
  const [savedRestaurants, setSavedRestaurants] = useState<SavedRestaurant[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  // ============================================
  // LOAD DATA
  // ============================================

  const loadSavedRestaurants = useCallback(async () => {
    if (!isAuthenticated) {
      setIsLoading(false);
      return;
    }

    try {
      console.log('[SavedScreen] Loading saved restaurants...');
      const response = await savedRestaurantsApi.getSavedRestaurants();
      console.log('[SavedScreen] Loaded:', response.total, 'restaurants');
      setSavedRestaurants(response.saved_restaurants);
    } catch (error: any) {
      console.error('[SavedScreen] Failed to load:', error);
      // Don't show error for unauthenticated users
      if (error.message?.includes('401')) {
        setSavedRestaurants([]);
      }
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [isAuthenticated]);

  // Refresh on screen focus
  useFocusEffect(
    useCallback(() => {
      setIsLoading(true);
      loadSavedRestaurants();
    }, [loadSavedRestaurants])
  );

  const onRefresh = useCallback(() => {
    setIsRefreshing(true);
    loadSavedRestaurants();
  }, [loadSavedRestaurants]);

  // ============================================
  // HANDLERS
  // ============================================

  const handleExploreRestaurants = () => {
    // SavedScreen is inside ProfileStack, which is inside ProfileTab
    // We need to navigate to HomeTab in the parent tab navigator
    // Use navigation.getParent() to access the tab navigator
    try {
      // Get the tab navigator (parent of ProfileStack)
      const tabNavigator = navigation.getParent();
      if (tabNavigator) {
        tabNavigator.navigate('HomeTab');
      }
    } catch (error) {
      console.log('[SavedScreen] Navigation error:', error);
    }
  };

  const handleRestaurantPress = (restaurant: SavedRestaurant) => {
    // Navigate to restaurant detail
    navigation.navigate('Restaurant', {
      restaurantId: restaurant.restaurant_id,
      restaurantName: restaurant.restaurant.name,
    });
  };

  const handleUnsaveRestaurant = async (restaurantId: string, restaurantName: string) => {
    Alert.alert(
      'Remove from Saved',
      `Remove ${restaurantName} from your saved restaurants?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            setRemovingId(restaurantId);
            try {
              await savedRestaurantsApi.unsaveRestaurant(restaurantId);
              // Remove from local state
              setSavedRestaurants(prev => 
                prev.filter(item => item.restaurant_id !== restaurantId)
              );
              console.log('[SavedScreen] Removed:', restaurantId);
            } catch (error) {
              console.error('[SavedScreen] Failed to unsave:', error);
              Alert.alert('Error', 'Failed to remove restaurant. Please try again.');
            } finally {
              setRemovingId(null);
            }
          },
        },
      ]
    );
  };

  const handleLogin = () => {
    // Navigate to login screen
    navigation.navigate('Login' as any);
  };

  // ============================================
  // RENDER FUNCTIONS
  // ============================================

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIconContainer}>
        <Ionicons name="heart-outline" size={48} color={colors.gray300} />
      </View>
      <Text style={styles.emptyTitle}>No saved restaurants</Text>
      <Text style={styles.emptyText}>
        Tap the heart icon on any restaurant to save it for later
      </Text>
      <TouchableOpacity 
        style={styles.exploreButton}
        onPress={handleExploreRestaurants}
        activeOpacity={0.8}
      >
        <Text style={styles.exploreButtonText}>Explore Restaurants</Text>
      </TouchableOpacity>
    </View>
  );

  const renderLoginPrompt = () => (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIconContainer}>
        <Ionicons name="person-outline" size={48} color={colors.gray300} />
      </View>
      <Text style={styles.emptyTitle}>Login Required</Text>
      <Text style={styles.emptyText}>
        Please login to view and manage your saved restaurants
      </Text>
      <TouchableOpacity 
        style={styles.exploreButton}
        onPress={handleLogin}
        activeOpacity={0.8}
      >
        <Text style={styles.exploreButtonText}>Login</Text>
      </TouchableOpacity>
      <TouchableOpacity 
        style={styles.secondaryButton}
        onPress={handleExploreRestaurants}
        activeOpacity={0.8}
      >
        <Text style={styles.secondaryButtonText}>Explore Restaurants</Text>
      </TouchableOpacity>
    </View>
  );

  const renderRestaurant = ({ item }: { item: SavedRestaurant }) => {
    const isRemoving = removingId === item.restaurant_id;
    
    return (
      <TouchableOpacity 
        style={[styles.restaurantCard, isRemoving && styles.removingCard]}
        activeOpacity={0.9}
        onPress={() => handleRestaurantPress(item)}
        disabled={isRemoving}
      >
        <View style={styles.cardImage}>
          {item.restaurant.logo_url ? (
            <Image
              source={{ uri: item.restaurant.logo_url }}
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
            {item.restaurant.name}
          </Text>
          <Text style={styles.cardAddress} numberOfLines={1}>
            {item.restaurant.address}, {item.restaurant.city}
          </Text>
          {item.restaurant.cuisine_types?.length > 0 && (
            <Text style={styles.cardCuisine} numberOfLines={1}>
              {item.restaurant.cuisine_types.slice(0, 3).join(' • ')}
            </Text>
          )}
          {item.restaurant.rating && (
            <View style={styles.ratingContainer}>
              <Ionicons name="star" size={14} color={colors.warning} />
              <Text style={styles.ratingText}>{item.restaurant.rating.toFixed(1)}</Text>
            </View>
          )}
          {!item.restaurant.is_open && (
            <View style={styles.closedBadge}>
              <Text style={styles.closedText}>Closed</Text>
            </View>
          )}
        </View>
        
        <TouchableOpacity 
          style={styles.heartButton}
          onPress={() => handleUnsaveRestaurant(item.restaurant_id, item.restaurant.name)}
          disabled={isRemoving}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          {isRemoving ? (
            <ActivityIndicator size="small" color={colors.red} />
          ) : (
            <Ionicons name="heart" size={22} color={colors.red} />
          )}
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  // ============================================
  // LOADING STATE
  // ============================================

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Saved</Text>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  // ============================================
  // NOT AUTHENTICATED
  // ============================================

  if (!isAuthenticated) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Saved</Text>
        </View>
        {renderLoginPrompt()}
      </SafeAreaView>
    );
  }

  // ============================================
  // MAIN RENDER
  // ============================================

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
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={onRefresh}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

// ============================================
// STYLES
// ============================================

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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  exploreButtonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryButton: {
    marginTop: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xxxl,
  },
  secondaryButtonText: {
    color: colors.primary,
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
  removingCard: {
    opacity: 0.5,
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
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 4,
  },
  ratingText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  closedBadge: {
    marginTop: 4,
    backgroundColor: colors.red + '15',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
    alignSelf: 'flex-start',
  },
  closedText: {
    fontSize: 11,
    color: colors.red,
    fontWeight: '600',
  },
  heartButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
});