import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { ZarinpalGatewayError, ZarinpalGatewayService } from '../infrastructure/zarinpal-gateway.service.js';

const POLL_MS = 15_000;
const LEASE_MS = 45_000;
const MAX_TRIES = 8;
const BATCH_SIZE = 5;

type ClaimedJob = { id: string; attemptId: string; leaseToken: string; tries: number; providerReferenceId: string | null };

/** Durable, multi-instance-safe retry worker. It never creates a new provider payment. */
@Injectable()
export class PaymentReconciliationWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PaymentReconciliationWorker.name);
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(private readonly prisma: PrismaService, private readonly gateway: ZarinpalGatewayService) {}

  onModuleInit() {
    // Background polling is disabled under NODE_ENV=test to avoid leaked intervals
    // from unclosed test applications; tests invoke runBatch() directly instead.
    if (process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => void this.runBatch(), POLL_MS);
    this.timer.unref?.();
    void this.runBatch();
  }

  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }

  /** Public for deterministic integration tests and controlled operations. */
  async runBatch() {
    if (this.running) return;
    this.running = true;
    try {
      for (let i = 0; i < BATCH_SIZE; i += 1) {
        const job = await this.claimOne();
        if (!job) break;
        await this.process(job);
      }
    } catch (error) {
      this.logger.error('Payment reconciliation batch failed', error instanceof Error ? error.stack : undefined);
    } finally { this.running = false; }
  }

  private async claimOne(): Promise<ClaimedJob | null> {
    const token = randomUUID();
    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<ClaimedJob[]>`
        WITH candidate AS (
          SELECT "id" FROM "payment_reconciliation_jobs"
          WHERE ("status" = 'PENDING' AND "availableAt" <= NOW())
             OR ("status" = 'PROCESSING' AND "leaseUntil" < NOW())
          ORDER BY "availableAt" ASC, "createdAt" ASC
          FOR UPDATE SKIP LOCKED LIMIT 1
        )
        UPDATE "payment_reconciliation_jobs" AS job
        SET "status" = 'PROCESSING', "leaseToken" = ${token},
            "leaseUntil" = NOW() + (${LEASE_MS} * INTERVAL '1 millisecond'),
            "tries" = job."tries" + 1, "updatedAt" = NOW()
        FROM candidate WHERE job."id" = candidate."id"
        RETURNING job."id", job."attemptId", job."leaseToken", job."tries", job."providerReferenceId"`;
      return rows[0] ?? null;
    });
  }

  private async process(job: ClaimedJob) {
    const attempt = await this.prisma.paymentAttempt.findUnique({ where: { id: job.attemptId } });
    if (!attempt || !attempt.authority || !['UNKNOWN', 'VERIFYING', 'PENDING'].includes(attempt.status)) {
      await this.finish(job, 'MANUAL_REVIEW', 'ATTEMPT_NOT_ELIGIBLE_OR_AUTHORITY_MISSING');
      return;
    }
    try {
      let referenceId = job.providerReferenceId;
      if (!referenceId) {
        const result = await this.gateway.verify({ authority: attempt.authority, amountRials: attempt.amountRials });
        if (result.status === 'already-verified') {
          // Code 101 has no reference id. Without a previously persisted ref, do not guess.
          await this.finish(job, 'MANUAL_REVIEW', 'PROVIDER_ALREADY_VERIFIED_WITHOUT_LOCAL_REFERENCE');
          return;
        }
        referenceId = result.referenceId;
        const persisted = await this.prisma.paymentReconciliationJob.updateMany({
          where: { id: job.id, status: 'PROCESSING', leaseToken: job.leaseToken },
          data: { providerReferenceId: referenceId, lastError: null },
        });
        if (persisted.count !== 1) return; // lease lost; another worker owns recovery
      }
      const settled = await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "payment_intents" WHERE "id" = (SELECT "paymentIntentId" FROM "payment_attempts" WHERE "id" = ${attempt.id}::uuid) FOR UPDATE`;
        await tx.$queryRaw`SELECT "id" FROM "payment_attempts" WHERE "id" = ${attempt.id}::uuid FOR UPDATE`;
        const current = await tx.paymentAttempt.findUnique({ where: { id: attempt.id } });
        const intent = await tx.paymentIntent.findUnique({ where: { id: attempt.paymentIntentId } });
        if (!current || !intent) return false;
        if (current.status === 'SUCCEEDED') return current.providerReferenceId === referenceId;
        if (!['UNKNOWN', 'VERIFYING', 'PENDING'].includes(current.status) || current.amountRials !== intent.amountRials || intent.status === 'SUCCEEDED') return false;
        const duplicateRef = await tx.paymentAttempt.findFirst({ where: { provider: current.provider, providerReferenceId: referenceId, id: { not: current.id } }, select: { id: true } });
        if (duplicateRef) return false;
        await tx.paymentAttempt.update({ where: { id: current.id }, data: { status: 'SUCCEEDED', providerReferenceId: referenceId, verifiedAt: new Date(), failureCode: null } });
        await tx.paymentIntent.update({ where: { id: intent.id }, data: { status: 'SUCCEEDED', succeededAt: new Date() } });
        await tx.paymentSession.updateMany({ where: { attemptId: current.id, consumedAt: null }, data: { consumedAt: new Date() } });
        await tx.paymentReconciliationJob.updateMany({ where: { id: job.id, leaseToken: job.leaseToken }, data: { status: 'COMPLETED', completedAt: new Date(), leaseToken: null, leaseUntil: null, lastError: null } });
        return true;
      });
      if (!settled) await this.finish(job, 'MANUAL_REVIEW', 'LOCAL_SETTLEMENT_INVARIANT_FAILED');
    } catch (error) {
      const code = error instanceof ZarinpalGatewayError ? error.code : 'RECONCILIATION_WORKER_ERROR';
      if (job.tries >= MAX_TRIES || (error instanceof ZarinpalGatewayError && !error.transient)) {
        await this.finish(job, 'MANUAL_REVIEW', code);
        return;
      }
      const delayMs = Math.min(6 * 60 * 60_000, 30_000 * (2 ** Math.min(job.tries - 1, 10)));
      await this.prisma.paymentReconciliationJob.updateMany({ where: { id: job.id, status: 'PROCESSING', leaseToken: job.leaseToken }, data: {
        status: 'PENDING', availableAt: new Date(Date.now() + delayMs), leaseToken: null, leaseUntil: null, lastError: code.slice(0, 500),
      } });
    }
  }

  private async finish(job: ClaimedJob, status: 'MANUAL_REVIEW' | 'COMPLETED', reason: string) {
    await this.prisma.paymentReconciliationJob.updateMany({ where: { id: job.id, status: 'PROCESSING', leaseToken: job.leaseToken }, data: {
      status, lastError: reason.slice(0, 500), completedAt: status === 'COMPLETED' ? new Date() : null,
      leaseToken: null, leaseUntil: null,
    } });
  }
}
