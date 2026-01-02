/**
 * Cart Context - FIXED VERSION
 * 
 * KEY FIXES:
 * 1. Maintains `carts` array for all active carts (one per restaurant)
 * 2. Maintains `cart` for the currently selected cart (for checkout)
 * 3. Added `setCurrentCartById(cartId)` to select a specific cart
 * 4. `refreshCart()` now refreshes the current cart by ID
 * 
 * Usage in CheckoutScreen:
 *   const { cart, setCurrentCartById, refreshCart } = useCart();
 *   useEffect(() => { setCurrentCartById(route.params.cartId); }, []);
 */

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  ReactNode,
} from 'react';
import api from '../services/api';
import { CartResponse, CartItemResponse, AddToCartRequest } from '../services/cartTypes';

// ============================================
// TYPES
// ============================================

interface CartContextType {
  // Multiple carts (one per restaurant)
  carts: CartResponse[];
  
  // Currently selected cart (for checkout)
  cart: CartResponse | null;
  currentCartId: string | null;
  currentRestaurantId: string | null;
  
  // Loading states
  isLoading: boolean;
  error: string | null;
  
  // Computed values
  itemsCount: number;
  totalItemsAcrossAllCarts: number;
  
  // Cart selection
  setCurrentCartById: (cartId: string) => Promise<void>;
  setCurrentCartByRestaurant: (restaurantId: string) => Promise<void>;
  setCurrentRestaurantId: (restaurantId: string | null) => void;
  
  // Load operations
  loadAllCarts: () => Promise<void>;
  loadCart: (restaurantId?: string) => Promise<void>;  // BACKWARD COMPAT
  refreshCart: () => Promise<void>;
  
  // Cart operations
  addToCart: (data: AddToCartRequest) => Promise<CartResponse | null>;
  updateItemQuantity: (itemId: string, quantity: number) => Promise<void>;
  removeItem: (itemId: string) => Promise<void>;
  clearCart: (cartId?: string) => Promise<void>;
  
  // Cart updates
  updateOrderType: (orderType: 'delivery' | 'takeaway') => Promise<void>;
  updateDeliveryAddress: (address: string, instructions?: string) => Promise<void>;
  
