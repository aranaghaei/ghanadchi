import { SetMetadata } from '@nestjs/common';

export const ORGANIZATION_PERMISSIONS_KEY = 'ghanadchi:organization-permissions';

export type OrganizationPermission =
  | 'organization:read'
  | 'organization:manage'
  | 'members:read'
  | 'members:manage'
  | 'catalog:read'
  | 'catalog:manage'
  | 'offers:manage'
  | 'inventory:read'
  | 'inventory:manage'
  | 'orders:read'
  | 'orders:create'
  | 'orders:approve'
  | 'orders:manage'
  | 'finance:read'
  | 'finance:manage'
  | 'warehouse:manage';

export const RequireOrganizationPermissions = (...permissions: OrganizationPermission[]) =>
  SetMetadata(ORGANIZATION_PERMISSIONS_KEY, permissions);
