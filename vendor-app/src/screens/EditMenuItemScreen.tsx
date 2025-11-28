/**
 * Edit Menu Item Screen
 * Edit existing menu item with all fields
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../styles/theme';
import { commonStyles } from '../styles/common';
import { menuAPI, restaurantAPI } from '../services/api';

interface Variant {
  id?: string;
  name: string;
  price: string;
}

interface Addon {
  id?: string;
  name: string;
  price: string;
}

type ToastType = 'success' | 'error' | 'warning';

export default function EditMenuItemScreen({ route, navigation }: any) {
  const { itemId } = route.params || {};

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [categories, setCategories] = useState<any[]>([]);

  // Toast state
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState<ToastType>('success');
  const [toastAnim] = useState(new Animated.Value(-100));

  // Form fields
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [basePrice, setBasePrice] = useState('');
  const [type, setType] = useState<'veg' | 'non_veg' | 'egg' | null>(null);
  const [spiceLevel, setSpiceLevel] = useState<number | null>(null);
  const [isAvailable, setIsAvailable] = useState(true);
  const [isBestseller, setIsBestseller] = useState(false);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [addons, setAddons] = useState<Addon[]>([]);

  useEffect(() => {
    if (itemId) {
      loadItemData();
    }
  }, [itemId]);

  const loadItemData = async () => {
    try {
      setLoading(true);

      // Get restaurant for categories and menu items
      const restaurantRes = await restaurantAPI.getMyRestaurants();
      if (!restaurantRes.data || restaurantRes.data.length === 0) {
        showToast('Restaurant not found', 'error');
        return;
      }

      const rest = restaurantRes.data[0];
      
      // Load categories and all menu items in parallel
      const [categoriesRes, itemsRes] = await Promise.all([
        menuAPI.getCategories(rest.id),
        menuAPI.getMenuItems(rest.id),
      ]);
      
      setCategories(categoriesRes.data || []);

      // Find the specific item from the list
      const item = (itemsRes.data || []).find((i: any) => i.id === itemId);

      if (item) {
        setName(item.name || '');
        setDescription(item.description || '');
        setCategoryId(item.category_id || null);
        setBasePrice(item.base_price ? String(item.base_price) : '');
        setType(item.type || null);
        setSpiceLevel(item.spice_level || null);
        setIsAvailable(item.is_available ?? true);
        setIsBestseller(item.is_bestseller ?? false);

        // Load variants
        if (item.variants && item.variants.length > 0) {
          setVariants(
            item.variants.map((v: any) => ({
              id: v.id,
              name: v.name || '',
              price: v.price ? String(v.price) : '',
            }))
          );
        }

        // Load addons
        if (item.addons && item.addons.length > 0) {
          setAddons(
            item.addons.map((a: any) => ({
              id: a.id,
              name: a.name || '',
              price: a.price ? String(a.price) : '',
            }))
          );
        }
      }
    } catch (error: any) {
      console.error('Load item error:', error);
      showToast('Failed to load item details', 'error');
    } finally {
      setLoading(false);
    }
  };

  const showToast = (message: string, type: ToastType = 'success') => {
    setToastMessage(message);
    setToastType(type);
    setToastVisible(true);

    Animated.spring(toastAnim, {
      toValue: 0,
      useNativeDriver: true,
      tension: 100,
      friction: 8,
    }).start();

    setTimeout(() => {
      hideToast();
    }, 2500);
  };

  const hideToast = () => {
    Animated.timing(toastAnim, {
      toValue: -100,
      duration: 300,
      useNativeDriver: true,
    }).start(() => setToastVisible(false));
  };

  // Variant handlers
  const addVariant = () => {
    setVariants([...variants, { name: '', price: '' }]);
  };

  const removeVariant = (index: number) => {
    setVariants(variants.filter((_, i) => i !== index));
  };

  const updateVariant = (index: number, field: 'name' | 'price', value: string) => {
    const updated = [...variants];
    updated[index][field] = value;
    setVariants(updated);
  };

  // Addon handlers
  const addAddon = () => {
    setAddons([...addons, { name: '', price: '' }]);
  };

  const removeAddon = (index: number) => {
    setAddons(addons.filter((_, i) => i !== index));
  };

  const updateAddon = (index: number, field: 'name' | 'price', value: string) => {
    const updated = [...addons];
    updated[index][field] = value;
    setAddons(updated);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      showToast('Please enter item name', 'error');
      return;
    }

    if (!basePrice && variants.length === 0) {
      showToast('Please enter base price or add variants', 'warning');
      return;
    }

    setSaving(true);
    try {
      const payload: any = {
        name: name.trim(),
        description: description.trim() || null,
        base_price: basePrice ? parseFloat(basePrice) : null,
        type: type || null,
        spice_level: spiceLevel || null,
        is_available: isAvailable,
        is_bestseller: isBestseller,
        category_id: categoryId || null,
      };

      // Include variants if any
      if (variants.length > 0) {
        payload.variants = variants
          .filter((v) => v.name.trim() && v.price.trim())
          .map((v) => ({
            id: v.id,
            name: v.name.trim(),
            price: parseFloat(v.price),
          }));
      } else {
        payload.variants = [];
      }

      // Include addons if any
      if (addons.length > 0) {
        payload.addons = addons
          .filter((a) => a.name.trim() && a.price.trim())
          .map((a) => ({
            id: a.id,
            name: a.name.trim(),
            price: parseFloat(a.price),
          }));
      } else {
        payload.addons = [];
      }

      await menuAPI.updateMenuItem(itemId, payload);

      showToast('Menu item updated successfully!', 'success');

      setTimeout(() => {
        navigation.goBack();
      }, 1000);
    } catch (error: any) {
      console.error('Update item error:', error);
      showToast(
        error.response?.data?.detail || 'Failed to update menu item',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Menu Item',
      `Are you sure you want to delete "${name}"? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: confirmDelete,
        },
      ]
    );
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await menuAPI.deleteMenuItem(itemId);

      showToast('Menu item deleted successfully!', 'success');

      setTimeout(() => {
        // Go back two screens (to MenuScreen or CategoryScreen)
        navigation.pop(2);
      }, 1000);
    } catch (error: any) {
      console.error('Delete item error:', error);
      showToast(
        error.response?.data?.detail || 'Failed to delete menu item',
        'error'
      );
    } finally {
      setDeleting(false);
    }
  };

  const getToastStyle = () => {
    switch (toastType) {
      case 'success':
        return { backgroundColor: '#10B981', icon: 'checkmark-circle' };
      case 'error':
        return { backgroundColor: '#EF4444', icon: 'close-circle' };
      case 'warning':
        return { backgroundColor: '#F59E0B', icon: 'warning' };
      default:
        return { backgroundColor: '#10B981', icon: 'checkmark-circle' };
    }
  };

  if (loading) {
    return (
      <View style={[commonStyles.centered, { backgroundColor: colors.white }]}>
        <ActivityIndicator size="large" color={colors.blue} />
        <Text style={{ marginTop: spacing.md, color: colors.blackLight }}>
          Loading item...
        </Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={commonStyles.container} edges={['top']}>
      {/* Toast */}
      {toastVisible && (
        <Animated.View
          style={[
            styles.toastContainer,
            { backgroundColor: getToastStyle().backgroundColor },
            { transform: [{ translateY: toastAnim }] },
          ]}
        >
          <Ionicons name={getToastStyle().icon as any} size={24} color={colors.white} />
          <Text style={styles.toastText}>{toastMessage}</Text>
          <TouchableOpacity onPress={hideToast} style={styles.toastClose}>
            <Ionicons name="close" size={20} color={colors.white} />
          </TouchableOpacity>
        </Animated.View>
      )}

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color={colors.black} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Edit Menu Item</Text>
        <TouchableOpacity
          style={styles.deleteHeaderButton}
          onPress={handleDelete}
          disabled={deleting}
        >
          {deleting ? (
            <ActivityIndicator size="small" color="#EF4444" />
          ) : (
            <Ionicons name="trash-outline" size={24} color="#EF4444" />
          )}
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {/* BASIC INFO */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Basic Information</Text>

          <Text style={styles.label}>Item Name *</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g., Chicken Biryani"
            value={name}
            onChangeText={setName}
            placeholderTextColor={colors.blackLight}
          />

          <Text style={styles.label}>Description</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Describe the dish..."
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={3}
            placeholderTextColor={colors.blackLight}
          />

          <Text style={styles.label}>Category</Text>
          <View style={styles.categoryContainer}>
            {categories.map((cat) => (
              <TouchableOpacity
                key={cat.id}
                style={[
                  styles.categoryChip,
                  categoryId === cat.id && styles.categoryChipActive,
                ]}
                onPress={() => setCategoryId(categoryId === cat.id ? null : cat.id)}
              >
                <Text
                  style={[
                    styles.categoryChipText,
                    categoryId === cat.id && styles.categoryChipTextActive,
                  ]}
                >
                  {cat.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* PRICING */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Pricing</Text>

          <Text style={styles.label}>Base Price (₹)</Text>
          <TextInput
            style={styles.input}
            placeholder="200"
            value={basePrice}
            onChangeText={setBasePrice}
            keyboardType="decimal-pad"
            placeholderTextColor={colors.blackLight}
          />
          <Text style={styles.hint}>Leave empty if using variants only</Text>

          {/* VARIANTS */}
          <View style={styles.variantsContainer}>
            <View style={styles.variantsHeader}>
              <Text style={styles.label}>Variants</Text>
              <TouchableOpacity style={styles.addButton} onPress={addVariant}>
                <Ionicons name="add-circle" size={24} color={colors.blue} />
                <Text style={styles.addButtonText}>Add Variant</Text>
              </TouchableOpacity>
            </View>

            {variants.map((variant, index) => (
              <View key={index} style={styles.variantRow}>
                <TextInput
                  style={[styles.input, styles.variantInput]}
                  placeholder="Variant name"
                  value={variant.name}
                  onChangeText={(value) => updateVariant(index, 'name', value)}
                  placeholderTextColor={colors.blackLight}
                />
                <TextInput
                  style={[styles.input, styles.variantInput]}
                  placeholder="Price"
                  value={variant.price}
                  onChangeText={(value) => updateVariant(index, 'price', value)}
                  keyboardType="decimal-pad"
                  placeholderTextColor={colors.blackLight}
                />
                <TouchableOpacity
                  style={styles.removeButton}
                  onPress={() => removeVariant(index)}
                >
                  <Ionicons name="close-circle" size={24} color="#EF4444" />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        </View>

        {/* TYPE & SPICE */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Type & Spice</Text>

          <Text style={styles.label}>Food Type</Text>
          <View style={styles.typeContainer}>
            {(['veg', 'non_veg', 'egg'] as const).map((t) => (
              <TouchableOpacity
                key={t}
                style={[
                  styles.typeButton,
                  type === t && styles.typeButtonActive,
                ]}
                onPress={() => setType(type === t ? null : t)}
              >
                <Text
                  style={[
                    styles.typeButtonText,
                    type === t && styles.typeButtonTextActive,
                  ]}
                >
                  {t === 'veg' ? '🟢 Veg' : t === 'non_veg' ? '🔴 Non-Veg' : '🥚 Egg'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>Spice Level (1–5)</Text>
          <View style={styles.spiceContainer}>
            {[1, 2, 3, 4, 5].map((level) => (
              <TouchableOpacity
                key={level}
                style={[
                  styles.spiceButton,
                  spiceLevel === level && styles.spiceButtonActive,
                ]}
                onPress={() => setSpiceLevel(spiceLevel === level ? null : level)}
              >
                <Text
                  style={[
                    styles.spiceButtonText,
                    spiceLevel === level && styles.spiceButtonTextActive,
                  ]}
                >
                  {level}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* ADD-ONS */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Add-ons</Text>

          <TouchableOpacity style={styles.addButton} onPress={addAddon}>
            <Ionicons name="add-circle" size={24} color={colors.blue} />
            <Text style={styles.addButtonText}>Add Add-on</Text>
          </TouchableOpacity>

          {addons.map((addon, index) => (
            <View key={index} style={styles.variantRow}>
              <TextInput
                style={[styles.input, styles.variantInput]}
                placeholder="Add-on name"
                value={addon.name}
                onChangeText={(value) => updateAddon(index, 'name', value)}
                placeholderTextColor={colors.blackLight}
              />
              <TextInput
                style={[styles.input, styles.variantInput]}
                placeholder="Price"
                value={addon.price}
                onChangeText={(value) => updateAddon(index, 'price', value)}
                keyboardType="decimal-pad"
                placeholderTextColor={colors.blackLight}
              />
              <TouchableOpacity
                style={styles.removeButton}
                onPress={() => removeAddon(index)}
              >
                <Ionicons name="close-circle" size={24} color="#EF4444" />
              </TouchableOpacity>
            </View>
          ))}
        </View>

        {/* OPTIONS */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Options</Text>

          <TouchableOpacity
            style={styles.optionRow}
            onPress={() => setIsAvailable(!isAvailable)}
          >
            <Text style={styles.optionLabel}>Available for Order</Text>
            <View style={[styles.toggle, isAvailable && styles.toggleActive]}>
              <View
                style={[
                  styles.toggleDot,
                  isAvailable ? styles.toggleDotActive : styles.toggleDotInactive,
                ]}
              />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.optionRow}
            onPress={() => setIsBestseller(!isBestseller)}
          >
            <Text style={styles.optionLabel}>Mark as Bestseller</Text>
            <View style={[styles.toggle, isBestseller && styles.toggleActive]}>
              <View
                style={[
                  styles.toggleDot,
                  isBestseller ? styles.toggleDotActive : styles.toggleDotInactive,
                ]}
              />
            </View>
          </TouchableOpacity>
        </View>

        {/* ACTION BUTTONS */}
        <View style={styles.actionButtonsContainer}>
          {/* Save Button */}
          <TouchableOpacity
            style={[
              commonStyles.button,
              styles.saveButton,
              saving && commonStyles.buttonDisabled,
            ]}
            onPress={handleSave}
            disabled={saving || deleting}
          >
            {saving ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <>
                <Ionicons
                  name="checkmark-circle"
                  size={24}
                  color={colors.white}
                  style={{ marginRight: spacing.xs }}
                />
                <Text style={commonStyles.buttonText}>Save Changes</Text>
              </>
            )}
          </TouchableOpacity>

          {/* Delete Button */}
          <TouchableOpacity
            style={[styles.deleteButton, deleting && styles.deleteButtonDisabled]}
            onPress={handleDelete}
            disabled={saving || deleting}
          >
            {deleting ? (
              <ActivityIndicator color="#EF4444" />
            ) : (
              <>
                <Ionicons
                  name="trash-outline"
                  size={24}
                  color="#EF4444"
                  style={{ marginRight: spacing.xs }}
                />
                <Text style={styles.deleteButtonText}>Delete Item</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.blackLighter,
    backgroundColor: colors.white,
  },
  backButton: {
    padding: spacing.sm,
    marginRight: spacing.sm,
  },
  headerTitle: {
    flex: 1,
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.black,
  },
  deleteHeaderButton: {
    padding: spacing.sm,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  toastContainer: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    zIndex: 9999,
    elevation: 10,
  },
  toastText: {
    flex: 1,
    marginLeft: spacing.sm,
    color: colors.white,
    fontSize: 16,
    fontWeight: '600',
  },
  toastClose: {
    padding: spacing.xs,
  },
  section: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.blackLighter,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.black,
    marginBottom: spacing.md,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.black,
    marginBottom: spacing.xs,
    marginTop: spacing.sm,
  },
  input: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.blackLighter,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 16,
    color: colors.black,
    minHeight: 48,
  },
  textArea: {
    minHeight: 100,
    textAlignVertical: 'top',
    paddingTop: spacing.sm,
  },
  hint: {
    fontSize: 14,
    color: colors.blackLight,
    marginTop: spacing.xs,
  },
  categoryContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  categoryChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.round,
    borderWidth: 2,
    borderColor: colors.blackLighter,
    backgroundColor: colors.white,
  },
  categoryChipActive: {
    borderColor: colors.blue,
    backgroundColor: colors.blueLight || '#EBF5FF',
  },
  categoryChipText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.black,
  },
  categoryChipTextActive: {
    color: colors.blue,
  },
  variantsContainer: {
    marginTop: spacing.md,
  },
  variantsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    padding: spacing.sm,
  },
  addButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.blue,
  },
  variantRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.sm,
    alignItems: 'center',
  },
  variantInput: {
    flex: 1,
  },
  removeButton: {
    padding: spacing.xs,
  },
  typeContainer: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  typeButton: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 2,
    borderColor: colors.blackLighter,
    alignItems: 'center',
    backgroundColor: colors.white,
  },
  typeButtonActive: {
    borderColor: colors.blue,
    backgroundColor: colors.blueLight || '#EBF5FF',
  },
  typeButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.black,
  },
  typeButtonTextActive: {
    color: colors.blue,
  },
  spiceContainer: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  spiceButton: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 2,
    borderColor: colors.blackLighter,
    alignItems: 'center',
    backgroundColor: colors.white,
  },
  spiceButtonActive: {
    borderColor: colors.blue,
    backgroundColor: colors.blue,
  },
  spiceButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.black,
  },
  spiceButtonTextActive: {
    color: colors.white,
  },
  optionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  optionLabel: {
    fontSize: 16,
    color: colors.black,
  },
  toggle: {
    width: 50,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.blackLighter,
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  toggleActive: {
    backgroundColor: colors.blue,
  },
  toggleDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.white,
  },
  toggleDotActive: {
    alignSelf: 'flex-end',
  },
  toggleDotInactive: {
    alignSelf: 'flex-start',
  },
  actionButtonsContainer: {
    marginTop: spacing.lg,
    gap: spacing.md,
  },
  saveButton: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteButton: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEE2E2',
    borderRadius: borderRadius.md,
    borderWidth: 2,
    borderColor: '#FECACA',
  },
  deleteButtonDisabled: {
    opacity: 0.6,
  },
  deleteButtonText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#EF4444',
  },
});