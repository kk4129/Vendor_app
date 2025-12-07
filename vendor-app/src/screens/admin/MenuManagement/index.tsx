/**
 * Menu Management Screen
 * 
 * Admin Portal screen for managing menu categories and items.
 * Allows restaurant owners to:
 * - View all menu items organized by category
 * - Add, edit, delete items
 * - Toggle item availability (one tap)
 * - Manage categories
 * - Search and filter items
 * 
 * Location: Admin Portal > Menu Management
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  ActivityIndicator,
  useWindowDimensions,
  Alert,Platform
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// API & Types
import { menuAPI, restaurantAPI } from '../../../services/api';
import {
  MenuCategory,
  MenuItem,
  CategoryWithCount,
  GetMenuItemsParams,
} from '../../../types/menu';
import ItemFormModal from './ItemFormModal';
import CategoryModal from './CategoryModal';

// =============================================================================
// Constants
// =============================================================================

const COLORS = {
  white: '#FFFFFF',
  black: '#000000',
  blue: '#1DA1F2',
  blueLignt: 'rgba(29, 161, 242, 0.1)',
  gray: '#F9FAFB',
  grayDark: '#6B7280',
  grayLight: '#E5E7EB',
  green: '#10B981',
  red: '#EF4444',
  orange: '#F59E0B',
};

// =============================================================================
// Main Component
// =============================================================================

interface MenuManagementProps {
  // Optional: pass restaurant ID from parent, or we fetch it
  restaurantId?: string;
}

export default function MenuManagement({ restaurantId: propRestaurantId }: MenuManagementProps) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const isTablet = width >= 640 && width < 1024;
  const isMobile = width < 640;

  // =========================================================================
  // State
  // =========================================================================
  
  // Restaurant
  const [restaurantId, setRestaurantId] = useState<string | null>(propRestaurantId || null);
  
  // Data
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  
  // Loading states
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Filters
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  
  // UI state
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);

  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<MenuCategory | null>(null);

  // Add with other state declarations
const [selectedType, setSelectedType] = useState<string | null>(null); // null = All

  // =========================================================================
  // Computed Values
  // =========================================================================
  
  // Categories with item counts
  const categoriesWithCounts: CategoryWithCount[] = categories.map(cat => ({
    ...cat,
    item_count: items.filter(item => item.category_id === cat.id).length,
  }));
  
  // Total item count (for "All Items")
  
const totalItemCount = items.length;
  
 // Filtered items based on category, type, and search
const filteredItems = items.filter(item => {
  // Category filter
  if (selectedCategoryId && item.category_id !== selectedCategoryId) {
    return false;
  }

  // Type filter (Veg/Non-Veg/Egg)
  if (selectedType && item.type !== selectedType) {
    return false;
  }

  // Search filter
  if (searchQuery) {
    const query = searchQuery.toLowerCase();
    const nameMatch = item.name.toLowerCase().includes(query);
    const descMatch = item.description?.toLowerCase().includes(query) || false;
    if (!nameMatch && !descMatch) {
      return false;
    }
  }

  return true;
});




  
  
  // Get category name for display
  const selectedCategoryName = selectedCategoryId
    ? categories.find(c => c.id === selectedCategoryId)?.name || 'Unknown'
    : 'All Items';

  // =========================================================================
  // Data Fetching
  // =========================================================================
  
  // Load restaurant ID if not provided
  useEffect(() => {
    if (!restaurantId) {
      loadRestaurant();
    } else {
      loadData(restaurantId);
    }
  }, []);
  
  const loadRestaurant = async () => {
    try {
      const response = await restaurantAPI.getMyRestaurants();
      if (response.data && response.data.length > 0) {
        const id = response.data[0].id;
        setRestaurantId(id);
        loadData(id);
      } else {
        setError('No restaurant found');
        setIsLoading(false);
      }
    } catch (err) {
      console.error('Failed to load restaurant:', err);
      setError('Failed to load restaurant');
      setIsLoading(false);
    }
  };
  
  // Helper function (add at top of component or in a utils file)
const showAlert = (title: string, message: string) => {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n\n${message}`);
  } else {
    Alert.alert(title, message);
  }
};

  const loadData = async (resId: string) => {
    try {
      setError(null);
      
      // Fetch categories and items in parallel
      const [categoriesRes, itemsRes] = await Promise.all([
        menuAPI.getCategories(resId),
        menuAPI.getMenuItems(resId),
      ]);
      
      setCategories(categoriesRes.data || []);
      setItems(itemsRes.data || []);
    } catch (err) {
      console.error('Failed to load menu data:', err);
      setError('Failed to load menu. Pull to refresh.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };
  
  const onRefresh = useCallback(() => {
    if (restaurantId) {
      setIsRefreshing(true);
      loadData(restaurantId);
    }
  }, [restaurantId]);

  const handleDeleteCategory = async (categoryId: string) => {
  try {
    const response = await menuAPI.deleteCategory(categoryId);
    
    // Remove from local state
    setCategories(prev => prev.filter(cat => cat.id !== categoryId));
    
    // If deleted category was selected, reset to "All Items"
    if (selectedCategoryId === categoryId) {
      setSelectedCategoryId(null);
    }
    
    // Refresh items (their category_id is now null)
    if (restaurantId) {
      const itemsRes = await menuAPI.getMenuItems(restaurantId);
      setItems(itemsRes.data || []);
    }
    
    const message = response.data.items_affected > 0
      ? `Category deleted. ${response.data.items_affected} items are now uncategorized.`
      : 'Category deleted.';
    
    if (Platform.OS === 'web') {
      window.alert(message);
    } else {
      Alert.alert('Success', message);
    }
    
  } catch (err) {
    console.error('Failed to delete category:', err);
    if (Platform.OS === 'web') {
      window.alert('Failed to delete category');
    } else {
      Alert.alert('Error', 'Failed to delete category');
    }
  }
};

  // =========================================================================
  // Actions
  // =========================================================================
  const handleAddItem = () => {
    setEditingItem(null);
    setIsFormModalOpen(true);
  };

  const handleEditItem = (item: MenuItem) => {
    setEditingItem(item);
    setIsFormModalOpen(true);
  };

  const handleSaveItem = (savedItem: MenuItem) => {
    if (editingItem) {
      setItems(prev => prev.map(item => 
        item.id === savedItem.id ? savedItem : item
      ));
    } else {
      setItems(prev => [...prev, savedItem]);
    }
    setIsFormModalOpen(false);
    setEditingItem(null);
  };

  const handleAddCategory = () => {
  setEditingCategory(null);
  setIsCategoryModalOpen(true);
};

const handleSaveCategory = (savedCategory: MenuCategory) => {
  if (editingCategory) {
    // Update in list
    setCategories(prev => prev.map(cat =>
      cat.id === savedCategory.id ? savedCategory : cat
    ));
  } else {
    // Add to list
    setCategories(prev => [...prev, savedCategory]);
  }
  setIsCategoryModalOpen(false);
  setEditingCategory(null);
};

  const handleToggleAvailability = async (itemId: string) => {
    try {
      const response = await menuAPI.toggleAvailability(itemId);
      
      // Update local state
      setItems(prevItems =>
        prevItems.map(item =>
          item.id === itemId
            ? { ...item, is_available: response.data.is_available }
            : item
        )
      );
    } catch (err) {
      console.error('Failed to toggle availability:', err);
      Alert.alert('Error', 'Failed to update item availability');
    }
  };
  
  const handleDeleteItem = async (itemId: string, itemName: string) => {
  console.log('Delete clicked:', itemId, itemName);
  
  
  // Check if running on web
  if (Platform.OS === 'web') {
    // Use browser's native confirm dialog
    const confirmed = window.confirm(
      `Are you sure you want to delete "${itemName}"? This cannot be undone.`
    );
    
    if (confirmed) {
      try {
        await menuAPI.deleteMenuItem(itemId);
        setItems(prevItems => prevItems.filter(item => item.id !== itemId));
      } catch (err) {
        console.error('Failed to delete item:', err);
        window.alert('Failed to delete item');
      }
    }
  } else {
    // Use React Native Alert for mobile
    Alert.alert(
      'Delete Item',
      `Are you sure you want to delete "${itemName}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await menuAPI.deleteMenuItem(itemId);
              setItems(prevItems => prevItems.filter(item => item.id !== itemId));
            } catch (err) {
              console.error('Failed to delete item:', err);
              Alert.alert('Error', 'Failed to delete item');
            }
          },
        },
      ]
    );
  }
};
 
  
  

  const handleDuplicateItem = async (itemId: string) => {
    try {
      const response = await menuAPI.duplicateMenuItem(itemId);
      
      // Add new item to list
      setItems(prevItems => [...prevItems, response.data.item]);
      
      showAlert('Success', 'Item duplicated');
    } catch (err) {
      console.error('Failed to duplicate item:', err);
      Alert.alert('Error', 'Failed to duplicate item');
    }
  };

  // =========================================================================
  // Render Helpers
  // =========================================================================
  
  // Loading state
  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={COLORS.blue} />
        <Text style={styles.loadingText}>Loading menu...</Text>
      </View>
    );
  }
  
  // Error state
  if (error && !items.length) {
    return (
      <View style={styles.centerContainer}>
        <Ionicons name="alert-circle-outline" size={48} color={COLORS.red} />
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={onRefresh}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // =========================================================================
  // Main Render
 

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Menu Management</Text>
        <TouchableOpacity 
          style={styles.addButton}
          onPress={handleAddItem}
        >
          <Ionicons name="add" size={20} color={COLORS.white} />
          <Text style={styles.addButtonText}>Add Item</Text>
        </TouchableOpacity>
      </View>
      
    {/* Search Bar */}
