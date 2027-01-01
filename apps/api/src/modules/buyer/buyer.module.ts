import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { OrganizationSecurityModule } from '../organizations/security/organization-security.module.js';
import { BuyerProfileController } from './presentation/buyer-profile.controller.js';
import { BuyerFinanceController } from './presentation/buyer-finance.controller.js';

@Module({
  imports: [AuthModule, OrganizationSecurityModule, NotificationsModule],
  controllers: [BuyerProfileController, BuyerFinanceController],
})
export class BuyerModule {}
