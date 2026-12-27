import { ConflictException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { WriteOffExpiredInventoryLotService } from './write-off-expired-inventory-lot.service.js';

describe('WriteOffExpiredInventoryLotService', () => {
  const input = {
    organizationId: '11111111-1111-4111-8111-111111111111',
    lotId: '22222222-2222-4222-8222-222222222222',
  };
  const lot = {
    id: input.lotId,
    warehouseId: '33333333-3333-4333-8333-333333333333',
    offerId: '44444444-4444-4444-8444-444444444444',
    expirationDate: new Date(Date.now() - 60_000),
    remainingQuantity: '7.500',
  };

  function createService(options: {
    lotLocks?: Array<{ id: string }>;
    activeQuantity?: string;
    lot?: typeof lot | null;
  } = {}) {
    const tx = {
      $queryRaw: vi.fn()
        .mockResolvedValueOnce(options.lotLocks ?? [{ id: lot.id }])
        .mockResolvedValueOnce([{ id: 'level-1' }])
        .mockResolvedValueOnce([{ id: lot.id }]),
      inventoryLot: {
        findUnique: vi.fn().mockResolvedValue(options.lot ?? lot),
        findUniqueOrThrow: vi.fn().mockResolvedValue({
          expirationDate: (options.lot ?? lot)?.expirationDate ?? null,
          remainingQuantity: (options.lot ?? lot)?.remainingQuantity ?? '0.000',
        }),
        update: vi.fn().mockResolvedValue({}),
      },
      inventoryLevel: {
        findUniqueOrThrow: vi.fn().mockResolvedValue({
          id: 'level-1', onHandQuantity: '12.500', reservedQuantity: '0.000',
        }),
        update: vi.fn().mockResolvedValue({}),
      },
      stockReservationAllocation: {
        aggregate: vi.fn().mockResolvedValue({
          _sum: { quantity: options.activeQuantity ?? '0.000' },
        }),
      },
      stockMovement: { create: vi.fn().mockResolvedValue({}) },
    };
    const prisma = {
      $transaction: vi.fn(async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx)),
    };
    return {
      service: new WriteOffExpiredInventoryLotService(prisma as unknown as PrismaService),
      prisma,
      tx,
    };
  }

  it('writes off an expired, unreserved lot and records an expiration movement', async () => {
    const { service, tx } = createService();
    await expect(service.execute(input)).resolves.toEqual({
      lotId: lot.id, writtenOffQuantity: '7.500',
    });
    expect(tx.inventoryLot.update).toHaveBeenCalledWith({
      where: { id: lot.id }, data: { remainingQuantity: '0.000' },
    });
    expect(tx.inventoryLevel.update).toHaveBeenCalledOnce();
    expect(tx.stockMovement.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        type: 'EXPIRATION', quantity: '7.500',
        idempotencyKey: `lot-expiration:${lot.id}`,
      }),
    }));
  });

  it('does not reveal a lot belonging to another organization', async () => {
    const { service, tx } = createService({ lotLocks: [] });
    await expect(service.execute(input)).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.inventoryLot.findUnique).not.toHaveBeenCalled();
    expect(tx.stockMovement.create).not.toHaveBeenCalled();
  });

  it('refuses write-off while active reservations still reference the lot', async () => {
    const { service, tx } = createService({ activeQuantity: '1.000' });
    await expect(service.execute(input)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.inventoryLot.update).not.toHaveBeenCalled();
    expect(tx.inventoryLevel.update).not.toHaveBeenCalled();
    expect(tx.stockMovement.create).not.toHaveBeenCalled();
  });

  it('does not write off a lot before its expiration date', async () => {
    const { service, tx } = createService({
      lot: { ...lot, expirationDate: new Date(Date.now() + 60_000) },
    });
    await expect(service.execute(input)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.inventoryLevel.update).not.toHaveBeenCalled();
  });
});
