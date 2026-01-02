/**
 * Restaurant Details Screen
 * Shows restaurant info and menu with Add to Cart functionality
 * Updated with SaveButton integration
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Linking,
  Dimensions,
  Share,
  Modal,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { HomeStackParamList } from '../../navigation/types';
import { colors, spacing, borderRadius, shadows } from '../../styles/theme';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import SaveButton from '../../components/SaveButton';
import savedRestaurantsApi from '../../services/savedRestaurantsApi';
import api, { RestaurantResponse, MenuCategoryResponse, MenuItemResponse } from '../../services/api';

const { width } = Dimensions.get('window');

type RouteProps = RouteProp<HomeStackParamList, 'RestaurantDetails'>;
type NavigationProps = NativeStackNavigationProp<HomeStackParamList, 'RestaurantDetails'>;

interface OperatingHours {
  [day: string]: {
    open: string;
    close: string;
    is_closed?: boolean;
  };
}

interface VariantOption {
  name: string;
  price: number;
}

interface AddonOption {
  name: string;
  price: number;
}

const DAYS_OF_WEEK = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

// ============================================
// SUB-COMPONENTS
// ============================================

// Veg/Non-veg indicator
const FoodTypeIndicator = ({ type }: { type: 'veg' | 'non_veg' | 'egg' }) => {
  const color = type === 'veg' ? colors.green : type === 'egg' ? '#F59E0B' : colors.red;
  return (
    <View style={[styles.foodTypeIndicator, { borderColor: color }]}>
      <View style={[styles.foodTypeDot, { backgroundColor: color }]} />
    </View>
  );
};

// Spice level indicator
const SpiceLevel = ({ level }: { level: number }) => (
  <View style={styles.spiceContainer}>
    {[1, 2, 3, 4, 5].map((i) => (
      <Ionicons
        key={i}
        name="flame"
        size={12}
        color={i <= level ? '#EF4444' : colors.gray200}
      />
    ))}
  </View>
);

// Quantity Selector
const QuantitySelector = ({
  quantity,
  onIncrease,
  onDecrease,
  min = 1,
  max = 99,
}: {
  quantity: number;
  onIncrease: () => void;
  onDecrease: () => void;
  min?: number;
  max?: number;
}) => (
  <View style={styles.quantitySelector}>
    <TouchableOpacity
      style={[styles.quantityButton, quantity <= min && styles.quantityButtonDisabled]}
      onPress={onDecrease}
      disabled={quantity <= min}
    >
      <Ionicons name="remove" size={20} color={quantity <= min ? colors.gray300 : colors.primary} />
    </TouchableOpacity>
    <Text style={styles.quantityText}>{quantity}</Text>
    <TouchableOpacity
      style={[styles.quantityButton, quantity >= max && styles.quantityButtonDisabled]}
      onPress={onIncrease}
      disabled={quantity >= max}
    >
      <Ionicons name="add" size={20} color={quantity >= max ? colors.gray300 : colors.primary} />
    </TouchableOpacity>
  </View>
);

// ============================================
// ADD TO CART MODAL
// ============================================

interface AddToCartModalProps {
  visible: boolean;
  item: MenuItemResponse | null;
  restaurantId: string;
  onClose: () => void;
  onAddToCart: (data: {
    menuItemId: string;
    quantity: number;
    variantName?: string;
    addons?: string[];
    specialInstructions?: string;
  }) => Promise<void>;
}

const AddToCartModal = ({
  visible,
  item,
  restaurantId,
  onClose,
  onAddToCart,
}: AddToCartModalProps) => {
  const [quantity, setQuantity] = useState(1);
  const [selectedVariant, setSelectedVariant] = useState<VariantOption | null>(null);
  const [selectedAddons, setSelectedAddons] = useState<AddonOption[]>([]);
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Reset state when item changes
  useEffect(() => {
    if (item) {
      setQuantity(1);
      setSelectedVariant(item.variants?.[0] || null);
      setSelectedAddons([]);
      setSpecialInstructions('');
    }
  }, [item]);

  if (!item) return null;

  const basePrice = selectedVariant?.price || item.base_price;
  const addonsTotal = selectedAddons.reduce((sum, addon) => sum + addon.price, 0);
  const totalPrice = (basePrice + addonsTotal) * quantity;

  const toggleAddon = (addon: AddonOption) => {
    setSelectedAddons((prev) => {
      const exists = prev.find((a) => a.name === addon.name);
      if (exists) {
        return prev.filter((a) => a.name !== addon.name);
      }
      return [...prev, addon];
    });
  };

  const handleAdd = async () => {
    setIsLoading(true);
    try {
      await onAddToCart({
        menuItemId: item.id,
        quantity,
        variantName: selectedVariant?.name,
        addons: selectedAddons.map((a) => a.name),
        specialInstructions: specialInstructions.trim() || undefined,
      });
      onClose();
    } catch (error) {
      console.error('Failed to add to cart:', error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={onClose} style={styles.modalCloseButton}>
              <Ionicons name="close" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Add to Cart</Text>
            <View style={{ width: 40 }} />
          </View>

          <ScrollView
            style={styles.modalBody}
            showsVerticalScrollIndicator={false}
          >
            {/* Item Info */}
            <View style={styles.modalItemInfo}>
              <View style={styles.modalItemHeader}>
                <FoodTypeIndicator type={item.type} />
                <Text style={styles.modalItemName}>{item.name}</Text>
              </View>
              {item.description && (
                <Text style={styles.modalItemDescription}>{item.description}</Text>
              )}
            </View>

            {/* Variants */}
            {item.variants && item.variants.length > 0 && (
              <View style={styles.modalSection}>
                <Text style={styles.modalSectionTitle}>
                  Choose Size <Text style={styles.required}>*</Text>
                </Text>
                {item.variants.map((variant, index) => (
                  <TouchableOpacity
                    key={index}
                    style={[
                      styles.optionRow,
                      selectedVariant?.name === variant.name && styles.optionRowSelected,
                    ]}
                    onPress={() => setSelectedVariant(variant)}
                  >
                    <View style={styles.radioOuter}>
                      {selectedVariant?.name === variant.name && (
                        <View style={styles.radioInner} />
                      )}
                    </View>
                    <Text style={styles.optionName}>{variant.name}</Text>
                    <Text style={styles.optionPrice}>₹{variant.price}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {/* Addons */}
            {item.addons && item.addons.length > 0 && (
              <View style={styles.modalSection}>
                <Text style={styles.modalSectionTitle}>Add Extra</Text>
                {item.addons.map((addon, index) => {
                  const isSelected = selectedAddons.some((a) => a.name === addon.name);
                  return (
                    <TouchableOpacity
                      key={index}
                      style={[styles.optionRow, isSelected && styles.optionRowSelected]}
                      onPress={() => toggleAddon(addon)}
                    >
                      <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
                        {isSelected && (
                          <Ionicons name="checkmark" size={14} color={colors.white} />
                        )}
                      </View>
                      <Text style={styles.optionName}>{addon.name}</Text>
                      <Text style={styles.optionPrice}>+₹{addon.price}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {/* Quantity */}
            <View style={styles.modalSection}>
              <Text style={styles.modalSectionTitle}>Quantity</Text>
              <QuantitySelector
                quantity={quantity}
                onIncrease={() => setQuantity((q) => Math.min(q + 1, 99))}
                onDecrease={() => setQuantity((q) => Math.max(q - 1, 1))}
              />
            </View>

            {/* Special Instructions */}
            <View style={styles.modalSection}>
              <Text style={styles.modalSectionTitle}>Special Instructions</Text>
              <TextInput
                style={styles.instructionsInput}
                placeholder="E.g., Less spicy, no onions..."
                placeholderTextColor={colors.gray400}
                value={specialInstructions}
                onChangeText={setSpecialInstructions}
                multiline
                numberOfLines={2}
                maxLength={200}
              />
            </View>
          </ScrollView>

          {/* Footer */}
          <View style={styles.modalFooter}>
            <View style={styles.modalPriceContainer}>
              <Text style={styles.modalPriceLabel}>Total</Text>
              <Text style={styles.modalPrice}>₹{totalPrice}</Text>
            </View>
            <TouchableOpacity
              style={[styles.addToCartButton, isLoading && styles.addToCartButtonDisabled]}
              onPress={handleAdd}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator color={colors.white} size="small" />
              ) : (
                <>
                  <Ionicons name="cart" size={20} color={colors.white} />
                  <Text style={styles.addToCartButtonText}>Add to Cart</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

// ============================================
// MENU ITEM CARD
// ============================================

const MenuItemCard = ({
  item,
  onPress,
}: {
  item: MenuItemResponse;
  onPress: () => void;
}) => {
  const displayPrice =
    item.variants && item.variants.length > 0
      ? Math.min(...item.variants.map((v) => v.price))
      : item.base_price;

  return (
    <TouchableOpacity
      style={[styles.menuItemCard, !item.is_available && styles.menuItemUnavailable]}
      onPress={onPress}
      disabled={!item.is_available}
      activeOpacity={0.7}
    >
      <View style={styles.menuItemContent}>
        <View style={styles.menuItemHeader}>
          <FoodTypeIndicator type={item.type} />
          {item.is_bestseller && (
            <View style={styles.bestsellerBadge}>
              <Ionicons name="star" size={10} color={colors.white} />
              <Text style={styles.bestsellerText}>Bestseller</Text>
            </View>
          )}
        </View>

        <Text style={styles.menuItemName}>{item.name}</Text>

        {item.description && (
          <Text style={styles.menuItemDescription} numberOfLines={2}>
            {item.description}
          </Text>
        )}

        <View style={styles.menuItemFooter}>
          <Text style={styles.menuItemPrice}>
            {item.variants && item.variants.length > 0 ? 'From ' : ''}₹{displayPrice}
          </Text>

          {item.spice_level && item.spice_level > 0 && (
            <SpiceLevel level={item.spice_level} />
          )}
        </View>

        {!item.is_available && (
          <Text style={styles.unavailableText}>Currently unavailable</Text>
        )}
      </View>

      {item.image_url ? (
        <View style={styles.menuItemImageContainer}>
          <Image
            source={{ uri: item.image_url }}
            style={styles.menuItemImage}
            resizeMode="cover"
          />
          {item.is_available && (
            <View style={styles.addButton}>
              <Ionicons name="add" size={20} color={colors.white} />
            </View>
          )}
        </View>
      ) : (
        item.is_available && (
          <View style={styles.addButtonNoImage}>
            <Ionicons name="add" size={18} color={colors.primary} />
            <Text style={styles.addButtonText}>ADD</Text>
          </View>
        )
      )}
    </TouchableOpacity>
  );
};

// ============================================
// CATEGORY TABS
// ============================================

const CategoryTabs = ({
  categories,
  selectedCategory,
  onSelectCategory,
}: {
  categories: MenuCategoryResponse[];
  selectedCategory: string | null;
  onSelectCategory: (id: string | null) => void;
}) => (
  <ScrollView
    horizontal
    showsHorizontalScrollIndicator={false}
    style={styles.categoryTabsContainer}
    contentContainerStyle={styles.categoryTabsContent}
  >
    <TouchableOpacity
      style={[styles.categoryTab, selectedCategory === null && styles.categoryTabActive]}
      onPress={() => onSelectCategory(null)}
    >
      <Text
        style={[
          styles.categoryTabText,
          selectedCategory === null && styles.categoryTabTextActive,
        ]}
      >
        All
      </Text>
    </TouchableOpacity>

    {categories.map((category) => (
      <TouchableOpacity
        key={category.id}
        style={[
          styles.categoryTab,
          selectedCategory === category.id && styles.categoryTabActive,
        ]}
        onPress={() => onSelectCategory(category.id)}
      >
        <Text
          style={[
            styles.categoryTabText,
            selectedCategory === category.id && styles.categoryTabTextActive,
          ]}
        >
          {category.name}
        </Text>
      </TouchableOpacity>
    ))}
  </ScrollView>
);

// ============================================
// MAIN COMPONENT
// ============================================

export default function RestaurantDetailsScreen() {
  const navigation = useNavigation<NavigationProps>();
  const route = useRoute<RouteProps>();
  const { restaurantId, restaurant: initialRestaurant } = route.params;
  const { isAuthenticated } = useAuth();

  // Cart context
  const { addToCart, itemsCount, loadCart } = useCart();

  // State
  const [restaurant, setRestaurant] = useState<RestaurantResponse | null>(
    initialRestaurant || null
  );
  const [categories, setCategories] = useState<MenuCategoryResponse[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItemResponse[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const [isLoading, setIsLoading] = useState(!initialRestaurant);
  const [isMenuLoading, setIsMenuLoading] = useState(true);
  const [error, setError] = useState('');
  const [showHours, setShowHours] = useState(false);

  // Modal state
  const [selectedItem, setSelectedItem] = useState<MenuItemResponse | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Load restaurant and menu on mount
  useEffect(() => {
    if (!initialRestaurant) {
      fetchRestaurant();
    }
    fetchMenu();
    loadCart(restaurantId);
    
    // Check if restaurant is saved
    if (isAuthenticated) {
      checkSavedStatus();
    }
  }, [restaurantId]);

  const checkSavedStatus = async () => {
    try {
      const response = await savedRestaurantsApi.checkSaveStatus(restaurantId);
      setIsSaved(response.is_saved);
    } catch (error) {
      console.log('[RestaurantDetails] Failed to check saved status:', error);
    }
  };

  const fetchRestaurant = async () => {
    try {
      setError('');
      const data = await api.getRestaurantById(restaurantId);
      setRestaurant(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load restaurant');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchMenu = async () => {
    try {
      setIsMenuLoading(true);
      const [categoriesData, itemsData] = await Promise.all([
        api.getMenuCategories(restaurantId),
        api.getMenuItems(restaurantId),
      ]);
      setCategories(categoriesData);
      setMenuItems(itemsData);
    } catch (err: any) {
      console.error('Failed to load menu:', err);
    } finally {
      setIsMenuLoading(false);
    }
  };

  // Filter and group menu items
  const groupedMenuItems = useMemo(() => {
    const filtered = selectedCategory
      ? menuItems.filter((item) => item.category_id === selectedCategory)
      : menuItems;

    if (selectedCategory) {
      const category = categories.find((c) => c.id === selectedCategory);
      return [{ category: category?.name || 'Items', items: filtered }];
    }

    const groups: { category: string; items: MenuItemResponse[] }[] = [];

    categories.forEach((category) => {
      const categoryItems = menuItems.filter((item) => item.category_id === category.id);
      if (categoryItems.length > 0) {
        groups.push({ category: category.name, items: categoryItems });
      }
    });

    const uncategorized = menuItems.filter((item) => !item.category_id);
    if (uncategorized.length > 0) {
      groups.push({ category: 'Other Items', items: uncategorized });
    }

    return groups;
  }, [menuItems, categories, selectedCategory]);

  // Handlers
  const handleMenuItemPress = (item: MenuItemResponse) => {
    if (item.is_available) {
      setSelectedItem(item);
      setShowAddModal(true);
    }
  };

  const handleAddToCart = async (data: {
    menuItemId: string;
    quantity: number;
    variantName?: string;
    addons?: string[];
    specialInstructions?: string;
  }) => {
    await addToCart({
      restaurant_id: restaurantId,
      menu_item_id: data.menuItemId,
      quantity: data.quantity,
      variant_name: data.variantName,
      addons: data.addons,
      special_instructions: data.specialInstructions,
    });
  };

  const handleCall = () => {
    if (restaurant?.phone) {
      Linking.openURL(`tel:${restaurant.phone}`);
    }
  };

  const handleDirections = () => {
    if (restaurant) {
      let url: string;
      if (restaurant.latitude && restaurant.longitude) {
        url = `https://maps.google.com/?q=${restaurant.latitude},${restaurant.longitude}`;
      } else {
        const address = `${restaurant.address}, ${restaurant.city}, ${restaurant.state} ${restaurant.pincode}`;
        url = `https://maps.google.com/?q=${encodeURIComponent(address)}`;
      }
      Linking.openURL(url);
    }
  };

  const handleShare = async () => {
    if (!restaurant) return;
    try {
      const shareUrl = restaurant.slug
        ? `https://shopinstreet.com/r/${restaurant.slug}`
        : `https://shopinstreet.com/restaurant/${restaurant.id}`;
      await Share.share({
        title: restaurant.name,
        message: `Check out ${restaurant.name} on ShopInStreet!\n${shareUrl}`,
        url: shareUrl,
      });
    } catch (err) {
      console.error('Share failed:', err);
    }
  };

  const handleEmail = () => {
    if (restaurant?.email) {
      Linking.openURL(`mailto:${restaurant.email}`);
    }
  };

  const handleViewCart = () => {
    navigation.navigate('Cart', { restaurantId });
  };

  const handleLoginRequired = () => {
    navigation.navigate('Login' as any);
  };

  const handleSaveChange = (saved: boolean) => {
    setIsSaved(saved);
  };

  const getCurrentDayStatus = (): { isOpen: boolean; status: string } => {
    if (!restaurant?.operating_hours) {
      return { isOpen: true, status: 'Hours not available' };
    }
    const hours = restaurant.operating_hours as OperatingHours;
    const now = new Date();
    const dayName = DAYS_OF_WEEK[now.getDay() === 0 ? 6 : now.getDay() - 1];
    const todayHours = hours[dayName];

    if (!todayHours || todayHours.is_closed) {
      return { isOpen: false, status: 'Closed today' };
    }

    const currentTime = now.getHours() * 100 + now.getMinutes();
    const openTime = parseInt(todayHours.open.replace(':', ''));
    const closeTime = parseInt(todayHours.close.replace(':', ''));

    if (currentTime >= openTime && currentTime < closeTime) {
      return { isOpen: true, status: `Open until ${todayHours.close}` };
    } else if (currentTime < openTime) {
      return { isOpen: false, status: `Opens at ${todayHours.open}` };
    }
    return { isOpen: false, status: 'Closed' };
  };

  const formatTime = (time: string): string => {
    const [hours, minutes] = time.split(':');
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const hour12 = hour % 12 || 12;
    return `${hour12}:${minutes} ${ampm}`;
  };

  // Loading state
  if (isLoading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </SafeAreaView>
    );
  }

  // Error state
  if (error || !restaurant) {
    return (
      <SafeAreaView style={styles.errorContainer}>
        <Ionicons name="alert-circle" size={48} color={colors.gray400} />
        <Text style={styles.errorText}>{error || 'Restaurant not found'}</Text>
        <TouchableOpacity style={styles.backButtonError} onPress={() => navigation.goBack()}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const dayStatus = getCurrentDayStatus();

  return (
    <View style={styles.container}>
      {/* Header Image */}
      <View style={styles.headerImageContainer}>
        {restaurant.banner_url ? (
          <Image
            source={{ uri: restaurant.banner_url }}
            style={styles.headerImage}
            resizeMode="cover"
          />
        ) : (
          <View style={styles.headerPlaceholder}>
            <Ionicons name="restaurant" size={48} color={colors.gray300} />
          </View>
        )}

        <SafeAreaView style={styles.headerOverlay} edges={['top']}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
          </TouchableOpacity>
          <View style={styles.headerRightButtons}>
            <TouchableOpacity style={styles.headerButton} onPress={handleShare}>
              <Ionicons name="share-outline" size={22} color={colors.textPrimary} />
            </TouchableOpacity>
            {/* SaveButton - No wrapper View needed */}
            <SaveButton
              restaurantId={restaurantId}
              initialSaved={isSaved}
              size={22}
              style={styles.headerSaveButton}
              onSaveChange={handleSaveChange}
              onLoginRequired={handleLoginRequired}
            />
          </View>
        </SafeAreaView>

        {!restaurant.is_active && (
          <View style={styles.inactiveBadge}>
            <Text style={styles.inactiveBadgeText}>Currently Unavailable</Text>
          </View>
        )}
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        stickyHeaderIndices={[1]}
      >
        {/* Restaurant Info Card */}
        <View style={styles.infoCard}>
          {restaurant.logo_url && (
            <View style={styles.logoContainer}>
              <Image
                source={{ uri: restaurant.logo_url }}
                style={styles.logo}
                resizeMode="cover"
              />
            </View>
          )}

          <Text style={styles.restaurantName}>{restaurant.name}</Text>

          <View style={styles.statusRow}>
            <View style={[styles.statusDot, dayStatus.isOpen ? styles.statusOpen : styles.statusClosed]} />
            <Text style={[styles.statusText, dayStatus.isOpen ? styles.statusTextOpen : styles.statusTextClosed]}>
              {dayStatus.status}
            </Text>
            {restaurant.operating_hours && (
              <TouchableOpacity onPress={() => setShowHours(!showHours)}>
                <Text style={styles.viewHoursText}>
                  {showHours ? 'Hide hours' : 'View hours'}
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {showHours && restaurant.operating_hours && (
            <View style={styles.hoursContainer}>
              {DAYS_OF_WEEK.map((day) => {
                const hours = (restaurant.operating_hours as OperatingHours)[day];
                const isToday = day === DAYS_OF_WEEK[new Date().getDay() === 0 ? 6 : new Date().getDay() - 1];
                return (
                  <View key={day} style={[styles.hoursRow, isToday && styles.hoursRowToday]}>
                    <Text style={[styles.hoursDay, isToday && styles.hoursDayToday]}>
                      {day.charAt(0).toUpperCase() + day.slice(1)}
                    </Text>
                    <Text style={styles.hoursTime}>
                      {hours?.is_closed
                        ? 'Closed'
                        : hours
                          ? `${formatTime(hours.open)} - ${formatTime(hours.close)}`
                          : 'Not set'}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}

          {restaurant.cuisine_types && restaurant.cuisine_types.length > 0 && (
            <View style={styles.cuisineRow}>
              {restaurant.cuisine_types.map((cuisine, index) => (
                <View key={index} style={styles.cuisineTag}>
                  <Text style={styles.cuisineTagText}>{cuisine}</Text>
                </View>
              ))}
            </View>
          )}

          {restaurant.description && (
            <Text style={styles.description}>{restaurant.description}</Text>
          )}

          <TouchableOpacity style={styles.infoRow} onPress={handleDirections}>
            <Ionicons name="location" size={18} color={colors.primary} />
            <Text style={styles.infoText}>
              {restaurant.address}, {restaurant.city}, {restaurant.state} {restaurant.pincode}
            </Text>
            <Ionicons name="chevron-forward" size={18} color={colors.gray400} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.infoRow} onPress={handleCall}>
            <Ionicons name="call" size={18} color={colors.primary} />
            <Text style={styles.infoTextLink}>{restaurant.phone}</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.gray400} />
          </TouchableOpacity>

          {restaurant.email && (
            <TouchableOpacity style={styles.infoRow} onPress={handleEmail}>
              <Ionicons name="mail" size={18} color={colors.primary} />
              <Text style={styles.infoTextLink}>{restaurant.email}</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.gray400} />
            </TouchableOpacity>
          )}
        </View>

        {/* Category Tabs - Sticky */}
        {categories.length > 0 && (
          <View style={styles.categoryTabsWrapper}>
            <CategoryTabs
              categories={categories}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
            />
          </View>
        )}

        {/* Menu Section */}
        <View style={styles.menuSection}>
          <Text style={styles.sectionTitle}>Menu</Text>

          {isMenuLoading ? (
            <View style={styles.menuLoading}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={styles.menuLoadingText}>Loading menu...</Text>
            </View>
          ) : menuItems.length === 0 ? (
            <View style={styles.menuPlaceholder}>
              <Ionicons name="restaurant-outline" size={32} color={colors.gray300} />
              <Text style={styles.menuPlaceholderText}>Menu items coming soon</Text>
            </View>
          ) : (
            <View style={styles.menuList}>
              {groupedMenuItems.map((group, groupIndex) => (
                <View key={groupIndex} style={styles.menuGroup}>
                  <Text style={styles.menuGroupTitle}>{group.category}</Text>
                  <Text style={styles.menuGroupCount}>
                    {group.items.length} item{group.items.length !== 1 ? 's' : ''}
                  </Text>

                  {group.items.map((item) => (
                    <MenuItemCard
                      key={item.id}
                      item={item}
                      onPress={() => handleMenuItemPress(item)}
                    />
                  ))}
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Bottom CTA - View Cart */}
      {itemsCount > 0 && (
        <SafeAreaView style={styles.bottomCTA} edges={['bottom']}>
          <TouchableOpacity style={styles.ctaButton} onPress={handleViewCart}>
            <View style={styles.ctaLeft}>
              <View style={styles.cartBadge}>
                <Text style={styles.cartBadgeText}>{itemsCount}</Text>
              </View>
              <Text style={styles.ctaButtonText}>View Cart</Text>
            </View>
            <Ionicons name="arrow-forward" size={20} color={colors.white} />
          </TouchableOpacity>
        </SafeAreaView>
      )}

      {/* Add to Cart Modal */}
      <AddToCartModal
        visible={showAddModal}
        item={selectedItem}
        restaurantId={restaurantId}
        onClose={() => {
          setShowAddModal(false);
          setSelectedItem(null);
        }}
        onAddToCart={handleAddToCart}
      />
    </View>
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.white,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.white,
    padding: spacing.xl,
  },
  errorText: {
    fontSize: 16,
    color: colors.textSecondary,
    marginTop: spacing.md,
    marginBottom: spacing.lg,
    textAlign: 'center',
  },
  backButtonError: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xl,
    backgroundColor: colors.primary,
    borderRadius: borderRadius.lg,
  },
  backButtonText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '600',
  },

  // Header
  headerImageContainer: {
    width: width,
    height: 200,
    backgroundColor: colors.gray200,
  },
  headerImage: {
    width: '100%',
    height: '100%',
  },
  headerPlaceholder: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.white,
    justifyContent: 'center',
    alignItems: 'center',
    ...shadows.md,
  },
  headerRightButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  headerSaveButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.white,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  inactiveBadge: {
    position: 'absolute',
    bottom: spacing.md,
    left: spacing.lg,
    backgroundColor: colors.red,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.md,
  },
  inactiveBadgeText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '600',
  },

  // Scroll
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 100,
  },

  // Info Card
  infoCard: {
    backgroundColor: colors.white,
    marginTop: -24,
    marginHorizontal: spacing.lg,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    ...shadows.md,
  },
  logoContainer: {
    width: 60,
    height: 60,
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  logo: {
    width: '100%',
    height: '100%',
  },
  restaurantName: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusOpen: {
    backgroundColor: colors.green,
  },
  statusClosed: {
    backgroundColor: colors.red,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '500',
  },
  statusTextOpen: {
    color: colors.green,
  },
  statusTextClosed: {
    color: colors.red,
  },
  viewHoursText: {
    fontSize: 14,
    color: colors.primary,
    fontWeight: '500',
  },
  hoursContainer: {
    backgroundColor: colors.gray50,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  hoursRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  hoursRowToday: {
    backgroundColor: colors.primaryLight + '20',
    marginHorizontal: -spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.sm,
  },
  hoursDay: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  hoursDayToday: {
    fontWeight: '600',
    color: colors.textPrimary,
  },
  hoursTime: {
    fontSize: 14,
    color: colors.textPrimary,
  },
  cuisineRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  cuisineTag: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    backgroundColor: colors.gray100,
    borderRadius: borderRadius.full,
  },
  cuisineTagText: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  description: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 22,
    marginBottom: spacing.md,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.gray100,
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  infoTextLink: {
    flex: 1,
    fontSize: 14,
    color: colors.primary,
    fontWeight: '500',
  },

  // Category Tabs
  categoryTabsWrapper: {
    backgroundColor: colors.white,
    paddingTop: spacing.sm,
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
  },
  categoryTabsContainer: {
    flexGrow: 0,
  },
  categoryTabsContent: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  categoryTab: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    backgroundColor: colors.gray100,
  },
  categoryTabActive: {
    backgroundColor: colors.primary,
  },
  categoryTabText: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  categoryTabTextActive: {
    color: colors.white,
  },

  // Menu Section
  menuSection: {
    backgroundColor: colors.white,
    marginHorizontal: spacing.lg,
    borderBottomLeftRadius: borderRadius.xl,
    borderBottomRightRadius: borderRadius.xl,
    padding: spacing.lg,
    paddingTop: spacing.sm,
    ...shadows.sm,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  menuLoading: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    gap: spacing.sm,
  },
  menuLoadingText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  menuPlaceholder: {
    alignItems: 'center',
    paddingVertical: spacing.xxxl,
  },
  menuPlaceholderText: {
    fontSize: 14,
    color: colors.gray400,
    marginTop: spacing.md,
  },
  menuList: {
    gap: spacing.lg,
  },
  menuGroup: {
    gap: spacing.sm,
  },
  menuGroupTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  menuGroupCount: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },

  // Menu Item Card
  menuItemCard: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.gray100,
  },
  menuItemUnavailable: {
    opacity: 0.6,
  },
  menuItemContent: {
    flex: 1,
    paddingRight: spacing.md,
  },
  menuItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  foodTypeIndicator: {
    width: 16,
    height: 16,
    borderWidth: 1.5,
    borderRadius: 3,
    justifyContent: 'center',
    alignItems: 'center',
  },
  foodTypeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  bestsellerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#F59E0B',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  bestsellerText: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.white,
  },
  menuItemName: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  menuItemDescription: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
    marginBottom: spacing.sm,
  },
  menuItemFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  menuItemPrice: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  spiceContainer: {
    flexDirection: 'row',
    gap: 1,
  },
  unavailableText: {
    fontSize: 12,
    color: colors.red,
    marginTop: spacing.xs,
  },
  menuItemImageContainer: {
    width: 100,
    height: 100,
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
    position: 'relative',
  },
  menuItemImage: {
    width: '100%',
    height: '100%',
  },
  addButton: {
    position: 'absolute',
    bottom: spacing.xs,
    right: spacing.xs,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    ...shadows.sm,
  },
  addButtonNoImage: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: borderRadius.md,
    alignSelf: 'flex-start',
  },
  addButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
  },

  // Bottom CTA
  bottomCTA: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.white,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  ctaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.lg,
  },
  ctaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  cartBadge: {
    backgroundColor: colors.white,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.md,
  },
  cartBadgeText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
  ctaButtonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '600',
  },

  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: colors.white,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalCloseButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  modalBody: {
    padding: spacing.lg,
  },
  modalItemInfo: {
    marginBottom: spacing.lg,
  },
  modalItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  modalItemName: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  modalItemDescription: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  modalSection: {
    marginBottom: spacing.lg,
  },
  modalSectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  required: {
    color: colors.red,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.lg,
  },
  optionRowSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight + '10',
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.gray300,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: colors.gray300,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  checkboxSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  optionName: {
    flex: 1,
    fontSize: 15,
    color: colors.textPrimary,
  },
  optionPrice: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },

  // Quantity Selector
  quantitySelector: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.lg,
  },
  quantityButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quantityButtonDisabled: {
    opacity: 0.5,
  },
  quantityText: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
    minWidth: 40,
    textAlign: 'center',
  },
  instructionsInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    fontSize: 14,
    color: colors.textPrimary,
    minHeight: 60,
    textAlignVertical: 'top',
  },

  // Modal Footer
  modalFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.lg,
  },
  modalPriceContainer: {
    alignItems: 'flex-start',
  },
  modalPriceLabel: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  modalPrice: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  addToCartButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.lg,
  },
  addToCartButtonDisabled: {
    opacity: 0.7,
  },
  addToCartButtonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '600',
  },
});