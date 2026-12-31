import { Controller, Get, Param, Query } from '@nestjs/common';
import { Public } from '../../auth/application/public.decorator.js';
import { PublicCatalogService } from '../application/public-catalog.service.js';

@Controller('catalog/products')
export class PublicCatalogController {
  constructor(private readonly catalog: PublicCatalogService) {}

  @Public()
  @Get()
  list(
    @Query('q') q?: string,
    @Query('categorySlug') categorySlug?: string,
    @Query('storeSlug') storeSlug?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    return this.catalog.listProducts({
      q,
      categorySlug,
      storeSlug,
      page: page ? Number(page) : undefined,
      pageSize: pageSize ? Number(pageSize) : undefined,
    });
  }

  @Public()
  @Get(':slug')
  get(@Param('slug') slug: string) {
    return this.catalog.getProductBySlug(slug);
  }
}
