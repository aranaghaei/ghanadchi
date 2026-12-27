import { ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { PaymentRefundService } from './payment-refund.service.js';
import type { PrismaService } from '../../../infrastructure/database/prisma.service.js';

function makeService(refund: Record<string, unknown>) {
  const tx = {
    paymentRefundRequest: {
      findUnique: vi.fn().mockResolvedValue(refund),
      updateMany: vi.fn(),
      findUniqueOrThrow: vi.fn(),
    },
    paymentAuditEvent: { create: vi.fn() },
    paymentRefundExecutionJob: { upsert: vi.fn() },
  };
  const prisma = {
    $transaction: vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx)),
  } as unknown as PrismaService;
  return { service: new PaymentRefundService(prisma), tx, prisma };
}

describe('PaymentRefundService separation of duties', () => {
  const refund = {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    attemptId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    amountRials: 250_000n,
    requestedByUserId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
    status: 'REQUESTED',
  };

  it('prevents the requester from approving their own refund', async () => {
    const { service, tx } = makeService(refund);
    await expect(service.decide({
      refundId: refund.id,
      actorUserId: refund.requestedByUserId,
      approve: true,
      reason: 'Reviewed request and supporting documentation.',
    })).rejects.toBeInstanceOf(ForbiddenException);
    expect(tx.paymentRefundRequest.updateMany).not.toHaveBeenCalled();
    expect(tx.paymentAuditEvent.create).not.toHaveBeenCalled();
  });

  it('prevents the requester from rejecting their own refund', async () => {
    const { service, tx } = makeService(refund);
    await expect(service.decide({
      refundId: refund.id,
      actorUserId: refund.requestedByUserId,
      approve: false,
      reason: 'Reviewed request and supporting documentation.',
    })).rejects.toBeInstanceOf(ForbiddenException);
    expect(tx.paymentRefundRequest.updateMany).not.toHaveBeenCalled();
  });
});


describe('PaymentRefundService execution intent', () => {
  it('creates a blocked durable execution job in the approval transaction', async () => {
    const refund = { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', attemptId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', amountRials: 250_000n, requestedByUserId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', status: 'REQUESTED' };
    const { service, tx } = makeService(refund);
    tx.paymentRefundRequest.updateMany.mockResolvedValue({ count: 1 });
    tx.paymentRefundRequest.findUnique
      .mockReset()
      .mockResolvedValueOnce(refund)
      .mockResolvedValue({ ...refund, status: 'APPROVED' });
    await service.decide({ refundId: refund.id, actorUserId: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', approve: true, reason: 'Supporting documents reviewed and approval granted.' });
    expect(tx.paymentRefundExecutionJob.upsert).toHaveBeenCalledWith({ where: { refundRequestId: refund.id }, create: { refundRequestId: refund.id, status: 'BLOCKED_PROVIDER_UNCONFIRMED', lastError: 'ZARINPAL_REFUND_API_NOT_CONFIRMED_FOR_THIS_MERCHANT' }, update: {} });
  });
});