<View style={styles.searchContainer}>
  <View style={styles.searchInputWrapper}>
    <Ionicons name="search" size={20} color={COLORS.grayDark} />
    <TextInput
      style={styles.searchInput}
      placeholder="Search items..."
      placeholderTextColor={COLORS.grayDark}
      value={searchQuery}
      onChangeText={setSearchQuery}
    />
    {searchQuery.length > 0 && (
      <TouchableOpacity onPress={() => setSearchQuery('')}>
        <Ionicons name="close-circle" size={20} color={COLORS.grayDark} />
      </TouchableOpacity>
    )}
  </View>
  
  {/* Category Filter (Mobile) */}
  {isMobile && (
    <TouchableOpacity
      style={styles.categoryFilterButton}
      onPress={() => setShowCategoryDropdown(!showCategoryDropdown)}
    >
      <Text style={styles.categoryFilterText} numberOfLines={1}>
        {selectedCategoryName}
      </Text>
      <Ionicons 
        name={showCategoryDropdown ? 'chevron-up' : 'chevron-down'} 
        size={16} 
        color={COLORS.grayDark} 
      />
    </TouchableOpacity>
  )}
</View>

{/* Type Filter Chips */}
<View style={styles.typeFilterContainer}>
  <TouchableOpacity
    style={[
      styles.typeChip,
      selectedType === null && styles.typeChipActive,
    ]}
    onPress={() => setSelectedType(null)}
  >
    <Text style={[
      styles.typeChipText,
      selectedType === null && styles.typeChipTextActive,
    ]}>
      All
    </Text>
  </TouchableOpacity>

  <TouchableOpacity
    style={[
      styles.typeChip,
      styles.typeChipVeg,
      selectedType === 'veg' && styles.typeChipVegActive,
    ]}
    onPress={() => setSelectedType(selectedType === 'veg' ? null : 'veg')}
  >
    <View style={styles.vegDot} />
    <Text style={[
      styles.typeChipText,
      selectedType === 'veg' && styles.typeChipTextActive,
    ]}>
      Veg
    </Text>
  </TouchableOpacity>

  <TouchableOpacity
    style={[
      styles.typeChip,
      styles.typeChipNonVeg,
      selectedType === 'non_veg' && styles.typeChipNonVegActive,
    ]}
    onPress={() => setSelectedType(selectedType === 'non_veg' ? null : 'non_veg')}
  >
    <View style={styles.nonVegDot} />
    <Text style={[
      styles.typeChipText,
      selectedType === 'non_veg' && styles.typeChipTextActive,
    ]}>
      Non-Veg
    </Text>
  </TouchableOpacity>

  <TouchableOpacity
    style={[
      styles.typeChip,
      styles.typeChipEgg,
      selectedType === 'egg' && styles.typeChipEggActive,
    ]}
    onPress={() => setSelectedType(selectedType === 'egg' ? null : 'egg')}
  >
    <View style={styles.eggDot} />
    <Text style={[
      styles.typeChipText,
      selectedType === 'egg' && styles.typeChipTextActive,
    ]}>
      Egg
    </Text>
  </TouchableOpacity>
