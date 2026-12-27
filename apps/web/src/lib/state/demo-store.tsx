"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { findProduct } from "@/lib/mock/catalog";

/**
 * Browser-local demo state for cart, favorites and comparison.
 * Nothing here is transmitted to a backend or treated as a confirmed purchase.
 */

export interface CartLine {
  slug: string;
  quantity: number;
}

interface DemoStoreValue {
  cart: CartLine[];
  favorites: string[];
  compare: string[];
  cartCount: number;
  cartTotal: number;
  addToCart: (slug: string, quantity: number) => void;
  updateCartQuantity: (slug: string, quantity: number) => void;
  removeFromCart: (slug: string) => void;
  clearCart: () => void;
  toggleFavorite: (slug: string) => void;
  toggleCompare: (slug: string) => void;
  clearCompare: () => void;
}

type PersistedState = { cart: CartLine[]; favorites: string[]; compare: string[] };

const STORAGE_KEY = "ghanadchi-demo-store-v1";
const CHANGE_EVENT = "ghanadchi-demo-store-change";
const EMPTY_STATE: PersistedState = { cart: [], favorites: [], compare: [] };
let cachedState: PersistedState | null = null;

function readStoredState(): PersistedState {
  if (typeof window === "undefined") return EMPTY_STATE;
  if (cachedState) return cachedState;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_STATE;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    cachedState = {
      cart: Array.isArray(parsed.cart) ? parsed.cart : [],
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
      compare: Array.isArray(parsed.compare) ? parsed.compare : [],
    };
    return cachedState;
  } catch {
    return EMPTY_STATE;
  }
}

function commitState(next: PersistedState): void {
  cachedState = next;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(callback: () => void): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== STORAGE_KEY) return;
    // Storage events fire in other tabs; invalidate this tab's cached snapshot
    // before notifying React so useSyncExternalStore reads the new persisted state.
    cachedState = null;
    callback();
  };

  window.addEventListener(CHANGE_EVENT, callback);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, callback);
    window.removeEventListener("storage", handleStorage);
  };
}

function getServerSnapshot(): PersistedState {
  return EMPTY_STATE;
}

const DemoStoreContext = createContext<DemoStoreValue | null>(null);

export function DemoStoreProvider({ children }: { children: ReactNode }) {
  const state = useSyncExternalStore(subscribe, readStoredState, getServerSnapshot);

  const addToCart = useCallback((slug: string, quantity: number) => {
    const current = readStoredState();
    const existing = current.cart.find((line) => line.slug === slug);
    const nextCart = existing
      ? current.cart.map((line) =>
          line.slug === slug ? { ...line, quantity: line.quantity + quantity } : line,
        )
      : [...current.cart, { slug, quantity }];
    commitState({ ...current, cart: nextCart });
  }, []);

  const updateCartQuantity = useCallback((slug: string, quantity: number) => {
    const current = readStoredState();
    commitState({
      ...current,
      cart:
        quantity <= 0
          ? current.cart.filter((line) => line.slug !== slug)
          : current.cart.map((line) => (line.slug === slug ? { ...line, quantity } : line)),
    });
  }, []);

  const removeFromCart = useCallback((slug: string) => {
    const current = readStoredState();
    commitState({ ...current, cart: current.cart.filter((line) => line.slug !== slug) });
  }, []);

  const clearCart = useCallback(() => {
    const current = readStoredState();
    commitState({ ...current, cart: [] });
  }, []);

  const toggleFavorite = useCallback((slug: string) => {
    const current = readStoredState();
    commitState({
      ...current,
      favorites: current.favorites.includes(slug)
        ? current.favorites.filter((item) => item !== slug)
        : [...current.favorites, slug],
    });
  }, []);

  const toggleCompare = useCallback((slug: string) => {
    const current = readStoredState();
    commitState({
      ...current,
      compare: current.compare.includes(slug)
        ? current.compare.filter((item) => item !== slug)
        : current.compare.length >= 4
          ? current.compare
          : [...current.compare, slug],
    });
  }, []);

  const clearCompare = useCallback(() => {
    const current = readStoredState();
    commitState({ ...current, compare: [] });
  }, []);

  const value = useMemo<DemoStoreValue>(() => {
    const cartTotal = state.cart.reduce((sum, line) => {
      const product = findProduct(line.slug);
      if (!product) return sum;
      const tier = [...product.wholesaleTiers]
        .reverse()
        .find((entry) => line.quantity >= entry.minQuantity);
      return sum + (tier?.unitPrice ?? product.basePrice) * line.quantity;
    }, 0);
    return {
      cart: state.cart,
      favorites: state.favorites,
      compare: state.compare,
      cartCount: state.cart.reduce((total, line) => total + line.quantity, 0),
      cartTotal,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      toggleFavorite,
      toggleCompare,
      clearCompare,
    };
  }, [state, addToCart, updateCartQuantity, removeFromCart, clearCart, toggleFavorite, toggleCompare, clearCompare]);

  return <DemoStoreContext.Provider value={value}>{children}</DemoStoreContext.Provider>;
}

export function useDemoStore(): DemoStoreValue {
  const context = useContext(DemoStoreContext);
  if (!context) {
    throw new Error("useDemoStore must be used within DemoStoreProvider");
  }
  return context;
}
