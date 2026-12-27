import { SetMetadata } from '@nestjs/common';
import type { PlatformRoleName } from './platform-permissions.js';

export const PLATFORM_ROLES_KEY = 'ghanadchi:platform-roles';
export type { PlatformRoleName } from './platform-permissions.js';
export const RequirePlatformRoles = (...roles: PlatformRoleName[]) =>
  SetMetadata(PLATFORM_ROLES_KEY, roles);
