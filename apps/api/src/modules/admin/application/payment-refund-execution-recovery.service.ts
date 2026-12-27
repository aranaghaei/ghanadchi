import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../../infrastructure/database/generated/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

/**
 * Expired provider-execution leases are NOT retried automatically.
 * A timeout may have happened after the provider accepted the refund; the
 * only safe automated action is to quarantine the job for human reconciliation.
 */
@Injectable()
export class PaymentRefundExecutionRecoveryService {
  constructor(private readonly prisma: PrismaService) {}

  async quarantineExpiredLease(input: { jobId: string; actorUserId: string; reason: string }) {
    const reason = input.reason.trim();
    if (reason.length < 10 || reason.length > 1000) {
      throw new BadRequestException('Recovery reason must contain 10–1000 characters.');
    }

    return this.prisma.$transaction(async (tx) => {
      const job = await tx.paymentRefundExecutionJob.findUnique({
        where: { id: input.jobId },
        select: {
          id: true,
          status: true,
          leaseUntil: true,
          refundRequest: { select: { id: true, attemptId: true, status: true } },
        },
      });
      if (!job) throw new NotFoundException('Refund execution job not found.');

      const now = new Date();
      if (job.status !== 'PROCESSING' || !job.leaseUntil || job.leaseUntil >= now) {
        throw new ConflictException('Only a processing job with an expired lease can be quarantined.');
      }

      const changed = await tx.paymentRefundExecutionJob.updateMany({
        where: { id: job.id, status: 'PROCESSING', leaseUntil: { lt: now } },
        data: {
          status: 'MANUAL_REVIEW',
          leaseToken: null,
          leaseUntil: null,
          lastError: 'EXPIRED_LEASE_QUARANTINED_FOR_PROVIDER_RECONCILIATION',
        },
      });
      if (changed.count !== 1) throw new ConflictException('Refund execution job changed concurrently.');

      const refundChanged = await tx.paymentRefundRequest.updateMany({
        where: { id: job.refundRequest.id, status: { in: ['APPROVED', 'PROCESSING'] } },
        data: { status: 'MANUAL_REVIEW' },
      });
      if (refundChanged.count !== 1) throw new ConflictException('Refund request is not in a recoverable state.');

      await tx.paymentAuditEvent.create({
        data: {
          attemptId: job.refundRequest.attemptId,
          actorUserId: input.actorUserId,
          action: 'REFUND_EXECUTION_LEASE_QUARANTINED',
          reason,
          metadata: {
            refundRequestId: job.refundRequest.id,
            executionJobId: job.id,
            previousJobStatus: 'PROCESSING',
            newJobStatus: 'MANUAL_REVIEW',
            leaseExpiredAt: job.leaseUntil.toISOString(),
          },
        },
      });

      return { jobId: job.id, refundRequestId: job.refundRequest.id, status: 'MANUAL_REVIEW' as const };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }
}