</View>

{/* Category Dropdown (Mobile) */}
{isMobile && showCategoryDropdown && (
  <View style={styles.categoryDropdown}>
    {/* All Items */}
    <TouchableOpacity
      style={[
        styles.categoryDropdownItem,
        selectedCategoryId === null && styles.categoryDropdownItemActive,
      ]}
      onPress={() => {
        setSelectedCategoryId(null);
        setShowCategoryDropdown(false);
      }}
    >
      <Text style={styles.categoryDropdownText}>All Items ({totalItemCount})</Text>
    </TouchableOpacity>

    {/* Categories */}
    {categoriesWithCounts.map(category => (
      <View
        key={category.id}
        style={[
          styles.categoryDropdownItem,
          selectedCategoryId === category.id && styles.categoryDropdownItemActive,
        ]}
      >
        <TouchableOpacity
          style={styles.categoryDropdownMain}
          onPress={() => {
            setSelectedCategoryId(category.id);
            setShowCategoryDropdown(false);
          }}
        >
          <Text style={styles.categoryDropdownText}>
            {category.name} ({category.item_count})
          </Text>
        </TouchableOpacity>
        
        {/* Edit Icon */}
        <TouchableOpacity
          style={styles.categoryDropdownEdit}
          onPress={() => {
            setShowCategoryDropdown(false);
            setEditingCategory(category);
            setIsCategoryModalOpen(true);
          }}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="pencil-outline" size={16} color={COLORS.grayDark} />
        </TouchableOpacity>
      </View>
    ))}

    {/* Add Category */}
    <View style={styles.dropdownDivider} />
    <TouchableOpacity
      style={styles.addCategoryDropdownButton}
      onPress={() => {
        setShowCategoryDropdown(false);
        handleAddCategory();
      }}
    >
      <Ionicons name="add" size={18} color={COLORS.blue} />
      <Text style={styles.addCategoryDropdownText}>Add Category</Text>
    </TouchableOpacity>
  </View>
)}


  
      
      {/* Main Content */}
      <View style={styles.mainContent}>
        {/* Category Sidebar (Desktop/Tablet) */}
{!isMobile && (
  <View style={styles.categorySidebar}>
    {/* Scrollable Categories */}
    <ScrollView 
      style={styles.categorySidebarScroll}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.sidebarTitle}>CATEGORIES</Text>
      
      {/* All Items */}
      <TouchableOpacity
        style={[
          styles.categoryItem,
          selectedCategoryId === null && styles.categoryItemActive,
        ]}
        onPress={() => setSelectedCategoryId(null)}
      >
        <Text style={[
          styles.categoryItemText,
          selectedCategoryId === null && styles.categoryItemTextActive,
        ]}>
          All Items
        </Text>
        <Text style={styles.categoryItemCount}>{totalItemCount}</Text>
      </TouchableOpacity>
      
      <View style={styles.sidebarDivider} />
      
   {/* Category List */}
{categoriesWithCounts.map(category => (
  <TouchableOpacity
    key={category.id}
    style={[
      styles.categoryItem,
      selectedCategoryId === category.id && styles.categoryItemActive,
    ]}
    onPress={() => setSelectedCategoryId(category.id)}
    onLongPress={() => {
      setEditingCategory(category);
      setIsCategoryModalOpen(true);
    }}
  >
    <Text style={[
      styles.categoryItemText,
      selectedCategoryId === category.id && styles.categoryItemTextActive,
    ]}>
      {category.name}
    </Text>
    <View style={styles.categoryItemRight}>
      <Text style={styles.categoryItemCount}>{category.item_count}</Text>
      <TouchableOpacity
        onPress={() => {
          setEditingCategory(category);
          setIsCategoryModalOpen(true);
        }}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        <Ionicons name="pencil-outline" size={14} color={COLORS.grayDark} />
      </TouchableOpacity>
    </View>
  </TouchableOpacity>
))}
    </ScrollView>
    
    {/* Add Category - Fixed at Bottom */}
    <View style={styles.addCategoryFooter}>
      <TouchableOpacity
        style={styles.addCategoryButton}
        onPress={handleAddCategory}
      >
        <Ionicons name="add" size={18} color={COLORS.blue} />
        <Text style={styles.addCategoryText}>Add Category</Text>
      </TouchableOpacity>
    </View>
  </View>
)}
        
        {/* Items Grid */}
        <ScrollView
          style={styles.itemsContainer}
          contentContainerStyle={styles.itemsContent}
          refreshControl={
            <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} />
          }
        >
          {/* Category Header */}
          <View style={styles.itemsHeader}>
            <Text style={styles.itemsHeaderTitle}>
              {selectedCategoryName} ({filteredItems.length})
            </Text>
          </View>
          
          {/* Empty State */}
          {filteredItems.length === 0 && (
            <View style={styles.emptyState}>
              <Ionicons name="restaurant-outline" size={48} color={COLORS.grayDark} />
              <Text style={styles.emptyStateTitle}>
                {searchQuery ? 'No items found' : 'No items in this category'}
              </Text>
              <Text style={styles.emptyStateSubtitle}>
                {searchQuery
                  ? 'Try a different search term'
                  : 'Add your first item to get started'}
              </Text>
            </View>
          )}
          
          {/* Items Grid */}
