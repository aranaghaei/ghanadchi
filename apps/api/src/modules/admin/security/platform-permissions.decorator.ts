import { SetMetadata } from '@nestjs/common';
import type { PlatformPermission } from './platform-permissions.js';

export const PLATFORM_PERMISSIONS_KEY = 'ghanadchi:platform-permissions';

export const RequirePlatformPermissions = (...permissions: PlatformPermission[]) =>
  SetMetadata(PLATFORM_PERMISSIONS_KEY, permissions);
