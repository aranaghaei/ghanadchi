import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { OrganizationSecurityModule } from '../organizations/security/organization-security.module.js';
import { StorageModule } from '../../infrastructure/storage/storage.module.js';
import { PlatformPermissionsGuard } from '../admin/security/platform-permissions.guard.js';
import { SupportService } from './application/support.service.js';
import {
  AdminSupportController,
  BuyerSupportController,
  SellerSupportController,
} from './presentation/support.controller.js';

@Module({
  imports: [AuthModule, OrganizationSecurityModule, NotificationsModule, StorageModule],
  controllers: [BuyerSupportController, SellerSupportController, AdminSupportController],
  providers: [SupportService, PlatformPermissionsGuard],
  exports: [SupportService],
})
export class SupportModule {}
