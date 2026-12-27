import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { OrganizationRequest } from './organization-context.guard.js';
import {
  ORGANIZATION_PERMISSIONS_KEY,
  type OrganizationPermission,
} from './organization-permissions.decorator.js';

const ROLE_PERMISSIONS: Record<string, ReadonlySet<OrganizationPermission>> = {
  OWNER: new Set([
    'organization:read', 'organization:manage', 'members:read', 'members:manage',
    'catalog:read', 'catalog:manage', 'offers:manage', 'inventory:read', 'inventory:manage',
    'orders:read', 'orders:create', 'orders:approve', 'orders:manage', 'finance:read',
    'finance:manage', 'warehouse:manage',
  ]),
  ADMIN: new Set([
    'organization:read', 'organization:manage', 'members:read', 'members:manage',
    'catalog:read', 'catalog:manage', 'offers:manage', 'inventory:read', 'inventory:manage',
    'orders:read', 'orders:create', 'orders:approve', 'orders:manage', 'finance:read',
    'finance:manage', 'warehouse:manage',
  ]),
  BUYER: new Set(['organization:read', 'catalog:read', 'orders:read', 'orders:create']),
  PURCHASING_MANAGER: new Set([
    'organization:read', 'members:read', 'catalog:read', 'orders:read', 'orders:create', 'orders:approve',
  ]),
  FINANCE_MANAGER: new Set(['organization:read', 'orders:read', 'finance:read', 'finance:manage']),
  SELLER_MANAGER: new Set([
    'organization:read', 'catalog:read', 'catalog:manage', 'offers:manage', 'inventory:read',
    'orders:read', 'orders:manage', 'warehouse:manage',
  ]),
  WAREHOUSE_MANAGER: new Set([
    'organization:read', 'inventory:read', 'inventory:manage', 'orders:read', 'warehouse:manage',
  ]),
  STAFF: new Set(['organization:read', 'catalog:read', 'orders:read']),
};

@Injectable()
export class OrganizationPermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<OrganizationPermission[]>(
      ORGANIZATION_PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!required?.length) return true;

    const request = context.switchToHttp().getRequest<OrganizationRequest>();
    const role = request.organization?.role;
    if (!role) throw new ForbiddenException('Organization context is required.');

    const granted = ROLE_PERMISSIONS[role];
    if (!granted || required.some((permission) => !granted.has(permission))) {
      throw new ForbiddenException('Insufficient organization permissions.');
    }
    return true;
  }
}
