import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../../infrastructure/database/generated/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

@Injectable()
export class PaymentRefundService {
  constructor(private readonly prisma: PrismaService) {}

  async request(input: { attemptId: string; actorUserId: string; amountRials: string; reason: string; idempotencyKey: string }) {
    const reason = input.reason.trim();
    if (reason.length < 10 || reason.length > 1000) throw new BadRequestException('Refund reason must contain 10–1000 characters.');
    if (!/^[1-9][0-9]{0,14}$/.test(input.amountRials)) throw new BadRequestException('Invalid refund amount.');
    if (!/^[A-Za-z0-9._:-]{12,120}$/.test(input.idempotencyKey)) throw new BadRequestException('Invalid idempotency key.');
    const amount = BigInt(input.amountRials);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const attempt = await tx.paymentAttempt.findUnique({ where: { id: input.attemptId }, select: { id: true, status: true, amountRials: true, currency: true } });
        if (!attempt) throw new NotFoundException('Payment attempt not found.');
        if (attempt.status !== 'SUCCEEDED') throw new ConflictException('Only a verified successful payment can be refunded.');
        const existing = await tx.paymentRefundRequest.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
        if (existing) {
          if (existing.attemptId !== input.attemptId || existing.amountRials !== amount) throw new ConflictException('Idempotency key was already used for another refund request.');
          return existing;
        }
        const aggregate = await tx.paymentRefundRequest.aggregate({ where: { attemptId: input.attemptId, status: { in: ['REQUESTED', 'APPROVED', 'PROCESSING', 'SUCCEEDED', 'MANUAL_REVIEW'] } }, _sum: { amountRials: true } });
        const reserved = aggregate._sum.amountRials ?? 0n;
        if (amount <= 0n || reserved + amount > attempt.amountRials) throw new BadRequestException('Refund amount exceeds the remaining refundable amount.');
        const refund = await tx.paymentRefundRequest.create({ data: { attemptId: input.attemptId, amountRials: amount, currency: attempt.currency, idempotencyKey: input.idempotencyKey, reason, requestedByUserId: input.actorUserId } });
        await tx.paymentAuditEvent.create({ data: { attemptId: input.attemptId, actorUserId: input.actorUserId, action: 'REFUND_REQUESTED', reason, metadata: { refundRequestId: refund.id, amountRials: amount.toString() } } });
        return refund;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ConflictException('Duplicate refund request.');
      throw error;
    }
  }

  async decide(input: { refundId: string; actorUserId: string; approve: boolean; reason: string }) {
    const reason = input.reason.trim();
    if (reason.length < 10 || reason.length > 1000) throw new BadRequestException('Decision reason must contain 10–1000 characters.');
    return this.prisma.$transaction(async (tx) => {
      const refund = await tx.paymentRefundRequest.findUnique({ where: { id: input.refundId } });
      if (!refund) throw new NotFoundException('Refund request not found.');
      // Enforce separation of duties: the person who initiated a refund must
      // never approve or reject that same request.
      if (refund.requestedByUserId === input.actorUserId) {
        throw new ForbiddenException('A refund requester cannot review their own request.');
      }
      if (refund.status !== 'REQUESTED') throw new ConflictException('Refund request has already been reviewed.');
      const updated = await tx.paymentRefundRequest.updateMany({ where: { id: input.refundId, status: 'REQUESTED' }, data: { status: input.approve ? 'APPROVED' : 'REJECTED', decidedByUserId: input.actorUserId, decisionReason: reason, decidedAt: new Date() } });
      if (updated.count !== 1) throw new ConflictException('Refund request was concurrently reviewed.');
      if (input.approve) {
        // Persist an execution intent, but keep it blocked until ZarinPal confirms
        // a supported refund API and this merchant's access to it.
        await tx.paymentRefundExecutionJob.upsert({
          where: { refundRequestId: refund.id },
          create: {
            refundRequestId: refund.id,
            status: 'BLOCKED_PROVIDER_UNCONFIRMED',
            lastError: 'ZARINPAL_REFUND_API_NOT_CONFIRMED_FOR_THIS_MERCHANT',
          },
          update: {},
        });
      }
      await tx.paymentAuditEvent.create({ data: { attemptId: refund.attemptId, actorUserId: input.actorUserId, action: input.approve ? 'REFUND_APPROVED' : 'REFUND_REJECTED', reason, metadata: { refundRequestId: refund.id, amountRials: refund.amountRials.toString(), executionQueued: input.approve } } });
      return tx.paymentRefundRequest.findUnique({ where: { id: input.refundId } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  async list(status?: string) {
    const allowed = ['REQUESTED', 'APPROVED', 'REJECTED', 'PROCESSING', 'SUCCEEDED', 'FAILED', 'MANUAL_REVIEW'];
    if (status && !allowed.includes(status)) throw new BadRequestException('Invalid refund status.');
    const rows = await this.prisma.paymentRefundRequest.findMany({ where: status ? { status: status as never } : undefined, orderBy: { requestedAt: 'desc' }, take: 100, select: { id: true, attemptId: true, amountRials: true, currency: true, status: true, reason: true, requestedByUserId: true, decidedByUserId: true, decisionReason: true, requestedAt: true, decidedAt: true, completedAt: true } });
    return rows.map((row) => ({ ...row, amountRials: row.amountRials.toString() }));
  }
}
