import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

/**
 * Read-only safety gate for provider refunds.
 * ZarinPal's publicly announced refund feature has had availability changes;
 * do not infer API access from the merchant's ordinary payment credentials.
 * This service deliberately never calls a provider or mutates refund state.
 */
@Injectable()
export class PaymentRefundReadinessService {
  constructor(private readonly prisma: PrismaService) {}

  async get(refundId: string) {
    const refund = await this.prisma.paymentRefundRequest.findUnique({
      where: { id: refundId },
      select: {
        id: true,
        amountRials: true,
        currency: true,
        status: true,
        providerRefundReference: true,
        executionJob: { select: { id: true, status: true, attempts: true, availableAt: true, lastError: true, providerReference: true, createdAt: true, updatedAt: true } },
        attempt: {
          select: {
            id: true,
            provider: true,
            status: true,
            authority: true,
            providerReferenceId: true,
          },
        },
      },
    });

    if (!refund) throw new NotFoundException('Refund request not found.');

    // Include every state that still reserves money. MANUAL_REVIEW remains
    // reserved because its provider outcome is not known to be terminal.
    const reservedStatuses = ['REQUESTED', 'APPROVED', 'PROCESSING', 'SUCCEEDED', 'MANUAL_REVIEW'] as const;
    const exposure = await this.prisma.paymentRefundRequest.aggregate({
      where: { attemptId: refund.attempt.id, id: { not: refund.id }, status: { in: [...reservedStatuses] } },
      _sum: { amountRials: true },
    });
    const otherReservedAmountRials = exposure._sum.amountRials ?? 0n;
    const refundableCapacityRials = refund.attempt.status === 'SUCCEEDED'
      ? (await this.prisma.paymentAttempt.findUnique({
          where: { id: refund.attempt.id },
          select: { amountRials: true },
        }))?.amountRials ?? 0n
      : 0n;
    const remainingRefundableRials = refundableCapacityRials > otherReservedAmountRials
      ? refundableCapacityRials - otherReservedAmountRials
      : 0n;
    const amountWithinRemainingBalance = refund.amountRials <= remainingRefundableRials;

    const checks = {
      refundApproved: refund.status === 'APPROVED',
      originalPaymentSucceeded: refund.attempt.status === 'SUCCEEDED',
      providerReferenceAvailable: Boolean(refund.attempt.providerReferenceId),
      refundNotAlreadyReferenced: !refund.providerRefundReference,
      amountWithinRemainingBalance,
    };

    // The current public material does not establish an enabled, stable
    // merchant API contract for automated refunds. Keep execution disabled
    // until ZarinPal confirms endpoint, authentication, limits and merchant access.
    return {
      refundId: refund.id,
      provider: refund.attempt.provider,
      amountRials: refund.amountRials.toString(),
      currency: refund.currency,
      status: refund.status,
      checks,
      otherReservedAmountRials: otherReservedAmountRials.toString(),
      remainingRefundableRials: remainingRefundableRials.toString(),
      executable: false,
      blockedReason: 'ZARINPAL_REFUND_API_NOT_CONFIRMED_FOR_THIS_MERCHANT',
      originalProviderReferencePresent: Boolean(refund.attempt.providerReferenceId),
      executionJob: refund.executionJob ? { ...refund.executionJob, attempts: refund.executionJob.attempts } : null,
    };
  }
}
