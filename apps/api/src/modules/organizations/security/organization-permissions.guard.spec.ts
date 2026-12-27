import { ForbiddenException } from '@nestjs/common';
import { OrganizationPermissionsGuard } from './organization-permissions.guard.js';
import { ORGANIZATION_PERMISSIONS_KEY } from './organization-permissions.decorator.js';

function createContext(request: Record<string, unknown>) {
  return {
    getHandler: () => 'handler',
    getClass: () => 'class',
    switchToHttp: () => ({ getRequest: () => request }),
  } as never;
}

describe('OrganizationPermissionsGuard', () => {
  it('allows only permissions granted to the active organization role', () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue(['inventory:manage']),
    };
    const guard = new OrganizationPermissionsGuard(reflector as never);
    const request = { organization: { role: 'WAREHOUSE_MANAGER' } };

    expect(guard.canActivate(createContext(request))).toBe(true);
    expect(reflector.getAllAndOverride).toHaveBeenCalledWith(ORGANIZATION_PERMISSIONS_KEY, [
      'handler', 'class',
    ]);
  });

  it('denies a buyer access to finance management', () => {
    const reflector = { getAllAndOverride: vi.fn().mockReturnValue(['finance:manage']) };
    const guard = new OrganizationPermissionsGuard(reflector as never);
    const request = { organization: { role: 'BUYER' } };

    expect(() => guard.canActivate(createContext(request))).toThrow(ForbiddenException);
  });

  it('denies protected actions when organization context is missing', () => {
    const reflector = { getAllAndOverride: vi.fn().mockReturnValue(['orders:create']) };
    const guard = new OrganizationPermissionsGuard(reflector as never);

    expect(() => guard.canActivate(createContext({}))).toThrow(ForbiddenException);
  });
});
