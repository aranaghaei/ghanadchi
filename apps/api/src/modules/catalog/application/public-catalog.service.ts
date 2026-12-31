import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

type PublicProduct = {
  id: string;
  slug: string;
  name: string;
  shortDescription: string | null;
  description: string | null;
  baseUnit: string;
  brand: { name: string; slug: string } | null;
  category: { name: string; slug: string } | null;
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

function decimalToString(v: unknown): string {
  return (v as { toString(): string }).toString();
}

@Injectable()
export class PublicCatalogService {
  constructor(private readonly prisma: PrismaService) {}

  async listProducts(input: { q?: string; categorySlug?: string; storeSlug?: string; page?: number; pageSize?: number }) {
    const page = Math.max(1, input.page ?? 1);
    const pageSize = Math.min(50, Math.max(1, input.pageSize ?? 20));
    const baseWhere: Record<string, unknown> = {
      deletedAt: null,
      status: 'ACTIVE',
    };
    const activeOfferWhere: Record<string, unknown> = {
      deletedAt: null,
      status: 'ACTIVE',
      unitPrice: { not: null },
      store: { status: 'ACTIVE', organization: { status: 'ACTIVE' } },
    };

    const where: Record<string, unknown> = {
      ...baseWhere,
      offers: { some: activeOfferWhere },
    };
    if (input.q?.trim()) {
      const q = input.q.trim().slice(0, 100);
      where['OR'] = [
        { name: { contains: q, mode: 'insensitive' } },
        { shortDescription: { contains: q, mode: 'insensitive' } },
        { searchKeywords: { contains: q, mode: 'insensitive' } },
      ];
    }
    if (input.categorySlug?.trim()) {
      where['categories'] = { some: { category: { slug: input.categorySlug.trim(), isActive: true } } };
    }
    if (input.storeSlug?.trim()) {
      where['offers'] = { some: { ...activeOfferWhere, store: { slug: input.storeSlug.trim(), status: 'ACTIVE', organization: { status: 'ACTIVE' } } } };
    }

    const [total, products] = await this.prisma.$transaction([
      this.prisma.product.count({ where: where as any }),
      this.prisma.product.findMany({
        where: where as any,
        orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true, name: true, slug: true, shortDescription: true, description: true, baseUnit: true,
          brand: { select: { name: true, slug: true } },
          categories: { where: { isPrimary: true }, take: 1, select: { category: { select: { name: true, slug: true } } } },
          media: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }], take: 1, select: { id: true, storageKey: true, thumbnailKey: true, mediumKey: true, altText: true, sortOrder: true, isPrimary: true } },
          offers: {
            where: activeOfferWhere as any,
            orderBy: [{ unitPrice: 'asc' }],
            take: 1,
            select: {
              id: true, unitPrice: true, currency: true, minimumQuantity: true, maximumQuantity: true, quantityStep: true, priceType: true, isNegotiable: true, preparationDays: true, sellerSku: true,
              store: { select: { id: true, name: true, slug: true } },
              priceTiers: { orderBy: { minimumQuantity: 'asc' }, select: { minimumQuantity: true, maximumQuantity: true, unitPrice: true } },
              inventoryLevels: { select: { onHandQuantity: true, reservedQuantity: true } },
            },
          },
        },
      }),
    ]);

    const items = products
      .map((p) => this.mapProduct(p))
      .filter((p): p is PublicProduct => p !== null);
    return { items, total, page, pageSize };
  }

  async getProductBySlug(slug: string): Promise<PublicProduct> {
    const p = await this.prisma.product.findFirst({
      where: { slug, deletedAt: null, status: 'ACTIVE' },
      select: {
        id: true, name: true, slug: true, shortDescription: true, description: true, baseUnit: true,
        brand: { select: { name: true, slug: true } },
        categories: { where: { isPrimary: true }, take: 1, select: { category: { select: { name: true, slug: true } } } },
        media: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }], select: { id: true, storageKey: true, thumbnailKey: true, mediumKey: true, altText: true, sortOrder: true, isPrimary: true } },
        offers: {
          where: { deletedAt: null, status: 'ACTIVE', unitPrice: { not: null }, store: { status: 'ACTIVE', organization: { status: 'ACTIVE' } } },
          orderBy: [{ unitPrice: 'asc' }],
          take: 1,
          select: {
            id: true, unitPrice: true, currency: true, minimumQuantity: true, maximumQuantity: true, quantityStep: true, priceType: true, isNegotiable: true, preparationDays: true, sellerSku: true,
            store: { select: { id: true, name: true, slug: true } },
            priceTiers: { orderBy: { minimumQuantity: 'asc' }, select: { minimumQuantity: true, maximumQuantity: true, unitPrice: true } },
            inventoryLevels: { select: { onHandQuantity: true, reservedQuantity: true } },
          },
        },
      },
    });
    if (!p) throw new NotFoundException('محصول پیدا نشد.');
    const mapped = this.mapProduct(p);
    if (!mapped) throw new NotFoundException('این محصول در حال حاضر قابل خرید نیست.');
    return mapped;
  }

  private mapProduct(p: any): PublicProduct | null {
    const offer = p.offers?.[0];
    if (!offer) return null;
    const available = (offer.inventoryLevels ?? []).reduce((sum: number, lvl: any) => {
      return sum + (Number(lvl.onHandQuantity) - Number(lvl.reservedQuantity));
    }, 0);
    return {
      id: p.id,
      slug: p.slug,
      name: p.name,
      shortDescription: p.shortDescription,
      description: p.description,
      baseUnit: p.baseUnit,
      brand: p.brand ? { name: p.brand.name, slug: p.brand.slug } : null,
      category: p.categories?.[0]?.category ? { name: p.categories[0].category.name, slug: p.categories[0].category.slug } : null,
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
