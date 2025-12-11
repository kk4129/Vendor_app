/**
 * Home Screen
 * Main screen showing restaurants (styled like Shop app)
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
  FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { HomeStackParamList } from '../../navigation/CustomerNavigator';
import { colors, spacing, borderRadius, shadows } from '../../styles/theme';
import api from '../../services/api';

const { width } = Dimensions.get('window');
const CARD_WIDTH = (width - spacing.xl * 2 - spacing.md) / 2;

type NavigationProp = NativeStackNavigationProp<HomeStackParamList, 'Home'>;

interface Restaurant {
  id: string;
  name: string;
  slug?: string;
  description?: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  cuisine_types: string[];
  logo_url?: string;
  banner_url?: string;
  is_active: boolean;
  loyalty_enabled: boolean;
  created_at: string;
}

const FILTER_TABS = ['Following', 'Categories', 'Saved'];

export default function HomeScreen() {
  const navigation = useNavigation<NavigationProp>();
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<Restaurant[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState('Following');
  const [error, setError] = useState('');

  useEffect(() => {
    fetchRestaurants();
  }, []);

  const fetchRestaurants = async () => {
    try {
      setError('');
      const data = await api.getRestaurants({ limit: 20 });
      setRestaurants(data);
      // Simulate recently viewed (first 4)
      setRecentlyViewed(data.slice(0, 4));
    } catch (err: any) {
      setError(err.message || 'Failed to load restaurants');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  const handleRefresh = useCallback(() => {
    setIsRefreshing(true);
    fetchRestaurants();
  }, []);

  const handleRestaurantPress = (restaurant: Restaurant) => {
    navigation.navigate('RestaurantDetails', {
      restaurantId: restaurant.id,
      restaurant,
    });
  };

  const renderRestaurantCard = (restaurant: Restaurant) => (
    <TouchableOpacity
      key={restaurant.id}
      style={styles.restaurantCard}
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
        {restaurant.loyalty_enabled && (
          <View style={styles.loyaltyBadge}>
            <Ionicons name="gift" size={12} color={colors.white} />
          </View>
        )}
      </View>
      <Text style={styles.cardName} numberOfLines={1}>
        {restaurant.name}
      </Text>
      {restaurant.cuisine_types?.length > 0 && (
        <Text style={styles.cardCuisine} numberOfLines={1}>
          {restaurant.cuisine_types.slice(0, 2).join(' • ')}
        </Text>
      )}
    </TouchableOpacity>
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
          <TouchableOpacity style={styles.headerButton}>
            <Ionicons name="notifications-outline" size={22} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Filter Tabs */}
      <View style={styles.tabsContainer}>
        {FILTER_TABS.map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, activeTab === tab && styles.activeTab]}
            onPress={() => setActiveTab(tab)}
          >
            {tab === 'Following' && (
              <Ionicons
                name="diamond"
                size={14}
                color={activeTab === tab ? colors.primary : colors.textSecondary}
                style={styles.tabIcon}
              />
            )}
            {tab === 'Categories' && (
              <Ionicons
                name="grid"
                size={14}
                color={activeTab === tab ? colors.primary : colors.textSecondary}
                style={styles.tabIcon}
              />
            )}
            {tab === 'Saved' && (
              <Ionicons
                name="heart"
                size={14}
                color={activeTab === tab ? colors.primary : colors.textSecondary}
                style={styles.tabIcon}
              />
            )}
            <Text style={[styles.tabText, activeTab === tab && styles.activeTabText]}>
              {tab}
            </Text>
            {tab === 'Following' && <View style={styles.notificationDot} />}
          </TouchableOpacity>
        ))}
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
      >
        {error ? (
          <View style={styles.errorContainer}>
            <Ionicons name="alert-circle" size={48} color={colors.gray400} />
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity style={styles.retryButton} onPress={fetchRestaurants}>
              <Text style={styles.retryButtonText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* Jump back in Section */}
            <View style={styles.section}>
              <View style={styles.sectionHeaderContainer}>
                <Text style={styles.sectionTitle}>Jump back in</Text>
              </View>
              <View style={styles.gridContainer}>
                {recentlyViewed.map((restaurant) => renderRestaurantCard(restaurant))}
              </View>
            </View>

            {/* Recently Viewed Section */}
            <View style={styles.section}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>Recently viewed</Text>
                <TouchableOpacity style={styles.arrowButton}>
                  <Ionicons name="arrow-forward" size={20} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
            </View>

            {/* All Restaurants Section */}
            <View style={styles.section}>
              <View style={styles.sectionHeaderContainer}>
                <Text style={styles.sectionTitle}>All Restaurants</Text>
              </View>
              {restaurants.map((restaurant) => (
                <TouchableOpacity
                  key={restaurant.id}
                  style={styles.listCard}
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
                    {restaurant.cuisine_types?.length > 0 && (
                      <View style={styles.cuisineRow}>
                        {restaurant.cuisine_types.slice(0, 3).map((cuisine, index) => (
                          <View key={index} style={styles.cuisineTag}>
                            <Text style={styles.cuisineTagText}>{cuisine}</Text>
                          </View>
                        ))}
                      </View>
                    )}
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={colors.gray400} />
                </TouchableOpacity>
              ))}
            </View>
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
    gap: spacing.md,
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.gray100,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabsContainer: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.full,
    backgroundColor: colors.gray100,
    borderWidth: 1,
    borderColor: colors.gray200,
  },
  activeTab: {
    backgroundColor: colors.white,
    borderColor: colors.gray300,
  },
  tabIcon: {
    marginRight: spacing.xs,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  activeTabText: {
    color: colors.textPrimary,
    fontWeight: '600',
  },
  notificationDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.red,
    marginLeft: 4,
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
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  arrowButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.gray100,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  restaurantCard: {
    width: CARD_WIDTH,
    backgroundColor: colors.gray800,
    borderRadius: borderRadius.xl,
    overflow: 'hidden',
    padding: spacing.md,
  },
  cardImageContainer: {
    width: '100%',
    height: CARD_WIDTH - spacing.md * 2,
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
    marginBottom: spacing.sm,
    position: 'relative',
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  cardPlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: colors.gray700,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loyaltyBadge: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    backgroundColor: colors.primary,
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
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
  listCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.gray100,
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
});
