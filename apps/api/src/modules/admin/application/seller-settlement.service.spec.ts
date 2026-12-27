import { BadRequestException, ConflictException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { SellerSettlementService } from './seller-settlement.service.js';

describe('SellerSettlementService', () => {
  const prisma = { $executeRaw: vi.fn(), $queryRaw: vi.fn() };
  const service = new SellerSettlementService(prisma as never);

  it('requires an explicit platform commission before generating settlements', async () => {
    delete process.env.PLATFORM_COMMISSION_BPS;
    await expect(service.generateReady('00000000-0000-4000-8000-000000000001')).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('rejects commission values outside 0–10000 bps', async () => {
    process.env.PLATFORM_COMMISSION_BPS = '10001';
    await expect(service.generateReady('00000000-0000-4000-8000-000000000001')).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('accepts a valid configured commission and creates only eligible ledger rows', async () => {
    process.env.PLATFORM_COMMISSION_BPS = '850';
    prisma.$executeRaw.mockResolvedValue(4);
    await expect(service.generateReady('00000000-0000-4000-8000-000000000001')).resolves.toMatchObject({ createdCount: 4, commissionBps: 850 });
  });
});
