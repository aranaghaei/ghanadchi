import { ConflictException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { ReleaseStockService } from './release-stock.service.js';

describe('ReleaseStockService', () => {
  const input = {
    organizationId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    reservationId: '33333333-3333-4333-8333-333333333333',
  };

  const activeReservation = {
    id: input.reservationId,
    warehouseId: '11111111-1111-4111-8111-111111111111',
    offerId: '22222222-2222-4222-8222-222222222222',
    idempotencyKey: 'reservation-test-001',
    quantity: '12.000',
    status: 'ACTIVE',
    allocations: [
      {
        lotId: 'lot-001',
        quantity: '5.000',
      },
      {
        lotId: 'lot-002',
        quantity: '7.000',
      },
    ],
  };

  function createService(reservation: unknown = activeReservation) {
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: 'inventory-level-001' }]),
      stockReservation: {
        findUnique: vi.fn().mockResolvedValue(reservation),
        update: vi.fn(),
      },
      inventoryLevel: {
        findUniqueOrThrow: vi.fn().mockResolvedValue({
          id: 'inventory-level-001',
          onHandQuantity: '35.000',
          reservedQuantity: '12.000',
        }),
        update: vi.fn().mockResolvedValue({}),
      },
      stockMovement: {
        create: vi.fn().mockResolvedValue({}),
      },
    };

    const prismaMock = {
      $transaction: vi.fn(
        async (callback: (client: typeof tx) => Promise<unknown>) =>
          callback(tx),
      ),
    };

    const service = new ReleaseStockService(
      prismaMock as unknown as PrismaService,
    );

    return { service, prismaMock, tx };
  }

  it('rejects an empty reservation ID', async () => {
    const { service, prismaMock } = createService();

    await expect(
      service.execute({ ...input, reservationId: '' }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it('does not reveal a reservation owned by another organization', async () => {
    const { service, tx } = createService();
    tx.$queryRaw
      .mockResolvedValueOnce([{ locked: 1 }])
      .mockResolvedValueOnce([]);

    await expect(service.execute(input)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(tx.stockReservation.findUnique).not.toHaveBeenCalled();
  });

  it('throws when the reservation does not exist', async () => {
    const { service, tx } = createService(null);

    await expect(
      service.execute(input),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(tx.stockReservation.findUnique).toHaveBeenCalledOnce();
    expect(tx.inventoryLevel.update).not.toHaveBeenCalled();
  });

  it.each(['RELEASED', 'EXPIRED', 'CANCELLED'])(
    'does not release a reservation already in %s status',
    async (status) => {
      const reservation = {
        ...activeReservation,
        status,
      };

      const { service, tx } = createService(reservation);

      const result = await service.execute(input);

      expect(result).toBe(reservation);
      expect(tx.inventoryLevel.update).not.toHaveBeenCalled();
      expect(tx.stockMovement.create).not.toHaveBeenCalled();
    },
  );

  it('does not release a confirmed reservation', async () => {
    const { service, tx } = createService({
      ...activeReservation,
      status: 'CONFIRMED',
    });

    await expect(
      service.execute(input),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(tx.inventoryLevel.update).not.toHaveBeenCalled();
  });

  it('releases an active reservation and records movements', async () => {
    const { service, tx } = createService();

    const updatedReservation = {
      ...activeReservation,
      status: 'RELEASED',
      allocations: activeReservation.allocations,
    };

    tx.stockReservation.update.mockResolvedValue(updatedReservation);

    const result = await service.execute(input);

    expect(result).toBe(updatedReservation);

    expect(tx.$queryRaw).toHaveBeenCalledTimes(5);

    expect(tx.inventoryLevel.update).toHaveBeenCalledWith({
      where: { id: 'inventory-level-001' },
      data: {
        reservedQuantity: {
          decrement: '12.000',
        },
      },
    });

    expect(tx.stockReservation.update).toHaveBeenCalledWith({
      where: { id: input.reservationId },
      data: expect.objectContaining({
        status: 'RELEASED',
        releasedAt: expect.any(Date),
      }),
      include: { allocations: true },
    });

    expect(tx.stockMovement.create).toHaveBeenCalledTimes(2);

    expect(tx.stockMovement.create).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        data: expect.objectContaining({
          lotId: 'lot-001',
          type: 'RESERVATION_RELEASE',
          quantity: '5.000',
          idempotencyKey:
            'reservation-test-001:release:lot-001',
        }),
      }),
    );

    expect(tx.stockMovement.create).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        data: expect.objectContaining({
          lotId: 'lot-002',
          type: 'RESERVATION_RELEASE',
          quantity: '7.000',
          idempotencyKey:
            'reservation-test-001:release:lot-002',
        }),
      }),
    );
  });

  it('rejects inconsistent reservation allocation totals', async () => {
    const { service, tx } = createService({
      ...activeReservation,
      allocations: [
        { lotId: 'lot-001', quantity: '5.000' },
      ],
    });

    await expect(
      service.execute(input),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(tx.inventoryLevel.update).not.toHaveBeenCalled();
    expect(tx.stockReservation.update).not.toHaveBeenCalled();
  });

  it('rejects when aggregate reserved inventory is insufficient', async () => {
    const { service, tx } = createService();

    tx.inventoryLevel.findUniqueOrThrow.mockResolvedValue({
      id: 'inventory-level-001',
      onHandQuantity: '35.000',
      reservedQuantity: '10.000',
    });

    await expect(
      service.execute(input),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(tx.inventoryLevel.update).not.toHaveBeenCalled();
    expect(tx.stockReservation.update).not.toHaveBeenCalled();
    expect(tx.stockMovement.create).not.toHaveBeenCalled();
  });
});