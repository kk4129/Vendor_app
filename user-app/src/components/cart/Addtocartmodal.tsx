/**
 * Add to Cart Modal
 * Shows item details, variants, addons, and quantity selection
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Image,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius, shadows } from '../../styles/theme';
import { useCart } from '../../context/CartContext';
import { MenuItemResponse, MenuItemVariant, MenuItemAddon } from '../../services/api';
import { CartAddon } from '../../services/cartTypes';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

interface AddToCartModalProps {
  visible: boolean;
  onClose: () => void;
  item: MenuItemResponse | null;
  restaurantId: string;
}

// Veg/Non-veg indicator
const FoodTypeIndicator = ({ type }: { type: 'veg' | 'non_veg' | 'egg' }) => {
  const color = type === 'veg' ? colors.green : type === 'egg' ? '#F59E0B' : colors.red;
  const label = type === 'veg' ? 'Veg' : type === 'egg' ? 'Egg' : 'Non-Veg';
  
  return (
    <View style={styles.foodTypeContainer}>
      <View style={[styles.foodTypeIndicator, { borderColor: color }]}>
        <View style={[styles.foodTypeDot, { backgroundColor: color }]} />
      </View>
      <Text style={[styles.foodTypeLabel, { color }]}>{label}</Text>
    </View>
  );
};

// Spice Level Display
const SpiceLevel = ({ level }: { level: number }) => {
  return (
    <View style={styles.spiceContainer}>
      <Text style={styles.spiceLabel}>Spice Level:</Text>
      {[1, 2, 3, 4, 5].map((i) => (
        <Ionicons
          key={i}
          name="flame"
          size={14}
          color={i <= level ? '#EF4444' : colors.gray200}
        />
      ))}
    </View>
  );
};

export default function AddToCartModal({
  visible,
  onClose,
  item,
  restaurantId,
}: AddToCartModalProps) {
  const { addToCart, isLoading, getItemQuantity } = useCart();
  
  const [quantity, setQuantity] = useState(1);
  const [selectedVariant, setSelectedVariant] = useState<MenuItemVariant | null>(null);
  const [selectedAddons, setSelectedAddons] = useState<MenuItemAddon[]>([]);
  const [specialInstructions, setSpecialInstructions] = useState('');

  // Reset state when modal opens with new item
  useEffect(() => {
    if (visible && item) {
      setQuantity(1);
      setSelectedAddons([]);
      setSpecialInstructions('');
      
      // Auto-select first variant if available
      if (item.variants && item.variants.length > 0) {
        setSelectedVariant(item.variants[0]);
      } else {
        setSelectedVariant(null);
      }
    }
  }, [visible, item]);

  if (!item) return null;

  // Calculate prices
  const basePrice = selectedVariant?.price ?? item.base_price;
  const addonsTotal = selectedAddons.reduce((sum, addon) => sum + addon.price, 0);
  const itemTotal = (basePrice + addonsTotal) * quantity;

  const toggleAddon = (addon: MenuItemAddon) => {
    setSelectedAddons((prev) => {
      const exists = prev.find((a) => a.name === addon.name);
      if (exists) {
        return prev.filter((a) => a.name !== addon.name);
      }
      return [...prev, addon];
    });
  };

  const handleAddToCart = async () => {
    const addons: CartAddon[] = selectedAddons.map((a) => ({
      name: a.name,
      price: a.price,
    }));

    const result = await addToCart({
      restaurant_id: restaurantId,
      menu_item_id: item.id,
      quantity,
      variant_name: selectedVariant?.name,
      variant_price: selectedVariant?.price,
      addons: addons.length > 0 ? addons : undefined,
      special_instructions: specialInstructions || undefined,
    });

    if (result) {
      onClose();
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <TouchableOpacity style={styles.dismissArea} onPress={onClose} />
        
        <View style={styles.modalContainer}>
          {/* Header with Image */}
          <View style={styles.headerContainer}>
            {item.image_url ? (
              <Image
                source={{ uri: item.image_url }}
                style={styles.itemImage}
                resizeMode="cover"
              />
            ) : (
              <View style={styles.imagePlaceholder}>
                <Ionicons name="restaurant" size={48} color={colors.gray300} />
              </View>
            )}
            
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <Ionicons name="close" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
            
            {item.is_bestseller && (
              <View style={styles.bestsellerBadge}>
                <Ionicons name="star" size={12} color={colors.white} />
                <Text style={styles.bestsellerText}>Bestseller</Text>
              </View>
            )}
          </View>

          <ScrollView 
            style={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Item Info */}
            <View style={styles.itemInfo}>
              <FoodTypeIndicator type={item.type} />
              
              <Text style={styles.itemName}>{item.name}</Text>
              
              {item.description && (
                <Text style={styles.itemDescription}>{item.description}</Text>
              )}
              
              {item.spice_level && item.spice_level > 0 && (
                <SpiceLevel level={item.spice_level} />
              )}
              
              <Text style={styles.itemPrice}>₹{basePrice}</Text>
            </View>

            {/* Variants Selection */}
            {item.variants && item.variants.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Choose Size</Text>
                <Text style={styles.sectionSubtitle}>Required • Select 1</Text>
                
                {item.variants.map((variant, index) => (
                  <TouchableOpacity
                    key={index}
                    style={styles.optionRow}
                    onPress={() => setSelectedVariant(variant)}
                  >
                    <View style={styles.optionLeft}>
                      <View style={[
                        styles.radioButton,
                        selectedVariant?.name === variant.name && styles.radioButtonSelected,
                      ]}>
                        {selectedVariant?.name === variant.name && (
                          <View style={styles.radioButtonInner} />
                        )}
                      </View>
                      <Text style={styles.optionName}>{variant.name}</Text>
                    </View>
                    <Text style={styles.optionPrice}>₹{variant.price}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {/* Addons Selection */}
            {item.addons && item.addons.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Add Extra</Text>
                <Text style={styles.sectionSubtitle}>Optional • Select multiple</Text>
                
                {item.addons.map((addon, index) => {
                  const isSelected = selectedAddons.some((a) => a.name === addon.name);
                  
                  return (
                    <TouchableOpacity
                      key={index}
                      style={styles.optionRow}
                      onPress={() => toggleAddon(addon)}
                    >
                      <View style={styles.optionLeft}>
                        <View style={[
                          styles.checkbox,
                          isSelected && styles.checkboxSelected,
                        ]}>
                          {isSelected && (
                            <Ionicons name="checkmark" size={14} color={colors.white} />
                          )}
                        </View>
                        <Text style={styles.optionName}>{addon.name}</Text>
                      </View>
                      <Text style={styles.optionPrice}>+₹{addon.price}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {/* Special Instructions */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Special Instructions</Text>
              <TextInput
                style={styles.instructionsInput}
                placeholder="E.g., Less spicy, no onions..."
                placeholderTextColor={colors.gray400}
                value={specialInstructions}
                onChangeText={setSpecialInstructions}
                multiline
                numberOfLines={2}
              />
            </View>
          </ScrollView>

          {/* Bottom Bar */}
          <View style={styles.bottomBar}>
            {/* Quantity Selector */}
            <View style={styles.quantitySelector}>
              <TouchableOpacity
                style={styles.quantityButton}
                onPress={() => setQuantity(Math.max(1, quantity - 1))}
                disabled={quantity <= 1}
              >
                <Ionicons
                  name="remove"
                  size={20}
                  color={quantity <= 1 ? colors.gray300 : colors.primary}
                />
              </TouchableOpacity>
              
              <Text style={styles.quantityText}>{quantity}</Text>
              
              <TouchableOpacity
                style={styles.quantityButton}
                onPress={() => setQuantity(quantity + 1)}
              >
                <Ionicons name="add" size={20} color={colors.primary} />
              </TouchableOpacity>
            </View>

            {/* Add to Cart Button */}
            <TouchableOpacity
              style={[
                styles.addToCartButton,
                isLoading && styles.addToCartButtonDisabled,
              ]}
              onPress={handleAddToCart}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <>
                  <Text style={styles.addToCartText}>Add to Cart</Text>
                  <Text style={styles.addToCartPrice}>₹{itemTotal.toFixed(0)}</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  modalContainer: {
    backgroundColor: colors.white,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    maxHeight: SCREEN_HEIGHT * 0.85,
  },
  
  // Header
  headerContainer: {
    height: 200,
    position: 'relative',
  },
  itemImage: {
    width: '100%',
    height: '100%',
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
  },
  imagePlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: colors.gray100,
    justifyContent: 'center',
    alignItems: 'center',
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
  },
  closeButton: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.white,
    justifyContent: 'center',
    alignItems: 'center',
    ...shadows.md,
  },
  bestsellerBadge: {
    position: 'absolute',
    bottom: spacing.md,
    left: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F59E0B',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.sm,
  },
  bestsellerText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.white,
  },
  
  // Content
  scrollContent: {
    maxHeight: SCREEN_HEIGHT * 0.45,
  },
  itemInfo: {
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.gray100,
  },
  foodTypeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.sm,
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
  foodTypeLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  itemName: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  itemDescription: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
    marginTop: spacing.xs,
  },
  spiceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: spacing.sm,
  },
  spiceLabel: {
    fontSize: 13,
    color: colors.textSecondary,
    marginRight: spacing.xs,
  },
  itemPrice: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: spacing.sm,
  },
  
  // Sections
  section: {
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.gray100,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
    marginBottom: spacing.md,
  },
  
  // Options
  optionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  radioButton: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.gray300,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioButtonSelected: {
    borderColor: colors.primary,
  },
  radioButtonInner: {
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
  },
  checkboxSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  optionName: {
    fontSize: 14,
    color: colors.textPrimary,
  },
  optionPrice: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  
  // Instructions
  instructionsInput: {
    marginTop: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    fontSize: 14,
    color: colors.textPrimary,
    minHeight: 60,
    textAlignVertical: 'top',
  },
  
  // Bottom Bar
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.lg,
    paddingBottom: spacing.xl,
    borderTopWidth: 1,
    borderTopColor: colors.gray100,
    gap: spacing.md,
  },
  quantitySelector: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: borderRadius.md,
  },
  quantityButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quantityText: {
    width: 40,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '600',
    color: colors.primary,
  },
  addToCartButton: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.lg,
  },
  addToCartButtonDisabled: {
    opacity: 0.7,
  },
  addToCartText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.white,
  },
  addToCartPrice: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.white,
  },
});