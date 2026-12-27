export const PLATFORM_ROLES = [
  'USER',
  'SUPPORT',
  'ADMIN',
  'SUPER_ADMIN',
  'FINANCE',
  'OPERATIONS',
  'CONTENT_MANAGER',
] as const;

export type PlatformRoleName = (typeof PLATFORM_ROLES)[number];

/** Staff roles never allowed to authenticate through public SMS OTP. */
export const PRIVILEGED_PLATFORM_ROLES: ReadonlySet<PlatformRoleName> = new Set([
  'SUPPORT',
  'ADMIN',
  'SUPER_ADMIN',
  'FINANCE',
  'OPERATIONS',
  'CONTENT_MANAGER',
]);

export function isPrivilegedPlatformRole(role: string): boolean {
  return PRIVILEGED_PLATFORM_ROLES.has(role as PlatformRoleName);
}

export type PlatformPermission =
  | 'admin:access'
  | 'admin:dashboard'
  | 'admin:users:read'
  | 'admin:users:manage'
  | 'admin:roles:manage'
  | 'admin:mfa:reset'
  | 'admin:audit:read'
  | 'finance:read'
  | 'finance:refund:request'
  | 'finance:refund:approve'
  | 'finance:reconcile'
  | 'support:read'
  | 'operations:manage'
  | 'content:manage';

export const ALL_PLATFORM_PERMISSIONS: readonly PlatformPermission[] = [
  'admin:access',
  'admin:dashboard',
  'admin:users:read',
  'admin:users:manage',
  'admin:roles:manage',
  'admin:mfa:reset',
  'admin:audit:read',
  'finance:read',
  'finance:refund:request',
  'finance:refund:approve',
  'finance:reconcile',
  'support:read',
  'operations:manage',
  'content:manage',
];

const ROLE_PERMISSIONS: Record<PlatformRoleName, ReadonlySet<PlatformPermission>> = {
  USER: new Set(),
  SUPPORT: new Set([
    'admin:access', 'admin:dashboard', 'admin:users:read', 'support:read',
  ]),
  FINANCE: new Set([
    'admin:access', 'admin:dashboard', 'finance:read',
    'finance:refund:request', 'finance:refund:approve', 'finance:reconcile',
  ]),
  OPERATIONS: new Set([
    'admin:access', 'admin:dashboard', 'operations:manage', 'support:read',
  ]),
  CONTENT_MANAGER: new Set([
    'admin:access', 'admin:dashboard', 'content:manage',
  ]),
  ADMIN: new Set([
    'admin:access', 'admin:dashboard', 'admin:users:read', 'admin:users:manage',
    'admin:mfa:reset', 'admin:audit:read',
    'finance:read', 'finance:refund:request', 'finance:refund:approve', 'finance:reconcile',
    'support:read', 'operations:manage', 'content:manage',
  ]),
  SUPER_ADMIN: new Set(ALL_PLATFORM_PERMISSIONS),
};

export function platformPermissionsForRole(role: string): PlatformPermission[] {
  const granted = ROLE_PERMISSIONS[role as PlatformRoleName];
  return granted ? ALL_PLATFORM_PERMISSIONS.filter((permission) => granted.has(permission)) : [];
}

export function hasPlatformPermission(role: string, permission: PlatformPermission): boolean {
  return ROLE_PERMISSIONS[role as PlatformRoleName]?.has(permission) ?? false;
}
