import { ConflictException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { CancelOrderService, type CancelOrderInput } from './cancel-order.service.js';

const input: CancelOrderInput = {
  orderId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  buyerOrganizationId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  actorUserId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  reason: 'Customer requested cancellation',
};

function createService(order: Record<string, unknown> | null = null, lockedOrder = true) {
  const tx = {
    $queryRaw: vi.fn().mockResolvedValue(lockedOrder ? [{ id: input.orderId }] : []),
    order: { findUnique: vi.fn().mockResolvedValue(order), findUniqueOrThrow: vi.fn() },
    stockReservation: { findMany: vi.fn(), update: vi.fn() },
    inventoryLevel: { findUnique: vi.fn(), update: vi.fn() },
    stockMovement: { create: vi.fn() },
    orderStatusHistory: { create: vi.fn() },
    sellerOrder: { update: vi.fn() },
    sellerOrderStatusHistory: { create: vi.fn() },
    paymentIntent: { update: vi.fn() },
    paymentAttempt: { updateMany: vi.fn() },
  };
  const prisma = {
    $transaction: vi.fn(async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx)),
  };
  const service = new CancelOrderService(prisma as unknown as PrismaService);
  return { service, prisma, tx };
}

describe('CancelOrderService security and idempotency', () => {
  it('rejects malformed identifiers before opening a transaction', async () => {
    const { service, prisma } = createService();
    await expect(service.execute({ ...input, orderId: 'not-a-uuid' })).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it.each(['', '   ', 'x'.repeat(501)])('rejects an invalid cancellation reason (%s)', async (reason) => {
    const { service, prisma } = createService();
    await expect(service.execute({ ...input, reason })).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('returns not found when the order is not in the buyer organization scope', async () => {
    const { service, tx } = createService(null, false);
    await expect(service.execute(input)).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.order.findUnique).not.toHaveBeenCalled();
  });

  it('returns an already-cancelled order without repeating inventory or history mutations', async () => {
    const cancelledOrder = { id: input.orderId, status: 'CANCELLED', sellerOrders: [], paymentIntent: null };
    const { service, tx } = createService(cancelledOrder);
    await expect(service.execute(input)).resolves.toBe(cancelledOrder);
    expect(tx.stockReservation.findMany).not.toHaveBeenCalled();
    expect(tx.inventoryLevel.update).not.toHaveBeenCalled();
    expect(tx.stockMovement.create).not.toHaveBeenCalled();
    expect(tx.orderStatusHistory.create).not.toHaveBeenCalled();
  });

  it('refuses to cancel a successfully paid order through the ordinary cancellation path', async () => {
    const paidOrder = {
      id: input.orderId,
      status: 'PENDING_CONFIRMATION',
      sellerOrders: [],
      paymentIntent: { id: 'intent-1', status: 'SUCCEEDED' },
    };
    const { service, tx } = createService(paidOrder);
    await expect(service.execute(input)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.stockReservation.findMany).not.toHaveBeenCalled();
    expect(tx.inventoryLevel.update).not.toHaveBeenCalled();
    expect(tx.orderStatusHistory.create).not.toHaveBeenCalled();
  });

  it('refuses cancellation once seller processing or fulfillment has started', async () => {
    const processingOrder = {
      id: input.orderId,
      status: 'PENDING_CONFIRMATION',
      sellerOrders: [{ status: 'PROCESSING', items: [] }],
      paymentIntent: null,
    };
    const { service, tx } = createService(processingOrder);
    await expect(service.execute(input)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.stockReservation.findMany).not.toHaveBeenCalled();
    expect(tx.orderStatusHistory.create).not.toHaveBeenCalled();
  });
});
