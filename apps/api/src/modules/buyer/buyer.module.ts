import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { OrganizationSecurityModule } from '../organizations/security/organization-security.module.js';
import { BuyerProfileController } from './presentation/buyer-profile.controller.js';
import { BuyerFinanceController } from './presentation/buyer-finance.controller.js';
import { BuyerLibraryController } from './presentation/buyer-library.controller.js';
import { BuyerSettingsController } from './presentation/buyer-settings.controller.js';
import { CatalogModule } from '../catalog/catalog.module.js';

@Module({
  imports: [AuthModule, OrganizationSecurityModule, NotificationsModule, CatalogModule],
  controllers: [BuyerProfileController, BuyerFinanceController, BuyerLibraryController, BuyerSettingsController],
})
export class BuyerModule {}
