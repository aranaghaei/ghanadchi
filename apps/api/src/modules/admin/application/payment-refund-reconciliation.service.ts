import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../../infrastructure/database/generated/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

const SOURCES = ['PROVIDER_DASHBOARD', 'PROVIDER_SUPPORT_CASE', 'BANK_STATEMENT', 'OTHER'] as const;
const OBSERVATIONS = ['REFUNDED', 'NOT_REFUNDED', 'UNKNOWN'] as const;

@Injectable()
export class PaymentRefundReconciliationService {
  constructor(private readonly prisma: PrismaService) {}

  async recordEvidence(input: {
    jobId: string;
    actorUserId: string;
    source: string;
    observation: string;
    evidenceReference: string;
    reason: string;
    idempotencyKey: string;
  }) {
    const source = input.source.trim();
    const observation = input.observation.trim();
    const evidenceReference = input.evidenceReference.trim();
    const reason = input.reason.trim();
    const idempotencyKey = input.idempotencyKey.trim();

    if (!SOURCES.includes(source as (typeof SOURCES)[number])) throw new BadRequestException('Unsupported evidence source.');
    if (!OBSERVATIONS.includes(observation as (typeof OBSERVATIONS)[number])) throw new BadRequestException('Unsupported provider observation.');
    if (evidenceReference.length < 3 || evidenceReference.length > 160) throw new BadRequestException('Evidence reference must contain 3–160 characters.');
    if (reason.length < 10 || reason.length > 1000) throw new BadRequestException('Reason must contain 10–1000 characters.');
    if (idempotencyKey.length < 8 || idempotencyKey.length > 120) throw new BadRequestException('Idempotency key must contain 8–120 characters.');

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.paymentRefundReconciliationEvidence.findUnique({ where: { idempotencyKey } });
      if (existing) {
        if (existing.executionJobId !== input.jobId || existing.actorUserId !== input.actorUserId || existing.source !== source || existing.observation !== observation || existing.evidenceReference !== evidenceReference || existing.reason !== reason) {
          throw new ConflictException('Idempotency key has already been used for another operation.');
        }
        return existing;
      }

      const job = await tx.paymentRefundExecutionJob.findUnique({
        where: { id: input.jobId },
        select: {
          id: true,
          status: true,
          refundRequest: { select: { id: true, attemptId: true, status: true, requestedByUserId: true } },
        },
      });
      if (!job) throw new NotFoundException('Refund execution job not found.');
      if (job.status !== 'MANUAL_REVIEW' || job.refundRequest.status !== 'MANUAL_REVIEW') {
        throw new ConflictException('Evidence can only be recorded for a refund under manual review.');
      }
      if (job.refundRequest.requestedByUserId === input.actorUserId) {
        throw new ForbiddenException('The refund requester cannot submit reconciliation evidence as the reviewer.');
      }

      const evidence = await tx.paymentRefundReconciliationEvidence.create({
        data: {
          executionJobId: job.id,
          actorUserId: input.actorUserId,
          source: source as (typeof SOURCES)[number],
          observation: observation as (typeof OBSERVATIONS)[number],
          evidenceReference,
          reason,
          idempotencyKey,
        },
      });
      await tx.paymentAuditEvent.create({
        data: {
          attemptId: job.refundRequest.attemptId,
          actorUserId: input.actorUserId,
          action: 'REFUND_RECONCILIATION_EVIDENCE_RECORDED',
          reason,
          metadata: {
            refundRequestId: job.refundRequest.id,
            executionJobId: job.id,
            evidenceId: evidence.id,
            source,
            observation,
            evidenceReference,
          },
        },
      });
      // Deliberately do not change refund/job status or infer a bank transfer.
      return evidence;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }


