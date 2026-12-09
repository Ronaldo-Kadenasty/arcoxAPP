import React, { createContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const CartContext = createContext();

const CartProvider = ({ children }) => {
  const [cartItems, setCartItems] = useState([]);
  const [selectedClient, setSelectedClientState] = useState(null);

  useEffect(() => {
    const loadCartFromStorage = async () => {
      try {
        const [storedCart, storedClient] = await Promise.all([
          AsyncStorage.getItem('cart'),
          AsyncStorage.getItem('selectedClient'),
        ]);
        if (storedCart !== null) {
          setCartItems(JSON.parse(storedCart));
        }
        if (storedClient !== null) {
          setSelectedClientState(JSON.parse(storedClient));
        }
      } catch (error) {
        console.error('Error loading cart from storage', error);
      }
    };
    loadCartFromStorage();
  }, []);

  const saveCartToStorage = async (cart) => {
    try {
      await AsyncStorage.setItem('cart', JSON.stringify(cart));
    } catch (error) {
      console.error('Error saving cart to storage', error);
    }
  };

  const setSelectedClient = (client) => {
    setSelectedClientState(client || null);
    if (client) {
      AsyncStorage.setItem('selectedClient', JSON.stringify(client)).catch(
        (error) => console.error('Error saving selected client', error)
      );
    } else {
      AsyncStorage.removeItem('selectedClient').catch((error) =>
        console.error('Error removing selected client', error)
      );
    }
  };

  const clearSelectedClient = () => {
    setSelectedClient(null);
  };

  const addToCart = (product, quantity) => {
    const existingItem = cartItems.find((item) => item.id === product.id);
    let updatedItems;
    if (existingItem) {
      const updatedItem = { ...existingItem, quantity };
      updatedItems = cartItems.map((item) =>
        item.id === existingItem.id ? updatedItem : item
      );
    } else {
      const newItem = { ...product, quantity };
      updatedItems = [...cartItems, newItem];
    }
    setCartItems(updatedItems);
    saveCartToStorage(updatedItems);
  };

  const addOneToCart = (product) => {
    const existingItemIndex = cartItems.findIndex(
      (item) => item.id === product.id
    );
    let updatedItems;
    if (existingItemIndex !== -1) {
      updatedItems = [...cartItems];
      updatedItems[existingItemIndex].quantity += 1;
    } else {
      updatedItems = [...cartItems, { ...product, quantity: 1 }];
    }
    setCartItems(updatedItems);
    saveCartToStorage(updatedItems);
  };

  const removeFromCart = (item) => {
    const existingItemIndex = cartItems.findIndex(
      (cartItem) => cartItem.id === item.id
    );

    if (existingItemIndex === -1) return;

    const existingItem = cartItems[existingItemIndex];
    let updatedItems;

    if (existingItem.quantity <= 1) {
      updatedItems = cartItems.filter((cartItem) => cartItem.id !== item.id);
    } else {
      updatedItems = [...cartItems];
      updatedItems[existingItemIndex].quantity -= 1;
    }

    setCartItems(updatedItems);
    saveCartToStorage(updatedItems);
  };

  const updateCartItemDiscount = (item, newDiscount) => {
    const updatedItems = cartItems.map((cartItem) => {
      if (cartItem.id === item.id) {
        return { ...cartItem, discount: newDiscount };
      }
      return cartItem;
    });
    setCartItems(updatedItems);
    saveCartToStorage(updatedItems);
  };

  const removeFromCartItem = (item) => {
    const updatedItems = cartItems.filter(
      (cartItem) => cartItem.id !== item.id
    );
    setCartItems(updatedItems);
    saveCartToStorage(updatedItems);
  };

  const clearCart = () => {
    setCartItems([]);
    saveCartToStorage([]);
    clearSelectedClient();
  };

  return (
    <CartContext.Provider
      value={{
        cartItems,
        selectedClient,
        setSelectedClient,
        clearSelectedClient,
        addToCart,
        removeFromCart,
        clearCart,
        addOneToCart,
        removeFromCartItem,
        updateCartItemDiscount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export default CartProvider;
