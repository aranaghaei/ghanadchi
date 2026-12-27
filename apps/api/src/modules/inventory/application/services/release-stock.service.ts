import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';

export interface ReleaseStockInput {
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
export class ReleaseStockService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(input: ReleaseStockInput) {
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

      if (
        reservation.status === 'RELEASED' ||
        reservation.status === 'EXPIRED' ||
        reservation.status === 'CANCELLED'
      ) {
        return reservation;
      }

      if (reservation.status !== 'ACTIVE') {
        throw new ConflictException(
          'Only active stock reservations can be released.',
        );
      }

      // Keep the shared stock-writer lock order aligned with reservation and
      // confirmation paths: warehouse/organization, then offer/store/org,
      // then inventory aggregate. This avoids FK-trigger lock cycles.
      const warehouseLocks = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT w."id"
        FROM "warehouses" w
        JOIN "organizations" org ON org."id" = w."organizationId"
        WHERE w."id" = ${reservation.warehouseId}::uuid
          AND w."organizationId" = ${input.organizationId}::uuid
        FOR SHARE OF w, org
      `;
      if (warehouseLocks.length === 0) {
        throw new ConflictException('Reservation warehouse no longer exists.');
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
      if (offerLocks.length === 0) {
        throw new ConflictException('Reservation offer no longer exists.');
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

      const lockRows = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id"
        FROM "inventory_levels"
        WHERE "warehouseId" = ${reservation.warehouseId}::uuid
          AND "offerId" = ${reservation.offerId}::uuid
        FOR UPDATE
      `;

      if (lockRows.length === 0) {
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

      const reserved = toMilliUnits(level.reservedQuantity.toString());

      if (reserved < requested) {
        throw new ConflictException(
          'Reserved inventory is inconsistent with this reservation.',
        );
      }

      const updatedReservation = await tx.stockReservation.update({
        where: { id: reservation.id },
        data: {
          status: 'RELEASED',
          releasedAt: new Date(),
        },
        include: { allocations: true },
      });

      await tx.inventoryLevel.update({
        where: { id: level.id },
        data: {
          reservedQuantity: {
            decrement: fromMilliUnits(requested),
          },
        },
      });

      for (const allocation of reservation.allocations) {
        await tx.stockMovement.create({
          data: {
            warehouseId: reservation.warehouseId,
            offerId: reservation.offerId,
            lotId: allocation.lotId,
            type: 'RESERVATION_RELEASE',
            quantity: allocation.quantity,
            referenceType: 'STOCK_RESERVATION',
            referenceId: reservation.id,
            idempotencyKey:
              `${reservation.idempotencyKey}:release:${allocation.lotId}`,
          },
        });
      }

      return updatedReservation;
    });
  }
}