import { describe, expect, it, vi } from 'vitest';
import { PaymentRefundReadinessService } from './payment-refund-readiness.service.js';

describe('PaymentRefundReadinessService', () => {
  it('never declares automated execution available, even for an approved refund', async () => {
    const prisma = {
      paymentAttempt: { findUnique: vi.fn().mockResolvedValue({ amountRials: 100000n }) },
      paymentRefundRequest: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'refund-1', amountRials: 25000n, currency: 'IRR', status: 'APPROVED',
          providerRefundReference: null,
          attempt: { id: 'attempt-1', provider: 'ZARINPAL', status: 'SUCCEEDED', authority: 'authority', providerReferenceId: '12345' },
        }),
        aggregate: vi.fn().mockResolvedValue({ _sum: { amountRials: 40000n } }),
      },
    };
    const service = new PaymentRefundReadinessService(prisma as never);
    const result = await service.get('refund-1');
    expect(result.executable).toBe(false);
    expect(result.blockedReason).toBe('ZARINPAL_REFUND_API_NOT_CONFIRMED_FOR_THIS_MERCHANT');
    expect(result.amountRials).toBe('25000');
    expect(result.otherReservedAmountRials).toBe('40000');
    expect(result.remainingRefundableRials).toBe('60000');
    expect(result.checks.amountWithinRemainingBalance).toBe(true);
  });

  it('reports failed prerequisites without mutating the refund', async () => {
    const update = vi.fn();
    const prisma = {
      paymentAttempt: { findUnique: vi.fn() },
      paymentRefundRequest: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'refund-2', amountRials: 1000n, currency: 'IRR', status: 'REQUESTED',
          providerRefundReference: 'existing-ref',
          attempt: { id: 'attempt-2', provider: 'ZARINPAL', status: 'FAILED', authority: null, providerReferenceId: null },
        }),
        aggregate: vi.fn().mockResolvedValue({ _sum: { amountRials: 3000n } }),
        update,
      },
    };
    const service = new PaymentRefundReadinessService(prisma as never);
    const result = await service.get('refund-2');
    expect(result.checks.refundApproved).toBe(false);
    expect(result.checks.originalPaymentSucceeded).toBe(false);
    expect(result.checks.refundNotAlreadyReferenced).toBe(false);
    expect(result.checks.amountWithinRemainingBalance).toBe(false);
    expect(result.remainingRefundableRials).toBe('0');
    expect(update).not.toHaveBeenCalled();
  });

  it('blocks a refund whose amount exceeds the remaining refundable capacity', async () => {
    const prisma = {
      paymentAttempt: { findUnique: vi.fn().mockResolvedValue({ amountRials: 100000n }) },
      paymentRefundRequest: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'refund-3', amountRials: 70000n, currency: 'IRR', status: 'APPROVED',
          providerRefundReference: null,
          attempt: { id: 'attempt-3', provider: 'ZARINPAL', status: 'SUCCEEDED', authority: 'authority', providerReferenceId: '12345' },
        }),
        aggregate: vi.fn().mockResolvedValue({ _sum: { amountRials: 40000n } }),
      },
    };
    const service = new PaymentRefundReadinessService(prisma as never);
    const result = await service.get('refund-3');
    expect(result.remainingRefundableRials).toBe('60000');
    expect(result.checks.amountWithinRemainingBalance).toBe(false);
    expect(result.executable).toBe(false);
  });
});
