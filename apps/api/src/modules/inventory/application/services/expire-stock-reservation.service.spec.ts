import { ConflictException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { ExpireStockReservationService } from './expire-stock-reservation.service.js';

describe('ExpireStockReservationService', () => {
  const input = {
    reservationId: '33333333-3333-4333-8333-333333333333',
  };

  const activeReservation = {
    id: input.reservationId,
    warehouseId: '11111111-1111-4111-8111-111111111111',
    offerId: '22222222-2222-4222-8222-222222222222',
    idempotencyKey: 'reservation-test-001',
    quantity: '12.000',
    status: 'ACTIVE',
    expiresAt: new Date(Date.now() - 60_000),
    allocations: [
      { lotId: 'lot-001', quantity: '5.000' },
      { lotId: 'lot-002', quantity: '7.000' },
    ],
  };

  function createService(reservation: unknown = activeReservation) {
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: 'inventory-level-001' }]),

      stockReservation: {
        findUnique: vi.fn().mockResolvedValue(reservation),
        update: vi.fn().mockResolvedValue({
          ...activeReservation,
          status: 'EXPIRED',
          releasedAt: new Date(),
        }),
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

    const service = new ExpireStockReservationService(
      prismaMock as unknown as PrismaService,
    );

    return { service, prismaMock, tx };
  }

  it('rejects an empty reservation ID', async () => {
    const { service, prismaMock } = createService();

    await expect(
      service.execute({ reservationId: '' }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it('throws when the reservation does not exist', async () => {
    const { service, tx } = createService(null);

    await expect(
      service.execute(input),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(tx.stockReservation.findUnique).toHaveBeenCalledOnce();
    expect(tx.inventoryLevel.update).not.toHaveBeenCalled();
  });

  it('returns an already expired reservation without changing inventory', async () => {
    const reservation = {
      ...activeReservation,
      status: 'EXPIRED',
    };

    const { service, tx } = createService(reservation);

    const result = await service.execute(input);

    expect(result).toBe(reservation);
    expect(tx.inventoryLevel.update).not.toHaveBeenCalled();
    expect(tx.stockMovement.create).not.toHaveBeenCalled();
  });

  it.each(['RELEASED', 'CANCELLED'])(
    'returns a reservation with %s status without changing inventory',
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

  it('rejects a reservation that has not expired', async () => {
    const { service, tx } = createService({
      ...activeReservation,
      expiresAt: new Date(Date.now() + 60_000),
    });

    await expect(
      service.execute(input),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(tx.inventoryLevel.update).not.toHaveBeenCalled();
    expect(tx.stockMovement.create).not.toHaveBeenCalled();
  });

  it('rejects a confirmed reservation', async () => {
    const { service, tx } = createService({
      ...activeReservation,
      status: 'CONFIRMED',
    });

    await expect(
      service.execute(input),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(tx.inventoryLevel.update).not.toHaveBeenCalled();
    expect(tx.stockMovement.create).not.toHaveBeenCalled();
  });

  it('rejects inconsistent allocation totals', async () => {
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
    expect(tx.stockMovement.create).not.toHaveBeenCalled();
  });

  it('rejects insufficient aggregate reserved inventory', async () => {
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
    expect(tx.stockMovement.create).not.toHaveBeenCalled();
  });

  it('rejects when the inventory level row does not exist', async () => {
    const { service, tx } = createService();

    tx.$queryRaw
      .mockResolvedValueOnce([{ locked: 1 }])
      .mockResolvedValueOnce([{ id: input.reservationId }])
      .mockResolvedValueOnce([{ id: activeReservation.warehouseId }])
      .mockResolvedValueOnce([{ id: activeReservation.offerId }])
      .mockResolvedValueOnce([]);

    await expect(
      service.execute(input),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(tx.inventoryLevel.update).not.toHaveBeenCalled();
    expect(tx.stockMovement.create).not.toHaveBeenCalled();
  });

  it('expires the reservation and releases aggregate reserved quantity', async () => {
    const { service, tx } = createService();

    const updatedReservation = {
      ...activeReservation,
      status: 'EXPIRED',
      releasedAt: new Date(),
    };

    tx.stockReservation.update.mockResolvedValue(updatedReservation);

    const result = await service.execute(input);

    expect(result).toBe(updatedReservation);

    // Advisory lock and inventory aggregate row lock.
    expect(tx.$queryRaw).toHaveBeenCalledTimes(5);

    expect(tx.stockReservation.update).toHaveBeenCalledWith({
      where: { id: input.reservationId },
      data: {
        status: 'EXPIRED',
        releasedAt: expect.any(Date),
      },
      include: { allocations: true },
    });

    expect(tx.inventoryLevel.update).toHaveBeenCalledWith({
      where: { id: 'inventory-level-001' },
      data: {
        reservedQuantity: {
          decrement: '12.000',
        },
      },
    });

    expect(tx.stockMovement.create).toHaveBeenCalledTimes(2);

    expect(tx.stockMovement.create).toHaveBeenNthCalledWith(
      1,
      {
        data: {
          warehouseId: activeReservation.warehouseId,
          offerId: activeReservation.offerId,
          lotId: 'lot-001',
          type: 'RESERVATION_RELEASE',
          quantity: '5.000',
          referenceType: 'STOCK_RESERVATION',
          referenceId: input.reservationId,
          idempotencyKey: 'reservation-test-001:expire:lot-001',
        },
      },
    );

    expect(tx.stockMovement.create).toHaveBeenNthCalledWith(
      2,
      {
        data: {
          warehouseId: activeReservation.warehouseId,
          offerId: activeReservation.offerId,
          lotId: 'lot-002',
          type: 'RESERVATION_RELEASE',
          quantity: '7.000',
          referenceType: 'STOCK_RESERVATION',
          referenceId: input.reservationId,
          idempotencyKey: 'reservation-test-001:expire:lot-002',
        },
      },
    );
  });
});