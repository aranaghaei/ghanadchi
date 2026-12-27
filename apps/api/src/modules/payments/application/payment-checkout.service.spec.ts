import { ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { PaymentCheckoutService } from './payment-checkout.service.js';
import type { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import type { ZarinpalGatewayService } from '../infrastructure/zarinpal-gateway.service.js';
import type { ConfigService } from '@nestjs/config';

function createService() {
  const transactionMock = vi.fn();
  const prisma = { $transaction: transactionMock } as unknown as PrismaService;
  const gateway = {} as ZarinpalGatewayService;
  const config = {} as ConfigService;
  return {
    service: new PaymentCheckoutService(prisma, gateway, config),
    prisma,
    transactionMock,
  };
}

describe('PaymentCheckoutService input boundaries', () => {
  it('rejects a role that cannot pay before opening a database transaction', async () => {
    const { service, transactionMock } = createService();
    await expect(service.startCheckout({
      orderId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      organizationId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      organizationRole: 'STAFF',
      idempotencyKey: 'checkout-123456',
    })).rejects.toBeInstanceOf(ForbiddenException);
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it('rejects malformed idempotency keys before opening a database transaction', async () => {
    const { service, transactionMock } = createService();
    await expect(service.startCheckout({
      orderId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      organizationId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      organizationRole: 'BUYER',
      idempotencyKey: 'bad key',
    })).rejects.toThrow('Idempotency-Key');
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it('rejects malformed order identifiers without touching persistence', async () => {
    const { service, transactionMock } = createService();
    await expect(service.startCheckout({
      orderId: 'not-a-uuid',
      organizationId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      organizationRole: 'BUYER',
      idempotencyKey: 'checkout-123456',
    })).rejects.toThrow();
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it('does not cancel an attempt from an unauthenticated NOK browser return', async () => {
    const inboxUpdate = vi.fn().mockResolvedValue({});
    const attemptUpdate = vi.fn();
    const prisma = {
      paymentAttempt: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
          paymentIntentId: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
          status: 'PENDING',
          providerReferenceId: null,
          paymentIntent: { status: 'PROCESSING', orderId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' },
        }),
        update: attemptUpdate,
      },
      paymentWebhookInbox: {
        upsert: vi.fn().mockResolvedValue({ id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', status: 'RECEIVED' }),
        update: inboxUpdate,
      },
    } as unknown as PrismaService;
    const gateway = {} as ZarinpalGatewayService;
    const config = {} as ConfigService;
    const service = new PaymentCheckoutService(prisma, gateway, config);

    await expect(service.handleZarinpalCallback('A000000000000000000000000001234', 'NOK'))
      .resolves.toMatchObject({ status: 'cancel-return-recorded' });
    expect(attemptUpdate).not.toHaveBeenCalled();
    expect(inboxUpdate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ lastError: 'NON_AUTHORITATIVE_NOK_RETURN' }),
    }));
  });


  it('does not run a second provider verification while another callback owns the attempt', async () => {
    const verifyMock = vi.fn();
    const gateway = { verify: verifyMock } as unknown as ZarinpalGatewayService;
    const attempt = {
      id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      paymentIntentId: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
      status: 'PENDING',
      providerReferenceId: null,
      amountRials: 25_000n,
      paymentIntent: { orderId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' },
    };
    const tx = {
      paymentWebhookInbox: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      paymentAttempt: { updateMany: vi.fn().mockResolvedValue({ count: 0 }) },
      paymentIntent: { updateMany: vi.fn() },
    };
    const prisma = {
      paymentAttempt: {
        findUnique: vi.fn()
          .mockResolvedValueOnce(attempt)
          .mockResolvedValueOnce({ ...attempt, status: 'VERIFYING' }),
      },
      paymentWebhookInbox: {
        upsert: vi.fn().mockResolvedValue({ id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', status: 'RECEIVED' }),
      },
      $transaction: vi.fn(async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx)),
    } as unknown as PrismaService;
    const service = new PaymentCheckoutService(prisma, gateway, {} as ConfigService);

    await expect(service.handleZarinpalCallback('A000000000000000000000000001234', 'OK'))
      .resolves.toMatchObject({ status: 'verification-in-progress', duplicate: true });
    expect(verifyMock).not.toHaveBeenCalled();
    expect(tx.paymentAttempt.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ status: { in: ['PENDING', 'UNKNOWN'] } }),
    }));
  });

});
