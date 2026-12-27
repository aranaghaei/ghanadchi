import { ConflictException, ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { PaymentRefundReconciliationService } from './payment-refund-reconciliation.service.js';

function setup(job: Record<string, unknown> | null) {
  const tx = {
    paymentRefundReconciliationEvidence: { findUnique: vi.fn().mockResolvedValue(null), create: vi.fn().mockResolvedValue({ id: 'evidence-1' }) },
    paymentRefundReconciliationReview: { findUnique: vi.fn().mockResolvedValue(null), create: vi.fn().mockResolvedValue({ id: 'review-1' }) },
    paymentRefundReconciliationMatch: { findUnique: vi.fn().mockResolvedValue(null), create: vi.fn().mockResolvedValue({ id: 'match-1' }) },
    paymentRefundReconciliationDisposition: { findUnique: vi.fn().mockResolvedValue(null), create: vi.fn().mockResolvedValue({ id: 'disposition-1' }) },
    paymentRefundExecutionJob: { findUnique: vi.fn().mockResolvedValue(job) },
    paymentAuditEvent: { create: vi.fn() },
  };
  const prisma = { $transaction: vi.fn(async (fn: (client: typeof tx) => unknown) => fn(tx)), paymentRefundExecutionJob: { findUnique: vi.fn().mockResolvedValue({ id: 'job-1' }), findMany: vi.fn().mockResolvedValue([]) }, paymentRefundReconciliationEvidence: { findMany: vi.fn() } };
  return { service: new PaymentRefundReconciliationService(prisma as never), tx, prisma };
}

const valid = { jobId: 'job-1', actorUserId: 'reviewer-1', source: 'PROVIDER_DASHBOARD', observation: 'UNKNOWN', evidenceReference: 'portal-case-2026-001', reason: 'Provider portal checked; result remains inconclusive.', idempotencyKey: 'refund-evidence-0001' };
const manualJob = { id: 'job-1', status: 'MANUAL_REVIEW', refundRequest: { id: 'refund-1', attemptId: 'attempt-1', status: 'MANUAL_REVIEW', requestedByUserId: 'requester-1' } };

describe('PaymentRefundReconciliationService', () => {
  it('records append-only evidence and audit without changing financial state', async () => {
    const { service, tx } = setup(manualJob);
    await service.recordEvidence(valid);
    expect(tx.paymentRefundReconciliationEvidence.create).toHaveBeenCalled();
    expect(tx.paymentAuditEvent.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ action: 'REFUND_RECONCILIATION_EVIDENCE_RECORDED' }) }));
    expect(tx.paymentRefundExecutionJob).not.toHaveProperty('update');
  });

  it('records a third-person exact amount match only after accepted evidence review', async () => {
    const { service, tx } = setup(manualJob);
    tx.paymentRefundReconciliationEvidence.findUnique.mockResolvedValue({
      id: 'evidence-1', actorUserId: 'evidence-author', observation: 'REFUNDED',
      review: { actorUserId: 'evidence-reviewer', decision: 'ACCEPTED' },
      executionJob: { id: 'job-1', status: 'MANUAL_REVIEW', refundRequest: {
        id: 'refund-1', attemptId: 'attempt-1', status: 'MANUAL_REVIEW', amountRials: 250000n,
        currency: 'IRR', requestedByUserId: 'requester-1', decidedByUserId: 'approver-1',
      } },
    } as never);
    await service.matchEvidence({
      evidenceId: 'evidence-1', actorUserId: 'matcher-1', observedAmountRials: '250000',
      currency: 'IRR', providerReference: 'bank-ref-2026-01', decision: 'MATCHED',
      reason: 'Observed amount and currency exactly match the refund request.',
      idempotencyKey: 'refund-match-0001',
    });
    expect(tx.paymentRefundReconciliationMatch.create).toHaveBeenCalled();
    expect(tx.paymentAuditEvent.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ action: 'REFUND_RECONCILIATION_AMOUNT_MATCHED' }),
    }));
    expect(tx.paymentRefundExecutionJob).not.toHaveProperty('update');
  });

  it('rejects amount matching before independent evidence acceptance', async () => {
    const { service, tx } = setup(manualJob);
    tx.paymentRefundReconciliationEvidence.findUnique.mockResolvedValue({
      id: 'evidence-1', actorUserId: 'evidence-author', observation: 'REFUNDED',
      review: { actorUserId: 'evidence-reviewer', decision: 'NEEDS_MORE_INFO' },
      executionJob: { id: 'job-1', status: 'MANUAL_REVIEW', refundRequest: {
        id: 'refund-1', attemptId: 'attempt-1', status: 'MANUAL_REVIEW', amountRials: 250000n,
        currency: 'IRR', requestedByUserId: 'requester-1', decidedByUserId: 'approver-1',
      } },
    } as never);
    await expect(service.matchEvidence({
      evidenceId: 'evidence-1', actorUserId: 'matcher-1', observedAmountRials: '250000',
      currency: 'IRR', providerReference: 'bank-ref-2026-01', decision: 'MATCHED',
      reason: 'Observed amount and currency exactly match the refund request.',
      idempotencyKey: 'refund-match-0002',
    })).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects a matcher who participated in earlier evidence review', async () => {
    const { service, tx } = setup(manualJob);
    tx.paymentRefundReconciliationEvidence.findUnique.mockResolvedValue({
      id: 'evidence-1', actorUserId: 'evidence-author', observation: 'REFUNDED',
      review: { actorUserId: 'matcher-1', decision: 'ACCEPTED' },
      executionJob: { id: 'job-1', status: 'MANUAL_REVIEW', refundRequest: {
        id: 'refund-1', attemptId: 'attempt-1', status: 'MANUAL_REVIEW', amountRials: 250000n,
        currency: 'IRR', requestedByUserId: 'requester-1', decidedByUserId: 'approver-1',
      } },
    } as never);
    await expect(service.matchEvidence({
      evidenceId: 'evidence-1', actorUserId: 'matcher-1', observedAmountRials: '250000',
      currency: 'IRR', providerReference: 'bank-ref-2026-01', decision: 'MATCHED',
      reason: 'Observed amount and currency exactly match the refund request.',
      idempotencyKey: 'refund-match-0003',
    })).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects evidence outside manual review', async () => {
    const { service } = setup({ ...manualJob, status: 'PROCESSING' });
    await expect(service.recordEvidence(valid)).rejects.toBeInstanceOf(ConflictException);
  });

  it('enforces separation from the original refund requester', async () => {
    const { service } = setup({ ...manualJob, refundRequest: { ...manualJob.refundRequest, requestedByUserId: valid.actorUserId } });
    await expect(service.recordEvidence(valid)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('requires a different independent administrator to review evidence', async () => {
    const { service, tx } = setup(manualJob);
    tx.paymentRefundReconciliationEvidence.findUnique.mockResolvedValue({
      id: 'evidence-1', actorUserId: 'evidence-author', source: 'PROVIDER_DASHBOARD', observation: 'REFUNDED',
      executionJob: { id: 'job-1', status: 'MANUAL_REVIEW', refundRequest: { id: 'refund-1', attemptId: 'attempt-1', status: 'MANUAL_REVIEW', requestedByUserId: 'requester-1', decidedByUserId: 'approver-1' } },
    } as never);
    await service.reviewEvidence({ evidenceId: 'evidence-1', actorUserId: 'independent-admin', decision: 'ACCEPTED', reason: 'Provider evidence independently checked.', idempotencyKey: 'review-evidence-0001' });
    expect(tx.paymentRefundReconciliationReview.create).toHaveBeenCalled();
    expect(tx.paymentAuditEvent.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ action: 'REFUND_RECONCILIATION_EVIDENCE_REVIEWED' }) }));
  });

  it('rejects a reviewer who submitted the evidence', async () => {
    const { service, tx } = setup(manualJob);
    tx.paymentRefundReconciliationEvidence.findUnique.mockResolvedValue({
      id: 'evidence-1', actorUserId: 'same-admin', source: 'PROVIDER_DASHBOARD', observation: 'REFUNDED',
      executionJob: { id: 'job-1', status: 'MANUAL_REVIEW', refundRequest: { id: 'refund-1', attemptId: 'attempt-1', status: 'MANUAL_REVIEW', requestedByUserId: 'requester-1', decidedByUserId: 'approver-1' } },
    } as never);
    await expect(service.reviewEvidence({ evidenceId: 'evidence-1', actorUserId: 'same-admin', decision: 'ACCEPTED', reason: 'Provider evidence independently checked.', idempotencyKey: 'review-evidence-0002' })).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('does not accept unknown observations as confirmed evidence', async () => {
    const { service, tx } = setup(manualJob);
    tx.paymentRefundReconciliationEvidence.findUnique.mockResolvedValue({
      id: 'evidence-1', actorUserId: 'evidence-author', source: 'PROVIDER_DASHBOARD', observation: 'UNKNOWN',
      executionJob: { id: 'job-1', status: 'MANUAL_REVIEW', refundRequest: { id: 'refund-1', attemptId: 'attempt-1', status: 'MANUAL_REVIEW', requestedByUserId: 'requester-1', decidedByUserId: 'approver-1' } },
    } as never);
    await expect(service.reviewEvidence({ evidenceId: 'evidence-1', actorUserId: 'independent-admin', decision: 'ACCEPTED', reason: 'Provider evidence independently checked.', idempotencyKey: 'review-evidence-0003' })).rejects.toBeInstanceOf(ConflictException);
  });

  it.each(['requester-1', 'approver-1'])('rejects a reviewer who is also the original participant: %s', async (actorUserId) => {
    const { service, tx } = setup(manualJob);
    tx.paymentRefundReconciliationEvidence.findUnique.mockResolvedValue({
      id: 'evidence-1', actorUserId: 'evidence-author', source: 'PROVIDER_DASHBOARD', observation: 'REFUNDED',
      executionJob: { id: 'job-1', status: 'MANUAL_REVIEW', refundRequest: { id: 'refund-1', attemptId: 'attempt-1', status: 'MANUAL_REVIEW', requestedByUserId: 'requester-1', decidedByUserId: 'approver-1' } },
    } as never);
    await expect(service.reviewEvidence({ evidenceId: 'evidence-1', actorUserId, decision: 'ACCEPTED', reason: 'Independent review of provider evidence.', idempotencyKey: `review-${actorUserId}-0001` })).rejects.toBeInstanceOf(ForbiddenException);
  });
  it('records final disposition only after accepted review and MATCHED assessment, without settlement mutation', async () => {
    const { service, tx } = setup(manualJob);
    tx.paymentRefundReconciliationEvidence.findUnique.mockResolvedValue({
      id: 'evidence-1', actorUserId: 'evidence-author',
      review: { actorUserId: 'reviewer-1', decision: 'ACCEPTED' },
      amountMatch: { actorUserId: 'matcher-1', decision: 'MATCHED', providerReference: 'bank-ref-2026-01' },
      executionJob: { id: 'job-1', status: 'MANUAL_REVIEW', refundRequest: {
        id: 'refund-1', attemptId: 'attempt-1', status: 'MANUAL_REVIEW',
        requestedByUserId: 'requester-1', decidedByUserId: 'approver-1',
      } },
    } as never);
    await service.decideDisposition({
      evidenceId: 'evidence-1', actorUserId: 'independent-officer',
      decision: 'FINAL_RECONCILED', reason: 'All internal evidence and amount controls were completed.',
      idempotencyKey: 'refund-disposition-0001',
    });
    expect(tx.paymentRefundReconciliationDisposition.create).toHaveBeenCalled();
    expect(tx.paymentAuditEvent.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ action: 'REFUND_RECONCILIATION_DISPOSITION_RECORDED' }),
    }));
    expect(tx.paymentRefundExecutionJob).not.toHaveProperty('update');
  });

  it('rejects FINAL_RECONCILED when amount assessment is not MATCHED', async () => {
    const { service, tx } = setup(manualJob);
    tx.paymentRefundReconciliationEvidence.findUnique.mockResolvedValue({
      id: 'evidence-1', actorUserId: 'evidence-author',
      review: { actorUserId: 'reviewer-1', decision: 'ACCEPTED' },
      amountMatch: { actorUserId: 'matcher-1', decision: 'NEEDS_REVIEW', providerReference: 'bank-ref-2026-01' },
      executionJob: { id: 'job-1', status: 'MANUAL_REVIEW', refundRequest: {
        id: 'refund-1', attemptId: 'attempt-1', status: 'MANUAL_REVIEW',
        requestedByUserId: 'requester-1', decidedByUserId: 'approver-1',
      } },
    } as never);
    await expect(service.decideDisposition({
      evidenceId: 'evidence-1', actorUserId: 'independent-officer',
      decision: 'FINAL_RECONCILED', reason: 'Cannot close while amount remains unresolved.',
      idempotencyKey: 'refund-disposition-0002',
    })).rejects.toThrow('FINAL_RECONCILED requires an exact MATCHED amount and currency assessment.');
  });
  it('lists manual-review reconciliation jobs with the next required stage', async () => {
    const { service, prisma } = setup(manualJob);
    prisma.paymentRefundExecutionJob.findMany.mockResolvedValue([{
      id: 'job-1', status: 'MANUAL_REVIEW', provider: 'ZARINPAL', attempts: 0,
      createdAt: new Date(), updatedAt: new Date(),
      refundRequest: { id: 'refund-1', status: 'MANUAL_REVIEW', amountRials: 250000n, currency: 'IRR', requestedAt: new Date() },
      reconciliationEvidence: [{
        id: 'evidence-1', actorUserId: 'author-1', source: 'PROVIDER_DASHBOARD', observation: 'REFUNDED',
        evidenceReference: 'case-123', createdAt: new Date(), review: null, amountMatch: null, disposition: null,
      }],
    }] as never);
    const result = await service.listOperationsQueue('25');
    expect(result[0].stage).toBe('EVIDENCE_REVIEW_REQUIRED');
    expect(prisma.paymentRefundExecutionJob.findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 25 }));
  });

  it('rejects an invalid operations queue limit', async () => {
    const { service, prisma } = setup(manualJob);
    await expect(service.listOperationsQueue('101')).rejects.toThrow('Queue limit must be an integer between 1 and 100.');
    expect(prisma.paymentRefundExecutionJob.findMany).not.toHaveBeenCalled();
  });

});
