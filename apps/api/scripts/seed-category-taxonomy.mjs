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
          sortOrder: item.sortOrder, isActive: item.isActive },
        update: { name: item.nameFa, nameEn: item.nameEn, description: item.description,
          seoTitle: item.seoTitle, seoDescription: item.seoDescription, iconKey: item.iconKey,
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
