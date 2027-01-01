import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { OrganizationSecurityModule } from '../organizations/security/organization-security.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { CancelOrderService } from './application/services/cancel-order.service.js';
import { BuyerCheckoutService } from './application/buyer-checkout.service.js';
import { BuyerOrdersController } from './presentation/buyer-orders.controller.js';
import { CancelOrderController } from './presentation/cancel-order.controller.js';
import { SellerOrdersController } from './presentation/seller-orders.controller.js';
import { BuyerCheckoutController } from './presentation/buyer-checkout.controller.js';

@Module({
  imports: [AuthModule, OrganizationSecurityModule, NotificationsModule],
  controllers: [BuyerOrdersController, CancelOrderController, SellerOrdersController, BuyerCheckoutController],
  providers: [CancelOrderService, BuyerCheckoutService],
})
export class OrdersModule {}