<View style={[
  styles.itemsGrid,
  isDesktop && styles.itemsGridDesktop,
  isTablet && styles.itemsGridTablet,
]}>
  {filteredItems.map(item => (
    <View 
      key={item.id} 
      style={[
        styles.itemCard,
        isDesktop && styles.itemCardDesktop,
        isTablet && styles.itemCardTablet,
        !item.is_available && styles.itemCardUnavailable,
      ]}
    >
      {/* Availability Toggle - Switch Style */}
<TouchableOpacity
  style={styles.switchContainer}
  onPress={() => handleToggleAvailability(item.id)}
  activeOpacity={0.8}
>
  <View style={[
    styles.switchTrack,
    item.is_available ? styles.switchTrackOn : styles.switchTrackOff,
  ]}>
    <View style={[
      styles.switchThumb,
      item.is_available ? styles.switchThumbOn : styles.switchThumbOff,
    ]} />
  </View>
</TouchableOpacity>
      
      {/* Item Content */}
      <View style={styles.itemContent}>
        {/* Name & Price Row */}
        <View style={styles.itemHeader}>
          <Text 
  style={[
    styles.itemName,
    !item.is_available && styles.itemNameUnavailable,
  ]} 
  numberOfLines={4}
>
            {item.name}
          </Text>
          <Text style={styles.itemPrice}>
            ₹{item.base_price || (item.variants && item.variants[0]?.price) || 0}
          </Text>
        </View>
        
        {/* Badges Row */}
        <View style={styles.itemBadges}>
          {/* Out of Stock Badge - Show First if unavailable */}
          {!item.is_available && (
            <View style={styles.badgeOutOfStock}>
              <Text style={styles.badgeTextOutOfStock}>OUT OF STOCK</Text>
            </View>
          )}
          
          {/* Type Badge */}
          {item.type && (
            <View style={[
              styles.badge,
              item.type === 'veg' ? styles.badgeVeg : 
              item.type === 'non_veg' ? styles.badgeNonVeg : 
              styles.badgeEgg,
            ]}>
              <Text style={styles.badgeText}>
                {item.type === 'veg' ? 'Veg' : 
                 item.type === 'non_veg' ? 'Non-Veg' : 'Egg'}
              </Text>
            </View>
          )}
          
          {/* Variants Badge */}
          {item.variants && item.variants.length > 0 && (
            <View style={styles.badgeGray}>
              <Text style={styles.badgeTextGray}>
                {item.variants.length} variants
              </Text>
            </View>
          )}
          
          {/* Bestseller Badge */}
          {item.is_bestseller && (
            <View style={styles.badgeBestseller}>
              <Text style={styles.badgeTextBestseller}>★ Bestseller</Text>
            </View>
          )}
        </View>
        
        {/* Actions Row */}
<View style={styles.itemActions}>
  <TouchableOpacity
    style={styles.actionButton}
    onPress={() => handleEditItem(item)}
  >
    <Ionicons name="pencil-outline" size={18} color={COLORS.grayDark} />
    {isMobile && <Text style={styles.actionButtonText}>Edit</Text>}
  </TouchableOpacity>
  
  <TouchableOpacity
    style={styles.actionButton}
    onPress={() => handleDuplicateItem(item.id)}
  >
    <Ionicons name="copy-outline" size={18} color={COLORS.grayDark} />
    {isMobile && <Text style={styles.actionButtonText}>Duplicate</Text>}
  </TouchableOpacity>
  
  <TouchableOpacity
    style={styles.actionButton}
    onPress={() => handleDeleteItem(item.id, item.name)}
  >
    <Ionicons name="trash-outline" size={18} color={COLORS.red} />
  </TouchableOpacity>
</View>
      </View>
    </View>
  ))}
