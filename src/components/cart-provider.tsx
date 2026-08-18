"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";

export type CartLine = { menuItemId: string; productName: string; imageUrl: string | null; unitPricePaise: number; quantity: number; availableQuantity: number | null; businessDate: string };
type AddableLine = Omit<CartLine, "quantity">;
type CartContextValue = { lines: CartLine[]; ready: boolean; add: (item: AddableLine, quantity: number) => void; setQuantity: (menuItemId: string, quantity: number) => void; remove: (menuItemId: string) => void; clear: () => void; subtotalPaise: number };
const CartContext = createContext<CartContextValue | null>(null); const storageKey = "gkk-cart-v2";

export function CartProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  const [lines, setLines] = useState<CartLine[]>([]); const [ready, setReady] = useState(false);
  useEffect(() => { try { const stored = window.localStorage.getItem(storageKey); if (stored) setLines(JSON.parse(stored) as CartLine[]); } finally { setReady(true); } }, []);
  useEffect(() => { if (ready) window.localStorage.setItem(storageKey, JSON.stringify(lines)); }, [lines, ready]);
  const value = useMemo<CartContextValue>(() => ({ lines, ready, subtotalPaise: lines.reduce((sum, line) => sum + line.unitPricePaise * line.quantity, 0), add: (item, quantity) => setLines((current) => { const existing = current.find((line) => line.menuItemId === item.menuItemId); const cap = item.availableQuantity ?? 50; if (existing) return current.map((line) => line.menuItemId === item.menuItemId ? { ...line, ...item, quantity: Math.min(cap, line.quantity + quantity) } : line); return [...current, { ...item, quantity: Math.min(cap, Math.max(1, quantity)) }]; }), setQuantity: (id, quantity) => setLines((current) => current.map((line) => line.menuItemId === id ? { ...line, quantity: Math.min(line.availableQuantity ?? 50, Math.max(1, quantity)) } : line)), remove: (id) => setLines((current) => current.filter((line) => line.menuItemId !== id)), clear: () => setLines([]) }), [lines, ready]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
export function useCart() { const context = useContext(CartContext); if (!context) throw new Error("useCart must be used inside CartProvider"); return context; }
