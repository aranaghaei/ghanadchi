import { cacheLife, cacheTag } from "next/cache";
import {
  buildQuery,
  NotFoundError,
  type MarketplaceStats,
  type ProductListResponse,
  type ProductQuery,
  type PublicBrand,
  type PublicCategory,
  type PublicSupplier,
} from "./catalog";

const API_BASE_URL = (
  process.env.API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

/** Cache tags shared with server actions that invalidate public catalog data. */
export const CATALOG_CACHE_TAGS = {
  categories: "catalog-categories",
  brands: "catalog-brands",
  suppliers: "catalog-suppliers",
  products: "catalog-products",
  stats: "catalog-stats",
} as const;

/**
 * Low-level catalog fetch.
 * `fresh` requests use no-store for price/availability data that must stay current.
 * Inside `"use cache"` scopes the fetch runs only on cache misses.
 */
async function fetchCatalogJson<T>(path: string, fresh: boolean): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...(fresh ? { cache: "no-store" as const } : {}),
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    if (response.status === 404) throw new NotFoundError();
    throw new Error("دریافت اطلاعات از سرور ناموفق بود.");
  }
  return (await response.json()) as T;
}

// ---- Cached public reference data --------------------------------------------

export async function getServerCategories(): Promise<PublicCategory[]> {
  "use cache";
  cacheTag(CATALOG_CACHE_TAGS.categories, CATALOG_CACHE_TAGS.products);
  cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
  return fetchCatalogJson<PublicCategory[]>("/catalog/categories", false);
}

export async function getServerCategory(slug: string): Promise<PublicCategory> {
  "use cache";
  cacheTag(CATALOG_CACHE_TAGS.categories, CATALOG_CACHE_TAGS.products);
  cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
  return fetchCatalogJson<PublicCategory>(`/catalog/categories/${encodeURIComponent(slug)}`, false);
}

export async function getServerBrands(): Promise<PublicBrand[]> {
  "use cache";
  cacheTag(CATALOG_CACHE_TAGS.brands, CATALOG_CACHE_TAGS.products);
  cacheLife({ stale: 120, revalidate: 600, expire: 3600 });
  return fetchCatalogJson<PublicBrand[]>("/catalog/brands", false);
}

export async function getServerSuppliers(): Promise<PublicSupplier[]> {
  "use cache";
  cacheTag(CATALOG_CACHE_TAGS.suppliers, CATALOG_CACHE_TAGS.products);
  cacheLife({ stale: 120, revalidate: 600, expire: 3600 });
  return fetchCatalogJson<PublicSupplier[]>("/catalog/suppliers", false);
}

export async function getServerMarketplaceStats(): Promise<MarketplaceStats> {
  "use cache";
  cacheTag(
    CATALOG_CACHE_TAGS.stats,
    CATALOG_CACHE_TAGS.products,
    CATALOG_CACHE_TAGS.categories,
    CATALOG_CACHE_TAGS.brands,
    CATALOG_CACHE_TAGS.suppliers,
  );
  cacheLife({ stale: 30, revalidate: 120, expire: 600 });
  return fetchCatalogJson<MarketplaceStats>("/catalog/marketplace/stats", false);
}

// ---- Fresh public product data (prices and availability) ---------------------

/** Product lists include live offer prices/availability, so they stay uncached. */
export async function getServerProducts(query: ProductQuery = {}): Promise<ProductListResponse> {
  return fetchCatalogJson<ProductListResponse>(`/catalog/products${buildQuery({ ...query })}`, true);
}