</View>
        </ScrollView>
      </View>
        {/* Item Form Modal */}
<ItemFormModal
  visible={isFormModalOpen}
  onClose={() => {
    setIsFormModalOpen(false);
    setEditingItem(null);
  }}
  onSave={handleSaveItem}
  editItem={editingItem}
  categories={categories}
  restaurantId={restaurantId || ''}
/>
        {/* Category Modal */}
        {/* Category Modal */}
<CategoryModal
  visible={isCategoryModalOpen}
  onClose={() => {
    setIsCategoryModalOpen(false);
    setEditingCategory(null);
  }}
  onSave={handleSaveCategory}
  onDelete={handleDeleteCategory}  // ADD THIS
  editCategory={editingCategory}
  restaurantId={restaurantId || ''}
  existingCategories={categories}
/>
    </View>
  );
}

// =============================================================================
// Styles
// =============================================================================

const styles = StyleSheet.create({
  // Container
  container: {
    flex: 1,
    backgroundColor: COLORS.gray,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.gray,
    padding: 20,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: COLORS.grayDark,
  },
  errorText: {
    marginTop: 12,
    fontSize: 16,
    color: COLORS.red,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 16,
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: COLORS.blue,
    borderRadius: 8,
  },
  retryButtonText: {
    color: COLORS.white,
    fontWeight: '600',
  },
  
  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.grayLight,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.black,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.blue,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
  },
  addButtonText: {
    color: COLORS.white,
    fontWeight: '600',
    fontSize: 14,
  },
  
  // Search
  searchContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.white,
    gap: 12,
  },
  searchInputWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.gray,
    borderRadius: 8,
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 16,
    color: COLORS.black,
  },
  categoryFilterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.gray,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    gap: 4,
    maxWidth: 140,
  },
  categoryFilterText: {
    fontSize: 14,
    color: COLORS.black,
    flex: 1,
  },
  
  // Category Dropdown (Mobile)
  categoryDropdown: {
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.grayLight,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  categoryDropdownItemActive: {
    backgroundColor: COLORS.blueLignt,
  },
  categoryDropdownText: {
    fontSize: 14,
    color: COLORS.black,
  },
  
  // Main Content
  mainContent: {
    flex: 1,
    flexDirection: 'row',
  },
  
  // Category Sidebar (Desktop/Tablet)
  categorySidebar: {
  width: 220,
  backgroundColor: COLORS.white,
  borderRightWidth: 1,
  borderRightColor: COLORS.grayLight,
  flexDirection: 'column',  // CHANGED - was paddingVertical: 16
},
categorySidebarScroll: {
  flex: 1,
  paddingTop: 16,
},
addCategoryFooter: {
  borderTopWidth: 1,
  borderTopColor: COLORS.grayLight,
  backgroundColor: COLORS.white,
},
addCategoryButton: {
  flexDirection: 'row',
  alignItems: 'center',
  paddingHorizontal: 16,
  paddingVertical: 12,
  gap: 8,
},
  sidebarTitle: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.grayDark,
    paddingHorizontal: 16,
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  categoryItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  categoryItemActive: {
    backgroundColor: COLORS.blueLignt,
    borderRightWidth: 3,
    borderRightColor: COLORS.blue,
  },
  categoryItemText: {
    fontSize: 14,
    color: COLORS.black,
  },
  categoryItemTextActive: {
    fontWeight: '600',
    color: COLORS.blue,
  },
  categoryItemCount: {
    fontSize: 12,
    color: COLORS.grayDark,
    backgroundColor: COLORS.gray,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  sidebarDivider: {
    height: 1,
    backgroundColor: COLORS.grayLight,
    marginVertical: 12,
    marginHorizontal: 16,
  },
  
  addCategoryText: {
    fontSize: 14,
    color: COLORS.blue,
    fontWeight: '500',
  },
  
  // Items Container
  itemsContainer: {
    flex: 1,
  },
  itemsContent: {
    padding: 16,
  },
  itemsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  itemsHeaderTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.black,
  },
  
  // Empty State
  emptyState: {
    alignItems: 'center',
    paddingVertical: 48,
  },
  emptyStateTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.black,
    marginTop: 16,
  },
  emptyStateSubtitle: {
    fontSize: 14,
    color: COLORS.grayDark,
    marginTop: 8,
  },
  
  // Items Grid
  itemsGrid: {
  flexDirection: 'column',
},
itemsGridDesktop: {
  flexDirection: 'row',
  flexWrap: 'wrap',
  alignItems: 'stretch',  // ADD THIS - makes all items same height
},
itemsGridTablet: {
  flexDirection: 'row',
  flexWrap: 'wrap',
  justifyContent: 'flex-start',
},
  
  // Item Card - Add overflow hidden
