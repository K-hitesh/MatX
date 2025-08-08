import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { useAuth } from './AuthContext';
import toast from 'react-hot-toast';
import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_BASE || 'http://localhost:7000';

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  image?: string;
  quantity: number;
}

interface CartContextType {
  cartItems: CartItem[];
  addToCart: (item: CartItem, quantity?: number) => Promise<void>;
  removeFromCart: (productId: string) => Promise<void>;
  updateQuantity: (productId: string, quantity: number) => Promise<void>;
  clearCart: () => Promise<void>;
  fetchCart: () => Promise<void>;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider = ({ children }: { children: ReactNode }) => {
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const { user, token } = useAuth();

  const getAuthHeaders = () => ({
    headers: { Authorization: `Bearer ${token}` }
  });

  const fetchCart = useCallback(async () => {
    if (!user || !token) {
      setCartItems([]);
      return;
    }

    try {
      const res = await axios.get(`${BASE_URL}/api/cart`, getAuthHeaders());
      // Map backend cart structure to frontend CartItem interface
      const fetchedItems = res.data.items.map((item: any) => ({
        productId: item.productId._id || item.productId, // Handle population
        name: item.productId?.name || item.name,
        price: item.productId?.price || item.price,
        image: item.productId?.image?.url || item.image,
        quantity: item.quantity,
      }));
      setCartItems(fetchedItems);
    } catch (error) {
      console.error('Failed to fetch cart:', error);
      // toast.error('Failed to load cart data.');
    }
  }, [user, token]);

  useEffect(() => {
    fetchCart();
  }, [fetchCart]);

  const addToCart = async (item: CartItem, quantity: number = 1) => {
    if (!user || !token) {
      toast.error('Please log in to add items to your cart.');
      return;
    }
    
    try {
      await axios.post(`${BASE_URL}/api/cart/add`, {
        productId: item.productId,
        quantity: quantity,
      }, getAuthHeaders());
      toast.success('Added to cart');
      fetchCart(); // Refresh cart from backend
    } catch (error) {
      console.error('Failed to add to cart:', error);
      toast.error('Failed to add to cart.');
    }
  };

  const removeFromCart = async (productId: string) => {
    if (!user || !token) return;

    try {
      await axios.delete(`${BASE_URL}/api/cart/remove/${productId}`, getAuthHeaders());
      toast.success('Product removed from cart');
      fetchCart();
    } catch (error) {
      console.error('Failed to remove from cart:', error);
      toast.error('Failed to remove from cart.');
    }
  };

  const updateQuantity = async (productId: string, quantity: number) => {
    if (!user || !token) return;

    if (quantity < 1) {
      removeFromCart(productId);
      return;
    }

    // The current backend route for 'add' handles updates as well, by adding the quantity
    // To implement direct quantity setting, we would need a specific 'update' route.
    // For now, we will calculate the difference needed to reach the new quantity.
    
    const currentItem = cartItems.find(item => item.productId === productId);
    if (!currentItem) return;

    const quantityDelta = quantity - currentItem.quantity;

    try {
      await axios.post(`${BASE_URL}/api/cart/add`, {
        productId: productId,
        quantity: quantityDelta,
      }, getAuthHeaders());
      // Note: If the backend 'add' route behavior is adjusted in the future to set quantity instead of adding, 
      // this logic would need to change.
      fetchCart();
    } catch (error) {
      console.error('Failed to update quantity:', error);
      toast.error('Failed to update quantity.');
    }
  };

  const clearCart = async () => {
    if (!user || !token) return;

    try {
      await axios.delete(`${BASE_URL}/api/cart/clear`, getAuthHeaders());
      setCartItems([]);
      toast.success('Cart cleared');
    } catch (error) {
      console.error('Failed to clear cart:', error);
      toast.error('Failed to clear cart.');
    }
  };

  return (
    <CartContext.Provider value={{ cartItems, addToCart, removeFromCart, updateQuantity, clearCart, fetchCart }}>
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};