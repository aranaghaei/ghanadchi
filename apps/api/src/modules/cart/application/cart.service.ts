import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../../infrastructure/database/generated/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { lineTotalFor, resolveTierPrice } from '../../catalog/application/tier-pricing.js';

function toQtyString(v: string | number): string {
  const n = typeof v === 'number' ? v : Number(String(v).trim());
  if (!Number.isFinite(n) || n <= 0) throw new BadRequestException('Quantity must be greater than zero.');
  return n.toString();
}

@Injectable()
export class CartService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertStockAvailable(tx: Prisma.TransactionClient, offerId: string, sellerOrganizationId: string, quantity: number) {
    const levels = await tx.inventoryLevel.findMany({
      where: {
        offerId,
        warehouse: { organizationId: sellerOrganizationId, status: 'ACTIVE', deletedAt: null },
      },
      select: { onHandQuantity: true, reservedQuantity: true },
    });
    const available = levels.reduce((sum, level) => sum + Number(level.onHandQuantity) - Number(level.reservedQuantity), 0);
    if (levels.length === 0 || available + 1e-9 < quantity) {
      throw new ConflictException('Insufficient available stock.');
    }
  }

  private async getOrCreateCart(tx: Prisma.TransactionClient, orgId: string, userId: string) {
    const existing = await tx.cart.findFirst({ where: { buyerOrganizationId: orgId, status: 'ACTIVE' }, orderBy: { updatedAt: 'desc' }, select: { id: true } });
    if (existing) return existing.id;
    const created = await tx.cart.create({ data: { buyerOrganizationId: orgId, createdByUserId: userId, status: 'ACTIVE', currency: 'IRR' }, select: { id: true } });
    return created.id;
  }

  async getCart(orgId: string, userId: string) {
    return this.prisma.$transaction(async (tx) => {
      const cartId = await this.getOrCreateCart(tx, orgId, userId);
      return this.loadCart(tx, cartId, orgId);
    });
  }

  async addItem(orgId: string, userId: string, input: { offerId: string; quantity: string | number; note?: string }) {
    const qty = toQtyString(input.quantity);
    return this.prisma.$transaction(async (tx) => {
      const cartId = await this.getOrCreateCart(tx, orgId, userId);
      const offer = await tx.sellerOffer.findFirst({
        where: { id: input.offerId, deletedAt: null, status: 'ACTIVE', store: { status: 'ACTIVE', organization: { status: 'ACTIVE' } } },
        select: { id: true, currency: true, unitPrice: true, minimumQuantity: true, maximumQuantity: true, quantityStep: true, store: { select: { organizationId: true } }, product: { select: { name: true, slug: true } } },
      });
      if (!offer || offer.unitPrice == null) throw new NotFoundException('Offer is not available.');
      if (offer.currency !== 'IRR') throw new ConflictException('Unsupported offer currency.');

      const min = Number(offer.minimumQuantity.toString());
      const step = Number(offer.quantityStep.toString());
      const max = offer.maximumQuantity ? Number(offer.maximumQuantity.toString()) : null;
      const qn = Number(qty);
      if (qn < min) throw new BadRequestException(`Minimum quantity is ${offer.minimumQuantity.toString()}.`);
      if (max !== null && qn > max) throw new BadRequestException('Maximum quantity exceeded.');
      if (step > 0) {
        const rem = (qn - min) / step;
        if (Math.abs(rem - Math.round(rem)) > 1e-9) throw new BadRequestException('Quantity does not match quantity step.');
      }

      const existing = await tx.cartItem.findFirst({ where: { cartId, offerId: offer.id }, select: { id: true, quantity: true } });
      const nextQuantity = existing ? Number(existing.quantity.toString()) + qn : qn;
      if (existing) {
        const next = nextQuantity.toString();
        if (max !== null && nextQuantity > max) throw new BadRequestException('Maximum quantity exceeded.');
        await this.assertStockAvailable(tx, offer.id, offer.store.organizationId, nextQuantity);
        await tx.cartItem.update({ where: { id: existing.id }, data: { quantity: next as any, priceSnapshot: offer.unitPrice, currency: offer.currency, note: input.note?.trim() || null } });
      } else {
        await this.assertStockAvailable(tx, offer.id, offer.store.organizationId, qn);
        await tx.cartItem.create({ data: { cartId, offerId: offer.id, quantity: qty as any, priceSnapshot: offer.unitPrice, currency: offer.currency, note: input.note?.trim() || null } });
      }
      await tx.cart.update({ where: { id: cartId }, data: { updatedAt: new Date() } });
      return this.loadCart(tx, cartId, orgId);
    });
  }

  async updateItem(orgId: string, userId: string, itemId: string, quantity: string | number) {
    const qty = toQtyString(quantity);
    return this.prisma.$transaction(async (tx) => {
      const cartId = await this.getOrCreateCart(tx, orgId, userId);
      const item = await tx.cartItem.findFirst({ where: { id: itemId, cartId }, select: { id: true, offerId: true } });
      if (!item) throw new NotFoundException('Cart item not found.');
      const offer = await tx.sellerOffer.findUnique({ where: { id: item.offerId }, select: { id: true, minimumQuantity: true, maximumQuantity: true, quantityStep: true, store: { select: { organizationId: true } } } });
      if (!offer) throw new NotFoundException('Offer not found.');
      const min = Number(offer.minimumQuantity.toString());
      const step = Number(offer.quantityStep.toString());
      const max = offer.maximumQuantity ? Number(offer.maximumQuantity.toString()) : null;
      const qn = Number(qty);
      if (qn < min) throw new BadRequestException(`Minimum quantity is ${offer.minimumQuantity.toString()}.`);
      if (max !== null && qn > max) throw new BadRequestException('Maximum quantity exceeded.');
      if (step > 0) { const rem = (qn - min) / step; if (Math.abs(rem - Math.round(rem)) > 1e-9) throw new BadRequestException('Quantity does not match quantity step.'); }
      await this.assertStockAvailable(tx, offer.id, offer.store.organizationId, qn);
      await tx.cartItem.update({ where: { id: itemId }, data: { quantity: qty as any } });
      await tx.cart.update({ where: { id: cartId }, data: { updatedAt: new Date() } });
      return this.loadCart(tx, cartId, orgId);
    });
  }

  async removeItem(orgId: string, userId: string, itemId: string) {
    return this.prisma.$transaction(async (tx) => {
      const cartId = await this.getOrCreateCart(tx, orgId, userId);
      const item = await tx.cartItem.findFirst({ where: { id: itemId, cartId }, select: { id: true } });
      if (!item) throw new NotFoundException('Cart item not found.');
      await tx.cartItem.delete({ where: { id: itemId } });
      await tx.cart.update({ where: { id: cartId }, data: { updatedAt: new Date() } });
      return this.loadCart(tx, cartId, orgId);
    });
  }

  async clear(orgId: string, userId: string) {
    return this.prisma.$transaction(async (tx) => {
      const cartId = await this.getOrCreateCart(tx, orgId, userId);
      await tx.cartItem.deleteMany({ where: { cartId } });
      await tx.cart.update({ where: { id: cartId }, data: { updatedAt: new Date() } });
      return this.loadCart(tx, cartId, orgId);
    });
  }

  private async loadCart(tx: Prisma.TransactionClient, cartId: string, orgId: string) {
    const cart = await tx.cart.findFirst({
      where: { id: cartId, buyerOrganizationId: orgId },
      select: {
        id: true, currency: true, status: true, updatedAt: true,
        items: {
          orderBy: { addedAt: 'asc' },
          select: {
            id: true, quantity: true, note: true, priceSnapshot: true, currency: true,
            offer: {
              select: {
                id: true, sellerSku: true, unitPrice: true, currency: true, minimumQuantity: true, maximumQuantity: true, quantityStep: true, status: true, deletedAt: true,
                store: { select: { id: true, name: true, slug: true } },
                product: { select: { id: true, name: true, slug: true, baseUnit: true, media: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }], take: 1, select: { storageKey: true, thumbnailKey: true, mediumKey: true, altText: true } } } },
                priceTiers: { orderBy: { minimumQuantity: 'asc' }, select: { minimumQuantity: true, maximumQuantity: true, unitPrice: true } },
              },
            },
          },
        },
      },
    });
    if (!cart) throw new NotFoundException('Cart not found.');
    const offerIds = cart.items.map((item) => item.offer.id);
    const stockLevels = offerIds.length
      ? await tx.inventoryLevel.findMany({
          where: { offerId: { in: offerIds }, warehouse: { status: 'ACTIVE', deletedAt: null } },
          select: { offerId: true, onHandQuantity: true, reservedQuantity: true },
        })
      : [];
    const availableByOffer = new Map<string, number>();
    for (const level of stockLevels) {
      const current = availableByOffer.get(level.offerId) ?? 0;
      availableByOffer.set(level.offerId, current + Number(level.onHandQuantity) - Number(level.reservedQuantity));
    }
    const items = cart.items.map((item) => {
      const qtyString = item.quantity.toString();
      const basePrice = item.offer.unitPrice ?? item.priceSnapshot ?? 0n;
      // Tier price is always resolved on the server from persisted tiers.
      const unitPrice = resolveTierPrice(basePrice, item.offer.priceTiers ?? [], qtyString) ?? basePrice;
      const lineTotal = lineTotalFor(unitPrice, qtyString);
      const available = item.offer.status === 'ACTIVE' && !item.offer.deletedAt;
      return {
        id: item.id,
        quantity: item.quantity.toString(),
        note: item.note,
        currency: item.currency,
        unitPrice: unitPrice.toString(),
        lineTotal: lineTotal.toString(),
        available,
        availableQuantity: Math.max(0, availableByOffer.get(item.offer.id) ?? 0).toString(),
        offerId: item.offer.id,
        productName: item.offer.product.name,
        productSlug: item.offer.product.slug,
        baseUnit: item.offer.product.baseUnit,
        storeName: item.offer.store.name,
        storeSlug: item.offer.store.slug,
        sellerSku: item.offer.sellerSku,
        minQuantity: item.offer.minimumQuantity.toString(),
        maxQuantity: item.offer.maximumQuantity?.toString() ?? null,
        quantityStep: item.offer.quantityStep.toString(),
        offer: {
          id: item.offer.id,
          minimumQuantity: item.offer.minimumQuantity.toString(),
          maximumQuantity: item.offer.maximumQuantity?.toString() ?? null,
          quantityStep: item.offer.quantityStep.toString(),
        },
        product: {
          id: item.offer.product.id,
          name: item.offer.product.name,
          slug: item.offer.product.slug,
          baseUnit: item.offer.product.baseUnit,
          image: item.offer.product.media[0] ?? null,
        },
        store: item.offer.store,
      };
    });
    const subtotal = items.filter((i) => i.available).reduce((sum, i) => sum + BigInt(i.lineTotal), 0n);
    return { id: cart.id, currency: cart.currency, status: cart.status, updatedAt: cart.updatedAt, items, subtotal: subtotal.toString(), total: subtotal.toString() };
  }
}

