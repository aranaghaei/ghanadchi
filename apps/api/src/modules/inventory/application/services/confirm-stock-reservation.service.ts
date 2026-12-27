import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';

export interface ConfirmStockReservationInput {
  organizationId: string;
  reservationId: string;
}

function toMilliUnits(value: string): bigint {
  const normalized = String(value).trim();

  if (!/^\d{1,11}(\.\d{1,3})?$/.test(normalized)) {
    throw new ConflictException('Invalid inventory quantity data.');
  }

  const [whole, fraction = ''] = normalized.split('.');

  return BigInt(whole) * 1000n + BigInt(fraction.padEnd(3, '0'));
}

function fromMilliUnits(value: bigint): string {
  const whole = value / 1000n;
  const fraction = String(value % 1000n).padStart(3, '0');

  return `${whole}.${fraction}`;
}

@Injectable()
export class ConfirmStockReservationService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(input: ConfirmStockReservationInput) {
    if (!input.organizationId?.trim() || !input.reservationId?.trim()) {
      throw new ConflictException('Organization ID and reservation ID are required.');
    }

    if (
      !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(input.organizationId) ||
      !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(
        input.reservationId,
      )
    ) {
      throw new ConflictException('Invalid reservation ID.');
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw<Array<{ locked: number }>>`
        WITH lock AS MATERIALIZED (
          SELECT pg_advisory_xact_lock(
            hashtextextended(
              ${`stock-reservation:${input.reservationId}`},
              0
            )
          )
        )
        SELECT 1 AS locked FROM lock
      `;

      // Serialize database-level reservation updates as well as service calls.
      const tenantScopedReservation = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT r."id"
        FROM "stock_reservations" r
        JOIN "warehouses" w ON w."id" = r."warehouseId"
        WHERE r."id" = ${input.reservationId}::uuid
          AND w."organizationId" = ${input.organizationId}::uuid
        FOR UPDATE OF r
      `;
      if (tenantScopedReservation.length === 0) {
        throw new NotFoundException('Stock reservation not found.');
      }

      const reservation = await tx.stockReservation.findUnique({
        where: { id: input.reservationId },
        include: { allocations: true },
      });

      if (!reservation) {
        throw new NotFoundException('Stock reservation not found.');
      }

      if (reservation.status === 'CONFIRMED') {
        return reservation;
      }

      if (reservation.status !== 'ACTIVE') {
        throw new ConflictException(
          'Only active stock reservations can be confirmed.',
        );
      }

      // Match the reservation path's global lock order: warehouse -> offer ->
      // order item -> inventory aggregate -> lots. This prevents the confirmed
      // deadlock with offer updates that subsequently restock inventory.
      const warehouseLocks = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT w."id"
        FROM "warehouses" w
        JOIN "organizations" org ON org."id" = w."organizationId"
        WHERE w."id" = ${reservation.warehouseId}::uuid
          AND w."organizationId" = ${input.organizationId}::uuid
        FOR SHARE OF w, org
      `;
      const warehouse = warehouseLocks.length
        ? await tx.warehouse.findUnique({
            where: { id: reservation.warehouseId },
            select: { organizationId: true, status: true, deletedAt: true, organization: { select: { status: true } } },
          })
        : null;
      if (!warehouse || warehouse.status !== 'ACTIVE' || warehouse.deletedAt || warehouse.organization.status !== 'ACTIVE') {
        throw new ConflictException('Reservation warehouse is no longer active.');
      }

      const offerLocks = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT o."id"
        FROM "seller_offers" o
        JOIN "seller_stores" s ON s."id" = o."storeId"
        JOIN "organizations" org ON org."id" = s."organizationId"
        WHERE o."id" = ${reservation.offerId}::uuid
          AND org."id" = ${input.organizationId}::uuid
        FOR SHARE OF o, s, org
      `;
      const offer = offerLocks.length
        ? await tx.sellerOffer.findUnique({
            where: { id: reservation.offerId },
            select: {
              status: true,
              deletedAt: true,
              store: {
                select: {
                  id: true,
                  organizationId: true,
                  status: true,
                  organization: { select: { status: true } },
                },
              },
            },
          })
        : null;
      if (!offer || offer.status !== 'ACTIVE' || offer.deletedAt || offer.store.status !== 'ACTIVE' || offer.store.organization.status !== 'ACTIVE') {
        throw new ConflictException('Seller offer is no longer active.');
      }
      if (warehouse.organizationId !== offer.store.organizationId) {
        throw new ConflictException(
          'Reservation warehouse and seller offer no longer share an owner.',
        );
      }

      const requested = toMilliUnits(reservation.quantity.toString());

      if (requested <= 0n || reservation.allocations.length === 0) {
        throw new ConflictException(
          'Reservation allocation data is invalid.',
        );
      }

      const allocationQuantities = reservation.allocations.map(
        (allocation) => toMilliUnits(allocation.quantity.toString()),
      );

      if (allocationQuantities.some((quantity) => quantity <= 0n)) {
        throw new ConflictException(
          'Reservation allocation data is invalid.',
        );
      }

      const allocationTotal = allocationQuantities.reduce(
        (sum, quantity) => sum + quantity,
        0n,
      );

      if (allocationTotal !== requested) {
        throw new ConflictException(
          'Reservation allocations do not match the reserved quantity.',
        );
      }

      const sortedAllocations = [...reservation.allocations].sort((a, b) =>
        a.lotId < b.lotId ? -1 : a.lotId > b.lotId ? 1 : 0,
      );

      // Validate the linked order item when the reservation belongs to one.
      if (reservation.orderItemId) {
        const orderItemLocks = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id" FROM "order_items"
          WHERE "id" = ${reservation.orderItemId}::uuid
          FOR UPDATE
        `;
        const orderItem = orderItemLocks.length
          ? await tx.orderItem.findUnique({
              where: { id: reservation.orderItemId },
              include: { sellerOrder: { include: { order: true } } },
            })
          : null;

        if (
          !orderItem ||
          orderItem.offerId !== reservation.offerId ||
          orderItem.sellerOrder.storeId !== offer.store.id ||
          toMilliUnits(orderItem.quantity.toString()) !== requested ||
          ['CANCELLED', 'REJECTED'].includes(orderItem.sellerOrder.order.status) ||
          ['CANCELLED', 'REJECTED'].includes(orderItem.sellerOrder.status)
        ) {
          throw new ConflictException(
            'Reservation does not match its linked order item.',
          );
        }

        // Re-check the line commitment while holding the order-item row lock.
        // This is a final invariant barrier even if another writer bypassed the
        // reservation application service.
        const committed = await tx.stockReservation.aggregate({
          where: {
            orderItemId: reservation.orderItemId,
            status: { in: ['ACTIVE', 'CONFIRMED'] },
          },
          _sum: { quantity: true },
        });
        if (
          toMilliUnits(committed._sum.quantity?.toString() ?? '0') >
          toMilliUnits(orderItem.quantity.toString())
        ) {
          throw new ConflictException(
            'Reservations exceed the remaining quantity on this order item.',
          );
        }
      }


