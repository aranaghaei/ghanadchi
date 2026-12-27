import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '../../../infrastructure/database/generated/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

const JOB_STATUSES = [
  'BLOCKED_PROVIDER_UNCONFIRMED',
  'PENDING',
  'PROCESSING',
  'SUCCEEDED',
  'FAILED',
  'MANUAL_REVIEW',
] as const;

type JobStatus = (typeof JOB_STATUSES)[number];

/** Read-only operational view. This service never claims, retries, or mutates jobs. */
@Injectable()
export class PaymentRefundExecutionMonitorService {
  constructor(private readonly prisma: PrismaService) {}

  async list(input: { status?: string; limit?: string }) {
    const status = input.status;
    if (status && !JOB_STATUSES.includes(status as JobStatus)) {
      throw new BadRequestException('Invalid refund execution job status.');
    }

    const parsedLimit = input.limit === undefined ? 50 : Number(input.limit);
    if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 100) {
      throw new BadRequestException('Limit must be an integer between 1 and 100.');
    }

    const now = new Date();
    const where: Prisma.PaymentRefundExecutionJobWhereInput = status
      ? { status: status as JobStatus }
      : {};

    const [jobs, total, blocked, pending, processing, succeeded, failed, manualReview, expiredLeases] = await Promise.all([
      this.prisma.paymentRefundExecutionJob.findMany({
        where,
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        take: parsedLimit,
        select: {
          id: true,
          refundRequestId: true,
          status: true,
          provider: true,
          attempts: true,
          availableAt: true,
          leaseUntil: true,
          lastError: true,
          providerReference: true,
          createdAt: true,
          updatedAt: true,
          completedAt: true,
          refundRequest: {
            select: {
              amountRials: true,
              currency: true,
              status: true,
              attemptId: true,
            },
          },
        },
      }),
      this.prisma.paymentRefundExecutionJob.count(),
      this.prisma.paymentRefundExecutionJob.count({ where: { status: 'BLOCKED_PROVIDER_UNCONFIRMED' } }),
      this.prisma.paymentRefundExecutionJob.count({ where: { status: 'PENDING' } }),
      this.prisma.paymentRefundExecutionJob.count({ where: { status: 'PROCESSING' } }),
      this.prisma.paymentRefundExecutionJob.count({ where: { status: 'SUCCEEDED' } }),
      this.prisma.paymentRefundExecutionJob.count({ where: { status: 'FAILED' } }),
      this.prisma.paymentRefundExecutionJob.count({ where: { status: 'MANUAL_REVIEW' } }),
      this.prisma.paymentRefundExecutionJob.count({ where: { status: 'PROCESSING', leaseUntil: { lt: now } } }),
    ]);

    return {
      generatedAt: now.toISOString(),
      summary: { total, blocked, pending, processing, succeeded, failed, manualReview, expiredLeases },
      jobs: jobs.map((job) => ({
        ...job,
        refundRequest: { ...job.refundRequest, amountRials: job.refundRequest.amountRials.toString() },
        lastError: job.lastError?.slice(0, 500) ?? null,
      })),
    };
  }
}
