import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { StorageModule } from '../../infrastructure/storage/storage.module.js';
import { SellerContextService } from './application/seller-context.service.js';
import { SellerProfileController } from './presentation/seller-profile.controller.js';
import { SellerCustomersController } from './presentation/seller-customers.controller.js';
import { SellerReportsController } from './presentation/seller-reports.controller.js';
import { SellerBulkController } from './presentation/seller-bulk.controller.js';

@Module({
  imports: [AuthModule, StorageModule],
  controllers: [SellerProfileController, SellerCustomersController, SellerReportsController, SellerBulkController],
  providers: [SellerContextService],
})
export class SellerModule {}