itemCard: {
  flexDirection: 'row',
  backgroundColor: COLORS.white,
  borderRadius: 12,
  padding: 12,
  borderWidth: 1,
  borderColor: COLORS.grayLight,
  marginBottom: 12,
  overflow: 'hidden',
  minHeight: 140,   // ADD THIS
},

itemCardDesktop: {
  width: '32%',
  marginRight: '1%',
},
itemCardTablet: {
  width: '48%',
  marginRight: '2%',
},
  
  // Availability Toggle
 // Bigger touch targets


  
  // Item Content - Constrain width
itemContent: {
  flex: 1,
  minWidth: 0, 
  justifyContent: 'space-between', // ADD THIS - prevents overflow
},

  itemHeader: {
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'flex-start',
  marginBottom: 6,
  flexWrap: 'wrap',  // ADD THIS
},

  // Item Name - Shrink if needed
itemName: {
  fontSize: 15,
  fontWeight: '600',
  color: COLORS.black,
  flex: 1,
  marginRight: 8,
  flexShrink: 1,
   lineHeight: 18,  // ADD THIS
},

  itemNameUnavailable: {
    opacity: 0.6,
  },
  itemPrice: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.black,
  },
  
  // Badges
  itemBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  badgeVeg: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
  },
  badgeNonVeg: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
  },
  badgeEgg: {
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '500',
    color: COLORS.grayDark,
  },
  badgeGray: {
    backgroundColor: COLORS.gray,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  badgeTextGray: {
    fontSize: 11,
    color: COLORS.grayDark,
  },
  badgeBestseller: {
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  badgeTextBestseller: {
    fontSize: 11,
    fontWeight: '500',
    color: COLORS.orange,
  },
  badgeOutOfStock: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  badgeTextOutOfStock: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.red,
  },
  
  // Item Actions - Allow wrapping
itemActions: {
  flexDirection: 'row',
  flexWrap: 'wrap',  // ADD THIS - wrap on small cards
  gap: 8,            // Reduced from 12
  borderTopWidth: 1,
  borderTopColor: COLORS.grayLight,
  paddingTop: 10,
  marginTop: 4,
},

actionButton: {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 4,
  paddingVertical: 4,
  paddingHorizontal: 2,
},

  actionButtonText: {
  fontSize: 12,  // Reduced from 13
  color: COLORS.grayDark,
},

  itemCardUnavailable: {
  opacity: 0.7,
  backgroundColor: '#FEF2F2',  // Light red background
},

// Switch Toggle Container
switchContainer: {
  justifyContent: 'center',
  alignItems: 'center',
  marginRight: 12,
  paddingVertical: 4,
},

// Switch Track (background)
switchTrack: {
  width: 44,
  height: 24,
  borderRadius: 12,
  justifyContent: 'center',
  paddingHorizontal: 2,
},
switchTrackOn: {
  backgroundColor: '#10B981',  // Green
},
switchTrackOff: {
  backgroundColor: '#D1D5DB',  // Gray
},

// Switch Thumb (circle)
switchThumb: {
  width: 20,
  height: 20,
  borderRadius: 10,
  backgroundColor: '#FFFFFF',
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 1 },
  shadowOpacity: 0.2,
  shadowRadius: 2,
  elevation: 2,
},
switchThumbOn: {
  alignSelf: 'flex-end',
},
switchThumbOff: {
  alignSelf: 'flex-start',
},
// Add to StyleSheet
dropdownDivider: {
  height: 1,
  backgroundColor: COLORS.grayLight,
  marginVertical: 8,
  marginHorizontal: 12,
},
addCategoryDropdownButton: {
  flexDirection: 'row',
  alignItems: 'center',
  paddingVertical: 12,
  paddingHorizontal: 12,
  gap: 8,
},
addCategoryDropdownText: {
  fontSize: 14,
  color: COLORS.blue,
  fontWeight: '500',
},
categoryItemRight: {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 8,
},

