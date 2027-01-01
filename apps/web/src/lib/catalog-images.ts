/**
 * Background images for the 18 root catalog categories.
 * Paths point to existing files under public/images/cataloog.
 * The map is keyed by the stable category slug and used as a fallback when
 * the database imageKey is empty, and by the category seed script.
 */
export const CATEGORY_IMAGE_BY_SLUG: Record<string, string> = {
  "flours-grains-starches": "/images/cataloog/flours-grains-starches.webp",
  "chocolate-cocoa": "/images/cataloog/chocolate-cocoa.webp",
  "sugars-syrups": "/images/cataloog/sugars-syrups.webp",
  "dairy-cream": "/images/cataloog/dairy-cream.webp",
  "oils-fats-margarine": "/images/cataloog/oils-fats-margarine.webp",
  "yeast-bread-improvers": "/images/cataloog/yeast-bread-improvers.webp",
  "additives-emulsifiers-stabilizers": "/images/cataloog/additives-emulsifiers-stabilizers.webp",
  "colors-flavors": "/images/cataloog/sugars-syrups.webp",
  "nuts-seeds-fruits": "/images/cataloog/nuts-seeds-fruits.webp",
  "fillings-creams-centers": "/images/cataloog/dairy-cream.webp",
  "gels-glazes-toppings-decor": "/images/cataloog/sugars-syrups.webp",
  "mixes-prepared-powders": "/images/cataloog/flours-grains-starches.webp",
  "eggs-egg-products": "/images/cataloog/dairy-cream.webp",
  "bakery-pastry-equipment": "/images/cataloog/yeast-bread-improvers.webp",
  "packaging-containers": "/images/cataloog/oils-fats-margarine.webp",
  "specialty-industrial-ingredients": "/images/cataloog/oils-fats-margarine.webp",
  "ingredients-special-products": "/images/cataloog/flours-grains-starches.webp",
  "workshop-hygiene-supplies": "/images/cataloog/workshop-hygiene-supplies.webp",
};

/** Resolves the category background image from DB imageKey or the slug map. */
export function getCategoryImageSrc(category: { slug: string; imageKey?: string | null }): string | null {
  const stored = category.imageKey?.trim();
  if (stored) return stored;
  return CATEGORY_IMAGE_BY_SLUG[category.slug] ?? null;
}
