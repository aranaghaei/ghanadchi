"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { apiRequest, ApiError } from "@/lib/api/client";

/**
 * Local shopping state + account-backed favorites and comparison.
 * Guests keep favorites/compare in localStorage; after sign-in the local list
 * is synced to the server and the account list becomes the source of truth.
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
  savedReady: boolean;
  addToCart: (slug: string, quantity: number) => void;
  updateCartQuantity: (slug: string, quantity: number) => void;
  removeFromCart: (slug: string) => void;
  clearCart: () => void;
  toggleFavorite: (slug: string) => void;
  toggleCompare: (slug: string) => void;
  clearCompare: () => void;
  refreshSaved: () => Promise<void>;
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
  try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(callback: () => void): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== STORAGE_KEY) return;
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

function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 401 || error.status === 403);
}

export function DemoStoreProvider({ children }: { children: ReactNode }) {
  const state = useSyncExternalStore(subscribe, readStoredState, getServerSnapshot);
  const [savedReady, setSavedReady] = useState(false);
  const syncing = useRef(false);

  const refreshSaved = useCallback(async () => {
    if (syncing.current) return;
    syncing.current = true;
    try {
      const local = readStoredState();
      // Sync guest selections to the account, then load the merged account lists.
      let favSlugs = local.favorites;
      let cmpSlugs = local.compare;
      try {
        const favSync = await apiRequest<{ slugs: string[] }>("/buyer/favorites/sync", {
          method: "POST",
          body: JSON.stringify({ slugs: local.favorites }),
        });
        favSlugs = favSync.slugs ?? [];
      } catch (error) {
        if (!isUnauthorized(error)) favSlugs = local.favorites;
      }
      try {
        const cmpSync = await apiRequest<{ slugs: string[] }>("/buyer/compare/sync", {
          method: "POST",
          body: JSON.stringify({ slugs: local.compare }),
        });
        cmpSlugs = cmpSync.slugs ?? [];
      } catch (error) {
        if (!isUnauthorized(error)) cmpSlugs = local.compare;
      }
      const current = readStoredState();
      commitState({ ...current, favorites: [...new Set(favSlugs)], compare: [...new Set(cmpSlugs)].slice(0, 4) });
    } finally {
      syncing.current = false;
      setSavedReady(true);
    }
  }, []);

  useEffect(() => {
    void refreshSaved();
  }, [refreshSaved]);

  const addToCart = useCallback((slug: string, quantity: number) => {
    const current = readStoredState();
    const existing = current.cart.find((line) => line.slug === slug);
    const nextCart = existing
      ? current.cart.map((line) => (line.slug === slug ? { ...line, quantity: line.quantity + quantity } : line))
      : [...current.cart, { slug, quantity }];
    commitState({ ...current, cart: nextCart });
  }, []);

  const updateCartQuantity = useCallback((slug: string, quantity: number) => {
    const current = readStoredState();
    commitState({
      ...current,
      cart: quantity <= 0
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
    const exists = current.favorites.includes(slug);
    const nextFavorites = exists ? current.favorites.filter((item) => item !== slug) : [...current.favorites, slug];
    commitState({ ...current, favorites: nextFavorites });
    const request = exists
      ? apiRequest(`/buyer/favorites/${encodeURIComponent(slug)}`, { method: "DELETE" })
      : apiRequest("/buyer/favorites", { method: "POST", body: JSON.stringify({ slug }) });
    void request.catch((error: unknown) => {
      // Guests (unauthenticated) keep the local list; other errors roll back.
      if (isUnauthorized(error)) return;
      const latest = readStoredState();
      const rollback = exists ? [...new Set([...latest.favorites, slug])] : latest.favorites.filter((item) => item !== slug);
      commitState({ ...latest, favorites: rollback });
    });
  }, []);

  const toggleCompare = useCallback((slug: string) => {
    const current = readStoredState();
    const exists = current.compare.includes(slug);
    if (!exists && current.compare.length >= 4) return;
    const nextCompare = exists ? current.compare.filter((item) => item !== slug) : [...current.compare, slug];
    commitState({ ...current, compare: nextCompare });
    const request = exists
      ? apiRequest(`/buyer/compare/${encodeURIComponent(slug)}`, { method: "DELETE" })
      : apiRequest("/buyer/compare", { method: "POST", body: JSON.stringify({ slug }) });
    void request.catch((error: unknown) => {
      if (isUnauthorized(error)) return;
      const latest = readStoredState();
      const rollback = exists ? [...new Set([...latest.compare, slug])].slice(0, 4) : latest.compare.filter((item) => item !== slug);
      commitState({ ...latest, compare: rollback });
    });
  }, []);

  const clearCompare = useCallback(() => {
    const current = readStoredState();
    const removed = current.compare;
    commitState({ ...current, compare: [] });
    for (const slug of removed) {
      void apiRequest(`/buyer/compare/${encodeURIComponent(slug)}`, { method: "DELETE" }).catch(() => undefined);
    }
  }, []);

  const value = useMemo<DemoStoreValue>(() => ({
    cart: state.cart,
    favorites: state.favorites,
    compare: state.compare,
    cartCount: state.cart.reduce((total, line) => total + line.quantity, 0),
    cartTotal: 0,
    savedReady,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    toggleFavorite,
    toggleCompare,
    clearCompare,
    refreshSaved,
  }), [state, savedReady, addToCart, updateCartQuantity, removeFromCart, clearCart, toggleFavorite, toggleCompare, clearCompare, refreshSaved]);

  return <DemoStoreContext.Provider value={value}>{children}</DemoStoreContext.Provider>;
}

export function useDemoStore(): DemoStoreValue {
  const context = useContext(DemoStoreContext);
  if (!context) {
    throw new Error("useDemoStore must be used within DemoStoreProvider");
  }
  return context;
}
