import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PlatformPermissionsGuard } from '../admin/security/platform-permissions.guard.js';
import { MediaModule } from '../../infrastructure/media/media.module.js';
import { SellerProductMediaService } from './application/seller-product-media.service.js';
import { CategoryService } from './application/category.service.js';
import { PublicCatalogService } from './application/public-catalog.service.js';

import {
  AdminCategoryController,
  PublicCategoryController,
} from './presentation/category.controller.js';

import { SellerProductController } from './presentation/seller-product.controller.js';
import {
  PublicBrandController,
  PublicCatalogController,
  PublicMarketplaceController,
  PublicSupplierController,
} from './presentation/public-catalog.controller.js';

@Module({
  imports: [AuthModule, MediaModule],
  controllers: [
    PublicCategoryController,
    AdminCategoryController,
    SellerProductController,
    PublicCatalogController,
    PublicBrandController,
    PublicSupplierController,
    PublicMarketplaceController,
  ],
  providers: [
    CategoryService,
    PlatformPermissionsGuard,
    SellerProductMediaService,
    PublicCatalogService,
  ],
  exports: [CategoryService, PublicCatalogService],
})
export class CatalogModule {}