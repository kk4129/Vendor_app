/**
 * Add Menu Item Screen
 * With Toast Notifications + Redirect to MenuScreen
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
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius } from '../styles/theme';
import { commonStyles } from '../styles/common';
import { menuAPI, restaurantAPI } from '../services/api';

interface Variant {
  name: string;
  price: string;
}

interface Addon {
  name: string;
  price: string;
}

type ToastType = 'success' | 'error' | 'warning';

export default function AddMenuItemScreen({ navigation }: any) {
  const [loading, setLoading] = useState(false);
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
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
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const restaurantRes = await restaurantAPI.getMyRestaurants();
      if (restaurantRes.data && restaurantRes.data.length > 0) {
        const rest = restaurantRes.data[0];
        setRestaurantId(rest.id);
        
        const categoriesRes = await menuAPI.getCategories(rest.id);
        setCategories(categoriesRes.data || []);
      }
    } catch (error) {
      console.error('Load data error:', error);
    }
  };

  const showToast = (message: string, type: ToastType = 'success') => {
    setToastMessage(message);
    setToastType(type);
    setToastVisible(true);

    // Animate in
    Animated.spring(toastAnim, {
      toValue: 0,
      useNativeDriver: true,
      tension: 100,
      friction: 8,
    }).start();

    // Auto hide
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

  const handleSubmit = async () => {
    if (!name.trim()) {
      showToast('Please enter item name', 'error');
      return;
    }

    if (!restaurantId) {
      showToast('Restaurant not found', 'error');
      return;
    }

    if (!basePrice && variants.length === 0) {
      showToast('Please enter base price or add variants', 'warning');
      return;
    }

    setLoading(true);
    try {
      const payload: any = {
        restaurant_id: restaurantId,
        name: name.trim(),
        description: description.trim() || null,
        base_price: basePrice ? parseFloat(basePrice) : null,
        type: type || null,
        spice_level: spiceLevel || null,
        is_available: isAvailable,
        is_bestseller: isBestseller,
      };

      if (categoryId) payload.category_id = categoryId;

      if (variants.length > 0) {
        payload.variants = variants
          .filter((v) => v.name.trim() && v.price.trim())
          .map((v) => ({ name: v.name.trim(), price: parseFloat(v.price) }));
      }

      if (addons.length > 0) {
        payload.addons = addons
          .filter((a) => a.name.trim() && a.price.trim())
          .map((a) => ({ name: a.name.trim(), price: parseFloat(a.price) }));
      }

      await menuAPI.createMenuItem(payload);

      showToast('Menu item added successfully!', 'success');

      // ⭐ Redirect to MenuScreen
      setTimeout(() => {
        navigation.goBack();
      }, 1500);

    } catch (error: any) {
      console.error('Create item error:', error);
      showToast(error.response?.data?.detail || 'Failed to add menu item', 'error');
    } finally {
      setLoading(false);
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

          <Text style={styles.hint}>Leave empty if using variants</Text>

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
              {isAvailable && <View style={styles.toggleDot} />}
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.optionRow}
            onPress={() => setIsBestseller(!isBestseller)}
          >
            <Text style={styles.optionLabel}>Mark as Bestseller</Text>
            <View style={[styles.toggle, isBestseller && styles.toggleActive]}>
              {isBestseller && <View style={styles.toggleDot} />}
            </View>
          </TouchableOpacity>
        </View>

        {/* SUBMIT */}
        <TouchableOpacity
          style={[commonStyles.button, styles.submitButton, loading && commonStyles.buttonDisabled]}
          onPress={handleSubmit}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={commonStyles.buttonText}>Add Menu Item</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

/* ----------- STYLES ----------- */

const styles = StyleSheet.create({
  scrollView: { flex: 1 },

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

  toastClose: { padding: spacing.xs },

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
    backgroundColor: colors.blueLight,
  },

  categoryChipText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.black,
  },

  categoryChipTextActive: {
    color: colors.blue,
  },

  variantsContainer: { marginTop: spacing.md },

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

  variantInput: { flex: 1 },

  removeButton: { padding: spacing.xs },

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
    backgroundColor: colors.blueLight,
  },

  typeButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.black,
  },

  typeButtonTextActive: { color: colors.blue },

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

  spiceButtonTextActive: { color: colors.white },

  optionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },

  optionLabel: { fontSize: 16, color: colors.black },

  toggle: {
    width: 50,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.blackLighter,
    justifyContent: 'center',
    paddingHorizontal: 2,
  },

  toggleActive: { backgroundColor: colors.blue },

  toggleDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.white,
    alignSelf: 'flex-end',
  },

  submitButton: {
    marginTop: spacing.lg,
    minHeight: 56,
  },
});
