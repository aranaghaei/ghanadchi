import { ForbiddenException } from '@nestjs/common';
import { OrganizationContextGuard } from './organization-context.guard.js';

function createContext(request: Record<string, unknown>) {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
  } as never;
}

describe('OrganizationContextGuard', () => {
  it('rejects requests without a valid organization context', async () => {
    const prisma = { organizationMembership: { findFirst: vi.fn() } };
    const guard = new OrganizationContextGuard(prisma as never);
    const request = { auth: { user: { id: 'user-1' } }, headers: {} };

    await expect(guard.canActivate(createContext(request))).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.organizationMembership.findFirst).not.toHaveBeenCalled();
  });

  it('requires an active membership in an active organization', async () => {
    const membershipLookup = vi.fn().mockResolvedValue(null);
    const guard = new OrganizationContextGuard({
      organizationMembership: { findFirst: membershipLookup },
    } as never);
    const request = {
      auth: { user: { id: 'user-1' } },
      headers: { 'x-organization-id': '8c2b7e4f-0e1a-4c2b-8d1a-0a0b0c0d0e0f' },
    };

    await expect(guard.canActivate(createContext(request))).rejects.toBeInstanceOf(ForbiddenException);
    expect(membershipLookup).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        userId: 'user-1',
        status: 'ACTIVE',
        organization: { status: 'ACTIVE', deletedAt: null },
      }),
    }));
  });
});
