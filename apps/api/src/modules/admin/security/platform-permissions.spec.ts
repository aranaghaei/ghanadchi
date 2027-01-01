import { describe, expect, it } from 'vitest';
import 'reflect-metadata';
import { hasPlatformPermission, platformPermissionsForRole } from './platform-permissions.js';
import { PLATFORM_PERMISSIONS_KEY } from './platform-permissions.decorator.js';
import { AdminCatalogController } from '../presentation/admin-catalog.controller.js';
import { AdminFinanceController } from '../presentation/admin-finance.controller.js';
import { AdminOrdersController } from '../presentation/admin-orders.controller.js';
import { AdminPlatformController } from '../presentation/admin-platform.controller.js';
import { AdminSupportController } from '../../support/presentation/support.controller.js';

function requiredPermissions(target: object, owner: object): string[] {
  return ((Reflect.getMetadata(PLATFORM_PERMISSIONS_KEY, target) ?? Reflect.getMetadata(PLATFORM_PERMISSIONS_KEY, owner)) as string[] | undefined) ?? [];
}

describe('admin RBAC boundaries', () => {
  it('separates support, finance, operations and content permissions by role', () => {
    expect(hasPlatformPermission('SUPPORT', 'support:read')).toBe(true);
    expect(hasPlatformPermission('SUPPORT', 'finance:read')).toBe(false);
    expect(hasPlatformPermission('SUPPORT', 'admin:users:manage')).toBe(false);

    expect(hasPlatformPermission('FINANCE', 'finance:read')).toBe(true);
    expect(hasPlatformPermission('FINANCE', 'finance:reconcile')).toBe(true);
    expect(hasPlatformPermission('FINANCE', 'content:manage')).toBe(false);

    expect(hasPlatformPermission('OPERATIONS', 'operations:manage')).toBe(true);
    expect(hasPlatformPermission('OPERATIONS', 'finance:read')).toBe(false);

    expect(hasPlatformPermission('CONTENT_MANAGER', 'content:manage')).toBe(true);
    expect(hasPlatformPermission('CONTENT_MANAGER', 'support:read')).toBe(false);

    expect(hasPlatformPermission('ADMIN', 'operations:manage')).toBe(true);
    expect(hasPlatformPermission('ADMIN', 'content:manage')).toBe(true);
    expect(hasPlatformPermission('ADMIN', 'support:read')).toBe(true);
    expect(hasPlatformPermission('ADMIN', 'finance:reconcile')).toBe(true);

    expect(platformPermissionsForRole('USER')).toEqual([]);
    expect(platformPermissionsForRole('SUPER_ADMIN')).toContain('admin:users:manage');
  });

  it('protects sensitive admin endpoints with the expected permission metadata', () => {
    expect(requiredPermissions(AdminCatalogController.prototype.review, AdminCatalogController)).toContain('content:manage');
    expect(requiredPermissions(AdminOrdersController.prototype.detail, AdminOrdersController)).toContain('operations:manage');
    expect(requiredPermissions(AdminPlatformController.prototype.changeOrganizationStatus, AdminPlatformController)).toContain('admin:users:manage');
    expect(requiredPermissions(AdminPlatformController.prototype.reviewVerification, AdminPlatformController)).toContain('operations:manage');
    expect(requiredPermissions(AdminPlatformController.prototype.changeStoreStatus, AdminPlatformController)).toContain('operations:manage');
    expect(requiredPermissions(AdminFinanceController.prototype.updatePayoutRequest, AdminFinanceController)).toContain('finance:reconcile');
    expect(requiredPermissions(AdminFinanceController.prototype.payoutRequests, AdminFinanceController)).toContain('finance:read');
    expect(requiredPermissions(AdminSupportController.prototype.reply, AdminSupportController)).toContain('support:read');
    expect(requiredPermissions(AdminSupportController.prototype.update, AdminSupportController)).toContain('support:read');
  });
});
