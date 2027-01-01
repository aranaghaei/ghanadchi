import {
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { NotificationsService } from '../../../notifications/application/notifications.service.js';

export interface CancelOrderInput {
  orderId: string;
  buyerOrganizationId: string;
  actorUserId: string;
  reason: string;
}

const UUID_PATTERN = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

@Injectable()
export class CancelOrderService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly notifications?: NotificationsService,
  ) {}

  async execute(input: CancelOrderInput) {
    if (
      !UUID_PATTERN.test(input.orderId) ||
      !UUID_PATTERN.test(input.buyerOrganizationId) ||
      !UUID_PATTERN.test(input.actorUserId)
    ) {
      throw new ConflictException('Invalid order cancellation identifiers.');
    }

    const reason = input.reason?.trim();
    if (!reason || reason.length > 500) {
      throw new ConflictException('A cancellation reason of 1–500 characters is required.');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      // Lock the tenant-scoped order first so concurrent cancellation and
      // checkout/confirmation attempts serialize on the same database row.
      const lockedOrders = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT o."id"
        FROM "orders" o
        WHERE o."id" = ${input.orderId}::uuid
          AND o."buyerOrganizationId" = ${input.buyerOrganizationId}::uuid
        FOR UPDATE
      `;
      if (lockedOrders.length === 0) {
        throw new NotFoundException('Order not found.');
      }

      const order = await tx.order.findUnique({
        where: { id: input.orderId },
        include: {
          paymentIntent: true,
          sellerOrders: {
            include: {
              items: { include: { stockReservations: { include: { allocations: true } } } },
            },
          },
        },
      });
      if (!order) throw new NotFoundException('Order not found.');

      if (order.status === 'CANCELLED') return order;
      if (order.status !== 'PENDING_CONFIRMATION') {
        throw new ConflictException('Only orders awaiting confirmation can be cancelled through this flow.');
      }
      if (order.paymentIntent?.status === 'SUCCEEDED') {
        throw new ConflictException('A paid order requires the refund workflow and cannot be cancelled here.');
      }
      if (order.sellerOrders.some((sellerOrder) =>
        !['PENDING_CONFIRMATION', 'CANCELLED', 'REJECTED'].includes(sellerOrder.status),
      )) {
        throw new ConflictException('An order with seller processing or fulfillment activity cannot be cancelled here.');
      }

      const reservations = order.sellerOrders.flatMap((sellerOrder) =>
        sellerOrder.items.flatMap((item) => item.stockReservations),
      ).filter((reservation) => reservation.status === 'ACTIVE');

      // Lock reservation rows in stable order, then inventory aggregates in
      // stable order. Re-check statuses after locks to make repeat calls safe.
      for (const reservation of [...reservations].sort((a, b) => a.id.localeCompare(b.id))) {
        await tx.$queryRaw<Array<{ id: string }>>`
          SELECT r."id" FROM "stock_reservations" r
          WHERE r."id" = ${reservation.id}::uuid
          FOR UPDATE
        `;
      }
      const activeReservations = await tx.stockReservation.findMany({
        where: { id: { in: reservations.map((r) => r.id) }, status: 'ACTIVE' },
        include: { allocations: true },
      });

      const levelKeys = [...new Map(activeReservations.map((r) => [`${r.warehouseId}:${r.offerId}`, { warehouseId: r.warehouseId, offerId: r.offerId }])).values()]
        .sort((a, b) => `${a.warehouseId}:${a.offerId}`.localeCompare(`${b.warehouseId}:${b.offerId}`));
      for (const key of levelKeys) {
        await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id" FROM "inventory_levels"
          WHERE "warehouseId" = ${key.warehouseId}::uuid AND "offerId" = ${key.offerId}::uuid
          FOR UPDATE
        `;
      }

      for (const reservation of activeReservations) {
        if (!reservation.allocations.length) {
          throw new ConflictException('An active reservation has no allocation records; cancellation requires inventory reconciliation.');
        }
        const allocated = reservation.allocations.reduce((sum, allocation) => sum + Number(allocation.quantity), 0);
        if (Math.abs(allocated - Number(reservation.quantity)) > 0.0005) {
          throw new ConflictException('Reservation allocations do not match reserved quantity; cancellation requires inventory reconciliation.');
        }
        const level = await tx.inventoryLevel.findUnique({
          where: { warehouseId_offerId: { warehouseId: reservation.warehouseId, offerId: reservation.offerId } },
        });
        if (!level || Number(level.reservedQuantity) + 0.0005 < Number(reservation.quantity)) {
          throw new ConflictException('Reserved inventory is inconsistent; cancellation requires inventory reconciliation.');
        }

        await tx.stockReservation.update({
          where: { id: reservation.id },
          data: { status: 'CANCELLED', releasedAt: new Date() },
        });
        await tx.inventoryLevel.update({
          where: { id: level.id },
          data: { reservedQuantity: { decrement: reservation.quantity } },
        });
        for (const allocation of reservation.allocations) {
          await tx.stockMovement.create({
            data: {
              warehouseId: reservation.warehouseId,
              offerId: reservation.offerId,
              lotId: allocation.lotId,
              type: 'RESERVATION_RELEASE',
              quantity: allocation.quantity,
              referenceType: 'ORDER_CANCELLATION',
              referenceId: order.id,
              idempotencyKey: `${reservation.idempotencyKey}:order-cancel:${allocation.lotId}`,
              note: reason,
            },
          });
        }
      }

      const now = new Date();
      await tx.order.update({
        where: { id: order.id },
        data: { status: 'CANCELLED', cancelledAt: now },
      });
      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: order.status,
          toStatus: 'CANCELLED',
          reason,
          changedBy: input.actorUserId,
        },
      });

      for (const sellerOrder of order.sellerOrders) {
        if (sellerOrder.status === 'CANCELLED' || sellerOrder.status === 'REJECTED') continue;
        await tx.sellerOrder.update({
          where: { id: sellerOrder.id },
          data: { status: 'CANCELLED', cancelledAt: now },
        });
        await tx.sellerOrderStatusHistory.create({
          data: {
            sellerOrderId: sellerOrder.id,
            fromStatus: sellerOrder.status,
            toStatus: 'CANCELLED',
            reason,
            changedBy: input.actorUserId,
          },
        });
      }

      if (order.paymentIntent && ['PENDING', 'PROCESSING'].includes(order.paymentIntent.status)) {
        await tx.paymentIntent.update({
          where: { id: order.paymentIntent.id },
          data: { status: 'CANCELLED' },
        });
        await tx.paymentAttempt.updateMany({
          where: { paymentIntentId: order.paymentIntent.id, status: { in: ['INITIATING', 'PENDING'] } },
          data: { status: 'CANCELLED', failureCode: 'ORDER_CANCELLED' },
        });
      }

      return tx.order.findUniqueOrThrow({ where: { id: order.id } });
    });

    if (this.notifications) {
      try {
        await this.notifications.notifyOrganization(
          input.buyerOrganizationId,
          {
            type: 'ORDER_STATUS_CHANGED',
            title: `سفارش ${result.orderNumber} لغو شد`,
            body: `دلیل لغو: ${reason}`,
            link: `/buyer/orders/${result.id}`,
            data: { orderId: result.id, status: 'CANCELLED' },
          },
          ['OWNER', 'ADMIN', 'BUYER', 'PURCHASING_MANAGER', 'FINANCE_MANAGER'],
        );
        const sellerOrders = await this.prisma.sellerOrder.findMany({
          where: { orderId: result.id },
          select: { store: { select: { organizationId: true } } },
        });
        for (const organizationId of [...new Set(sellerOrders.map((row) => row.store.organizationId))]) {
          await this.notifications.notifyOrganization(
            organizationId,
            {
              type: 'ORDER_STATUS_CHANGED',
              title: `سفارش ${result.orderNumber} توسط خریدار لغو شد`,
              body: reason,
              link: '/seller/orders',
              data: { orderId: result.id, status: 'CANCELLED' },
            },
            ['OWNER', 'ADMIN', 'SELLER_MANAGER'],
          );
        }
      } catch {
        // Notification failures must not fail the cancellation response.
      }
    }

    return result;
  }
}
