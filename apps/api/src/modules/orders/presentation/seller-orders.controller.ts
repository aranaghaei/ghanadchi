import { BadRequestException, Body, Controller, ForbiddenException, Get, NotFoundException, Param, ParseUUIDPipe, Post, Req, UseGuards, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { SessionAuthGuard, type AuthenticatedRequest } from '../../auth/application/session-auth.guard.js';
import { CurrentOrganization } from '../../organizations/security/organization-context.decorator.js';
import { OrganizationContextGuard, type OrganizationPrincipal } from '../../organizations/security/organization-context.guard.js';
import { NotificationsService } from '../../notifications/application/notifications.service.js';

const SELLER_ROLES = ['OWNER', 'ADMIN', 'SELLER_MANAGER', 'STAFF'] as const;
const TRANSITIONS: Record<string, readonly string[]> = {
  PENDING_CONFIRMATION: ['CONFIRMED', 'REJECTED'],
  CONFIRMED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['READY_TO_SHIP', 'CANCELLED'],
  READY_TO_SHIP: ['SHIPPED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: ['COMPLETED'],
};
const VALID_STATUSES = new Set(Object.values(TRANSITIONS).flat());

@Controller('seller/orders')
@UseGuards(SessionAuthGuard, OrganizationContextGuard)
export class SellerOrdersController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  private async storeFor(organization: OrganizationPrincipal) {
    if (!organization?.id) throw new BadRequestException('Organization context is required.');
    if (!SELLER_ROLES.includes(organization.role as (typeof SELLER_ROLES)[number])) {
      throw new ForbiddenException('Your organization role cannot manage seller orders.');
    }
    const store = await this.prisma.sellerStore.findUnique({ where: { organizationId: organization.id }, select: { id: true, status: true } });
    if (!store || store.status !== 'ACTIVE') throw new NotFoundException('An active seller store was not found.');
    return store;
  }

  @Get()
  async list(@CurrentOrganization() organization: OrganizationPrincipal) {
    const store = await this.storeFor(organization);
    const rows = await this.prisma.sellerOrder.findMany({
      where: { storeId: store.id }, orderBy: { createdAt: 'desc' }, take: 100,
      select: {
        id: true, sellerOrderNumber: true, status: true, currency: true, totalAmount: true,
        confirmedAt: true, shippedAt: true, deliveredAt: true, createdAt: true, sellerNote: true,
        order: { select: { orderNumber: true, placedAt: true, customerNote: true, shippingAddressSnapshot: true, buyerOrganization: { select: { name: true } } } },
        items: { select: { productTitle: true, variantTitle: true, quantity: true, productUnit: true, lineTotalAmount: true } },
        statusHistory: { orderBy: { createdAt: 'desc' }, take: 8, select: { fromStatus: true, toStatus: true, reason: true, createdAt: true } },
        shipments: { orderBy: { createdAt: 'desc' }, take: 5, select: { id: true, status: true, carrierName: true, trackingCode: true, createdAt: true } },
      },
    });
    return rows.map((row) => ({ ...row, totalAmount: row.totalAmount.toString(), items: row.items.map((item) => ({ ...item, quantity: item.quantity.toString(), lineTotalAmount: item.lineTotalAmount.toString() })) }));
  }

  @Get(':sellerOrderId')
  async detail(
    @Param('sellerOrderId', new ParseUUIDPipe({ version: '4' })) sellerOrderId: string,
    @CurrentOrganization() organization: OrganizationPrincipal,
  ) {
    const store = await this.storeFor(organization);
    const row = await this.prisma.sellerOrder.findFirst({
      where: { id: sellerOrderId, storeId: store.id },
      select: {
        id: true, sellerOrderNumber: true, status: true, currency: true, subtotalAmount: true, discountAmount: true,
        shippingAmount: true, taxAmount: true, totalAmount: true, sellerNote: true, confirmedAt: true, shippedAt: true,
        deliveredAt: true, completedAt: true, cancelledAt: true, createdAt: true, updatedAt: true,
        order: {
          select: {
            id: true, orderNumber: true, placedAt: true, customerNote: true, shippingAddressSnapshot: true,
            buyerOrganization: { select: { name: true } },
            paymentIntent: { select: { status: true, amountRials: true, succeededAt: true } },
          },
        },
        items: { select: { id: true, productTitle: true, variantTitle: true, sellerSku: true, quantity: true, productUnit: true, unitPrice: true, discountAmount: true, taxAmount: true, lineTotalAmount: true } },
        statusHistory: { orderBy: { createdAt: 'asc' }, select: { id: true, fromStatus: true, toStatus: true, reason: true, createdAt: true } },
        shipments: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true, status: true, carrierName: true, carrierService: true, trackingCode: true, packageCount: true,
            shippedAt: true, deliveredAt: true, createdAt: true,
            events: { orderBy: { occurredAt: 'desc' }, take: 20, select: { id: true, status: true, location: true, note: true, occurredAt: true } },
          },
        },
        settlement: { select: { status: true, netAmountRials: true, commissionRials: true } },
      },
    });
    if (!row) throw new NotFoundException('Seller order not found.');
    return {
      ...row,
      subtotalAmount: row.subtotalAmount.toString(), discountAmount: row.discountAmount.toString(),
      shippingAmount: row.shippingAmount.toString(), taxAmount: row.taxAmount.toString(), totalAmount: row.totalAmount.toString(),
      items: row.items.map((item) => ({ ...item, quantity: item.quantity.toString(), unitPrice: item.unitPrice.toString(), discountAmount: item.discountAmount.toString(), taxAmount: item.taxAmount.toString(), lineTotalAmount: item.lineTotalAmount.toString() })),
      order: {
        ...row.order,
        paymentIntent: row.order.paymentIntent ? { ...row.order.paymentIntent, amountRials: row.order.paymentIntent.amountRials.toString() } : null,
      },
      settlement: row.settlement ? { ...row.settlement, netAmountRials: row.settlement.netAmountRials.toString(), commissionRials: row.settlement.commissionRials.toString() } : null,
    };
  }

  @Post(':sellerOrderId/status')
  async updateStatus(
    @Param('sellerOrderId', new ParseUUIDPipe({ version: '4' })) sellerOrderId: string,
    @CurrentOrganization() organization: OrganizationPrincipal,
    @Req() req: AuthenticatedRequest,
    @Body() body: { status?: unknown; reason?: unknown },
  ) {
    const store = await this.storeFor(organization);
    if (typeof body?.status !== 'string' || !VALID_STATUSES.has(body.status)) throw new BadRequestException('A valid next status is required.');
    const requestedStatus = body.status;
    const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
    if (reason.length > 500) throw new BadRequestException('Status note cannot exceed 500 characters.');

    let orderId = '';
    const updated = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT so."id" FROM "seller_orders" so
        WHERE so."id" = ${sellerOrderId}::uuid AND so."storeId" = ${store.id}::uuid
        FOR UPDATE
      `;
      if (!locked.length) throw new NotFoundException('Seller order not found.');
      const current = await tx.sellerOrder.findUnique({ where: { id: sellerOrderId }, select: { id: true, status: true, orderId: true } });
      if (!current) throw new NotFoundException('Seller order not found.');
      orderId = current.orderId;
      if (!(TRANSITIONS[current.status] ?? []).includes(requestedStatus as string)) {
        throw new ConflictException(`Status transition ${current.status} -> ${requestedStatus} is not allowed.`);
      }
      const nextStatus = requestedStatus as any;

      // If seller rejects/cancels before shipment, release active reservations for this seller order only.
      if (requestedStatus === 'REJECTED' || requestedStatus === 'CANCELLED') {
        const reservations = await tx.stockReservation.findMany({
          where: { orderItem: { sellerOrderId: current.id }, status: 'ACTIVE' },
          include: { allocations: true },
          orderBy: { id: 'asc' },
        });
        for (const reservation of reservations) {
          await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`stock-reservation:${reservation.id}`}, 0))`;
          const lockedRes = await tx.stockReservation.findUnique({ where: { id: reservation.id }, include: { allocations: true } });
          if (!lockedRes || lockedRes.status !== 'ACTIVE') continue;
          await tx.$queryRaw`SELECT "id" FROM "inventory_levels" WHERE "warehouseId" = ${lockedRes.warehouseId}::uuid AND "offerId" = ${lockedRes.offerId}::uuid FOR UPDATE`;
          const level = await tx.inventoryLevel.findUnique({ where: { warehouseId_offerId: { warehouseId: lockedRes.warehouseId, offerId: lockedRes.offerId } } });
          if (!level) throw new ConflictException('Inventory level missing for reservation release.');
          const reserved = BigInt(String(level.reservedQuantity).replace('.', '').padEnd(String(level.reservedQuantity).includes('.') ? 0 : 0)); // fallback not used
          // use decimal-safe arithmetic via milli conversion in SQL-safe JS
          const toMilli = (v: string) => { const n = String(v).trim(); const [w,f=''] = n.split('.'); return BigInt(w) * 1000n + BigInt((f + '000').slice(0,3)); };
          const fromMilli = (v: bigint) => `${v/1000n}.${String(v%1000n).padStart(3,'0')}`;
          const qty = toMilli(String(lockedRes.quantity));
          const currentReserved = toMilli(String(level.reservedQuantity));
          if (currentReserved < qty) throw new ConflictException('Reserved quantity is inconsistent.');
          await tx.inventoryLevel.update({ where: { id: level.id }, data: { reservedQuantity: fromMilli(currentReserved - qty) as any } });
          await tx.stockMovement.create({ data: { warehouseId: lockedRes.warehouseId, offerId: lockedRes.offerId, type: 'RESERVATION_RELEASE', quantity: fromMilli(qty) as any, referenceType: 'SELLER_ORDER', referenceId: current.id, idempotencyKey: `seller-order-release:${current.id}:${lockedRes.id}` } });
          await tx.stockReservation.update({ where: { id: lockedRes.id }, data: { status: 'RELEASED', releasedAt: new Date() } });
        }
      }

      const updated = await tx.sellerOrder.update({
        where: { id: current.id },
        data: {
          status: nextStatus,
          ...(requestedStatus === 'CONFIRMED' ? { confirmedAt: new Date() } : {}),
          ...(requestedStatus === 'SHIPPED' ? { shippedAt: new Date() } : {}),
          ...(requestedStatus === 'DELIVERED' ? { deliveredAt: new Date() } : {}),
          ...(requestedStatus === 'COMPLETED' ? { completedAt: new Date() } : {}),
          ...(requestedStatus === 'REJECTED' || requestedStatus === 'CANCELLED' ? { cancelledAt: new Date() } : {}),
        },
      });
      await tx.sellerOrderStatusHistory.create({ data: { sellerOrderId: current.id, fromStatus: current.status as any, toStatus: nextStatus, reason: reason || null, changedBy: req.auth!.user.id } });
      return updated;
    });

    const order = orderId
      ? await this.prisma.order.findUnique({ where: { id: orderId }, select: { id: true, orderNumber: true, buyerOrganizationId: true } })
      : null;
    if (order) {
      await this.notifications.notifyOrganization(
        order.buyerOrganizationId,
        {
          type: 'ORDER_STATUS_CHANGED',
          title: `وضعیت سفارش ${order.orderNumber} تغییر کرد`,
          body: `وضعیت جدید: ${requestedStatus}`,
          link: `/buyer/orders/${order.id}`,
          data: { orderId: order.id, sellerOrderId, status: requestedStatus },
        },
        ['OWNER', 'ADMIN', 'BUYER', 'PURCHASING_MANAGER', 'FINANCE_MANAGER'],
      );
    }
    return updated;
  }
}
