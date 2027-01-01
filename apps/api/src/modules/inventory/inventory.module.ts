import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { OrganizationSecurityModule } from '../organizations/security/organization-security.module.js';
import { ConfirmStockReservationService } from './application/services/confirm-stock-reservation.service.js';
import { ExpireStockReservationService } from './application/services/expire-stock-reservation.service.js';
import { ReleaseStockService } from './application/services/release-stock.service.js';
import { ReserveStockService } from './application/services/reserve-stock.service.js';
import { WriteOffExpiredInventoryLotService } from './application/services/write-off-expired-inventory-lot.service.js';
import { SellerInventoryService } from './application/services/seller-inventory.service.js';
import { SellerInventoryController } from './presentation/seller-inventory.controller.js';

@Module({
  imports: [AuthModule, OrganizationSecurityModule],
  controllers: [SellerInventoryController],
  providers: [
    ReserveStockService,
    ReleaseStockService,
    ConfirmStockReservationService,
    ExpireStockReservationService,
    WriteOffExpiredInventoryLotService,
    SellerInventoryService,
  ],
  exports: [
    ReserveStockService,
    ReleaseStockService,
    ConfirmStockReservationService,
    ExpireStockReservationService,
    WriteOffExpiredInventoryLotService,
  ],
})
export class InventoryModule {}
