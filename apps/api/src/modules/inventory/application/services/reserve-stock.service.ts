import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';

export interface ReserveStockInput {
  organizationId: string;
  warehouseId: string;
  offerId: string;
  quantity: string | number;
  idempotencyKey: string;
  referenceType?: string;
  referenceId?: string;
  orderItemId?: string;
  expiresAt?: Date;
}

function toMilliUnits(value: string | number): bigint {
  const normalized = String(value).trim();

  if (!/^\d{1,11}(\.\d{1,3})?$/.test(normalized)) {
    throw new BadRequestException(
      'Quantity must be a positive decimal with at most 3 decimal places.',
    );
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
export class ReserveStockService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(input: ReserveStockInput) {
    const uuidPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

    if (
      !uuidPattern.test(input.organizationId) ||
      !uuidPattern.test(input.warehouseId) ||
      !uuidPattern.test(input.offerId) ||
      (input.orderItemId !== undefined &&
        !uuidPattern.test(input.orderItemId))
    ) {
      throw new BadRequestException(
        'Invalid organization, warehouse, offer, or order item ID.',
      );
    }

    const requested = toMilliUnits(input.quantity);

    if (requested <= 0n) {
      throw new BadRequestException('Quantity must be greater than zero.');
    }

    if (
      typeof input.idempotencyKey !== 'string' ||
      !/^[\x21-\x7E]{1,100}$/.test(input.idempotencyKey)
    ) {
      throw new BadRequestException('Invalid idempotency key.');
    }

    if (
      input.referenceType !== undefined &&
      (typeof input.referenceType !== 'string' ||
        input.referenceType.length === 0 ||
        input.referenceType.length > 60)
    ) {
      throw new BadRequestException('Invalid reference type.');
    }

    if (
      input.referenceId !== undefined &&
      (typeof input.referenceId !== 'string' || input.referenceId.length > 100)
    ) {
      throw new BadRequestException('Invalid reference ID.');
    }

    const validationNow = new Date();

    if (
      input.expiresAt !== undefined &&
      (!(input.expiresAt instanceof Date) ||
        !Number.isFinite(input.expiresAt.getTime()))
    ) {
      throw new BadRequestException(
        'Reservation expiration must be a valid date.',
      );
    }

    const expiresAt =
      input.expiresAt ?? new Date(validationNow.getTime() + 15 * 60 * 1000);

    if (expiresAt <= validationNow) {
      throw new BadRequestException(
        'Reservation expiration must be in the future.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      // Serialize retries for the same idempotency key before reading state.
      await tx.$queryRaw<Array<{ locked: number }>>`
        WITH lock AS MATERIALIZED (
          SELECT pg_advisory_xact_lock(
            hashtextextended(${`stock-reservation-idempotency:${input.idempotencyKey}`}, 0)
          )
        )
        SELECT 1 AS locked FROM lock
      `;

      const existing = await tx.stockReservation.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
        include: { allocations: true },
      });

      if (existing) {
        const existingTenantAccess = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT w."id"
          FROM "warehouses" w
          WHERE w."id" = ${existing.warehouseId}::uuid
            AND w."organizationId" = ${input.organizationId}::uuid
          FOR SHARE OF w
        `;
        if (existingTenantAccess.length === 0) {
          throw new NotFoundException('Stock reservation not found.');
        }

        const sameRequest =
          existing.warehouseId === input.warehouseId &&
          existing.offerId === input.offerId &&
          toMilliUnits(existing.quantity.toString()) === requested &&
          existing.orderItemId === (input.orderItemId ?? null) &&
          existing.referenceType === (input.referenceType ?? null) &&
          existing.referenceId === (input.referenceId ?? null) &&
          (input.expiresAt === undefined ||
            existing.expiresAt.getTime() === input.expiresAt.getTime());

        if (!sameRequest) {
          throw new ConflictException(
            'Idempotency key has already been used for another request.',
          );
        }

        return existing;
      }

      // Prevent a concurrent suspension, deletion, or ownership change while
      // validating the warehouse and seller side of this reservation.
      const warehouseLocks = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT w."id"
        FROM "warehouses" w
        JOIN "organizations" org ON org."id" = w."organizationId"
        WHERE w."id" = ${input.warehouseId}::uuid
        FOR SHARE OF w, org
      `;

      if (warehouseLocks.length === 0) {
        throw new NotFoundException('Active warehouse not found.');
      }

      const warehouse = await tx.warehouse.findUnique({
        where: { id: input.warehouseId },
        select: {
          id: true,
          organizationId: true,
          status: true,
          deletedAt: true,
          organization: {
            select: { status: true },
          },
        },
      });

      if (
        !warehouse ||
        warehouse.organizationId !== input.organizationId ||
        warehouse.status !== 'ACTIVE' ||
        warehouse.deletedAt ||
        warehouse.organization.status !== 'ACTIVE'
      ) {
        throw new NotFoundException('Active warehouse not found.');
      }

      const offerLocks = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT o."id"
        FROM "seller_offers" o
        JOIN "seller_stores" s ON s."id" = o."storeId"
        JOIN "organizations" org ON org."id" = s."organizationId"
        WHERE o."id" = ${input.offerId}::uuid
        FOR SHARE OF o, s, org
      `;

      if (offerLocks.length === 0) {
        throw new NotFoundException('Active seller offer not found.');
      }

      const offer = await tx.sellerOffer.findUnique({
        where: { id: input.offerId },
        select: {
          id: true,
          status: true,
          minimumQuantity: true,
          maximumQuantity: true,
          quantityStep: true,
          availableFrom: true,
          availableUntil: true,
          deletedAt: true,
          store: {
            select: {
              id: true,
              organizationId: true,
              status: true,
              organization: {
                select: { status: true },
              },
            },
          },
        },
      });

      if (!offer || offer.deletedAt || offer.status !== 'ACTIVE') {
        throw new NotFoundException('Active seller offer not found.');
      }

      if (
        offer.store.status !== 'ACTIVE' ||
        offer.store.organization.status !== 'ACTIVE'
      ) {
        throw new ConflictException(
          'Seller store and organization must be active to reserve stock.',
        );
      }

      if (offer.store.organizationId !== warehouse.organizationId) {
        throw new ConflictException(
          'Warehouse and seller offer must belong to the same organization.',
        );
      }

      if (input.orderItemId) {
        const orderItemLocks = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id"
          FROM "order_items"
          WHERE "id" = ${input.orderItemId}::uuid
          FOR UPDATE
        `;

        if (orderItemLocks.length === 0) {
          throw new ConflictException(
            'Reservation must match its linked order item and quantity.',
          );
        }

        const orderItem = await tx.orderItem.findUnique({
          where: { id: input.orderItemId },
          select: {
            offerId: true,
            quantity: true,
            sellerOrder: {
              select: {
                storeId: true,
                status: true,
                order: { select: { status: true } },
              },
            },
          },
        });

        if (
          !orderItem ||
          orderItem.offerId !== input.offerId ||
          orderItem.sellerOrder.storeId !== offer.store.id ||
          toMilliUnits(orderItem.quantity.toString()) !== requested ||
          ['CANCELLED', 'REJECTED'].includes(orderItem.sellerOrder.status) ||
          ['CANCELLED', 'REJECTED'].includes(orderItem.sellerOrder.order.status)
        ) {
          throw new ConflictException(
            'Reservation must match its linked order item and quantity.',
          );
        }

        // The order-item row lock serializes all reservations for this line.
        // Count active and confirmed reservations to prevent over-fulfillment.
        const existingForLine = await tx.stockReservation.aggregate({
          where: {
            orderItemId: input.orderItemId,
            status: { in: ['ACTIVE', 'CONFIRMED'] },
          },
          _sum: { quantity: true },
        });
        const alreadyCommitted = toMilliUnits(
          existingForLine._sum.quantity?.toString() ?? '0',
        );
        if (alreadyCommitted + requested > toMilliUnits(orderItem.quantity.toString())) {
          throw new ConflictException(
            'Reservations exceed the remaining quantity on this order item.',
          );
        }
      }

      let now = new Date();

      if (expiresAt <= now) {
        throw new BadRequestException(
          'Reservation expiration must still be in the future.',
        );
      }

      if (offer.availableFrom && offer.availableFrom > now) {
        throw new ConflictException('Offer is not available yet.');
      }

      if (offer.availableUntil && offer.availableUntil <= now) {
        throw new ConflictException('Offer availability has expired.');
      }

      const minimum = toMilliUnits(offer.minimumQuantity.toString());
      const step = toMilliUnits(offer.quantityStep.toString());

      if (requested < minimum) {
        throw new BadRequestException(
          `Minimum order quantity is ${offer.minimumQuantity.toString()}.`,
        );
      }

      if (
        offer.maximumQuantity &&
        requested > toMilliUnits(offer.maximumQuantity.toString())
      ) {
        throw new BadRequestException('Maximum order quantity exceeded.');
      }

      if (step <= 0n || (requested - minimum) % step !== 0n) {
        throw new BadRequestException(
          'Quantity does not match the offer quantity step.',
        );
      }

      // Global stock lock order: aggregate row first, then any lot rows.
      const lockRows = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id"
        FROM "inventory_levels"
        WHERE "warehouseId" = ${input.warehouseId}::uuid
          AND "offerId" = ${input.offerId}::uuid
        FOR UPDATE
      `;

      if (lockRows.length === 0) {
        throw new ConflictException(
          'No inventory record exists for this warehouse and offer.',
        );
      }

      const level = await tx.inventoryLevel.findUniqueOrThrow({
        where: {
          warehouseId_offerId: {
            warehouseId: input.warehouseId,
            offerId: input.offerId,
          },
        },
      });

      const onHand = toMilliUnits(level.onHandQuantity.toString());
      const reserved = toMilliUnits(level.reservedQuantity.toString());
      const available = onHand - reserved;

      if (available < requested) {
        throw new ConflictException('Insufficient available inventory.');
      }

      // Keep lot locks deterministic and after the aggregate lock.
      await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id"
        FROM "inventory_lots"
        WHERE "warehouseId" = ${input.warehouseId}::uuid
          AND "offerId" = ${input.offerId}::uuid
          AND "remainingQuantity" > 0
          AND ("expirationDate" IS NULL OR "expirationDate" > ${now})
        ORDER BY "id"
        FOR UPDATE
      `;

      // Re-evaluate time after waiting for row locks so an expiring offer,
      // reservation or lot is never accepted using a stale timestamp.
      now = new Date();

      if (expiresAt <= now) {
        throw new BadRequestException(
          'Reservation expiration must still be in the future.',
        );
      }

      if (offer.availableUntil && offer.availableUntil <= now) {
        throw new ConflictException('Offer availability has expired.');
      }

      const lots = await tx.inventoryLot.findMany({
        where: {
          warehouseId: input.warehouseId,
          offerId: input.offerId,
          remainingQuantity: { gt: 0 },
          OR: [
            { expirationDate: null },
            { expirationDate: { gt: now } },
          ],
        },
        include: {
          allocations: {
            where: {
              reservation: { status: 'ACTIVE' },
            },
            select: { quantity: true },
          },
        },
      });

      lots.sort((a, b) => {
        if (!a.expirationDate && !b.expirationDate) {
          return (
            a.receivedAt.getTime() - b.receivedAt.getTime() ||
            a.id.localeCompare(b.id)
          );
        }

        if (!a.expirationDate) return 1;
        if (!b.expirationDate) return -1;

        const expirationDifference =
          a.expirationDate.getTime() - b.expirationDate.getTime();

        return expirationDifference !== 0
          ? expirationDifference
          : (
              a.receivedAt.getTime() - b.receivedAt.getTime() ||
              a.id.localeCompare(b.id)
            );
      });

      const allocations: Array<{ lotId: string; quantity: string }> = [];
      let remaining = requested;

      for (const lot of lots) {
        const lotRemaining = toMilliUnits(
          lot.remainingQuantity.toString(),
        );

        const activeAllocated = lot.allocations.reduce(
          (sum, allocation) =>
            sum + toMilliUnits(allocation.quantity.toString()),
          0n,
        );

        const lotAvailable = lotRemaining - activeAllocated;

        if (lotAvailable <= 0n) continue;

        const allocated = remaining < lotAvailable
          ? remaining
          : lotAvailable;

        allocations.push({
          lotId: lot.id,
          quantity: fromMilliUnits(allocated),
        });

        remaining -= allocated;

        if (remaining === 0n) break;
      }

      if (remaining > 0n) {
        throw new ConflictException(
          'Available inventory lots cannot satisfy this reservation.',
        );
      }

      if (expiresAt <= new Date()) {
        throw new BadRequestException(
          'Reservation expiration must still be in the future.',
        );
      }

      const reservation = await tx.stockReservation.create({
        data: {
          warehouseId: input.warehouseId,
          offerId: input.offerId,
          orderItemId: input.orderItemId,
          idempotencyKey: input.idempotencyKey,
          quantity: fromMilliUnits(requested),
          referenceType: input.referenceType,
          referenceId: input.referenceId,
          expiresAt,
          allocations: {
            create: allocations.map((allocation) => ({
              lotId: allocation.lotId,
              quantity: allocation.quantity,
            })),
          },
        },
        include: { allocations: true },
      });

      await tx.inventoryLevel.update({
        where: { id: level.id },
        data: {
          reservedQuantity: {
            increment: fromMilliUnits(requested),
          },
        },
      });

      for (const allocation of allocations) {
        await tx.stockMovement.create({
          data: {
            warehouseId: input.warehouseId,
            offerId: input.offerId,
            lotId: allocation.lotId,
            type: 'RESERVATION',
            quantity: allocation.quantity,
            referenceType: 'STOCK_RESERVATION',
            referenceId: reservation.id,
            idempotencyKey:
              `${input.idempotencyKey}:reserve:${allocation.lotId}`,
          },
        });
      }

      return reservation;
    });
  }
}