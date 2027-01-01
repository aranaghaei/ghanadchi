import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AppConfigModule } from './infrastructure/config/config.module.js';
import { DatabaseModule } from './infrastructure/database/database.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { InventoryModule } from './modules/inventory/inventory.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { AdminModule } from './modules/admin/admin.module.js';
import { OrganizationSecurityModule } from './modules/organizations/security/organization-security.module.js';
import { PaymentsModule } from './modules/payments/payments.module.js';
import { CorsOriginGuard } from './modules/auth/application/cors-origin.guard.js';
import { CsrfGuard } from './modules/auth/application/csrf.guard.js';
import { MfaEnforcementGuard } from './modules/auth/application/mfa-enforcement.guard.js';
import { CatalogModule } from './modules/catalog/catalog.module.js';
import { OrdersModule } from './modules/orders/orders.module.js';
import { StorageModule } from './infrastructure/storage/storage.module.js';
import { AddressesModule } from './modules/addresses/addresses.module.js';
import { CartModule } from './modules/cart/cart.module.js';
import { ShippingModule } from './modules/shipping/shipping.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';
import { SupportModule } from './modules/support/support.module.js';
import { BuyerModule } from './modules/buyer/buyer.module.js';
import { SellerModule } from './modules/seller/seller.module.js';

@Module({
  imports: [
    AppConfigModule,
    DatabaseModule,
    HealthModule,
    InventoryModule,
    AuthModule,
    AdminModule,
    OrganizationSecurityModule,
    PaymentsModule,
    CatalogModule,
    OrdersModule,
    StorageModule,
    AddressesModule,
    CartModule,
    ShippingModule,
    NotificationsModule,
    SupportModule,
    BuyerModule,
    SellerModule,
  ],
  providers: [
    { provide: APP_GUARD, useExisting: CorsOriginGuard },
    { provide: APP_GUARD, useExisting: CsrfGuard },
    { provide: APP_GUARD, useExisting: MfaEnforcementGuard },
  ],
})
export class AppModule {}

