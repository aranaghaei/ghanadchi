import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaService } from '../dist/infrastructure/database/prisma.service.js';

const here = dirname(fileURLToPath(import.meta.url));
const taxonomy = JSON.parse(await readFile(resolve(here, '../prisma/seed/category-taxonomy.json'), 'utf8'));
const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL is not configured.');
if (!Array.isArray(taxonomy) || taxonomy.length !== 237) throw new Error('Taxonomy integrity check failed. Expected 237 categories.');
const roots = taxonomy.filter((item) => item.parentSlug === null);
if (roots.length !== 18) throw new Error('Taxonomy integrity check failed. Expected 18 root categories.');
const slugs = new Set(taxonomy.map((item) => item.slug));
if (slugs.size !== taxonomy.length || taxonomy.some((item) => item.parentSlug && !slugs.has(item.parentSlug))) {
  throw new Error('Taxonomy contains duplicate slugs or missing parents.');
}

// Stable slug-to-image mapping for the 18 root categories (existing files under public/images/cataloog).
const ROOT_CATEGORY_IMAGES = {
  'flours-grains-starches': '/images/cataloog/flours-grains-starches.webp',
  'chocolate-cocoa': '/images/cataloog/chocolate-cocoa.webp',
  'sugars-syrups': '/images/cataloog/sugars-syrups.webp',
  'dairy-cream': '/images/cataloog/dairy-cream.webp',
  'oils-fats-margarine': '/images/cataloog/oils-fats-margarine.webp',
  'yeast-bread-improvers': '/images/cataloog/yeast-bread-improvers.webp',
  'additives-emulsifiers-stabilizers': '/images/cataloog/additives-emulsifiers-stabilizers.webp',
  'colors-flavors': '/images/cataloog/sugars-syrups.webp',
  'nuts-seeds-fruits': '/images/cataloog/nuts-seeds-fruits.webp',
  'fillings-creams-centers': '/images/cataloog/dairy-cream.webp',
  'gels-glazes-toppings-decor': '/images/cataloog/sugars-syrups.webp',
  'mixes-prepared-powders': '/images/cataloog/flours-grains-starches.webp',
  'eggs-egg-products': '/images/cataloog/dairy-cream.webp',
  'bakery-pastry-equipment': '/images/cataloog/yeast-bread-improvers.webp',
  'packaging-containers': '/images/cataloog/oils-fats-margarine.webp',
  'specialty-industrial-ingredients': '/images/cataloog/oils-fats-margarine.webp',
  'ingredients-special-products': '/images/cataloog/flours-grains-starches.webp',
  'workshop-hygiene-supplies': '/images/cataloog/workshop-hygiene-supplies.webp',
};

const prisma = new PrismaService();
await prisma.$connect();
try {
  const ids = new Map();
  await prisma.$transaction(async (tx) => {
    // Upsert roots first, then children so every parent FK is resolved.
    for (const item of taxonomy.filter((entry) => entry.parentSlug === null)) {
      const row = await tx.category.upsert({
        where: { slug: item.slug },
        create: { name: item.nameFa, nameEn: item.nameEn, slug: item.slug, description: item.description,
          seoTitle: item.seoTitle, seoDescription: item.seoDescription, iconKey: item.iconKey,
          imageKey: ROOT_CATEGORY_IMAGES[item.slug] ?? null,
          sortOrder: item.sortOrder, isActive: item.isActive },
        update: { name: item.nameFa, nameEn: item.nameEn, description: item.description,
          seoTitle: item.seoTitle, seoDescription: item.seoDescription, iconKey: item.iconKey,
          imageKey: ROOT_CATEGORY_IMAGES[item.slug] ?? null,
          sortOrder: item.sortOrder, isActive: item.isActive },
        select: { id: true },
      });
      ids.set(item.slug, row.id);
    }
    for (const item of taxonomy.filter((entry) => entry.parentSlug !== null)) {
      const parentId = ids.get(item.parentSlug) ?? (await tx.category.findUnique({ where: { slug: item.parentSlug }, select: { id: true } }))?.id;
      if (!parentId) throw new Error(`Parent category not found for ${item.slug}`);
      const row = await tx.category.upsert({
        where: { slug: item.slug },
        create: { name: item.nameFa, nameEn: item.nameEn, slug: item.slug, parentId,
          description: item.description, seoTitle: item.seoTitle, seoDescription: item.seoDescription,
          iconKey: item.iconKey, sortOrder: item.sortOrder, isActive: item.isActive },
        update: { name: item.nameFa, nameEn: item.nameEn, parentId, description: item.description,
          seoTitle: item.seoTitle, seoDescription: item.seoDescription, iconKey: item.iconKey,
          sortOrder: item.sortOrder, isActive: item.isActive },
        select: { id: true },
      });
      ids.set(item.slug, row.id);
    }
  }, { timeout: 30000 });
  console.log(`Category taxonomy seeded successfully: ${roots.length} roots, ${taxonomy.length - roots.length} children, ${taxonomy.length} total.`);
} finally {
  await prisma.$disconnect();
}
