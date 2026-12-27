import { ConflictException } from '@nestjs/common';
import { PaymentRefundExecutionRecoveryService } from './payment-refund-execution-recovery.service.js';

describe('PaymentRefundExecutionRecoveryService', () => {
  const tx = {
    paymentRefundExecutionJob: {
      findUnique: vi.fn(),
      updateMany: vi.fn(),
    },
    paymentRefundRequest: { updateMany: vi.fn() },
    paymentAuditEvent: { create: vi.fn() },
  };
  const prisma = { $transaction: vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx)) };
  let service: PaymentRefundExecutionRecoveryService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new PaymentRefundExecutionRecoveryService(prisma as never);
    tx.paymentRefundExecutionJob.updateMany.mockResolvedValue({ count: 1 });
    tx.paymentRefundRequest.updateMany.mockResolvedValue({ count: 1 });
    tx.paymentAuditEvent.create.mockResolvedValue({});
  });

  it('quarantines an expired processing lease and audits the decision atomically', async () => {
    tx.paymentRefundExecutionJob.findUnique.mockResolvedValue({
      id: 'job-id',
      status: 'PROCESSING',
      leaseUntil: new Date(Date.now() - 60_000),
      refundRequest: { id: 'refund-id', attemptId: 'attempt-id', status: 'PROCESSING' },
    });

    await expect(service.quarantineExpiredLease({
      jobId: 'job-id',
      actorUserId: 'admin-id',
      reason: 'Provider outcome must be reconciled manually.',
    })).resolves.toEqual({ jobId: 'job-id', refundRequestId: 'refund-id', status: 'MANUAL_REVIEW' });

    expect(tx.paymentRefundExecutionJob.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ id: 'job-id', status: 'PROCESSING' }),
      data: expect.objectContaining({ status: 'MANUAL_REVIEW', leaseToken: null, leaseUntil: null }),
    }));
    expect(tx.paymentRefundRequest.updateMany).toHaveBeenCalled();
    expect(tx.paymentAuditEvent.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ action: 'REFUND_EXECUTION_LEASE_QUARANTINED', actorUserId: 'admin-id' }),
    }));
  });

  it('does not automatically retry or mutate a job whose lease is still active', async () => {
    tx.paymentRefundExecutionJob.findUnique.mockResolvedValue({
      id: 'job-id',
      status: 'PROCESSING',
      leaseUntil: new Date(Date.now() + 60_000),
      refundRequest: { id: 'refund-id', attemptId: 'attempt-id', status: 'PROCESSING' },
    });

    await expect(service.quarantineExpiredLease({
      jobId: 'job-id',
      actorUserId: 'admin-id',
      reason: 'Check current provider execution state.',
    })).rejects.toBeInstanceOf(ConflictException);
    expect(tx.paymentRefundExecutionJob.updateMany).not.toHaveBeenCalled();
    expect(tx.paymentAuditEvent.create).not.toHaveBeenCalled();
  });

  it('fails closed when the compare-and-set loses a race', async () => {
    tx.paymentRefundExecutionJob.findUnique.mockResolvedValue({
      id: 'job-id',
      status: 'PROCESSING',
      leaseUntil: new Date(Date.now() - 60_000),
      refundRequest: { id: 'refund-id', attemptId: 'attempt-id', status: 'PROCESSING' },
    });
    tx.paymentRefundExecutionJob.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.quarantineExpiredLease({
      jobId: 'job-id',
      actorUserId: 'admin-id',
      reason: 'Concurrent lease owner changed the job.',
    })).rejects.toBeInstanceOf(ConflictException);
    expect(tx.paymentRefundRequest.updateMany).not.toHaveBeenCalled();
  });
});
