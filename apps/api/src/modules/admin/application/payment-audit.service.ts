import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

@Injectable()
export class PaymentAuditService {
  constructor(private readonly prisma: PrismaService) {}

  async getAttempt(attemptId: string) {
    const attempt = await this.prisma.paymentAttempt.findUnique({
      where: { id: attemptId },
      select: {
        id: true, provider: true, status: true, amountRials: true, currency: true,
        authority: true, providerReferenceId: true, failureCode: true,
        requestedAt: true, verifiedAt: true, createdAt: true, updatedAt: true,
        paymentIntent: { select: { id: true, orderId: true, status: true, amountRials: true, currency: true } },
        session: { select: { expiresAt: true, consumedAt: true, createdAt: true } },
        reconciliationJob: { select: { id: true, status: true, tries: true, availableAt: true, leaseUntil: true, lastError: true, completedAt: true } },
      },
    });
    if (!attempt) throw new NotFoundException('Payment attempt not found.');
    const [inbox, audit] = await Promise.all([
      this.prisma.paymentWebhookInbox.findMany({
        where: { authority: attempt.authority ?? undefined },
        select: { id: true, provider: true, eventKey: true, status: true, processingTries: true, receivedAt: true, processedAt: true, lastError: true },
        orderBy: { receivedAt: 'desc' }, take: 20,
      }),
      this.prisma.paymentAuditEvent.findMany({
        where: { attemptId }, orderBy: { createdAt: 'desc' }, take: 50,
        select: { id: true, actorUserId: true, action: true, reason: true, metadata: true, createdAt: true },
      }),
    ]);
    return {
      ...attempt,
      amountRials: attempt.amountRials.toString(),
      paymentIntent: { ...attempt.paymentIntent, amountRials: attempt.paymentIntent.amountRials.toString() },
      inbox,
      audit,
    };
  }

  async addNote(input: { attemptId: string; actorUserId: string; reason: string }) {
    const reason = input.reason.trim();
    if (reason.length < 10 || reason.length > 1000) {
      throw new BadRequestException('Audit note must contain between 10 and 1000 characters.');
    }
    const exists = await this.prisma.paymentAttempt.findUnique({ where: { id: input.attemptId }, select: { id: true } });
    if (!exists) throw new NotFoundException('Payment attempt not found.');
    return this.prisma.paymentAuditEvent.create({ data: {
      attemptId: input.attemptId, actorUserId: input.actorUserId,
      action: 'RECONCILIATION_NOTE_ADDED', reason,
    }, select: { id: true, attemptId: true, actorUserId: true, action: true, reason: true, createdAt: true } });
  }
}
