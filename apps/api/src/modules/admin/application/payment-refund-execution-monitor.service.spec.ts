import { BadRequestException } from '@nestjs/common';
import { PaymentRefundExecutionMonitorService } from './payment-refund-execution-monitor.service.js';

describe('PaymentRefundExecutionMonitorService', () => {
  const prisma = {
    paymentRefundExecutionJob: {
      findMany: vi.fn(),
      count: vi.fn(),
    },
  };
  let service: PaymentRefundExecutionMonitorService;

  beforeEach(() => {
    vi.clearAllMocks();
    prisma.paymentRefundExecutionJob.findMany.mockResolvedValue([]);
    prisma.paymentRefundExecutionJob.count.mockResolvedValue(0);
    service = new PaymentRefundExecutionMonitorService(prisma as never);
  });

  it('returns operational counts and a bounded job list without exposing lease tokens', async () => {
    const result = await service.list({});
    expect(result.summary).toEqual({ total: 0, blocked: 0, pending: 0, processing: 0, succeeded: 0, failed: 0, manualReview: 0, expiredLeases: 0 });
    expect(prisma.paymentRefundExecutionJob.findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 50 }));
    expect(result.jobs).toEqual([]);
  });

  it('filters by a supported status', async () => {
    await service.list({ status: 'MANUAL_REVIEW', limit: '10' });
    expect(prisma.paymentRefundExecutionJob.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { status: 'MANUAL_REVIEW' }, take: 10 }));
  });

  it('rejects unsupported statuses and unbounded limits', async () => {
    await expect(service.list({ status: 'RUN_NOW' })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.list({ limit: '1000' })).rejects.toBeInstanceOf(BadRequestException);
  });
});
