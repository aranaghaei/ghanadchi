import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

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

export type ProductQuery = {
  q?: string;
  categorySlug?: string;
  brandSlug?: string;
  storeSlug?: string;
  minPrice?: string;
  maxPrice?: string;
  attributeName?: string;
  attributeValue?: string;
  sort?: string;
  page?: number;
  pageSize?: number;
};

function decimalToString(v: unknown): string {
  return (v as { toString(): string }).toString();
}

function parseTomanPrice(raw: string | undefined): bigint | null {
  if (!raw) return null;
  const clean = raw.trim();
  if (!/^\d{1,15}$/.test(clean)) return null;
  return BigInt(clean) * 10n;
}

const PRODUCT_SELECT = {
  id: true,
  name: true,
  slug: true,
  shortDescription: true,
  description: true,
  baseUnit: true,
  createdAt: true,
  brand: { select: { id: true, name: true, slug: true } },
  categories: {
    orderBy: [{ isPrimary: 'desc' as const }],
    select: { isPrimary: true, category: { select: { id: true, name: true, slug: true } } },
  },
  attributes: { orderBy: { sortOrder: 'asc' as const }, select: { name: true, value: true, unit: true } },
  media: { orderBy: [{ isPrimary: 'desc' as const }, { sortOrder: 'asc' as const }], take: 1, select: { id: true, storageKey: true, thumbnailKey: true, mediumKey: true, altText: true, sortOrder: true, isPrimary: true } },
  offers: {
    where: {
      deletedAt: null,
      status: 'ACTIVE' as const,
      unitPrice: { not: null },
      store: { status: 'ACTIVE' as const, organization: { status: 'ACTIVE' as const } },
    },
    orderBy: [{ unitPrice: 'asc' as const }],
    take: 1,
    select: {
      id: true,
      unitPrice: true,
      currency: true,
      minimumQuantity: true,
      maximumQuantity: true,
      quantityStep: true,
      priceType: true,
      isNegotiable: true,
      preparationDays: true,
      sellerSku: true,
      store: { select: { id: true, name: true, slug: true } },
      priceTiers: { orderBy: { minimumQuantity: 'asc' as const }, select: { minimumQuantity: true, maximumQuantity: true, unitPrice: true } },
      inventoryLevels: { select: { onHandQuantity: true, reservedQuantity: true } },
    },
  },
};

@Injectable()
export class PublicCatalogService {
  constructor(private readonly prisma: PrismaService) {}

  private activeOfferWhere(storeSlug?: string) {
    return {
      deletedAt: null,
      status: 'ACTIVE',
      unitPrice: { not: null },
      store: {
        status: 'ACTIVE',
        organization: { status: 'ACTIVE', deletedAt: null },
        ...(storeSlug?.trim() ? { slug: storeSlug.trim() } : {}),
      },
    };
  }

  private async resolveCategorySlugs(slug: string): Promise<string[]> {
    const categories = await this.prisma.category.findMany({
      where: { isActive: true },
      select: { id: true, slug: true, parentId: true },
    });
    const root = categories.find((c) => c.slug === slug);
    if (!root) return [slug];
    const ids = new Set<string>([root.id]);
    let added = true;
    while (added) {
      added = false;
      for (const c of categories) {
        if (c.parentId && ids.has(c.parentId) && !ids.has(c.id)) {
          ids.add(c.id);
          added = true;
        }
      }
    }
    return categories.filter((c) => ids.has(c.id)).map((c) => c.slug);
  }

