/**
 * Home Screen
 * Main screen showing restaurants
 * Updated with SaveButton integration
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  RefreshControl,
  ActivityIndicator,
  Dimensions,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { HomeStackParamList } from '../../navigation/CustomerNavigator';
import { colors, spacing, borderRadius, shadows } from '../../styles/theme';
import api, { RestaurantResponse, CityCount, CuisineCount } from '../../services/api';
import SaveButton from '../../components/SaveButton';
import savedRestaurantsApi from '../../services/savedRestaurantsApi';
import { useAuth } from '../../context/AuthContext';

const { width } = Dimensions.get('window');
const CARD_WIDTH = (width - spacing.xl * 2 - spacing.md) / 2;

type NavigationProp = NativeStackNavigationProp<HomeStackParamList, 'Home'>;

export default function HomeScreen() {
  const navigation = useNavigation<NavigationProp>();
  const { isAuthenticated } = useAuth();
  
  // Restaurant data
  const [restaurants, setRestaurants] = useState<RestaurantResponse[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<RestaurantResponse[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [offset, setOffset] = useState(0);
  
  // Saved status tracking
  const [savedStatuses, setSavedStatuses] = useState<Record<string, boolean>>({});
  
  // Filter data
  const [cities, setCities] = useState<CityCount[]>([]);
  const [cuisines, setCuisines] = useState<CuisineCount[]>([]);
  const [selectedCity, setSelectedCity] = useState<string | undefined>();
  const [selectedCuisine, setSelectedCuisine] = useState<string | undefined>();
  const [searchQuery, setSearchQuery] = useState('');
  
  // UI state
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const LIMIT = 20;

  useEffect(() => {
    fetchInitialData();
  }, []);

  useEffect(() => {
    // Refetch when filters change
    if (!isLoading) {
      fetchRestaurants(true);
    }
  }, [selectedCity, selectedCuisine]);

  // Fetch saved statuses when restaurants load
  useEffect(() => {
    if (isAuthenticated && restaurants.length > 0) {
      fetchSavedStatuses();
    }
  }, [restaurants, isAuthenticated]);

  const fetchSavedStatuses = async () => {
    try {
      const restaurantIds = restaurants.map(r => r.id);
      const response = await savedRestaurantsApi.bulkCheckSaveStatus(restaurantIds);
      setSavedStatuses(response.statuses);
    } catch (error) {
      console.log('[HomeScreen] Failed to fetch saved statuses:', error);
    }
  };

  const fetchInitialData = async () => {
    try {
      setError('');
      
      // Fetch restaurants, cities, and cuisines in parallel
      const [restaurantsData, citiesData, cuisinesData] = await Promise.all([
        api.getRestaurants({ limit: LIMIT, offset: 0 }),
        api.getCities(),
        api.getCuisines(),
      ]);
      
      // Handle restaurant list response
      setRestaurants(restaurantsData.restaurants);
      setTotal(restaurantsData.total);
      setHasMore(restaurantsData.has_more);
      setOffset(LIMIT);
      
      // Recently viewed (first 4 for demo)
      setRecentlyViewed(restaurantsData.restaurants.slice(0, 4));
      
      // Filter options
      setCities(citiesData.cities);
      setCuisines(cuisinesData.cuisines);
    } catch (err: any) {
      setError(err.message || 'Failed to load restaurants');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  const fetchRestaurants = async (reset = false) => {
    try {
      setError('');
      
      const currentOffset = reset ? 0 : offset;
      
      const data = await api.getRestaurants({
        limit: LIMIT,
        offset: currentOffset,
        city: selectedCity,
        cuisine: selectedCuisine,
        search: searchQuery || undefined,
      });
      
      if (reset) {
        setRestaurants(data.restaurants);
        setOffset(LIMIT);
      } else {
        setRestaurants(prev => [...prev, ...data.restaurants]);
        setOffset(currentOffset + LIMIT);
      }
      
      setTotal(data.total);
      setHasMore(data.has_more);
    } catch (err: any) {
      setError(err.message || 'Failed to load restaurants');
    } finally {
      setIsLoadingMore(false);
      setIsRefreshing(false);
    }
  };

  const handleRefresh = useCallback(() => {
    setIsRefreshing(true);
    fetchRestaurants(true);
  }, [selectedCity, selectedCuisine, searchQuery]);

  const handleLoadMore = () => {
    if (!hasMore || isLoadingMore) return;
    setIsLoadingMore(true);
    fetchRestaurants(false);
  };

  const handleSearch = () => {
    fetchRestaurants(true);
  };

  const handleRestaurantPress = (restaurant: RestaurantResponse) => {
    navigation.navigate('RestaurantDetails', {
      restaurantId: restaurant.id,
      restaurant,
    });
  };

  const handleSaveChange = (restaurantId: string, isSaved: boolean) => {
    setSavedStatuses(prev => ({
      ...prev,
      [restaurantId]: isSaved,
    }));
  };

  const handleLoginRequired = () => {
    navigation.navigate('Login' as any);
  };

  const clearFilters = () => {
    setSelectedCity(undefined);
    setSelectedCuisine(undefined);
    setSearchQuery('');
  };

  // ============================================
  // RENDER RESTAURANT CARDS WITH SAVE BUTTON
  // ============================================

  const renderRestaurantCard = (restaurant: RestaurantResponse) => (
    <View key={restaurant.id} style={styles.restaurantCard}>
      <TouchableOpacity
        style={styles.cardTouchable}
        onPress={() => handleRestaurantPress(restaurant)}
        activeOpacity={0.9}
      >
        <View style={styles.cardImageContainer}>
          {restaurant.logo_url || restaurant.banner_url ? (
            <Image
              source={{ uri: restaurant.logo_url || restaurant.banner_url }}
              style={styles.cardImage}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.cardPlaceholder}>
              <Ionicons name="restaurant" size={32} color={colors.gray300} />
            </View>
          )}
        </View>
        <Text style={styles.cardName} numberOfLines={1}>
          {restaurant.name}
        </Text>
        {restaurant.cuisine_types && restaurant.cuisine_types.length > 0 && (
          <Text style={styles.cardCuisine} numberOfLines={1}>
            {restaurant.cuisine_types.slice(0, 2).join(' • ')}
          </Text>
        )}
      </TouchableOpacity>
      
      {/* Save Button - Positioned absolutely outside TouchableOpacity */}
      <View style={styles.cardSaveButtonWrapper}>
        <SaveButton
          restaurantId={restaurant.id}
          initialSaved={savedStatuses[restaurant.id] || false}
          size={18}
          onSaveChange={(isSaved) => handleSaveChange(restaurant.id, isSaved)}
          onLoginRequired={handleLoginRequired}
        />
      </View>
    </View>
  );

  const renderListCard = (restaurant: RestaurantResponse) => (
    <View key={restaurant.id} style={styles.listCard}>
      <TouchableOpacity
        style={styles.listCardTouchable}
        onPress={() => handleRestaurantPress(restaurant)}
        activeOpacity={0.9}
      >
        <View style={styles.listCardImage}>
          {restaurant.logo_url || restaurant.banner_url ? (
            <Image
              source={{ uri: restaurant.logo_url || restaurant.banner_url }}
              style={styles.listImage}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.listImagePlaceholder}>
              <Ionicons name="restaurant" size={24} color={colors.gray300} />
            </View>
          )}
        </View>
        <View style={styles.listCardContent}>
          <Text style={styles.listCardName} numberOfLines={1}>
            {restaurant.name}
          </Text>
          <Text style={styles.listCardAddress} numberOfLines={1}>
            {restaurant.address}, {restaurant.city}
          </Text>
          {restaurant.cuisine_types && restaurant.cuisine_types.length > 0 && (
            <View style={styles.cuisineRow}>
              {restaurant.cuisine_types.slice(0, 3).map((cuisine, index) => (
                <View key={index} style={styles.cuisineTag}>
                  <Text style={styles.cuisineTagText}>{cuisine}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </TouchableOpacity>
      
      {/* Save Button for List Card */}
      <SaveButton
        restaurantId={restaurant.id}
        initialSaved={savedStatuses[restaurant.id] || false}
        size={22}
        onSaveChange={(isSaved) => handleSaveChange(restaurant.id, isSaved)}
        onLoginRequired={handleLoginRequired}
      />
    </View>
  );

  if (isLoading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.logoContainer}>
            <Ionicons name="storefront" size={24} color={colors.primary} />
          </View>
          <Text style={styles.headerTitle}>ShopInStreet</Text>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity 
            style={styles.headerButton}
            onPress={() => setShowFilters(!showFilters)}
          >
            <Ionicons 
              name="options-outline" 
              size={22} 
              color={selectedCity || selectedCuisine ? colors.primary : colors.textPrimary} 
            />
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerButton}>
            <Ionicons name="notifications-outline" size={22} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <View style={styles.searchInputContainer}>
          <Ionicons name="search" size={20} color={colors.gray400} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search restaurants..."
            placeholderTextColor={colors.gray400}
            value={searchQuery}
            onChangeText={setSearchQuery}
            onSubmitEditing={handleSearch}
            returnKeyType="search"
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => { setSearchQuery(''); fetchRestaurants(true); }}>
              <Ionicons name="close-circle" size={20} color={colors.gray400} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Filter Section */}
      {showFilters && (
        <View style={styles.filterSection}>
          {/* City Filter */}
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterScrollContent}
          >
            <TouchableOpacity
              style={[styles.filterChip, !selectedCity && styles.filterChipActive]}
              onPress={() => setSelectedCity(undefined)}
            >
              <Text style={[styles.filterChipText, !selectedCity && styles.filterChipTextActive]}>
                All Cities
              </Text>
            </TouchableOpacity>
            {cities.map((city) => (
              <TouchableOpacity
                key={city.name}
                style={[styles.filterChip, selectedCity === city.name && styles.filterChipActive]}
                onPress={() => setSelectedCity(city.name)}
              >
                <Text style={[styles.filterChipText, selectedCity === city.name && styles.filterChipTextActive]}>
                  {city.name} ({city.count})
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Cuisine Filter */}
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterScrollContent}
          >
            <TouchableOpacity
              style={[styles.filterChip, !selectedCuisine && styles.filterChipActive]}
              onPress={() => setSelectedCuisine(undefined)}
            >
              <Text style={[styles.filterChipText, !selectedCuisine && styles.filterChipTextActive]}>
                All Cuisines
              </Text>
            </TouchableOpacity>
            {cuisines.map((cuisine) => (
              <TouchableOpacity
                key={cuisine.name}
                style={[styles.filterChip, selectedCuisine === cuisine.name && styles.filterChipActive]}
                onPress={() => setSelectedCuisine(cuisine.name)}
              >
                <Text style={[styles.filterChipText, selectedCuisine === cuisine.name && styles.filterChipTextActive]}>
                  {cuisine.name} ({cuisine.count})
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {(selectedCity || selectedCuisine) && (
            <TouchableOpacity style={styles.clearFiltersButton} onPress={clearFilters}>
              <Text style={styles.clearFiltersText}>Clear Filters</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Results Count */}
      <View style={styles.resultsHeader}>
        <Text style={styles.resultsCount}>
          {total} restaurant{total !== 1 ? 's' : ''} found
        </Text>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
          />
        }
        showsVerticalScrollIndicator={false}
        onScroll={({ nativeEvent }) => {
          const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
          const isCloseToBottom = layoutMeasurement.height + contentOffset.y >= contentSize.height - 100;
          if (isCloseToBottom) {
            handleLoadMore();
          }
        }}
        scrollEventThrottle={400}
      >
        {error ? (
          <View style={styles.errorContainer}>
            <Ionicons name="alert-circle" size={48} color={colors.gray400} />
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity style={styles.retryButton} onPress={() => fetchRestaurants(true)}>
              <Text style={styles.retryButtonText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        ) : restaurants.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="restaurant-outline" size={48} color={colors.gray300} />
            <Text style={styles.emptyText}>No restaurants found</Text>
            <Text style={styles.emptySubtext}>Try adjusting your filters</Text>
          </View>
        ) : (
          <>
            {/* Jump back in Section (only when no filters active) */}
            {!selectedCity && !selectedCuisine && !searchQuery && recentlyViewed.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeaderContainer}>
                  <Text style={styles.sectionTitle}>Jump back in</Text>
                </View>
                <View style={styles.gridContainer}>
                  {recentlyViewed.map((restaurant) => renderRestaurantCard(restaurant))}
                </View>
              </View>
            )}

            {/* All Restaurants Section */}
            <View style={styles.section}>
              <View style={styles.sectionHeaderContainer}>
                <Text style={styles.sectionTitle}>
                  {selectedCity || selectedCuisine || searchQuery ? 'Results' : 'All Restaurants'}
                </Text>
              </View>
              {restaurants.map((restaurant) => renderListCard(restaurant))}
            </View>

            {/* Load More Indicator */}
            {isLoadingMore && (
              <View style={styles.loadingMore}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={styles.loadingMoreText}>Loading more...</Text>
              </View>
            )}

            {/* End of List */}
            {!hasMore && restaurants.length > 0 && (
              <Text style={styles.endOfList}>You've seen all restaurants</Text>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.white,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.white,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  logoContainer: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.primaryLight + '30',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.primary,
  },
  headerRight: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.gray100,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchContainer: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.gray100,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  searchInput: {
    flex: 1,
    paddingVertical: spacing.md,
    fontSize: 16,
    color: colors.textPrimary,
  },
  filterSection: {
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.gray100,
  },
  filterScrollContent: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
    gap: spacing.sm,
  },
  filterChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    backgroundColor: colors.gray100,
    marginRight: spacing.sm,
  },
  filterChipActive: {
    backgroundColor: colors.primary,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  filterChipTextActive: {
    color: colors.white,
  },
  clearFiltersButton: {
    alignSelf: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginTop: spacing.sm,
  },
  clearFiltersText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
  },
  resultsHeader: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  resultsCount: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  section: {
    marginBottom: spacing.xl,
  },
  sectionHeaderContainer: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  
  // ============================================
  // RESTAURANT CARD WITH SAVE BUTTON
  // ============================================
  restaurantCard: {
    width: CARD_WIDTH,
    backgroundColor: colors.gray800,
    borderRadius: borderRadius.xl,
    overflow: 'visible',
    position: 'relative',
  },
  cardTouchable: {
    padding: spacing.md,
  },
  cardImageContainer: {
    width: '100%',
    height: CARD_WIDTH - spacing.md * 2,
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
    marginBottom: spacing.sm,
  },
  cardImage: {
    width: '100%',
    height: '100%',
    borderRadius: borderRadius.lg,
  },
  cardPlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: colors.gray700,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: borderRadius.lg,
  },
  cardSaveButtonWrapper: {
    position: 'absolute',
    top: spacing.md + 4,
    right: spacing.md + 4,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 16,
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 999,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  cardName: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.white,
    marginBottom: 2,
  },
  cardCuisine: {
    fontSize: 12,
    color: colors.gray400,
  },
  
  // ============================================
  // LIST CARD WITH SAVE BUTTON
  // ============================================
  listCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: spacing.sm,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.gray100,
  },
  listCardTouchable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.lg,
    paddingVertical: spacing.md,
  },
  listCardImage: {
    width: 60,
    height: 60,
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
    marginRight: spacing.md,
  },
  listImage: {
    width: '100%',
    height: '100%',
  },
  listImagePlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: colors.gray100,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listCardContent: {
    flex: 1,
  },
  listCardName: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 2,
  },
  listCardAddress: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  cuisineRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  cuisineTag: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    backgroundColor: colors.gray100,
    borderRadius: borderRadius.sm,
  },
  cuisineTagText: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  listSaveButton: {
    marginLeft: spacing.sm,
  },
  
  // ============================================
  // ERROR / EMPTY / LOADING STATES
  // ============================================
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 100,
    paddingHorizontal: spacing.xl,
  },
  errorText: {
    fontSize: 16,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.lg,
  },
  retryButton: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xl,
    backgroundColor: colors.primary,
    borderRadius: borderRadius.lg,
  },
  retryButtonText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '600',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingTop: 100,
    paddingHorizontal: spacing.xl,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    marginTop: spacing.md,
  },
  emptySubtext: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  loadingMore: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: spacing.lg,
    gap: spacing.sm,
  },
  loadingMoreText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  endOfList: {
    textAlign: 'center',
    fontSize: 13,
    color: colors.gray400,
    paddingVertical: spacing.xl,
  },
});