  async reviewEvidence(input: {
    evidenceId: string;
    actorUserId: string;
    decision: string;
    reason: string;
    idempotencyKey: string;
  }) {
    const decision = input.decision.trim();
    const reason = input.reason.trim();
    const idempotencyKey = input.idempotencyKey.trim();
    const allowed = ['ACCEPTED', 'REJECTED', 'NEEDS_MORE_INFO'] as const;
    if (!allowed.includes(decision as (typeof allowed)[number])) throw new BadRequestException('Unsupported evidence review decision.');
    if (reason.length < 10 || reason.length > 1000) throw new BadRequestException('Review reason must contain 10–1000 characters.');
    if (!/^[A-Za-z0-9._:-]{8,120}$/.test(idempotencyKey)) throw new BadRequestException('Invalid idempotency key.');

    try {
      return await this.prisma.$transaction(async (tx) => {
        const existing = await tx.paymentRefundReconciliationReview.findUnique({ where: { idempotencyKey } });
        if (existing) {
          if (existing.evidenceId !== input.evidenceId || existing.actorUserId !== input.actorUserId || existing.decision !== decision || existing.reason !== reason) {
            throw new ConflictException('Idempotency key has already been used for another review.');
          }
          return existing;
        }

        const evidence = await tx.paymentRefundReconciliationEvidence.findUnique({
          where: { id: input.evidenceId },
          include: {
            executionJob: {
              select: {
                id: true,
                status: true,
                refundRequest: { select: { id: true, attemptId: true, status: true, requestedByUserId: true, decidedByUserId: true } },
              },
            },
          },
        });
        if (!evidence) throw new NotFoundException('Refund reconciliation evidence not found.');
        if (evidence.executionJob.status !== 'MANUAL_REVIEW' || evidence.executionJob.refundRequest.status !== 'MANUAL_REVIEW') {
          throw new ConflictException('Evidence review is only available while the refund remains under manual review.');
        }
        const refund = evidence.executionJob.refundRequest;
        if (input.actorUserId === evidence.actorUserId ||
            input.actorUserId === refund.requestedByUserId ||
            input.actorUserId === refund.decidedByUserId) {
          throw new ForbiddenException('Evidence reviewer must be independent from the evidence submitter, refund requester, and original decision-maker.');
        }
        if (decision === 'ACCEPTED' && (evidence.observation === 'UNKNOWN' || evidence.source === 'OTHER')) {
          throw new ConflictException('Inconclusive or unclassified evidence cannot be accepted as confirmation.');
        }

        const review = await tx.paymentRefundReconciliationReview.create({
          data: {
            evidenceId: evidence.id,
            actorUserId: input.actorUserId,
            decision: decision as (typeof allowed)[number],
            reason,
            idempotencyKey,
          },
        });
        await tx.paymentAuditEvent.create({
          data: {
            attemptId: refund.attemptId,
            actorUserId: input.actorUserId,
            action: 'REFUND_RECONCILIATION_EVIDENCE_REVIEWED',
            reason,
            metadata: {
              refundRequestId: refund.id,
              executionJobId: evidence.executionJob.id,
              evidenceId: evidence.id,
              reviewId: review.id,
              decision,
            },
          },
        });
        // Review is an audit/control decision only. It never settles a refund
        // or changes refund/job status; provider confirmation remains separate.
        return review;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Evidence already has a review or the idempotency key is duplicated.');
      }
      throw error;
    }
  }


  async matchEvidence(input: {
    evidenceId: string;
    actorUserId: string;
    observedAmountRials: string;
    currency: string;
    providerReference: string;
    decision: string;
    reason: string;
    idempotencyKey: string;
  }) {
    const amountText = input.observedAmountRials.trim();
    const currency = input.currency.trim().toUpperCase();
    const providerReference = input.providerReference.trim();
    const decision = input.decision.trim();
    const reason = input.reason.trim();
    const idempotencyKey = input.idempotencyKey.trim();
    const allowed = ['MATCHED', 'MISMATCH', 'NEEDS_REVIEW'] as const;

    if (!/^[1-9][0-9]{0,17}$/.test(amountText)) throw new BadRequestException('Observed amount must be a positive integer in rials.');
    if (!/^[A-Z]{3}$/.test(currency)) throw new BadRequestException('Currency must be a three-letter code.');
    if (providerReference.length < 3 || providerReference.length > 100) throw new BadRequestException('Provider reference must contain 3–100 characters.');
    if (!allowed.includes(decision as (typeof allowed)[number])) throw new BadRequestException('Unsupported reconciliation match decision.');
    if (reason.length < 10 || reason.length > 1000) throw new BadRequestException('Reason must contain 10–1000 characters.');
    if (!/^[A-Za-z0-9._:-]{8,120}$/.test(idempotencyKey)) throw new BadRequestException('Invalid idempotency key.');

    try {
      return await this.prisma.$transaction(async (tx) => {
        const existing = await tx.paymentRefundReconciliationMatch.findUnique({ where: { idempotencyKey } });
        if (existing) {
          if (existing.evidenceId !== input.evidenceId || existing.actorUserId !== input.actorUserId ||
              existing.observedAmountRials.toString() !== amountText || existing.currency !== currency ||
              existing.providerReference !== providerReference || existing.decision !== decision || existing.reason !== reason) {
            throw new ConflictException('Idempotency key has already been used for another matching operation.');
          }
          return existing;
        }

        const evidence = await tx.paymentRefundReconciliationEvidence.findUnique({
          where: { id: input.evidenceId },
          include: {
            review: { select: { actorUserId: true, decision: true } },
            executionJob: {
              select: {
                id: true,
                status: true,
                refundRequest: { select: { id: true, attemptId: true, status: true, amountRials: true, currency: true, requestedByUserId: true, decidedByUserId: true } },
              },
            },
          },
        });
        if (!evidence) throw new NotFoundException('Refund reconciliation evidence not found.');
        const refund = evidence.executionJob.refundRequest;
        if (evidence.executionJob.status !== 'MANUAL_REVIEW' || refund.status !== 'MANUAL_REVIEW') {
          throw new ConflictException('Financial matching is only available while the refund remains under manual review.');
        }
        if (!evidence.review || evidence.review.decision !== 'ACCEPTED') {
          throw new ConflictException('Evidence must first receive an independent ACCEPTED review.');
        }
        if (evidence.observation !== 'REFUNDED') {
          throw new ConflictException('Only REFUNDED observations can be financially matched.');
        }
        if ([evidence.actorUserId, evidence.review.actorUserId, refund.requestedByUserId, refund.decidedByUserId].includes(input.actorUserId)) {
          throw new ForbiddenException('Financial matcher must be independent from evidence submitter, evidence reviewer, refund requester, and original decision-maker.');
        }

        const observedAmount = BigInt(amountText);
        const amountMatches = observedAmount === refund.amountRials && currency === refund.currency;
        if (decision === 'MATCHED' && !amountMatches) {
          throw new ConflictException('MATCHED requires exact refund amount and currency equality.');
        }
        if (decision === 'MISMATCH' && amountMatches) {
          throw new ConflictException('MISMATCH requires an amount or currency difference.');
        }

        const match = await tx.paymentRefundReconciliationMatch.create({
          data: {
            evidenceId: evidence.id,
            actorUserId: input.actorUserId,
            observedAmountRials: observedAmount,
            currency,
            providerReference,
            decision: decision as (typeof allowed)[number],
            reason,
            idempotencyKey,
          },
        });
        await tx.paymentAuditEvent.create({
          data: {
            attemptId: refund.attemptId,
            actorUserId: input.actorUserId,
            action: 'REFUND_RECONCILIATION_AMOUNT_MATCHED',
            reason,
            metadata: {
              refundRequestId: refund.id,
              executionJobId: evidence.executionJob.id,
              evidenceId: evidence.id,
              matchId: match.id,
              observedAmountRials: amountText,
              currency,
              providerReference,
              decision,
            },
          },
        });
        // This is an independent amount comparison only, not proof of settlement.
        // Refund/job/order/payment statuses and financial ledgers remain untouched.
        return match;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Evidence already has a financial match or the idempotency key is duplicated.');
      }
      throw error;
    }
  }


  async decideDisposition(input: {
    evidenceId: string;
    actorUserId: string;
    decision: string;
    reason: string;
    idempotencyKey: string;
  }) {
    const decision = input.decision.trim();
    const reason = input.reason.trim();
    const idempotencyKey = input.idempotencyKey.trim();
    const allowed = ['FINAL_RECONCILED', 'HOLD', 'ESCALATE'] as const;
    if (!allowed.includes(decision as (typeof allowed)[number])) throw new BadRequestException('Unsupported final reconciliation disposition.');
    if (reason.length < 10 || reason.length > 1000) throw new BadRequestException('Reason must contain 10–1000 characters.');
    if (!/^[A-Za-z0-9._:-]{8,120}$/.test(idempotencyKey)) throw new BadRequestException('Invalid idempotency key.');

    try {
      return await this.prisma.$transaction(async (tx) => {
        const existing = await tx.paymentRefundReconciliationDisposition.findUnique({ where: { idempotencyKey } });
        if (existing) {
          if (existing.evidenceId !== input.evidenceId || existing.actorUserId !== input.actorUserId ||
              existing.decision !== decision || existing.reason !== reason) {
            throw new ConflictException('Idempotency key has already been used for another disposition.');
          }
          return existing;
        }
        const evidence = await tx.paymentRefundReconciliationEvidence.findUnique({
          where: { id: input.evidenceId },
          include: {
            review: { select: { actorUserId: true, decision: true } },
            amountMatch: { select: { actorUserId: true, decision: true, providerReference: true } },
            executionJob: {
              select: {
                id: true,
                status: true,
                refundRequest: { select: { id: true, attemptId: true, status: true, requestedByUserId: true, decidedByUserId: true } },
              },
            },
          },
        });
        if (!evidence) throw new NotFoundException('Refund reconciliation evidence not found.');
        const refund = evidence.executionJob.refundRequest;
        if (evidence.executionJob.status !== 'MANUAL_REVIEW' || refund.status !== 'MANUAL_REVIEW') {
          throw new ConflictException('Disposition is only available while the refund remains under manual review.');
        }
        if (!evidence.review || evidence.review.decision !== 'ACCEPTED' || !evidence.amountMatch) {
          throw new ConflictException('Independent evidence acceptance and financial matching are required before disposition.');
        }
        if (decision === 'FINAL_RECONCILED' && evidence.amountMatch.decision !== 'MATCHED') {
          throw new ConflictException('FINAL_RECONCILED requires an exact MATCHED amount and currency assessment.');
        }
        const priorActors = [
          evidence.actorUserId, evidence.review.actorUserId, evidence.amountMatch.actorUserId,
          refund.requestedByUserId, refund.decidedByUserId,
        ];
        if (priorActors.includes(input.actorUserId)) {
          throw new ForbiddenException('Disposition officer must be independent from all prior reconciliation and refund participants.');
        }
        const disposition = await tx.paymentRefundReconciliationDisposition.create({
          data: { evidenceId: evidence.id, actorUserId: input.actorUserId, decision: decision as (typeof allowed)[number], reason, idempotencyKey },
        });
        await tx.paymentAuditEvent.create({
          data: {
            attemptId: refund.attemptId,
            actorUserId: input.actorUserId,
            action: 'REFUND_RECONCILIATION_DISPOSITION_RECORDED',
            reason,
            metadata: {
              refundRequestId: refund.id, executionJobId: evidence.executionJob.id,
              evidenceId: evidence.id, dispositionId: disposition.id,
              amountMatchDecision: evidence.amountMatch.decision,
              providerReference: evidence.amountMatch.providerReference, decision,
            },
          },
        });
        // A disposition closes only the internal review workflow; it is not settlement.
        // No refund/job/order/payment status or ledger is modified and no provider API is called.
        return disposition;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('A disposition already exists for this evidence or the idempotency key is duplicated.');
      }
      throw error;
    }
  }

  async listOperationsQueue(limitInput?: string) {
    const parsedLimit = limitInput === undefined ? 50 : Number(limitInput);
    if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 100) {
      throw new BadRequestException('Queue limit must be an integer between 1 and 100.');
    }

    const jobs = await this.prisma.paymentRefundExecutionJob.findMany({
      where: { status: 'MANUAL_REVIEW', refundRequest: { status: 'MANUAL_REVIEW' } },
      orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }],
      take: parsedLimit,
      select: {
        id: true, status: true, provider: true, attempts: true, createdAt: true, updatedAt: true,
        refundRequest: { select: { id: true, status: true, amountRials: true, currency: true, requestedAt: true } },
        reconciliationEvidence: {
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: 1,
          select: {
            id: true, actorUserId: true, source: true, observation: true, evidenceReference: true, createdAt: true,
            review: { select: { decision: true, actorUserId: true, createdAt: true } },
            amountMatch: { select: { decision: true, observedAmountRials: true, currency: true, providerReference: true, actorUserId: true, createdAt: true } },
            disposition: { select: { decision: true, actorUserId: true, createdAt: true } },
          },
        },
      },
    });

    return jobs.map((job) => {
      const evidence = job.reconciliationEvidence[0] ?? null;
      let stage = 'EVIDENCE_REQUIRED';
      if (evidence) {
        if (evidence.disposition) stage = 'DISPOSITION_RECORDED';
        else if (!evidence.review || evidence.review.decision !== 'ACCEPTED') stage = 'EVIDENCE_REVIEW_REQUIRED';
        else if (!evidence.amountMatch) stage = 'AMOUNT_MATCH_REQUIRED';
        else stage = 'DISPOSITION_REQUIRED';
      }
      return { ...job, reconciliationEvidence: evidence, stage };
    });
  }

  async listEvidence(jobId: string) {
    const job = await this.prisma.paymentRefundExecutionJob.findUnique({ where: { id: jobId }, select: { id: true } });
    if (!job) throw new NotFoundException('Refund execution job not found.');
    return this.prisma.paymentRefundReconciliationEvidence.findMany({
      where: { executionJobId: jobId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 100,
      select: { id: true, executionJobId: true, actorUserId: true, source: true, observation: true, evidenceReference: true, reason: true, createdAt: true, review: { select: { id: true, actorUserId: true, decision: true, reason: true, createdAt: true } }, amountMatch: { select: { id: true, actorUserId: true, observedAmountRials: true, currency: true, providerReference: true, decision: true, reason: true, createdAt: true } }, disposition: { select: { id: true, actorUserId: true, decision: true, reason: true, createdAt: true } } },
    });
  }
}