  private buildWhere(input: ProductQuery, categorySlugs?: string[] | null) {
    const activeOffer = this.activeOfferWhere(input.storeSlug);
    const where: Record<string, unknown> = {
      deletedAt: null,
      status: 'ACTIVE',
      offers: { some: activeOffer },
    };
    if (input.q?.trim()) {
      const q = input.q.trim().slice(0, 100);
      where['OR'] = [
        { name: { contains: q, mode: 'insensitive' } },
        { shortDescription: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
        { searchKeywords: { contains: q, mode: 'insensitive' } },
        { brand: { name: { contains: q, mode: 'insensitive' } } },
        { categories: { some: { category: { name: { contains: q, mode: 'insensitive' } } } } },
        { offers: { some: { ...activeOffer, store: { ...(activeOffer.store as Record<string, unknown>), name: { contains: q, mode: 'insensitive' } } } } },
      ];
    }
    if (input.categorySlug?.trim()) {
      const slugs = categorySlugs ?? [input.categorySlug.trim()];
      where['categories'] = { some: { category: { slug: { in: slugs }, isActive: true } } };
    }
    if (input.brandSlug?.trim()) {
      where['brand'] = { slug: input.brandSlug.trim(), isActive: true };
    }
    if (input.attributeName?.trim() && input.attributeValue?.trim()) {
      where['attributes'] = {
        some: {
          name: { contains: input.attributeName.trim().slice(0, 120), mode: 'insensitive' },
          value: { contains: input.attributeValue.trim().slice(0, 500), mode: 'insensitive' },
        },
      };
    }
    const minPrice = parseTomanPrice(input.minPrice);
    const maxPrice = parseTomanPrice(input.maxPrice);
    if (minPrice !== null || maxPrice !== null) {
      const offerFilter: Record<string, unknown> = { ...activeOffer };
      offerFilter['unitPrice'] = {
        not: null,
        ...(minPrice !== null ? { gte: minPrice } : {}),
        ...(maxPrice !== null ? { lte: maxPrice } : {}),
      };
      where['offers'] = { some: offerFilter };
    }
    return where;
  }

  async listProducts(input: ProductQuery) {
    const page = Math.max(1, input.page ?? 1);
    const pageSize = Math.min(50, Math.max(1, input.pageSize ?? 20));
    const categorySlugs = input.categorySlug?.trim()
      ? await this.resolveCategorySlugs(input.categorySlug.trim())
      : null;
    const where = this.buildWhere(input, categorySlugs);
    const sort = input.sort ?? 'newest';

    // Price sorting depends on the cheapest active offer, so it is resolved
    // after fetching the filtered set. Other sorts stay database-paginated.
    if (sort === 'price_asc' || sort === 'price_desc' || sort === 'name_asc') {
      const [total, products] = await this.prisma.$transaction([
        this.prisma.product.count({ where: where as any }),
        this.prisma.product.findMany({ where: where as any, take: 500, select: PRODUCT_SELECT as any }),
      ]);
      const mapped = products.map((p) => this.mapProduct(p)).filter((p): p is PublicProduct => p !== null);
      if (sort === 'name_asc') mapped.sort((a, b) => a.name.localeCompare(b.name, 'fa'));
      else if (sort === 'price_asc') mapped.sort((a, b) => Number(BigInt(a.offer.unitPrice ?? '0') - BigInt(b.offer.unitPrice ?? '0')));
      else mapped.sort((a, b) => Number(BigInt(b.offer.unitPrice ?? '0') - BigInt(a.offer.unitPrice ?? '0')));
      const items = mapped.slice((page - 1) * pageSize, page * pageSize);
      return { items, total, page, pageSize };
    }

    const orderBy = sort === 'oldest' ? [{ createdAt: 'asc' as const }] : [{ publishedAt: 'desc' as const }, { createdAt: 'desc' as const }];
    const [total, products] = await this.prisma.$transaction([
      this.prisma.product.count({ where: where as any }),
      this.prisma.product.findMany({ where: where as any, orderBy, skip: (page - 1) * pageSize, take: pageSize, select: PRODUCT_SELECT as any }),
    ]);
    const items = products.map((p) => this.mapProduct(p)).filter((p): p is PublicProduct => p !== null);
    return { items, total, page, pageSize };
  }

  async getProductBySlug(slug: string): Promise<PublicProduct> {
    const p = await this.prisma.product.findFirst({
      where: { slug, deletedAt: null, status: 'ACTIVE' },
      select: PRODUCT_SELECT as never,
    });
    if (!p) throw new NotFoundException('محصول پیدا نشد.');
    const mapped = this.mapProduct(p);
    if (!mapped) throw new NotFoundException('این محصول در حال حاضر قابل خرید نیست.');
    return mapped;
  }

  async getProductsBySlugs(slugs: string[]): Promise<PublicProduct[]> {
    const clean = [...new Set(slugs.map((s) => s.trim()).filter(Boolean))].slice(0, 50);
    if (clean.length === 0) return [];
    const products = await this.prisma.product.findMany({
      where: { slug: { in: clean }, deletedAt: null, status: 'ACTIVE' },
      select: PRODUCT_SELECT as never,
    });
    const mapped = products.map((p) => this.mapProduct(p)).filter((p): p is PublicProduct => p !== null);
    const bySlug = new Map(mapped.map((p) => [p.slug, p]));
    return clean.map((slug) => bySlug.get(slug)).filter((p): p is PublicProduct => Boolean(p));
  }

  async compareProducts(slugs: string[]) {
    const items = await this.getProductsBySlugs(slugs.slice(0, 4));
    return { items, count: items.length };
  }

  async listBrands() {
    const rows = await this.prisma.brand.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      select: {
        id: true, name: true, slug: true, description: true, originCountry: true, website: true, logoKey: true,
        _count: { select: { products: { where: { status: 'ACTIVE', deletedAt: null } } } },
      },
    });
    return rows.map((row) => ({
      id: row.id, slug: row.slug, name: row.name, description: row.description,
      originCountry: row.originCountry, website: row.website, logoKey: row.logoKey,
      productCount: row._count.products,
    }));
  }

  async getBrandBySlug(slug: string, page = 1, pageSize = 12) {
    const brand = await this.prisma.brand.findFirst({
      where: { slug, isActive: true },
      select: { id: true, name: true, slug: true, description: true, originCountry: true, website: true, logoKey: true },
    });
    if (!brand) throw new NotFoundException('برند پیدا نشد.');
    const products = await this.listProducts({ brandSlug: slug, page, pageSize, sort: 'newest' });
    return { brand, products };
  }

  async listSuppliers() {
    const rows = await this.prisma.sellerStore.findMany({
      where: { status: 'ACTIVE', organization: { status: 'ACTIVE', deletedAt: null } },
      orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
      select: {
        id: true, name: true, slug: true, description: true, supportPhone: true, supportEmail: true,
        ratingAverage: true, ratingCount: true, publishedAt: true,
        organization: {
          select: {
            name: true, type: true, description: true,
            addresses: { orderBy: [{ isDefault: 'desc' }], take: 1, select: { province: true, city: true } },
          },
        },
        _count: { select: { offers: { where: { status: 'ACTIVE', deletedAt: null, product: { status: 'ACTIVE', deletedAt: null } } } } },
      },
    });
    return rows.map((row) => ({
      id: row.id, slug: row.slug, name: row.name, organizationName: row.organization.name,
      description: row.description ?? row.organization.description,
      city: row.organization.addresses[0]?.city ?? null,
      province: row.organization.addresses[0]?.province ?? null,
      businessType: row.organization.type,
      rating: Number(row.ratingAverage ?? 0), ratingCount: row.ratingCount,
      productCount: row._count.offers, verified: true,
      supportPhone: row.supportPhone, supportEmail: row.supportEmail, publishedAt: row.publishedAt,
    }));
  }

  async getSupplierBySlug(slug: string, page = 1, pageSize = 12) {
    const store = await this.prisma.sellerStore.findFirst({
      where: { slug, status: 'ACTIVE', organization: { status: 'ACTIVE', deletedAt: null } },
      select: {
        id: true, name: true, slug: true, description: true, supportPhone: true, supportEmail: true,
        ratingAverage: true, ratingCount: true, publishedAt: true,
        organization: {
          select: {
            name: true, legalName: true, type: true, description: true, website: true,
            addresses: { orderBy: [{ isDefault: 'desc' }], take: 1, select: { province: true, city: true, addressLine: true } },
          },
        },
      },
    });
    if (!store) throw new NotFoundException('تأمین‌کننده پیدا نشد.');
    const products = await this.listProducts({ storeSlug: slug, page, pageSize, sort: 'newest' });
    return {
      supplier: {
        id: store.id, slug: store.slug, name: store.name, organizationName: store.organization.name,
        description: store.description ?? store.organization.description,
        city: store.organization.addresses[0]?.city ?? null,
        province: store.organization.addresses[0]?.province ?? null,
        businessType: store.organization.type,
        rating: Number(store.ratingAverage ?? 0), ratingCount: store.ratingCount,
        productCount: products.total, verified: true,
        supportPhone: store.supportPhone, supportEmail: store.supportEmail, publishedAt: store.publishedAt,
      },
      products,
    };
  }

  async marketplaceStats() {
    const [products, categories, brands, suppliers] = await Promise.all([
      this.prisma.product.count({
        where: {
          deletedAt: null, status: 'ACTIVE',
          offers: { some: { deletedAt: null, status: 'ACTIVE', unitPrice: { not: null }, store: { status: 'ACTIVE', organization: { status: 'ACTIVE', deletedAt: null } } } },
        },
      }),
      this.prisma.category.count({ where: { isActive: true } }),
      this.prisma.brand.count({ where: { isActive: true } }),
      this.prisma.sellerStore.count({ where: { status: 'ACTIVE', organization: { status: 'ACTIVE', deletedAt: null } } }),
    ]);
    return { productsCount: products, categoriesCount: categories, brandsCount: brands, suppliersCount: suppliers };
  }

  async search(input: ProductQuery) {
    const q = input.q?.trim().slice(0, 100) ?? '';
    const products = await this.listProducts({ ...input, q, pageSize: input.pageSize ?? 12 });
    const [categories, brands, suppliers] = q
      ? await Promise.all([
          this.prisma.category.findMany({
            where: { isActive: true, OR: [{ name: { contains: q, mode: 'insensitive' } }, { description: { contains: q, mode: 'insensitive' } }] },
            take: 6, orderBy: { sortOrder: 'asc' },
            select: { id: true, name: true, slug: true, description: true, iconKey: true, parent: { select: { name: true, slug: true } }, _count: { select: { products: true } } },
          }),
          this.prisma.brand.findMany({
            where: { isActive: true, OR: [{ name: { contains: q, mode: 'insensitive' } }, { description: { contains: q, mode: 'insensitive' } }, { originCountry: { contains: q, mode: 'insensitive' } }] },
            take: 6,
            select: { id: true, name: true, slug: true, description: true, originCountry: true, _count: { select: { products: { where: { status: 'ACTIVE', deletedAt: null } } } } },
          }),
          this.prisma.sellerStore.findMany({
            where: { status: 'ACTIVE', organization: { status: 'ACTIVE', deletedAt: null }, OR: [{ name: { contains: q, mode: 'insensitive' } }, { description: { contains: q, mode: 'insensitive' } }, { organization: { name: { contains: q, mode: 'insensitive' } } }] },
            take: 6,
            select: { id: true, name: true, slug: true, description: true, organization: { select: { type: true, addresses: { take: 1, select: { city: true } } } } },
          }),
        ])
      : [[], [], []];
    return {
      query: q,
      products,
      categories: categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug, description: c.description, iconKey: c.iconKey, parent: c.parent ? { name: c.parent.name, slug: c.parent.slug } : null, productCount: c._count.products })),
      brands: brands.map((b) => ({ id: b.id, name: b.name, slug: b.slug, description: b.description, originCountry: b.originCountry, productCount: b._count.products })),
      suppliers: suppliers.map((s) => ({ id: s.id, name: s.name, slug: s.slug, description: s.description, businessType: s.organization.type, city: s.organization.addresses[0]?.city ?? null })),
      totalResults: products.total,
    };
  }

  private mapProduct(p: any): PublicProduct | null {
    const offer = p.offers?.[0];
    if (!offer) return null;
    const available = (offer.inventoryLevels ?? []).reduce((sum: number, lvl: any) => sum + (Number(lvl.onHandQuantity) - Number(lvl.reservedQuantity)), 0);
    const cats = (p.categories ?? []).map((pc: any) => ({ id: pc.category.id, name: pc.category.name, slug: pc.category.slug, isPrimary: pc.isPrimary }));
    const primary = cats.find((c: any) => c.isPrimary) ?? cats[0] ?? null;
    return {
      id: p.id,
      slug: p.slug,
      name: p.name,
      shortDescription: p.shortDescription,
      description: p.description,
      baseUnit: p.baseUnit,
      createdAt: p.createdAt instanceof Date ? p.createdAt.toISOString() : String(p.createdAt),
      brand: p.brand ? { id: p.brand.id, name: p.brand.name, slug: p.brand.slug } : null,
      category: primary ? { id: primary.id, name: primary.name, slug: primary.slug } : null,
      categories: cats,
      attributes: (p.attributes ?? []).map((a: any) => ({ name: a.name, value: a.value, unit: a.unit })),
      images: (p.media ?? []).map((m: any) => ({ id: m.id, storageKey: m.storageKey, thumbnailKey: m.thumbnailKey, mediumKey: m.mediumKey, altText: m.altText, sortOrder: m.sortOrder, isPrimary: m.isPrimary })),
      offer: {
        id: offer.id,
        unitPrice: offer.unitPrice != null ? offer.unitPrice.toString() : null,
        currency: offer.currency,
        minimumQuantity: decimalToString(offer.minimumQuantity),
        maximumQuantity: offer.maximumQuantity != null ? decimalToString(offer.maximumQuantity) : null,
        quantityStep: decimalToString(offer.quantityStep),
        priceType: offer.priceType,
        isNegotiable: offer.isNegotiable,
        preparationDays: offer.preparationDays,
        sellerSku: offer.sellerSku,
        store: { id: offer.store.id, name: offer.store.name, slug: offer.store.slug },
        priceTiers: (offer.priceTiers ?? []).map((t: any) => ({ minimumQuantity: decimalToString(t.minimumQuantity), maximumQuantity: t.maximumQuantity != null ? decimalToString(t.maximumQuantity) : null, unitPrice: t.unitPrice.toString() })),
        availableQuantity: Math.max(0, available).toString(),
      },
    };
  }
}
