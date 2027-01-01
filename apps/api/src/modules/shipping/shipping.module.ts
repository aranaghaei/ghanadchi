import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { AdminModule } from '../admin/admin.module.js';
import { OrganizationSecurityModule } from '../organizations/security/organization-security.module.js';
import { ShippingService } from './application/shipping.service.js';
import { SellerShippingController } from './presentation/seller-shipping.controller.js';
import { AdminShippingController } from './presentation/admin-shipping.controller.js';
import { BuyerShippingController } from './presentation/buyer-shipping.controller.js';

@Module({
  imports: [AuthModule, AdminModule, OrganizationSecurityModule],
  controllers: [SellerShippingController, AdminShippingController, BuyerShippingController],
  providers: [ShippingService],
})
export class ShippingModule {}
