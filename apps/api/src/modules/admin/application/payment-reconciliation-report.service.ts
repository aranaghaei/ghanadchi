import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

const DEFAULT_STALE_MINUTES = 10;
const MAX_ROWS = 100;

/** Read-only operational view. It deliberately never calls the gateway or mutates money state. */
@Injectable()
export class PaymentReconciliationReportService {
  constructor(private readonly prisma: PrismaService) {}

  async getReport(input?: { staleMinutes?: number; limit?: number }) {
    const staleMinutes = Math.min(24 * 60, Math.max(1, Math.floor(input?.staleMinutes ?? DEFAULT_STALE_MINUTES)));
    const limit = Math.min(MAX_ROWS, Math.max(1, Math.floor(input?.limit ?? 50)));
    const cutoff = new Date(Date.now() - staleMinutes * 60_000);
    const [attempts, attemptCount, inbox, inboxCount, paidPayments, pendingPayments, sellerVolume, recentPayments] = await Promise.all([
      this.prisma.paymentAttempt.findMany({
        where: { status: { in: ['INITIATING', 'VERIFYING', 'UNKNOWN'] }, updatedAt: { lt: cutoff } },
        orderBy: { updatedAt: 'asc' }, take: limit,
        select: { id: true, paymentIntentId: true, provider: true, status: true, amountRials: true,
          currency: true, authority: true, providerReferenceId: true, failureCode: true,
          createdAt: true, updatedAt: true, paymentIntent: { select: { orderId: true, status: true } } },
      }),
      this.prisma.paymentAttempt.count({ where: { status: { in: ['INITIATING', 'VERIFYING', 'UNKNOWN'] }, updatedAt: { lt: cutoff } } }),
      this.prisma.paymentWebhookInbox.findMany({
        where: { status: { in: ['RECEIVED', 'PROCESSING', 'FAILED'] }, receivedAt: { lt: cutoff } },
        orderBy: { receivedAt: 'asc' }, take: limit,
        select: { id: true, provider: true, authority: true, status: true, processingTries: true,
          receivedAt: true, updatedAt: true, lastError: true },
      }),
      this.prisma.paymentWebhookInbox.count({ where: { status: { in: ['RECEIVED', 'PROCESSING', 'FAILED'] }, receivedAt: { lt: cutoff } } }),
      this.prisma.paymentIntent.aggregate({ where: { status: 'SUCCEEDED' }, _count: { _all: true }, _sum: { amountRials: true } }),
      this.prisma.paymentIntent.aggregate({ where: { status: { in: ['PENDING', 'PROCESSING', 'REQUIRES_RECONCILIATION'] } }, _count: { _all: true }, _sum: { amountRials: true } }),
      this.prisma.sellerOrder.aggregate({ where: { order: { paymentIntent: { is: { status: 'SUCCEEDED' } } } }, _count: { _all: true }, _sum: { totalAmount: true } }),
      this.prisma.paymentIntent.findMany({
        orderBy: { createdAt: 'desc' }, take: 10,
        select: { id: true, amountRials: true, currency: true, status: true, createdAt: true, succeededAt: true,
          order: { select: { orderNumber: true, buyerOrganization: { select: { name: true } }, sellerOrders: { select: { totalAmount: true, store: { select: { name: true } } } } } },
        },
      }),
    ]);
    return {
      generatedAt: new Date().toISOString(), policy: { staleMinutes, limit, readOnly: true },
      summary: { stalePaymentAttempts: attemptCount, staleCallbackInboxItems: inboxCount,
        truncated: attemptCount > attempts.length || inboxCount > inbox.length },
      financial: {
        currency: 'IRR',
        successfulPaymentCount: paidPayments._count._all,
        successfulPaymentAmountRials: (paidPayments._sum.amountRials ?? 0n).toString(),
        pendingPaymentCount: pendingPayments._count._all,
        pendingPaymentAmountRials: (pendingPayments._sum.amountRials ?? 0n).toString(),
        sellerOrderCountForPaidOrders: sellerVolume._count._all,
        sellerOrderGrossAmountRials: (sellerVolume._sum.totalAmount ?? 0n).toString(),
        platformFeeAmountRials: null,
        sellerPayoutAmountRials: null,
        payoutTrackingAvailable: false,
        note: 'کارمزد پلتفرم و پرداخت به فروشندگان تا زمان تعریف قرارداد کارمزد و مدل تسویه، قابل محاسبه یا تأیید نیست.',
      },
      recentPayments: recentPayments.map((row) => ({
        id: row.id, orderNumber: row.order.orderNumber, buyerOrganization: row.order.buyerOrganization.name,
        amountRials: row.amountRials.toString(), currency: row.currency, status: row.status,
        createdAt: row.createdAt.toISOString(), succeededAt: row.succeededAt?.toISOString() ?? null,
        sellers: row.order.sellerOrders.map((sellerOrder) => ({ storeName: sellerOrder.store.name, amountRials: sellerOrder.totalAmount.toString() })),
      })),
      paymentAttempts: attempts.map((row) => ({ ...row, amountRials: row.amountRials.toString(),
        createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() })),
      callbackInbox: inbox.map((row) => ({ ...row, receivedAt: row.receivedAt.toISOString(), updatedAt: row.updatedAt.toISOString() })),
    };
  }
}
