import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { Prisma } from '../../../infrastructure/database/generated/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { NotificationsService } from '../../notifications/application/notifications.service.js';
import { lineTotalFor, resolveTierPrice } from '../../catalog/application/tier-pricing.js';

const PAYER_ROLES = new Set(['OWNER', 'ADMIN', 'BUYER', 'PURCHASING_MANAGER', 'FINANCE_MANAGER']);

type CheckoutInput = {
  organizationId: string;
  organizationRole: string;
  userId: string;
  idempotencyKey: string;
  shippingAddressId: string;
  billingAddressId?: string;
  notes?: string;
};

@Injectable()
export class BuyerCheckoutService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async preview(organizationId: string, userId: string) {
    return this.prisma.$transaction(async (tx) => {
      const cart = await this.loadActiveCart(tx, organizationId, userId);
      return this.buildPreview(tx, cart);
    });
  }

  async checkout(input: CheckoutInput) {
    if (!PAYER_ROLES.has(input.organizationRole)) throw new ForbiddenException('This organization role cannot place orders.');
    const key = input.idempotencyKey?.trim();
    if (!key || key.length > 120 || !/^[A-Za-z0-9._:-]{8,120}$/.test(key)) {
      throw new ConflictException('A valid Idempotency-Key header is required.');
    }

    const existing = await this.prisma.order.findFirst({
      where: { buyerOrganizationId: input.organizationId, checkoutIdempotencyKey: key },
      select: { id: true, orderNumber: true, status: true, totalAmount: true, currency: true },
    });
    if (existing) return { ...existing, totalAmount: existing.totalAmount.toString(), reused: true };

    let sellerTargets: Array<{ organizationId: string; name: string }> = [];
    const result = await this.prisma.$transaction(async (tx) => {
      const cart = await this.loadActiveCart(tx, input.organizationId, input.userId, true);
      if (cart.items.length === 0) throw new BadRequestException('Cart is empty.');

      const shipping = await tx.organizationAddress.findFirst({ where: { id: input.shippingAddressId, organizationId: input.organizationId }, select: { id: true, title: true, recipient: true, phone: true, province: true, city: true, district: true, postalCode: true, addressLine: true } });
      if (!shipping) throw new NotFoundException('Shipping address not found.');
      const billing = input.billingAddressId
        ? await tx.organizationAddress.findFirst({ where: { id: input.billingAddressId, organizationId: input.organizationId }, select: { id: true, title: true, recipient: true, phone: true, province: true, city: true, district: true, postalCode: true, addressLine: true } })
        : shipping;
      if (!billing) throw new NotFoundException('Billing address not found.');

      // Lock cart row to serialize checkout.
      await tx.$queryRaw`SELECT "id" FROM "carts" WHERE "id" = ${cart.id}::uuid FOR UPDATE`;

      // Re-check idempotency under lock.
      const dup = await tx.order.findFirst({ where: { buyerOrganizationId: input.organizationId, checkoutIdempotencyKey: key }, select: { id: true, orderNumber: true, status: true, totalAmount: true, currency: true } });
      if (dup) return { ...dup, totalAmount: dup.totalAmount.toString(), reused: true };

      // Group by store and validate offers.
      const groups = new Map<string, typeof cart.items>();
      for (const item of cart.items) {
        const arr = groups.get(item.offer.storeId) ?? [];
        arr.push(item);
        groups.set(item.offer.storeId, arr);
      }

      let subtotal = 0n;
      const preparedItems: Array<any> = [];
      for (const item of cart.items) {
        const offer = item.offer;
        if (offer.status !== 'ACTIVE' || offer.deletedAt || !offer.store || offer.store.status !== 'ACTIVE' || offer.store.organization.status !== 'ACTIVE') {
          throw new ConflictException(`Offer is no longer available for ${offer.product.name}.`);
        }
        if (offer.currency !== 'IRR' || offer.unitPrice == null) throw new ConflictException(`Offer price is not available for ${offer.product.name}.`);
        const qtyNum = Number(item.quantity.toString());
        const min = Number(offer.minimumQuantity.toString());
        const max = offer.maximumQuantity ? Number(offer.maximumQuantity.toString()) : null;
        const step = Number(offer.quantityStep.toString());
        if (qtyNum < min) throw new BadRequestException(`Minimum quantity for ${offer.product.name} is ${offer.minimumQuantity.toString()}.`);
        if (max !== null && qtyNum > max) throw new BadRequestException(`Maximum quantity exceeded for ${offer.product.name}.`);
        if (step > 0) { const rem = (qtyNum - min) / step; if (Math.abs(rem - Math.round(rem)) > 1e-9) throw new BadRequestException(`Quantity step mismatch for ${offer.product.name}.`); }

        // Wholesale tier price is resolved server-side; the client never supplies prices.
        const unitPrice = resolveTierPrice(offer.unitPrice, offer.priceTiers ?? [], item.quantity.toString()) ?? offer.unitPrice;
        const lineSubtotal = lineTotalFor(unitPrice, item.quantity.toString());
        subtotal += lineSubtotal;
        preparedItems.push({ item, offer, unitPrice, qtyNum, lineSubtotal });
      }

      const orderNumber = await this.nextOrderNumber(tx);
      const order = await tx.order.create({
        data: {
          buyerOrganizationId: input.organizationId,
          createdByUserId: input.userId,
          orderNumber,
          status: 'PENDING_CONFIRMATION',
          currency: 'IRR',
          subtotalAmount: subtotal,
          discountAmount: 0n,
          shippingAmount: 0n,
          taxAmount: 0n,
          totalAmount: subtotal,
          customerNote: input.notes?.trim() || null,
          sourceCartId: cart.id,
          checkoutIdempotencyKey: key,
          shippingAddressSnapshot: this.addressSnapshot(shipping) as any,
          billingAddressSnapshot: this.addressSnapshot(billing) as any,
        },
        select: { id: true, orderNumber: true, status: true, totalAmount: true, currency: true },
      });

      await tx.orderStatusHistory.create({ data: { orderId: order.id, fromStatus: null, toStatus: 'PENDING_CONFIRMATION', changedByUserId: input.userId, note: 'Order created from checkout.' } });

      const sellerOrderIds = new Map<string, string>();
      for (const [storeId, items] of groups.entries()) {
        const sellerSubtotal = items.reduce((sum, i) => {
          const p = preparedItems.find((x) => x.item.id === i.id);
          return sum + (p?.lineSubtotal ?? 0n);
        }, 0n);
        const sellerOrderNumber = `${orderNumber}-${(sellerOrderIds.size + 1).toString().padStart(2, '0')}`;
        const so = await tx.sellerOrder.create({
          data: {
            orderId: order.id,
            storeId,
            sellerOrderNumber,
            status: 'PENDING_CONFIRMATION',
            currency: 'IRR',
            subtotalAmount: sellerSubtotal,
            discountAmount: 0n,
            shippingAmount: 0n,
            taxAmount: 0n,
            totalAmount: sellerSubtotal,
            customerNote: input.notes?.trim() || null,
          },
          select: { id: true },
        });
        sellerOrderIds.set(storeId, so.id);
      }

      for (const p of preparedItems) {
        const sellerOrderId = sellerOrderIds.get(p.offer.storeId)!;
        const orderItem = await tx.orderItem.create({
          data: {
            sellerOrderId,
            offerId: p.offer.id,
            productTitle: p.offer.product.name,
            sellerSku: p.offer.sellerSku,
            productUnit: p.offer.product.baseUnit,
            quantity: p.item.quantity,
            unitPrice: p.unitPrice,
            currency: 'IRR',
            discountAmount: 0n,
            taxAmount: 0n,
            lineTotalAmount: p.lineSubtotal,
            
          },
          select: { id: true },
        });

        // Reserve stock in a default/first active warehouse for the seller org.
        const warehouse = await tx.warehouse.findFirst({
          where: { organizationId: p.offer.store.organizationId, status: 'ACTIVE', deletedAt: null },
          orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
          select: { id: true },
        });
        if (!warehouse) throw new ConflictException(`No active warehouse configured for ${p.offer.store.name}.`);
        const inv = await tx.inventoryLevel.findUnique({ where: { warehouseId_offerId: { warehouseId: warehouse.id, offerId: p.offer.id } }, select: { id: true } });
        if (!inv) throw new ConflictException(`Inventory is not configured for ${p.offer.product.name}.`);

        // Use the reserve service within the same transaction by calling prisma tx? ReserveStockService uses its own $transaction.
        // So reserve after creating order rows but before commit is not possible via service. We'll do a local reservation here.
        await this.reserveInline(tx, {
          organizationId: p.offer.store.organizationId,
          warehouseId: warehouse.id,
          offerId: p.offer.id,
          orderItemId: orderItem.id,
          quantity: p.item.quantity.toString(),
          idempotencyKey: `checkout:${order.id}:${orderItem.id}`,
          referenceType: 'ORDER_ITEM',
          referenceId: orderItem.id,
        });
      }

      await tx.cart.update({ where: { id: cart.id }, data: { status: 'CONVERTED', convertedAt: new Date() } });
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });

      sellerTargets = await tx.sellerStore.findMany({
        where: { id: { in: [...groups.keys()] } },
        select: { organizationId: true, name: true },
      });

      return { ...order, totalAmount: order.totalAmount.toString(), reused: false };
    });

    if (!result.reused) {
      await this.notifications.notifyOrganization(
        input.organizationId,
        {
          type: 'ORDER_PLACED',
          title: `سفارش ${result.orderNumber} با موفقیت ثبت شد`,
          body: `مبلغ سفارش: ${result.totalAmount} ریال. برای پرداخت وارد جزئیات سفارش شوید.`,
          link: `/buyer/orders/${result.id}`,
          data: { orderId: result.id, orderNumber: result.orderNumber },
        },
        ['OWNER', 'ADMIN', 'BUYER', 'PURCHASING_MANAGER', 'FINANCE_MANAGER'],
      );
      for (const store of sellerTargets) {
        await this.notifications.notifyOrganization(
          store.organizationId,
          {
            type: 'ORDER_PLACED',
            title: `سفارش جدید ${result.orderNumber}`,
            body: `سفارش جدیدی برای فروشگاه ${store.name} ثبت شد.`,
            link: '/seller/orders',
            data: { orderId: result.id, orderNumber: result.orderNumber },
          },
          ['OWNER', 'ADMIN', 'SELLER_MANAGER'],
        );
      }
    }

    return result;
  }

  private async reserveInline(tx: Prisma.TransactionClient, input: { organizationId: string; warehouseId: string; offerId: string; orderItemId: string; quantity: string; idempotencyKey: string; referenceType: string; referenceId: string; }) {
    // Minimal inline reservation using same lock order principles as ReserveStockService.
    const requested = this.toMilliUnits(input.quantity);
    if (requested <= 0n) throw new BadRequestException('Invalid quantity.');

    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`stock-reservation-idempotency:${input.idempotencyKey}`}, 0))`;
    const existing = await tx.stockReservation.findUnique({ where: { idempotencyKey: input.idempotencyKey }, select: { id: true } });
    if (existing) return existing;

    const warehouse = await tx.warehouse.findFirst({ where: { id: input.warehouseId, organizationId: input.organizationId, status: 'ACTIVE', deletedAt: null }, select: { id: true } });
    if (!warehouse) throw new ConflictException('Active warehouse not found.');
    const offer = await tx.sellerOffer.findFirst({ where: { id: input.offerId, deletedAt: null, status: 'ACTIVE', store: { organizationId: input.organizationId, status: 'ACTIVE', organization: { status: 'ACTIVE' } } }, select: { id: true, minimumQuantity: true, maximumQuantity: true, quantityStep: true, storeId: true } });
    if (!offer) throw new ConflictException('Active offer not found.');

    // lock order item
    await tx.$queryRaw`SELECT "id" FROM "order_items" WHERE "id" = ${input.orderItemId}::uuid FOR UPDATE`;
    const orderItem = await tx.orderItem.findUnique({ where: { id: input.orderItemId }, select: { quantity: true, offerId: true, sellerOrder: { select: { storeId: true } } } });
    if (!orderItem || orderItem.offerId !== input.offerId || orderItem.sellerOrder.storeId !== offer.storeId || this.toMilliUnits(orderItem.quantity.toString()) !== requested) {
      throw new ConflictException('Reservation does not match order item.');
    }
    const existingForLine = await tx.stockReservation.aggregate({ where: { orderItemId: input.orderItemId, status: { in: ['ACTIVE', 'CONFIRMED'] } }, _sum: { quantity: true } });
    const already = this.toMilliUnits(existingForLine._sum.quantity?.toString() ?? '0');
    if (already + requested > this.toMilliUnits(orderItem.quantity.toString())) throw new ConflictException('Reservation exceeds order item quantity.');

    await tx.$queryRaw`SELECT "id" FROM "inventory_levels" WHERE "warehouseId" = ${input.warehouseId}::uuid AND "offerId" = ${input.offerId}::uuid FOR UPDATE`;
    const level = await tx.inventoryLevel.findUnique({ where: { warehouseId_offerId: { warehouseId: input.warehouseId, offerId: input.offerId } } });
    if (!level) throw new ConflictException('No inventory record exists for this warehouse and offer.');
    const onHand = this.toMilliUnits(level.onHandQuantity.toString());
    const reserved = this.toMilliUnits(level.reservedQuantity.toString());
    const available = onHand - reserved;
    if (available < requested) throw new ConflictException('Insufficient available stock.');

    // Lock candidate lots deterministically, then compute availability excluding active allocations.
    await tx.$queryRaw`SELECT "id" FROM "inventory_lots" WHERE "warehouseId" = ${input.warehouseId}::uuid AND "offerId" = ${input.offerId}::uuid AND "remainingQuantity" > 0 ORDER BY "id" FOR UPDATE`;
    const now = new Date();
    const lots = await tx.inventoryLot.findMany({
      where: { warehouseId: input.warehouseId, offerId: input.offerId, remainingQuantity: { gt: 0 }, OR: [{ expirationDate: null }, { expirationDate: { gt: now } }] },
      include: { allocations: { where: { reservation: { status: 'ACTIVE' } }, select: { quantity: true } } },
    });
    lots.sort((a, b) => {
      if (!a.expirationDate && !b.expirationDate) return a.receivedAt.getTime() - b.receivedAt.getTime() || a.id.localeCompare(b.id);
      if (!a.expirationDate) return 1;
      if (!b.expirationDate) return -1;
      const d = a.expirationDate.getTime() - b.expirationDate.getTime();
      return d !== 0 ? d : (a.receivedAt.getTime() - b.receivedAt.getTime() || a.id.localeCompare(b.id));
    });
    let remaining = requested;
    const allocations: Array<{ lotId: string; quantity: bigint }> = [];
    for (const lot of lots) {
      const lotRemaining = this.toMilliUnits(lot.remainingQuantity.toString());
      const activeAllocated = lot.allocations.reduce((sum, a) => sum + this.toMilliUnits(a.quantity.toString()), 0n);
      const lotAvailable = lotRemaining - activeAllocated;
      if (lotAvailable <= 0n) continue;
      const take = remaining < lotAvailable ? remaining : lotAvailable;
      allocations.push({ lotId: lot.id, quantity: take });
      remaining -= take;
      if (remaining === 0n) break;
    }
    if (remaining > 0n) throw new ConflictException('Available inventory lots cannot satisfy this reservation.');

    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
    const reservation = await tx.stockReservation.create({
      data: {
        warehouseId: input.warehouseId, offerId: input.offerId, orderItemId: input.orderItemId,
        idempotencyKey: input.idempotencyKey, quantity: this.fromMilliUnits(requested) as any,
        referenceType: input.referenceType, referenceId: input.referenceId, expiresAt,
        allocations: { create: allocations.map((a) => ({ lotId: a.lotId, quantity: this.fromMilliUnits(a.quantity) as any })) },
      },
      select: { id: true },
    });
    await tx.inventoryLevel.update({ where: { id: level.id }, data: { reservedQuantity: { increment: this.fromMilliUnits(requested) as any } } });
    for (const a of allocations) {
      await tx.stockMovement.create({ data: { warehouseId: input.warehouseId, offerId: input.offerId, lotId: a.lotId, type: 'RESERVATION', quantity: this.fromMilliUnits(a.quantity) as any, referenceType: 'STOCK_RESERVATION', referenceId: reservation.id, idempotencyKey: `${input.idempotencyKey}:reserve:${a.lotId}` } });
    }
    return reservation;
  }

  private toMilliUnits(value: string): bigint {
    const normalized = String(value).trim();
    if (!/^\d+(\.\d{1,3})?$/.test(normalized)) throw new BadRequestException('Invalid quantity.');
    const [whole, fraction = ''] = normalized.split('.');
    return BigInt(whole) * 1000n + BigInt(fraction.padEnd(3, '0'));
  }
  private fromMilliUnits(value: bigint): string {
    const whole = value / 1000n;
    const fraction = String(value % 1000n).padStart(3, '0');
    return `${whole}.${fraction}`;
  }

  private async loadActiveCart(tx: Prisma.TransactionClient, orgId: string, userId: string, forUpdate = false) {
    const cart = await tx.cart.findFirst({
      where: { buyerOrganizationId: orgId, status: 'ACTIVE' },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        items: {
          orderBy: { addedAt: 'asc' },
          select: {
            id: true, quantity: true, note: true,
            offer: {
              select: {
                id: true, storeId: true, unitPrice: true, currency: true, minimumQuantity: true, maximumQuantity: true, quantityStep: true, status: true, deletedAt: true, sellerSku: true,
                priceTiers: { orderBy: { minimumQuantity: 'asc' }, select: { minimumQuantity: true, maximumQuantity: true, unitPrice: true } },
                store: { select: { id: true, name: true, slug: true, status: true, organizationId: true, organization: { select: { status: true } } } },
                product: { select: { id: true, name: true, slug: true, baseUnit: true } },
              },
            },
          },
        },
      },
    });
    if (!cart) throw new BadRequestException('Cart is empty.');
    return cart;
  }

  private buildPreview(_tx: Prisma.TransactionClient, cart: any) {
    const items = cart.items.map((item: any) => {
      const basePrice = item.offer.unitPrice ?? 0n;
      const unitPrice = resolveTierPrice(BigInt(basePrice), item.offer.priceTiers ?? [], item.quantity.toString()) ?? BigInt(basePrice);
      const lineTotal = lineTotalFor(unitPrice, item.quantity.toString());
      return {
        id: item.id,
        offerId: item.offer.id,
        productName: item.offer.product.name,
        productSlug: item.offer.product.slug,
        storeName: item.offer.store.name,
        quantity: item.quantity.toString(),
        unitPrice: unitPrice.toString(),
        lineTotal: lineTotal.toString(),
        currency: item.offer.currency,
      };
    });
    const subtotal = items.reduce((s: bigint, i: any) => s + BigInt(i.lineTotal), 0n);
    return { cartId: cart.id, items, subtotal: subtotal.toString(), total: subtotal.toString(), currency: 'IRR' };
  }

  private addressSnapshot(a: any) {
    return { id: a.id, title: a.title, recipient: a.recipient, phone: a.phone, province: a.province, city: a.city, district: a.district, postalCode: a.postalCode, addressLine: a.addressLine };
  }

  private async nextOrderNumber(tx: Prisma.TransactionClient): Promise<string> {
    const now = new Date();
    const y = now.getUTCFullYear();
    const m = String(now.getUTCMonth() + 1).padStart(2, '0');
    const d = String(now.getUTCDate()).padStart(2, '0');
    const prefix = `GN-${y}${m}${d}-`;
    for (let i = 0; i < 5; i++) {
      const candidate = `${prefix}${randomUUID().slice(0, 8).toUpperCase()}`;
      const exists = await tx.order.findUnique({ where: { orderNumber: candidate }, select: { id: true } });
      if (!exists) return candidate;
    }
    return `${prefix}${Date.now()}`;
  }
}








