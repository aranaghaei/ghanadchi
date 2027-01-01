"use server";

import { cookies } from "next/headers";
import { updateTag } from "next/cache";
import { API_BASE_URL } from "@/lib/api/client";
import { CATALOG_CACHE_TAGS } from "@/lib/api/catalog-server";

/**
 * Invalidates cached public category/brand/product data after an admin mutation.
 * The upstream admin endpoint is called with the current session cookies so only
 * an authorized admin can flush the public cache.
 */
export async function revalidateCategoriesCache(): Promise<boolean> {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore.getAll().map((item) => `${item.name}=${item.value}`).join("; ");
  try {
    const response = await fetch(`${API_BASE_URL}/admin/categories?includeInactive=true`, {
      headers: { accept: "application/json", cookie: cookieHeader },
      cache: "no-store",
    });
    if (!response.ok) return false;
  } catch {
    return false;
  }
  updateTag(CATALOG_CACHE_TAGS.categories);
  updateTag(CATALOG_CACHE_TAGS.products);
  updateTag(CATALOG_CACHE_TAGS.stats);
  return true;
}