// Type Filter Chips
typeFilterContainer: {
  flexDirection: 'row',
  paddingHorizontal: 16,
  paddingVertical: 8,
  backgroundColor: COLORS.white,
  gap: 8,
  flexWrap: 'wrap',
  borderBottomWidth: 1,
  borderBottomColor: COLORS.grayLight,
},
typeChip: {
  flexDirection: 'row',
  alignItems: 'center',
  paddingHorizontal: 12,
  paddingVertical: 8,
  borderRadius: 20,
  backgroundColor: COLORS.gray,
  borderWidth: 1,
  borderColor: COLORS.grayLight,
  gap: 6,
},
typeChipActive: {
  backgroundColor: COLORS.blue,
  borderColor: COLORS.blue,
},
typeChipVeg: {
  borderColor: '#10B981',
},
typeChipVegActive: {
  backgroundColor: '#10B981',
  borderColor: '#10B981',
},
typeChipNonVeg: {
  borderColor: '#EF4444',
},
typeChipNonVegActive: {
  backgroundColor: '#EF4444',
  borderColor: '#EF4444',
},
typeChipEgg: {
  borderColor: '#F59E0B',
},
typeChipEggActive: {
  backgroundColor: '#F59E0B',
  borderColor: '#F59E0B',
},
typeChipText: {
  fontSize: 13,
  fontWeight: '500',
  color: COLORS.black,
},
typeChipTextActive: {
  color: COLORS.white,
},
vegDot: {
  width: 8,
  height: 8,
  borderRadius: 4,
  backgroundColor: '#10B981',
},
nonVegDot: {
  width: 8,
  height: 8,
  borderRadius: 4,
  backgroundColor: '#EF4444',
},
eggDot: {
  width: 8,
  height: 8,
  borderRadius: 4,
  backgroundColor: '#F59E0B',
},
categoryDropdownItem: {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  paddingVertical: 12,
  paddingHorizontal: 12,
  borderRadius: 8,
},
categoryDropdownMain: {
  flex: 1,
},
categoryDropdownEdit: {
  padding: 8,
},
});