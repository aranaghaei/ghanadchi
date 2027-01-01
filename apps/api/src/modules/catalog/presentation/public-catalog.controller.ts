import { Controller, Get, Param, Query } from '@nestjs/common';
import { Public } from '../../auth/application/public.decorator.js';
import { PublicCatalogService, type ProductQuery } from '../application/public-catalog.service.js';

function toQuery(raw: Record<string, string | undefined>): ProductQuery {
  return {
    q: raw['q'],
    categorySlug: raw['categorySlug'],
    brandSlug: raw['brandSlug'],
    storeSlug: raw['storeSlug'],
    minPrice: raw['minPrice'],
    maxPrice: raw['maxPrice'],
    attributeName: raw['attributeName'],
    attributeValue: raw['attributeValue'],
    sort: raw['sort'],
    page: raw['page'] ? Number(raw['page']) : undefined,
    pageSize: raw['pageSize'] ? Number(raw['pageSize']) : undefined,
  };
}

@Controller('catalog/products')
export class PublicCatalogController {
  constructor(private readonly catalog: PublicCatalogService) {}

  @Public()
  @Get()
  list(
    @Query('q') q?: string,
    @Query('categorySlug') categorySlug?: string,
    @Query('brandSlug') brandSlug?: string,
    @Query('storeSlug') storeSlug?: string,
    @Query('minPrice') minPrice?: string,
    @Query('maxPrice') maxPrice?: string,
    @Query('attributeName') attributeName?: string,
    @Query('attributeValue') attributeValue?: string,
    @Query('sort') sort?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    return this.catalog.listProducts(toQuery({ q, categorySlug, brandSlug, storeSlug, minPrice, maxPrice, attributeName, attributeValue, sort, page, pageSize }));
  }

  @Public()
  @Get(':slug')
  get(@Param('slug') slug: string) {
    return this.catalog.getProductBySlug(slug);
  }
}

@Controller('catalog/brands')
export class PublicBrandController {
  constructor(private readonly catalog: PublicCatalogService) {}

  @Public()
  @Get()
  list() {
    return this.catalog.listBrands();
  }

  @Public()
  @Get(':slug')
  get(@Param('slug') slug: string, @Query('page') page?: string, @Query('pageSize') pageSize?: string) {
    return this.catalog.getBrandBySlug(slug, page ? Number(page) : 1, pageSize ? Number(pageSize) : 12);
  }
}

@Controller('catalog/suppliers')
export class PublicSupplierController {
  constructor(private readonly catalog: PublicCatalogService) {}

  @Public()
  @Get()
  list() {
    return this.catalog.listSuppliers();
  }

  @Public()
  @Get(':slug')
  get(@Param('slug') slug: string, @Query('page') page?: string, @Query('pageSize') pageSize?: string) {
    return this.catalog.getSupplierBySlug(slug, page ? Number(page) : 1, pageSize ? Number(pageSize) : 12);
  }
}

@Controller('catalog')
export class PublicMarketplaceController {
  constructor(private readonly catalog: PublicCatalogService) {}

  @Public()
  @Get('search')
  search(@Query() query: Record<string, string | undefined>) {
    return this.catalog.search(toQuery(query));
  }

  @Public()
  @Get('compare')
  compare(@Query('slugs') slugs?: string) {
    const list = (slugs ?? '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 4);
    return this.catalog.compareProducts(list);
  }

  @Public()
  @Get('marketplace/stats')
  stats() {
    return this.catalog.marketplaceStats();
  }
}
