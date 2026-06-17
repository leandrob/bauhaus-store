import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useWsEvent } from '@/hooks/useWebSocket';

const CartContext = createContext(null);
const STORAGE_KEY = 'ecomm_cart';

// Cart is stored in localStorage so it survives reloads (guests and customers alike).
function loadCart() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  // Each item: { productId, name, slug, price, image, quantity, inventory_qty }
  const [items, setItems] = useState(loadCart);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  // Keep cart stock figures fresh when inventory changes live.
  useWsEvent('inventory_changed', ({ productId, inventory_qty }) => {
    setItems((prev) =>
      prev.map((it) => (it.productId === productId ? { ...it, inventory_qty } : it))
    );
  });

  const addItem = useCallback((product, quantity = 1) => {
    setItems((prev) => {
      const existing = prev.find((it) => it.productId === product.id);
      const stock = product.inventory_qty ?? 9999;
      if (existing) {
        const newQty = Math.min(existing.quantity + quantity, stock);
        return prev.map((it) =>
          it.productId === product.id ? { ...it, quantity: newQty, inventory_qty: stock } : it
        );
      }
      const image = product.images?.[0]?.url || null;
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          slug: product.slug,
          price: product.price,
          image,
          quantity: Math.min(quantity, stock),
          inventory_qty: stock,
        },
      ];
    });
  }, []);

  const updateQuantity = useCallback((productId, quantity) => {
    setItems((prev) =>
      prev
        .map((it) => {
          if (it.productId !== productId) return it;
          const capped = Math.max(1, Math.min(quantity, it.inventory_qty ?? 9999));
          return { ...it, quantity: capped };
        })
        .filter((it) => it.quantity > 0)
    );
  }, []);

  const removeItem = useCallback((productId) => {
    setItems((prev) => prev.filter((it) => it.productId !== productId));
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const subtotal = items.reduce((sum, it) => sum + it.price * it.quantity, 0);
  const count = items.reduce((sum, it) => sum + it.quantity, 0);

  const value = { items, addItem, updateQuantity, removeItem, clearCart, subtotal, count };
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
