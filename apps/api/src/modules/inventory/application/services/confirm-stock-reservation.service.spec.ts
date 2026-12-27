import { ConflictException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { ConfirmStockReservationService } from './confirm-stock-reservation.service.js';

describe('ConfirmStockReservationService', () => {
  const input = {
    organizationId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    reservationId: '33333333-3333-4333-8333-333333333333',
  };

  const activeReservation = {
    id: input.reservationId,
    warehouseId: '11111111-1111-4111-8111-111111111111',
    offerId: '22222222-2222-4222-8222-222222222222',
    orderItemId: null,
    idempotencyKey: 'reservation-test-001',
    quantity: '12.000',
    status: 'ACTIVE',
    expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    allocations: [
      { lotId: 'lot-001', quantity: '5.000' },
      { lotId: 'lot-002', quantity: '7.000' },
    ],
  };

  const lots = [
    {
      id: 'lot-001',
      warehouseId: activeReservation.warehouseId,
      offerId: activeReservation.offerId,
      remainingQuantity: '5.000',
    },
    {
      id: 'lot-002',
      warehouseId: activeReservation.warehouseId,
      offerId: activeReservation.offerId,
      remainingQuantity: '10.000',
    },
  ];

  function createService(reservation: unknown = activeReservation) {
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: 'inventory-level-001' }]),

      stockReservation: {
        findUnique: vi.fn().mockResolvedValue(reservation),
        aggregate: vi.fn().mockResolvedValue({ _sum: { quantity: '12.000' } }),
        update: vi.fn().mockResolvedValue({
          ...activeReservation,
          status: 'CONFIRMED',
          confirmedAt: new Date(),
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

      inventoryLot: {
        findMany: vi.fn().mockResolvedValue(lots),
        update: vi.fn().mockResolvedValue({}),
      },
      warehouse: {
        findUnique: vi.fn().mockResolvedValue({
          organizationId: input.organizationId, status: 'ACTIVE', deletedAt: null,
          organization: { status: 'ACTIVE' },
        }),
      },
      sellerOffer: {
        findUnique: vi.fn().mockResolvedValue({
          status: 'ACTIVE', deletedAt: null,
          store: {
            id: 'seller-store-001', organizationId: input.organizationId, status: 'ACTIVE',
            organization: { status: 'ACTIVE' },
          },
        }),
      },

      orderItem: {
        findUnique: vi.fn().mockResolvedValue(null),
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

    const service = new ConfirmStockReservationService(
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

  it('returns an already confirmed reservation without changing inventory', async () => {
    const reservation = {
      ...activeReservation,
      status: 'CONFIRMED',
    };

    const { service, tx } = createService(reservation);

    const result = await service.execute(input);

    expect(result).toBe(reservation);
    expect(tx.inventoryLevel.update).not.toHaveBeenCalled();
    expect(tx.inventoryLot.update).not.toHaveBeenCalled();
    expect(tx.stockMovement.create).not.toHaveBeenCalled();
  });

  it.each(['RELEASED', 'EXPIRED', 'CANCELLED'])(
    'rejects a reservation with %s status',
    async (status) => {
      const { service, tx } = createService({
        ...activeReservation,
        status,
      });

      await expect(
        service.execute(input),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(tx.inventoryLevel.update).not.toHaveBeenCalled();
      expect(tx.inventoryLot.update).not.toHaveBeenCalled();
      expect(tx.stockMovement.create).not.toHaveBeenCalled();
    },
  );

  it('rejects an expired reservation', async () => {
    const { service, tx } = createService({
      ...activeReservation,
      expiresAt: new Date(Date.now() - 60_000),
    });

    await expect(
      service.execute(input),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(tx.inventoryLevel.update).not.toHaveBeenCalled();
    expect(tx.inventoryLot.update).not.toHaveBeenCalled();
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
    expect(tx.inventoryLot.update).not.toHaveBeenCalled();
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

    expect(tx.inventoryLot.findMany).not.toHaveBeenCalled();
    expect(tx.inventoryLevel.update).not.toHaveBeenCalled();
    expect(tx.stockMovement.create).not.toHaveBeenCalled();
  });

  it('rejects insufficient lot quantity', async () => {
    const { service, tx } = createService();

    tx.inventoryLot.findMany.mockResolvedValue([
      { ...lots[0], remainingQuantity: '4.000' },
      lots[1],
    ]);

    await expect(
      service.execute(input),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(tx.inventoryLot.update).not.toHaveBeenCalled();
    expect(tx.inventoryLevel.update).not.toHaveBeenCalled();
    expect(tx.stockMovement.create).not.toHaveBeenCalled();
  });

  it('rejects a lot that expires before reservation confirmation', async () => {
    const { service, tx } = createService();

    tx.inventoryLot.findMany.mockResolvedValue([
      {
        ...lots[0],
        expirationDate: new Date(Date.now() - 1_000),
      },
      lots[1],
    ]);

    await expect(
      service.execute(input),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(tx.inventoryLot.update).not.toHaveBeenCalled();
    expect(tx.inventoryLevel.update).not.toHaveBeenCalled();
    expect(tx.stockMovement.create).not.toHaveBeenCalled();
  });

  it('confirms stock across multiple lots and records sale movements', async () => {
    const { service, tx } = createService();

    const updatedReservation = {
      ...activeReservation,
      status: 'CONFIRMED',
      confirmedAt: new Date(),
    };

    tx.stockReservation.update.mockResolvedValue(updatedReservation);

    const result = await service.execute(input);

    expect(result).toBe(updatedReservation);

    // Advisory lock, reservation row, aggregate row, and two lot locks.
    expect(tx.$queryRaw).toHaveBeenCalledTimes(7);

    expect(tx.inventoryLot.update).toHaveBeenCalledTimes(2);

    expect(tx.inventoryLot.update).toHaveBeenNthCalledWith(1, {
      where: { id: 'lot-001' },
      data: {
        remainingQuantity: {
          decrement: '5.000',
        },
      },
    });

    expect(tx.inventoryLot.update).toHaveBeenNthCalledWith(2, {
      where: { id: 'lot-002' },
      data: {
        remainingQuantity: {
          decrement: '7.000',
        },
      },
    });

    expect(tx.inventoryLevel.update).toHaveBeenCalledWith({
      where: { id: 'inventory-level-001' },
      data: {
        onHandQuantity: {
          decrement: '12.000',
        },
        reservedQuantity: {
          decrement: '12.000',
        },
      },
    });

    expect(tx.stockReservation.update).toHaveBeenCalledWith({
      where: { id: input.reservationId },
      data: {
        status: 'CONFIRMED',
        confirmedAt: expect.any(Date),
      },
      include: { allocations: true },
    });

    expect(tx.stockMovement.create).toHaveBeenCalledTimes(2);

    expect(tx.stockMovement.create).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        data: expect.objectContaining({
          lotId: 'lot-001',
          type: 'SALE',
          quantity: '5.000',
          referenceType: 'STOCK_RESERVATION',
          referenceId: input.reservationId,
          idempotencyKey: 'reservation-test-001:sale:lot-001',
        }),
      }),
    );

    expect(tx.stockMovement.create).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        data: expect.objectContaining({
          lotId: 'lot-002',
          type: 'SALE',
          quantity: '7.000',
          referenceType: 'STOCK_RESERVATION',
          referenceId: input.reservationId,
          idempotencyKey: 'reservation-test-001:sale:lot-002',
        }),
      }),
    );
  });

  it('rejects confirmation when linked reservations exceed the order line quantity', async () => {
    const { service, tx } = createService({
      ...activeReservation,
      orderItemId: '44444444-4444-4444-8444-444444444444',
    });

    tx.orderItem.findUnique.mockResolvedValue({
      id: '44444444-4444-4444-8444-444444444444',
      offerId: activeReservation.offerId,
      quantity: '12.000',
      sellerOrder: {
        storeId: 'seller-store-001',
        status: 'CONFIRMED',
        order: { status: 'CONFIRMED' },
      },
    });
    tx.stockReservation.aggregate.mockResolvedValue({
      _sum: { quantity: '24.000' },
    });

    await expect(service.execute(input)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(tx.inventoryLevel.update).not.toHaveBeenCalled();
    expect(tx.inventoryLot.update).not.toHaveBeenCalled();
    expect(tx.stockMovement.create).not.toHaveBeenCalled();
  });

  it('rejects a linked order item with a different offer or quantity', async () => {
    const { service, tx } = createService({
      ...activeReservation,
      orderItemId: '44444444-4444-4444-8444-444444444444',
    });

    tx.orderItem.findUnique.mockResolvedValue({
      id: '44444444-4444-4444-8444-444444444444',
      offerId: activeReservation.offerId,
      quantity: '10.000',
      sellerOrder: {
        storeId: 'seller-store-001',
        status: 'CONFIRMED',
        order: { status: 'CONFIRMED' },
      },
    });

    await expect(
      service.execute(input),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(tx.inventoryLot.update).not.toHaveBeenCalled();
    expect(tx.inventoryLevel.update).not.toHaveBeenCalled();
    expect(tx.stockReservation.update).not.toHaveBeenCalled();
    expect(tx.stockMovement.create).not.toHaveBeenCalled();
  });
});