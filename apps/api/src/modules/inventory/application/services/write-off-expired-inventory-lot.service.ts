import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';

export interface WriteOffExpiredInventoryLotInput {
  organizationId: string;
  lotId: string;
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
  return `${value / 1000n}.${String(value % 1000n).padStart(3, '0')}`;
}

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

@Injectable()
export class WriteOffExpiredInventoryLotService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(input: WriteOffExpiredInventoryLotInput) {
    if (!UUID.test(input.organizationId ?? '') || !UUID.test(input.lotId ?? '')) {
      throw new ConflictException('Invalid organization or inventory lot ID.');
    }

    return this.prisma.$transaction(async (tx) => {
      // Tenant scope is part of the initial lookup, so cross-organization callers
      // cannot distinguish a missing lot from another organization's lot.
      const lotLocks = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT l."id"
        FROM "inventory_lots" l
        JOIN "warehouses" w ON w."id" = l."warehouseId"
        JOIN "organizations" org ON org."id" = w."organizationId"
        WHERE l."id" = ${input.lotId}::uuid
          AND w."organizationId" = ${input.organizationId}::uuid
      `;
      if (lotLocks.length === 0) {
        throw new NotFoundException('Inventory lot not found.');
      }

      const lot = await tx.inventoryLot.findUnique({
        where: { id: input.lotId },
        select: {
          id: true,
          warehouseId: true,
          offerId: true,
          expirationDate: true,
          remainingQuantity: true,
        },
      });
      if (!lot) throw new NotFoundException('Inventory lot not found.');

      const levelLocks = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "inventory_levels"
        WHERE "warehouseId" = ${lot.warehouseId}::uuid
          AND "offerId" = ${lot.offerId}::uuid
        FOR UPDATE
      `;
      if (levelLocks.length === 0) {
        throw new ConflictException('Inventory aggregate does not exist.');
      }

      const level = await tx.inventoryLevel.findUniqueOrThrow({
        where: { warehouseId_offerId: {
          warehouseId: lot.warehouseId,
          offerId: lot.offerId,
        } },
      });

      // Keep the shared stock-writer lock order: aggregate first, then lot.
      // Confirmation/reservation already use this order, avoiding lock cycles.
      const lockedLot = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT l."id"
        FROM "inventory_lots" l
        JOIN "warehouses" w ON w."id" = l."warehouseId"
        WHERE l."id" = ${lot.id}::uuid
          AND w."organizationId" = ${input.organizationId}::uuid
        FOR UPDATE OF l
      `;
      if (lockedLot.length === 0) {
        throw new NotFoundException('Inventory lot not found.');
      }
      const currentLot = await tx.inventoryLot.findUniqueOrThrow({
        where: { id: lot.id },
        select: { expirationDate: true, remainingQuantity: true },
      });
      if (!currentLot.expirationDate || currentLot.expirationDate.getTime() > Date.now()) {
        throw new ConflictException('Inventory lot has not expired.');
      }

      const remaining = toMilliUnits(currentLot.remainingQuantity.toString());
      if (remaining === 0n) return { lotId: lot.id, writtenOffQuantity: '0.000' };

      const activeAllocations = await tx.stockReservationAllocation.aggregate({
        where: {
          lotId: lot.id,
          reservation: { status: 'ACTIVE' },
        },
        _sum: { quantity: true },
      });
      if (toMilliUnits(activeAllocations._sum.quantity?.toString() ?? '0') > 0n) {
        throw new ConflictException(
          'Expired lot has active reservations; release or expire them before write-off.',
        );
      }

      const onHand = toMilliUnits(level.onHandQuantity.toString());
      if (onHand < remaining) {
        throw new ConflictException('Inventory aggregate is inconsistent with the lot.');
      }

      const now = new Date();
      // The immutable per-lot key makes retries safe and prevents duplicate
      // write-off movements if a caller retries after a network timeout.
      await tx.inventoryLot.update({
        where: { id: lot.id },
        data: { remainingQuantity: '0.000' },
      });
      await tx.inventoryLevel.update({
        where: { id: level.id },
        data: { onHandQuantity: { decrement: fromMilliUnits(remaining) } },
      });
      await tx.stockMovement.create({
        data: {
          warehouseId: lot.warehouseId,
          offerId: lot.offerId,
          lotId: lot.id,
          type: 'EXPIRATION',
          quantity: fromMilliUnits(remaining),
          referenceType: 'INVENTORY_LOT',
          referenceId: lot.id,
          idempotencyKey: `lot-expiration:${lot.id}`,
          note: `Expired inventory written off at ${now.toISOString()}`,
        },
      });

      return { lotId: lot.id, writtenOffQuantity: fromMilliUnits(remaining) };
    });
  }
}
