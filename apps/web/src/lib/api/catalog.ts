import { apiRequest } from "./client";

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
  imageKey?: string | null;
  parentId?: string | null;
  parent?: { id: string; name: string; slug: string } | null;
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
  categories: Array<{ id: string; name: string; slug: string; description: string | null; iconKey: string | null; parent?: { name: string; slug: string } | null; productCount: number }>;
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

export class NotFoundError extends Error {
  constructor() { super("NOT_FOUND"); this.name = "NotFoundError"; }
}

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
export type FlatCategory = PublicCategory & { depth: number };

/** Flattens the category tree and keeps each node's depth for indented selects. */
export function flattenCategoriesWithDepth(nodes: PublicCategory[], depth = 0): FlatCategory[] {
  const out: FlatCategory[] = [];
  for (const node of nodes ?? []) {
    out.push({ ...node, depth });
    if (node.children?.length) out.push(...flattenCategoriesWithDepth(node.children, depth + 1));
  }
  return out;
}

export function flattenCategories(nodes: PublicCategory[]): PublicCategory[] {
  const out: PublicCategory[] = [];
  const walk = (list: PublicCategory[]) => list.forEach((node) => { out.push(node); if (node.children?.length) walk(node.children); });
  walk(nodes ?? []);
  return out;
}

/** Total active products in a category and all of its descendants. */
export function countCategoryTreeProducts(node: PublicCategory): number {
  return (node._count?.products ?? 0) + (node.children ?? []).reduce((sum, child) => sum + countCategoryTreeProducts(child), 0);
}

/** Human labels for base units stored on products. */
export const UNIT_LABELS: Record<string, string> = {
  PIECE: "عدد", KILOGRAM: "کیلوگرم", GRAM: "گرم", TON: "تن", LITER: "لیتر", MILLILITER: "میلی‌لیتر",
  BOX: "جعبه", PACK: "بسته", BAG: "کیسه", CARTON: "کارتن", SET: "مجموعه", OTHER: "سایر",
};
export function unitLabel(unit: string): string {
  return UNIT_LABELS[unit] ?? unit;
}
