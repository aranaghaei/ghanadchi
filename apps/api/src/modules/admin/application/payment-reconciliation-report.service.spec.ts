import { describe, expect, it, vi } from 'vitest';
import { PaymentReconciliationReportService } from './payment-reconciliation-report.service.js';

describe('PaymentReconciliationReportService', () => {
  it('returns a bounded, read-only report and serializes bigint amounts', async () => {
    const now = new Date();
    const prisma = {
      paymentAttempt: {
        findMany: vi.fn().mockResolvedValue([{ id: 'a1', amountRials: 2500n, createdAt: now, updatedAt: now }]),
        count: vi.fn().mockResolvedValue(1),
      },
      paymentWebhookInbox: {
        findMany: vi.fn().mockResolvedValue([{ id: 'w1', receivedAt: now, updatedAt: now }]),
        count: vi.fn().mockResolvedValue(1),
      },
      paymentIntent: {
        aggregate: vi.fn().mockResolvedValue({ _count: { _all: 2 }, _sum: { amountRials: 5000n } }),
        findMany: vi.fn().mockResolvedValue([{ id: 'p1', amountRials: 2500n, currency: 'IRR', status: 'SUCCEEDED', createdAt: now, succeededAt: now, order: { orderNumber: 'G-1', buyerOrganization: { name: 'Buyer' }, sellerOrders: [{ totalAmount: 2500n, store: { name: 'Seller' } }] } }]),
      },
      sellerOrder: { aggregate: vi.fn().mockResolvedValue({ _count: { _all: 1 }, _sum: { totalAmount: 2500n } }) },
    };
    const service = new PaymentReconciliationReportService(prisma as never);
    const report = await service.getReport({ staleMinutes: 0, limit: 999 });
    expect(report.policy).toMatchObject({ staleMinutes: 1, limit: 100, readOnly: true });
    expect(report.paymentAttempts[0]).toMatchObject({ id: 'a1', amountRials: '2500' });
    expect(report.summary.truncated).toBe(false);
    expect(report.financial).toMatchObject({ successfulPaymentAmountRials: '5000', platformFeeAmountRials: null, payoutTrackingAvailable: false });
    expect(report.recentPayments[0]).toMatchObject({ orderNumber: 'G-1', amountRials: '2500' });
    expect(prisma.paymentAttempt.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.paymentWebhookInbox.findMany).toHaveBeenCalledTimes(1);
  });
});
