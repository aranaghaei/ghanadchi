import { BadRequestException, Controller, Delete, Get, Param, Post, Body, Req, UseGuards } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { SessionAuthGuard, type AuthenticatedRequest } from '../../auth/application/session-auth.guard.js';
import { PublicCatalogService } from '../../catalog/application/public-catalog.service.js';

const MAX_COMPARE = 4;

function normalizeSlugs(input: unknown): string[] {
  if (!Array.isArray(input)) throw new BadRequestException('فهرست کالاها معتبر نیست.');
  return [...new Set(input.filter((s): s is string => typeof s === 'string').map((s) => s.trim()).filter(Boolean))].slice(0, 50);
}

@Controller('buyer')
@UseGuards(SessionAuthGuard)
export class BuyerLibraryController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalog: PublicCatalogService,
  ) {}

  // ---------------------------------------------------------------- Favorites
  @Get('favorites')
  async listFavorites(@Req() req: AuthenticatedRequest) {
    const rows = await this.prisma.favorite.findMany({
      where: { userId: req.auth!.user.id },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true, product: { select: { slug: true } } },
    });
    const slugs = rows.map((r) => r.product.slug);
    const items = await this.catalog.getProductsBySlugs(slugs);
    const existing = new Set(items.map((i) => i.slug));
    return { items, slugs: slugs.filter((s) => existing.has(s)) };
  }

  @Post('favorites')
  async addFavorite(@Req() req: AuthenticatedRequest, @Body() body: { slug?: unknown }) {
    const slug = typeof body?.slug === 'string' ? body.slug.trim() : '';
    if (!slug) throw new BadRequestException('شناسه کالا الزامی است.');
    const product = await this.catalog.getProductBySlug(slug);
    await this.prisma.favorite.upsert({
      where: { userId_productId: { userId: req.auth!.user.id, productId: product.id } },
      create: { userId: req.auth!.user.id, productId: product.id },
      update: {},
    });
    return { slug: product.slug, favorited: true };
  }

  @Delete('favorites/:slug')
  async removeFavorite(@Req() req: AuthenticatedRequest, @Param('slug') slug: string) {
    const product = await this.prisma.product.findUnique({ where: { slug }, select: { id: true } });
    if (product) {
      await this.prisma.favorite.deleteMany({ where: { userId: req.auth!.user.id, productId: product.id } });
    }
    return { slug, favorited: false };
  }

  @Post('favorites/sync')
  async syncFavorites(@Req() req: AuthenticatedRequest, @Body() body: { slugs?: unknown }) {
    const slugs = normalizeSlugs(body?.slugs);
    const products = await this.catalog.getProductsBySlugs(slugs);
    for (const product of products) {
      await this.prisma.favorite.upsert({
        where: { userId_productId: { userId: req.auth!.user.id, productId: product.id } },
        create: { userId: req.auth!.user.id, productId: product.id },
        update: {},
      });
    }
    const rows = await this.prisma.favorite.findMany({
      where: { userId: req.auth!.user.id },
      orderBy: { createdAt: 'desc' },
      select: { product: { select: { slug: true } } },
    });
    return { slugs: rows.map((r) => r.product.slug) };
  }

  // ------------------------------------------------------------------ Compare
  @Get('compare')
  async listCompare(@Req() req: AuthenticatedRequest) {
    const rows = await this.prisma.compareItem.findMany({
      where: { userId: req.auth!.user.id },
      orderBy: { createdAt: 'asc' },
      select: { product: { select: { slug: true } } },
    });
    const slugs = rows.map((r) => r.product.slug);
    const items = await this.catalog.compareProducts(slugs.slice(0, MAX_COMPARE));
    return { items: items.items, slugs: items.items.map((i) => i.slug) };
  }

  @Post('compare')
  async addCompare(@Req() req: AuthenticatedRequest, @Body() body: { slug?: unknown }) {
    const slug = typeof body?.slug === 'string' ? body.slug.trim() : '';
    if (!slug) throw new BadRequestException('شناسه کالا الزامی است.');
    const product = await this.catalog.getProductBySlug(slug);
    const existing = await this.prisma.compareItem.findUnique({
      where: { userId_productId: { userId: req.auth!.user.id, productId: product.id } },
      select: { id: true },
    });
    if (existing) return { slug: product.slug, added: true, alreadyExists: true };
    const count = await this.prisma.compareItem.count({ where: { userId: req.auth!.user.id } });
    if (count >= MAX_COMPARE) throw new BadRequestException('حداکثر ۴ کالا را می‌توان هم‌زمان مقایسه کرد.');
    await this.prisma.compareItem.create({ data: { userId: req.auth!.user.id, productId: product.id } });
    return { slug: product.slug, added: true };
  }

  @Delete('compare/:slug')
  async removeCompare(@Req() req: AuthenticatedRequest, @Param('slug') slug: string) {
    const product = await this.prisma.product.findUnique({ where: { slug }, select: { id: true } });
    if (product) {
      await this.prisma.compareItem.deleteMany({ where: { userId: req.auth!.user.id, productId: product.id } });
    }
    return { slug, removed: true };
  }

  @Post('compare/sync')
  async syncCompare(@Req() req: AuthenticatedRequest, @Body() body: { slugs?: unknown }) {
    const slugs = normalizeSlugs(body?.slugs).slice(0, MAX_COMPARE);
    const products = await this.catalog.getProductsBySlugs(slugs);
    const existingCount = await this.prisma.compareItem.count({ where: { userId: req.auth!.user.id } });
    let room = Math.max(0, MAX_COMPARE - existingCount);
    for (const product of products) {
      const found = await this.prisma.compareItem.findUnique({
        where: { userId_productId: { userId: req.auth!.user.id, productId: product.id } },
        select: { id: true },
      });
      if (found) continue;
      if (room <= 0) break;
      await this.prisma.compareItem.create({ data: { userId: req.auth!.user.id, productId: product.id } });
      room -= 1;
    }
    const rows = await this.prisma.compareItem.findMany({
      where: { userId: req.auth!.user.id },
      orderBy: { createdAt: 'asc' },
      select: { product: { select: { slug: true } } },
    });
    return { slugs: rows.map((r) => r.product.slug) };
  }
}
