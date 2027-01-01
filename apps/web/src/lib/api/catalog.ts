import { API_BASE_URL, apiRequest } from "./client";

export type PublicProduct = {
  id: string;
  slug: string;
  name: string;
  shortDescription: string | null;
  description: string | null;
  baseUnit: string;
  createdAt: string;
  brand: { id: string; name: string; slug: string } | null;
  category: { id: string; name: string; slug: string } | null;
  categories: Array<{ id: string; name: string; slug: string; isPrimary: boolean }>;
  attributes: Array<{ name: string; value: string; unit: string | null }>;
  images: Array<{ id: string; storageKey: string; thumbnailKey: string | null; mediumKey: string | null; altText: string | null; sortOrder: number; isPrimary: boolean }>;
  offer: {
    id: string;
    unitPrice: string | null;
    currency: string;
    minimumQuantity: string;
    maximumQuantity: string | null;
    quantityStep: string;
    priceType: string;
    isNegotiable: boolean;
    preparationDays: number;
    sellerSku: string | null;
    store: { id: string; name: string; slug: string };
    priceTiers: Array<{ minimumQuantity: string; maximumQuantity: string | null; unitPrice: string }>;
    availableQuantity: string;
  };
};

export type ProductListResponse = { items: PublicProduct[]; total: number; page: number; pageSize: number };

export type PublicCategory = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  iconKey: string | null;
  parentId?: string | null;
  children?: PublicCategory[];
  _count?: { products?: number; children?: number };
};

export type PublicBrand = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  originCountry: string | null;
  website: string | null;
  logoKey: string | null;
  productCount: number;
};

export type PublicSupplier = {
  id: string;
  slug: string;
  name: string;
  organizationName?: string;
  description: string | null;
  city: string | null;
  province?: string | null;
  businessType: string;
  rating: number;
  ratingCount: number;
  productCount: number;
  verified: boolean;
  supportPhone?: string | null;
  supportEmail?: string | null;
  publishedAt?: string | null;
};

export type MarketplaceStats = { productsCount: number; categoriesCount: number; brandsCount: number; suppliersCount: number };

export type SearchResponse = {
  query: string;
  products: ProductListResponse;
  categories: Array<{ id: string; name: string; slug: string; description: string | null; iconKey: string | null; productCount: number }>;
  brands: Array<{ id: string; name: string; slug: string; description: string | null; originCountry: string | null; productCount: number }>;
  suppliers: Array<{ id: string; name: string; slug: string; description: string | null; businessType: string; city: string | null }>;
  totalResults: number;
};

export type ProductQuery = {
  q?: string | undefined;
  categorySlug?: string | undefined;
  brandSlug?: string | undefined;
  storeSlug?: string | undefined;
  minPrice?: string | undefined;
  maxPrice?: string | undefined;
  attributeName?: string | undefined;
  attributeValue?: string | undefined;
  sort?: string | undefined;
  page?: number | undefined;
  pageSize?: number | undefined;
};

export function buildQuery(params: Record<string, string | number | undefined | null>): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "" || value === "all") continue;
    qs.set(key, String(value));
  }
  const text = qs.toString();
  return text ? `?${text}` : "";
}

export function toToman(rial: string | null | undefined): number {
  if (!rial) return 0;
  try { return Number(BigInt(rial) / 10n); } catch { return 0; }
}

/** Server-side fetch for public catalog endpoints. */
export async function catalogServerFetch<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, { cache: "no-store", headers: { Accept: "application/json" } });
  if (!response.ok) {
    if (response.status === 404) throw new NotFoundError();
    throw new Error("دریافت اطلاعات از سرور ناموفق بود.");
  }
  return (await response.json()) as T;
}

export class NotFoundError extends Error {
  constructor() { super("NOT_FOUND"); this.name = "NotFoundError"; }
}

// ---- Server helpers ---------------------------------------------------------
export const getServerProducts = (query: ProductQuery = {}) =>
  catalogServerFetch<ProductListResponse>(`/catalog/products${buildQuery({ ...query })}`);
export const getServerCategories = () => catalogServerFetch<PublicCategory[]>("/catalog/categories");
export const getServerCategory = (slug: string) => catalogServerFetch<PublicCategory>(`/catalog/categories/${encodeURIComponent(slug)}`);
export const getServerBrands = () => catalogServerFetch<PublicBrand[]>("/catalog/brands");
export const getServerBrand = (slug: string, page = 1, pageSize = 12) =>
  catalogServerFetch<{ brand: Omit<PublicBrand, "productCount">; products: ProductListResponse }>(`/catalog/brands/${encodeURIComponent(slug)}${buildQuery({ page, pageSize })}`);
export const getServerSuppliers = () => catalogServerFetch<PublicSupplier[]>("/catalog/suppliers");
export const getServerSupplier = (slug: string, page = 1, pageSize = 12) =>
  catalogServerFetch<{ supplier: PublicSupplier; products: ProductListResponse }>(`/catalog/suppliers/${encodeURIComponent(slug)}${buildQuery({ page, pageSize })}`);
export const getServerMarketplaceStats = () => catalogServerFetch<MarketplaceStats>("/catalog/marketplace/stats");

// ---- Client helpers ---------------------------------------------------------
export const fetchProducts = (query: ProductQuery = {}) =>
  apiRequest<ProductListResponse>(`/catalog/products${buildQuery({ ...query })}`);
export const fetchBrands = () => apiRequest<PublicBrand[]>("/catalog/brands");
export const fetchSuppliers = () => apiRequest<PublicSupplier[]>("/catalog/suppliers");
export const fetchCategories = () => apiRequest<PublicCategory[]>("/catalog/categories");
export const fetchCompare = (slugs: string[]) =>
  apiRequest<{ items: PublicProduct[]; count: number }>(`/catalog/compare${buildQuery({ slugs: slugs.join(",") })}`);
export const fetchSearch = (query: ProductQuery & { q: string }) =>
  apiRequest<SearchResponse>(`/catalog/search${buildQuery({ ...query })}`);
export const fetchAllProductSlugs = async (): Promise<PublicProduct[]> => {
  const data = await fetchProducts({ pageSize: 50, page: 1 });
  return data.items;
};

/** Flattens the category tree returned by the API into a simple list. */
export function flattenCategories(nodes: PublicCategory[]): PublicCategory[] {
  const out: PublicCategory[] = [];
  const walk = (list: PublicCategory[]) => list.forEach((node) => { out.push(node); if (node.children?.length) walk(node.children); });
  walk(nodes ?? []);
  return out;
}

/** Human labels for base units stored on products. */
export const UNIT_LABELS: Record<string, string> = {
  PIECE: "عدد", KILOGRAM: "کیلوگرم", GRAM: "گرم", TON: "تن", LITER: "لیتر", MILLILITER: "میلی‌لیتر",
  BOX: "جعبه", PACK: "بسته", BAG: "کیسه", CARTON: "کارتن", SET: "مجموعه", OTHER: "سایر",
};
export function unitLabel(unit: string): string {
  return UNIT_LABELS[unit] ?? unit;
}