      // Lock the inventory aggregate before locking individual lots.
      const levelLocks = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id"
        FROM "inventory_levels"
        WHERE "warehouseId" = ${reservation.warehouseId}::uuid
          AND "offerId" = ${reservation.offerId}::uuid
        FOR UPDATE
      `;

      if (levelLocks.length === 0) {
        throw new ConflictException(
          'Inventory record for this reservation does not exist.',
        );
      }

      const level = await tx.inventoryLevel.findUniqueOrThrow({
        where: {
          warehouseId_offerId: {
            warehouseId: reservation.warehouseId,
            offerId: reservation.offerId,
          },
        },
      });

      const onHand = toMilliUnits(level.onHandQuantity.toString());
      const reserved = toMilliUnits(level.reservedQuantity.toString());

      if (reserved < requested || onHand < requested) {
        throw new ConflictException(
          'Inventory quantities are inconsistent with this reservation.',
        );
      }

      // Lock allocated lots in deterministic order to avoid lock cycles.
      for (const allocation of sortedAllocations) {
        await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id"
          FROM "inventory_lots"
          WHERE "id" = ${allocation.lotId}::uuid
          FOR UPDATE
        `;
      }

      const lots = await tx.inventoryLot.findMany({
        where: {
          id: { in: sortedAllocations.map((allocation) => allocation.lotId) },
        },
      });

      // Capture the decision time only after every potentially blocking lock.
      // Otherwise a lock wait could let an expired reservation/lot be sold.
      const now = new Date();
      if (reservation.expiresAt.getTime() <= now.getTime()) {
        throw new ConflictException(
          'Stock reservation has expired and cannot be confirmed.',
        );
      }

      if (lots.length !== sortedAllocations.length) {
        throw new ConflictException(
          'One or more allocated inventory lots no longer exist.',
        );
      }

      const lotsById = new Map(lots.map((lot) => [lot.id, lot]));

      for (const allocation of sortedAllocations) {
        const lot = lotsById.get(allocation.lotId);

        if (
          !lot ||
          lot.warehouseId !== reservation.warehouseId ||
          lot.offerId !== reservation.offerId
        ) {
          throw new ConflictException(
            'An allocated inventory lot does not match this reservation.',
          );
        }

        if (lot.expirationDate && lot.expirationDate.getTime() <= now.getTime()) {
          throw new ConflictException(
            'An allocated inventory lot has expired and cannot be sold.',
          );
        }

        const allocated = toMilliUnits(allocation.quantity.toString());
        const remaining = toMilliUnits(lot.remainingQuantity.toString());

        if (allocated <= 0n || remaining < allocated) {
          throw new ConflictException(
            'An allocated inventory lot has insufficient remaining quantity.',
          );
        }
      }


      for (const allocation of sortedAllocations) {
        await tx.inventoryLot.update({
          where: { id: allocation.lotId },
          data: {
            remainingQuantity: {
              decrement: allocation.quantity,
            },
          },
        });
      }

      await tx.inventoryLevel.update({
        where: { id: level.id },
        data: {
          onHandQuantity: {
            decrement: fromMilliUnits(requested),
          },
          reservedQuantity: {
            decrement: fromMilliUnits(requested),
          },
        },
      });

      const updatedReservation = await tx.stockReservation.update({
        where: { id: reservation.id },
        data: {
          status: 'CONFIRMED',
          confirmedAt: now,
        },
        include: { allocations: true },
      });

      for (const allocation of sortedAllocations) {
        await tx.stockMovement.create({
          data: {
            warehouseId: reservation.warehouseId,
            offerId: reservation.offerId,
            lotId: allocation.lotId,
            type: 'SALE',
            quantity: allocation.quantity,
            referenceType: 'STOCK_RESERVATION',
            referenceId: reservation.id,
            idempotencyKey:
              `${reservation.idempotencyKey}:sale:${allocation.lotId}`,
          },
        });
      }

      return updatedReservation;
    });
  }
}