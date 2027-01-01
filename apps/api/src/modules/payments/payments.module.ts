import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { OrganizationSecurityModule } from '../organizations/security/organization-security.module.js';
import { InventoryModule } from '../inventory/inventory.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { PaymentCheckoutService } from './application/payment-checkout.service.js';
import { PaymentReconciliationWorker } from './application/payment-reconciliation.worker.js';
import { PaymentsController } from './presentation/payments.controller.js';
import { SellerPaymentsController } from './presentation/seller-payments.controller.js';
import { ZarinpalGatewayService } from './infrastructure/zarinpal-gateway.service.js';

@Module({
  imports: [AuthModule, OrganizationSecurityModule, InventoryModule, NotificationsModule],
  controllers: [PaymentsController, SellerPaymentsController],
  providers: [ZarinpalGatewayService, PaymentCheckoutService, PaymentReconciliationWorker],
  exports: [ZarinpalGatewayService, PaymentCheckoutService],
})
export class PaymentsModule {}