  // Utility functions
  getItemQuantity: (menuItemId: string, variantName?: string) => number;
  isInCart: (menuItemId: string) => boolean;
  getCartByRestaurant: (restaurantId: string) => CartResponse | undefined;
  getCartById: (cartId: string) => CartResponse | undefined;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

// ============================================
// PROVIDER
// ============================================

export function CartProvider({ children }: { children: ReactNode }) {
  // All active carts (one per restaurant)
  const [carts, setCarts] = useState<CartResponse[]>([]);
  
  // Currently selected cart for checkout
  const [cart, setCart] = useState<CartResponse | null>(null);
  const [currentCartId, setCurrentCartId] = useState<string | null>(null);
  const [currentRestaurantId, setCurrentRestaurantId] = useState<string | null>(null);
  
  // Loading states
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ============================================
  // COMPUTED VALUES
  // ============================================
  
  // Items count for currently selected cart
  const itemsCount = cart?.items?.reduce((sum, item) => sum + item.quantity, 0) || 0;
  
  // Total items across ALL carts
  const totalItemsAcrossAllCarts = carts.reduce((total, c) => {
    return total + (c.items?.reduce((sum, item) => sum + item.quantity, 0) || 0);
  }, 0);

  // ============================================
  // LOAD OPERATIONS
  // ============================================

  /**
   * Load all active carts from server
   */
  const loadAllCarts = useCallback(async () => {
    console.log('[CartContext] Loading all carts...');
    setIsLoading(true);
    setError(null);
    
    try {
      const allCarts = await api.getActiveCarts();
      console.log('[CartContext] Loaded carts:', allCarts.length);
      
      // Filter out empty carts
      const activeCarts = allCarts.filter(c => c.items && c.items.length > 0);
      setCarts(activeCarts);
      
      // If we have a currentCartId, update the cart state
      if (currentCartId) {
        const currentCart = activeCarts.find(c => c.id === currentCartId);
        if (currentCart) {
          setCart(currentCart);
        } else {
          // Cart no longer exists (was cleared or converted)
          setCart(null);
          setCurrentCartId(null);
        }
      }
      
      return activeCarts;
    } catch (err: any) {
      console.error('[CartContext] Failed to load carts:', err);
      setError(err.message || 'Failed to load carts');
      return [];
    } finally {
      setIsLoading(false);
    }
  }, [currentCartId]);

  /**
   * Load cart for a specific restaurant (BACKWARD COMPATIBILITY)
   * This is used by AddToCartModal and RestaurantScreen
   */
  const loadCart = useCallback(async (restaurantId?: string) => {
    const targetRestaurantId = restaurantId || currentRestaurantId;
    
    if (!targetRestaurantId) {
      console.log('[CartContext] loadCart: No restaurant ID, loading all carts');
      await loadAllCarts();
      return;
    }
    
    console.log('[CartContext] loadCart for restaurant:', targetRestaurantId);
    setIsLoading(true);
    setError(null);
    
    try {
      const fetchedCart = await api.getCartForRestaurant(targetRestaurantId);
      
      if (fetchedCart && fetchedCart.items && fetchedCart.items.length > 0) {
        setCart(fetchedCart);
        setCurrentCartId(fetchedCart.id);
        setCurrentRestaurantId(targetRestaurantId);
        
        // Update in carts array
        setCarts(prev => {
          const exists = prev.some(c => c.id === fetchedCart.id);
          if (exists) {
            return prev.map(c => c.id === fetchedCart.id ? fetchedCart : c);
          }
          return [...prev, fetchedCart];
        });
      } else {
        // No cart or empty cart for this restaurant
        setCart(null);
        setCurrentCartId(null);
      }
    } catch (err: any) {
      console.error('[CartContext] Failed to load cart:', err);
      setError(err.message || 'Failed to load cart');
    } finally {
      setIsLoading(false);
    }
  }, [currentRestaurantId, loadAllCarts]);

  /**
   * Refresh the currently selected cart
   */
  const refreshCart = useCallback(async () => {
    if (!currentCartId) {
      console.log('[CartContext] No current cart to refresh');
      return;
    }
    
    console.log('[CartContext] Refreshing cart:', currentCartId);
    setIsLoading(true);
    
    try {
      const updatedCart = await api.getCartById(currentCartId);
      setCart(updatedCart);
      
      // Also update in carts array
      setCarts(prev => prev.map(c => c.id === currentCartId ? updatedCart : c));
    } catch (err: any) {
      console.error('[CartContext] Failed to refresh cart:', err);
      // Cart might have been deleted
      if (err.message?.includes('404') || err.message?.includes('not found')) {
        setCart(null);
        setCurrentCartId(null);
        setCarts(prev => prev.filter(c => c.id !== currentCartId));
      }
    } finally {
      setIsLoading(false);
    }
  }, [currentCartId]);

  // ============================================
  // CART SELECTION
  // ============================================

  /**
   * Set current cart by cart ID (for checkout)
   */
  const setCurrentCartById = useCallback(async (cartId: string) => {
    console.log('[CartContext] Setting current cart by ID:', cartId);
    setCurrentCartId(cartId);
    
    // First check if we already have it in carts array
    const existingCart = carts.find(c => c.id === cartId);
    if (existingCart) {
      setCart(existingCart);
      return;
    }
    
    // Otherwise fetch from server
    setIsLoading(true);
    try {
      const fetchedCart = await api.getCartById(cartId);
      setCart(fetchedCart);
      
      // Add to carts if not already there
      setCarts(prev => {
        const exists = prev.some(c => c.id === cartId);
        if (!exists) {
          return [...prev, fetchedCart];
        }
        return prev;
      });
    } catch (err: any) {
      console.error('[CartContext] Failed to fetch cart:', err);
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, [carts]);

  /**
   * Set current cart by restaurant ID
   */
  const setCurrentCartByRestaurant = useCallback(async (restaurantId: string) => {
    console.log('[CartContext] Setting current cart for restaurant:', restaurantId);
    
    // First check local carts
    const existingCart = carts.find(c => c.restaurant_id === restaurantId);
    if (existingCart) {
      setCurrentCartId(existingCart.id);
      setCart(existingCart);
      return;
    }
    
    // Fetch from server (this will create if doesn't exist)
    setIsLoading(true);
    try {
      const fetchedCart = await api.getCartForRestaurant(restaurantId);
      if (fetchedCart) {
        setCurrentCartId(fetchedCart.id);
        setCart(fetchedCart);
        
        // Add to carts if has items
        if (fetchedCart.items && fetchedCart.items.length > 0) {
          setCarts(prev => {
            const exists = prev.some(c => c.id === fetchedCart.id);
            if (!exists) {
              return [...prev, fetchedCart];
            }
            return prev;
          });
        }
      }
    } catch (err: any) {
      console.error('[CartContext] Failed to get cart for restaurant:', err);
    } finally {
      setIsLoading(false);
    }
  }, [carts]);

  // ============================================
  // CART OPERATIONS
  // ============================================

  /**
   * Add item to cart
   */
  const addToCart = useCallback(async (data: AddToCartRequest): Promise<CartResponse | null> => {
    console.log('[CartContext] Adding to cart:', data);
    setIsLoading(true);
    setError(null);
    
    try {
      const response = await api.addToCart(data);
      console.log('[CartContext] Add to cart response:', response);
      
      // Reload all carts to get updated state
      await loadAllCarts();
      
      // Set the cart we just added to as current
      const updatedCart = await api.getCartById(response.cart_id);
      setCurrentCartId(response.cart_id);
      setCart(updatedCart);
      
      return updatedCart;
    } catch (err: any) {
      console.error('[CartContext] Failed to add to cart:', err);
      setError(err.message || 'Failed to add to cart');
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [loadAllCarts]);

  /**
   * Update item quantity
   */
  const updateItemQuantity = useCallback(async (itemId: string, quantity: number) => {
    console.log('[CartContext] Updating item quantity:', itemId, quantity);
    
    try {
      if (quantity <= 0) {
        // Remove item
        await api.removeCartItem(itemId);
      } else {
        // Update quantity
        await api.updateCartItem(itemId, { quantity });
      }
      
      // Reload all carts
      await loadAllCarts();
    } catch (err: any) {
      console.error('[CartContext] Failed to update quantity:', err);
      setError(err.message);
      throw err;
    }
  }, [loadAllCarts]);

  /**
   * Remove item from cart
   */
  const removeItem = useCallback(async (itemId: string) => {
    console.log('[CartContext] Removing item:', itemId);
    
    try {
      await api.removeCartItem(itemId);
      await loadAllCarts();
    } catch (err: any) {
      console.error('[CartContext] Failed to remove item:', err);
      setError(err.message);
      throw err;
    }
  }, [loadAllCarts]);

  /**
   * Clear entire cart
   * @param cartId - Optional. If not provided, clears the current cart
   */
  const clearCart = useCallback(async (cartId?: string) => {
    const targetCartId = cartId || currentCartId;
    
    if (!targetCartId) {
      console.warn('[CartContext] No cart to clear');
      return;
    }
    
    console.log('[CartContext] Clearing cart:', targetCartId);
    
    try {
      await api.clearCart(targetCartId);
      
      // Remove from local state immediately
      setCarts(prev => prev.filter(c => c.id !== targetCartId));
      
      // Clear current cart if it was cleared
      if (currentCartId === targetCartId) {
        setCart(null);
        setCurrentCartId(null);
      }
      
      // Reload to sync with server
      await loadAllCarts();
    } catch (err: any) {
      console.error('[CartContext] Failed to clear cart:', err);
      setError(err.message);
      throw err;
    }
  }, [currentCartId, loadAllCarts]);

  // ============================================
  // CART UPDATES
  // ============================================

  /**
   * Update order type for current cart
   */
  const updateOrderType = useCallback(async (orderType: 'delivery' | 'takeaway') => {
    if (!currentCartId) {
      console.warn('[CartContext] No current cart to update');
      return;
    }
    
    console.log('[CartContext] Updating order type:', orderType);
    
    try {
      const updatedCart = await api.updateCart(currentCartId, { order_type: orderType });
      setCart(updatedCart);
      setCarts(prev => prev.map(c => c.id === currentCartId ? updatedCart : c));
    } catch (err: any) {
      console.error('[CartContext] Failed to update order type:', err);
      throw err;
    }
  }, [currentCartId]);

  /**
   * Update delivery address for current cart
   */
  const updateDeliveryAddress = useCallback(async (address: string, instructions?: string) => {
    if (!currentCartId) {
      console.warn('[CartContext] No current cart to update');
      return;
    }
    
    console.log('[CartContext] Updating delivery address');
    
    try {
      const updatedCart = await api.updateCart(currentCartId, {
        delivery_address: address,
        delivery_instructions: instructions,
      });
      setCart(updatedCart);
      setCarts(prev => prev.map(c => c.id === currentCartId ? updatedCart : c));
    } catch (err: any) {
      console.error('[CartContext] Failed to update address:', err);
      throw err;
    }
  }, [currentCartId]);

  // ============================================
  // UTILITY FUNCTIONS
  // ============================================

  /**
   * Get quantity of a specific item in current cart
   */
  const getItemQuantity = useCallback((menuItemId: string, variantName?: string): number => {
    if (!cart) return 0;
    
    const item = cart.items.find(
      i => i.menu_item_id === menuItemId &&
        (variantName ? i.variant_name === variantName : !i.variant_name)
    );
    
    return item?.quantity || 0;
  }, [cart]);

  /**
   * Check if item is in current cart
   */
  const isInCart = useCallback((menuItemId: string): boolean => {
    if (!cart) return false;
    return cart.items.some(i => i.menu_item_id === menuItemId);
  }, [cart]);

  /**
   * Get cart by restaurant ID
   */
  const getCartByRestaurant = useCallback((restaurantId: string): CartResponse | undefined => {
    return carts.find(c => c.restaurant_id === restaurantId);
  }, [carts]);

  /**
   * Get cart by cart ID
   */
  const getCartById = useCallback((cartId: string): CartResponse | undefined => {
    return carts.find(c => c.id === cartId);
  }, [carts]);

  // ============================================
  // CONTEXT VALUE
  // ============================================

  const value: CartContextType = {
    carts,
    cart,
    currentCartId,
    currentRestaurantId,
    isLoading,
    error,
    itemsCount,
    totalItemsAcrossAllCarts,
    setCurrentCartById,
    setCurrentCartByRestaurant,
    setCurrentRestaurantId,
    loadAllCarts,
    loadCart,  // BACKWARD COMPAT
    refreshCart,
    addToCart,
    updateItemQuantity,
    removeItem,
    clearCart,
    updateOrderType,
    updateDeliveryAddress,
    getItemQuantity,
    isInCart,
    getCartByRestaurant,
    getCartById,
  };

  return (
    <CartContext.Provider value={value}>
      {children}
    </CartContext.Provider>
  );
}

// ============================================
// HOOK
// ============================================

export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}

export default CartContext;