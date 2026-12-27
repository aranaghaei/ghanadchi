import { BadRequestException, ConflictException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { ReserveStockService } from './reserve-stock.service.js';

describe('ReserveStockService', () => {
  const validInput = {
    organizationId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    warehouseId: '11111111-1111-4111-8111-111111111111',
    offerId: '22222222-2222-4222-8222-222222222222',
    quantity: '2',
    idempotencyKey: 'reservation-test-001',
  };

  function createService(existingReservation: unknown = null) {
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ locked: 1 }]),
      stockReservation: {
        findUnique: vi.fn().mockResolvedValue(existingReservation),
        aggregate: vi.fn().mockResolvedValue({ _sum: { quantity: null } }),
        create: vi.fn(),
      },
      warehouse: {
        findUnique: vi.fn(),
      },
      sellerOffer: {
        findUnique: vi.fn(),
      },
      orderItem: {
        findUnique: vi.fn(),
      },
      inventoryLevel: {
        findUniqueOrThrow: vi.fn(),
        update: vi.fn(),
      },
      inventoryLot: {
        findMany: vi.fn(),
      },
      stockMovement: {
        create: vi.fn(),
      },
    };

    const prismaMock = {
      $transaction: vi.fn(
        async (callback: (client: typeof tx) => Promise<unknown>) =>
          callback(tx),
      ),
    };

    const service = new ReserveStockService(
      prismaMock as unknown as PrismaService,
    );

    return { service, prismaMock, tx };
  }

  it('rejects a warehouse owned by another organization', async () => {
    const { service, tx } = createService();
    tx.warehouse.findUnique.mockResolvedValue({
      id: validInput.warehouseId,
      organizationId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      status: 'ACTIVE',
      deletedAt: null,
      organization: { status: 'ACTIVE' },
    });

    await expect(service.execute(validInput)).rejects.toThrow(
      'Active warehouse not found.',
    );
    expect(tx.sellerOffer.findUnique).not.toHaveBeenCalled();
    expect(tx.inventoryLevel.findUniqueOrThrow).not.toHaveBeenCalled();
  });

  it('rejects zero quantity', async () => {
    const { service, prismaMock } = createService();

    await expect(
      service.execute({ ...validInput, quantity: '0' }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it('rejects negative quantity', async () => {
    const { service, prismaMock } = createService();

    await expect(
      service.execute({ ...validInput, quantity: '-2' }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it('rejects malformed resource IDs before opening a transaction', async () => {
    const { service, prismaMock } = createService();

    await expect(
      service.execute({ ...validInput, warehouseId: 'not-a-uuid' }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it('rejects more than three decimal places', async () => {
    const { service, prismaMock } = createService();

    await expect(
      service.execute({ ...validInput, quantity: '1.1234' }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it('rejects invalid idempotency keys', async () => {
    const { service, prismaMock } = createService();

    await expect(
      service.execute({
        ...validInput,
        idempotencyKey: ' invalid-key',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it('rejects invalid expiration dates', async () => {
    const { service, prismaMock } = createService();

    await expect(
      service.execute({
        ...validInput,
        expiresAt: new Date(Number.NaN),
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it('rejects expiration dates in the past', async () => {
    const { service, prismaMock } = createService();

    await expect(
      service.execute({
        ...validInput,
        expiresAt: new Date(Date.now() - 60_000),
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it('returns an existing reservation for an identical request', async () => {
    const existingReservation = {
      id: 'reservation-001',
      warehouseId: validInput.warehouseId,
      offerId: validInput.offerId,
      quantity: '2.000',
      orderItemId: null,
      referenceType: null,
      referenceId: null,
      allocations: [],
    };

    const { service, tx } = createService(existingReservation);

    const result = await service.execute(validInput);

    expect(result).toBe(existingReservation);
    expect(tx.$queryRaw).toHaveBeenCalledTimes(2);
    expect(tx.stockReservation.findUnique).toHaveBeenCalledOnce();
    expect(tx.warehouse.findUnique).not.toHaveBeenCalled();
  });

  it('rejects reusing an idempotency key with a different explicit expiration', async () => {
    const requestedExpiration = new Date(Date.now() + 10 * 60 * 1000);
    const existingReservation = {
      id: 'reservation-001',
      warehouseId: validInput.warehouseId,
      offerId: validInput.offerId,
      quantity: '2.000',
      orderItemId: null,
      referenceType: null,
      referenceId: null,
      expiresAt: new Date(requestedExpiration.getTime() + 60_000),
      allocations: [],
    };

    const { service, tx } = createService(existingReservation);

    await expect(
      service.execute({
        ...validInput,
        expiresAt: requestedExpiration,
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(tx.warehouse.findUnique).not.toHaveBeenCalled();
  });

  it('rejects reusing an idempotency key for a different request', async () => {
    const existingReservation = {
      id: 'reservation-001',
      warehouseId: validInput.warehouseId,
      offerId: validInput.offerId,
      quantity: '2.000',
      orderItemId: null,
      referenceType: null,
      referenceId: null,
      allocations: [],
    };

    const { service, tx } = createService(existingReservation);

    await expect(
      service.execute({
        ...validInput,
        quantity: '3',
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(tx.$queryRaw).toHaveBeenCalledTimes(2);
    expect(tx.warehouse.findUnique).not.toHaveBeenCalled();
  });

  it('acquires the transaction advisory lock before checking idempotency', async () => {
    const { service, tx } = createService();

    tx.stockReservation.findUnique.mockImplementation(async () => {
      expect(tx.$queryRaw).toHaveBeenCalledOnce();
      return null;
    });

    await expect(
      service.execute(validInput),
    ).rejects.toThrow();

    expect(tx.$queryRaw).toHaveBeenCalledTimes(2);
    expect(tx.stockReservation.findUnique).toHaveBeenCalledOnce();
  });

  it('rejects a reservation that does not match its linked order item', async () => {
    const { service, tx } = createService();

    tx.warehouse.findUnique.mockResolvedValue({
      id: validInput.warehouseId,
      organizationId: validInput.organizationId,
      status: 'ACTIVE',
      deletedAt: null,
      organization: { status: 'ACTIVE' },
    });

    tx.sellerOffer.findUnique.mockResolvedValue({
      id: validInput.offerId,
      status: 'ACTIVE',
      minimumQuantity: '1.000',
      maximumQuantity: null,
      quantityStep: '1.000',
      availableFrom: null,
      availableUntil: null,
      deletedAt: null,
      store: {
        organizationId: validInput.organizationId,
        status: 'ACTIVE',
        organization: { status: 'ACTIVE' },
      },
    });

    tx.orderItem.findUnique.mockResolvedValue({
      offerId: '33333333-3333-4333-8333-333333333333',
      quantity: '2.000',
    });

    await expect(
      service.execute({
        ...validInput,
        orderItemId: '44444444-4444-4444-8444-444444444444',
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(tx.inventoryLevel.findUniqueOrThrow).not.toHaveBeenCalled();
  });

  it('rejects an order item whose seller order belongs to another store', async () => {
    const { service, tx } = createService();

    tx.warehouse.findUnique.mockResolvedValue({
      id: validInput.warehouseId,
      organizationId: validInput.organizationId,
      status: 'ACTIVE',
      deletedAt: null,
      organization: { status: 'ACTIVE' },
    });
    tx.sellerOffer.findUnique.mockResolvedValue({
      id: validInput.offerId,
      status: 'ACTIVE',
      minimumQuantity: '1.000',
      maximumQuantity: null,
      quantityStep: '1.000',
      availableFrom: null,
      availableUntil: null,
      deletedAt: null,
      store: {
        id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        organizationId: validInput.organizationId,
        status: 'ACTIVE',
        organization: { status: 'ACTIVE' },
      },
    });
    tx.orderItem.findUnique.mockResolvedValue({
      offerId: validInput.offerId,
      quantity: '2.000',
      sellerOrder: {
        storeId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        status: 'PENDING_CONFIRMATION',
        order: { status: 'PENDING_CONFIRMATION' },
      },
    });

    await expect(
      service.execute({
        ...validInput,
        orderItemId: '44444444-4444-4444-8444-444444444444',
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(tx.inventoryLevel.findUniqueOrThrow).not.toHaveBeenCalled();
  });

  it('rejects reservations when the seller store is not active', async () => {
    const { service, tx } = createService();

    tx.warehouse.findUnique.mockResolvedValue({
      id: validInput.warehouseId,
      organizationId: validInput.organizationId,
      status: 'ACTIVE',
      deletedAt: null,
      organization: { status: 'ACTIVE' },
    });

    tx.sellerOffer.findUnique.mockResolvedValue({
      id: validInput.offerId,
      status: 'ACTIVE',
      minimumQuantity: '1.000',
      maximumQuantity: null,
      quantityStep: '1.000',
      availableFrom: null,
      availableUntil: null,
      deletedAt: null,
      store: {
        organizationId: validInput.organizationId,
        status: 'SUSPENDED',
        organization: { status: 'ACTIVE' },
      },
    });

    await expect(
      service.execute(validInput),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(tx.orderItem.findUnique).not.toHaveBeenCalled();
    expect(tx.inventoryLevel.findUniqueOrThrow).not.toHaveBeenCalled();
  });

  it('reserves stock across multiple lots using FEFO allocation', async () => {
    const { service, tx } = createService();

    const reservation = {
      id: 'reservation-fefo-001',
      warehouseId: validInput.warehouseId,
      offerId: validInput.offerId,
      quantity: '12.000',
      status: 'ACTIVE',
      allocations: [
        { lotId: 'lot-expiring-first', quantity: '5.000' },
        { lotId: 'lot-expiring-second', quantity: '7.000' },
      ],
    };

    const now = new Date();

    const lotFirst = {
      id: 'lot-expiring-first',
      remainingQuantity: '5.000',
      expirationDate: new Date(now.getTime() + 10 * 86400000),
      receivedAt: new Date(now.getTime() - 20 * 86400000),
      allocations: [],
    };

    const lotSecond = {
      id: 'lot-expiring-second',
      remainingQuantity: '10.000',
      expirationDate: new Date(now.getTime() + 20 * 86400000),
      receivedAt: new Date(now.getTime() - 10 * 86400000),
      allocations: [],
    };

    const lotWithoutExpiration = {
      id: 'lot-no-expiration',
      remainingQuantity: '20.000',
      expirationDate: null,
      receivedAt: new Date(now.getTime() - 5 * 86400000),
      allocations: [],
    };

    tx.$queryRaw
      .mockResolvedValueOnce([{ locked: 1 }])
      .mockResolvedValueOnce([{ id: validInput.warehouseId }])
      .mockResolvedValueOnce([{ id: validInput.offerId }])
      .mockResolvedValueOnce([{ id: 'inventory-level-001' }]);

    tx.warehouse.findUnique.mockResolvedValue({
      id: validInput.warehouseId,
      organizationId: validInput.organizationId,
      status: 'ACTIVE',
      deletedAt: null,
      organization: { status: 'ACTIVE' },
    });

    tx.sellerOffer.findUnique.mockResolvedValue({
      id: validInput.offerId,
      status: 'ACTIVE',
      minimumQuantity: '1.000',
      maximumQuantity: null,
      quantityStep: '1.000',
      availableFrom: null,
      availableUntil: null,
      deletedAt: null,
      store: {
        organizationId: validInput.organizationId,
        status: 'ACTIVE',
        organization: { status: 'ACTIVE' },
      },
    });

    tx.inventoryLevel.findUniqueOrThrow.mockResolvedValue({
      id: 'inventory-level-001',
      onHandQuantity: '35.000',
      reservedQuantity: '0.000',
    });

    tx.inventoryLot.findMany.mockResolvedValue([
      lotWithoutExpiration,
      lotSecond,
      lotFirst,
    ]);

    tx.stockReservation.create.mockResolvedValue(reservation);
    tx.inventoryLevel.update.mockResolvedValue({});
    tx.stockMovement.create.mockResolvedValue({});

    const result = await service.execute({
      ...validInput,
      quantity: '12',
      idempotencyKey: 'reservation-fefo-001',
    });

    expect(result).toBe(reservation);

    // Advisory, warehouse, offer, aggregate and deterministic lot locks.
    expect(tx.$queryRaw).toHaveBeenCalledTimes(5);

    expect(tx.stockReservation.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          quantity: '12.000',
          allocations: {
            create: [
              {
                lotId: 'lot-expiring-first',
                quantity: '5.000',
              },
              {
                lotId: 'lot-expiring-second',
                quantity: '7.000',
              },
            ],
          },
        }),
        include: { allocations: true },
      }),
    );

    expect(tx.inventoryLevel.update).toHaveBeenCalledWith({
      where: { id: 'inventory-level-001' },
      data: {
        reservedQuantity: {
          increment: '12.000',
        },
      },
    });

    expect(tx.stockMovement.create).toHaveBeenCalledTimes(2);

    expect(tx.stockMovement.create).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        data: expect.objectContaining({
          lotId: 'lot-expiring-first',
          type: 'RESERVATION',
          quantity: '5.000',
          referenceType: 'STOCK_RESERVATION',
        }),
      }),
    );

    expect(tx.stockMovement.create).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        data: expect.objectContaining({
          lotId: 'lot-expiring-second',
          type: 'RESERVATION',
          quantity: '7.000',
          referenceType: 'STOCK_RESERVATION',
        }),
      }),
    );
  });
});