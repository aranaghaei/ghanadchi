import { describe, expect, it, vi } from 'vitest';
import { ConflictException } from '@nestjs/common';
import { CartService } from './cart.service.js';

function decimal(value: number) {
  return { toString: () => String(value) };
}

function offer(overrides: Record<string, unknown> = {}) {
  return {
    id: 'offer-1',
    sellerSku: 'SKU-1',
    currency: 'IRR',
    unitPrice: 100000n,
    minimumQuantity: decimal(1),
    maximumQuantity: null,
    quantityStep: decimal(1),
    storeId: 'store-1',
    store: { organizationId: 'seller-org', id: 'store-1', name: 'فروشگاه', slug: 'store' },
    product: { name: 'شکر', slug: 'sugar', baseUnit: 'KILOGRAM' },
    ...overrides,
  };
}

function makeCart(levels: Array<{ offerId: string; onHandQuantity: unknown; reservedQuantity: unknown }>) {
  const tx = {
    cart: {
      findFirst: vi.fn(),
      create: vi.fn().mockResolvedValue({ id: 'cart-1' }),
      update: vi.fn().mockResolvedValue({}),
    },
    cartItem: {
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({ id: 'item-1' }),
      update: vi.fn().mockResolvedValue({ id: 'item-1' }),
      deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
    sellerOffer: { findFirst: vi.fn().mockResolvedValue(offer()), findUnique: vi.fn().mockResolvedValue(offer()) },
    inventoryLevel: { findMany: vi.fn().mockResolvedValue(levels) },
  };
  const prisma = { $transaction: vi.fn(async (fn: (client: typeof tx) => unknown) => fn(tx)) };
  const service = new CartService(prisma as never);
  return { service, tx };
}

function emptyCart() {
  return { id: 'cart-1', currency: 'IRR', status: 'ACTIVE', updatedAt: new Date(), items: [] };
}

describe('CartService stock validation', () => {
  it('adds an item when available stock (on hand minus reserved) is sufficient', async () => {
    const { service, tx } = makeCart([
      { offerId: 'offer-1', onHandQuantity: decimal(5), reservedQuantity: decimal(2) },
    ]);
    tx.cart.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce(emptyCart());

    const result = await service.addItem('buyer-org', 'user-1', { offerId: 'offer-1', quantity: '3' });

    expect(tx.cartItem.create).toHaveBeenCalledTimes(1);
    expect(result.id).toBe('cart-1');
  });

  it('rejects adding a quantity above available stock', async () => {
    const { service, tx } = makeCart([
      { offerId: 'offer-1', onHandQuantity: decimal(5), reservedQuantity: decimal(2) },
    ]);
    tx.cart.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.addItem('buyer-org', 'user-1', { offerId: 'offer-1', quantity: '4' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.cartItem.create).not.toHaveBeenCalled();
  });

  it('rejects adding to cart when no active inventory exists for the offer', async () => {
    const { service, tx } = makeCart([]);
    tx.cart.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.addItem('buyer-org', 'user-1', { offerId: 'offer-1', quantity: '1' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.cartItem.create).not.toHaveBeenCalled();
  });

  it('rejects increasing quantity above available stock and keeps the cart item unchanged', async () => {
    const { service, tx } = makeCart([
      { offerId: 'offer-1', onHandQuantity: decimal(3), reservedQuantity: decimal(1) },
    ]);
    tx.cart.findFirst.mockResolvedValueOnce({ id: 'cart-1' });
    tx.cartItem.findFirst.mockResolvedValue({ id: 'item-1', offerId: 'offer-1' });

    await expect(
      service.updateItem('buyer-org', 'user-1', 'item-1', '5'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.cartItem.update).not.toHaveBeenCalled();
  });
});
