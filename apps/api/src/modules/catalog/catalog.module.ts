import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PlatformPermissionsGuard } from '../admin/security/platform-permissions.guard.js';
import { MediaModule } from '../../infrastructure/media/media.module.js';
import { SellerProductMediaService } from './application/seller-product-media.service.js';
import { CategoryService } from './application/category.service.js';

import {
  AdminCategoryController,
  PublicCategoryController,
} from './presentation/category.controller.js';

import { SellerProductController } from './presentation/seller-product.controller.js';

@Module({
  imports: [AuthModule, MediaModule],
  controllers: [
    PublicCategoryController,
    AdminCategoryController,
    SellerProductController,
  ],
  providers: [
    CategoryService,
    PlatformPermissionsGuard,
    SellerProductMediaService,
  ],
  exports: [CategoryService],
})
export class CatalogModule {}