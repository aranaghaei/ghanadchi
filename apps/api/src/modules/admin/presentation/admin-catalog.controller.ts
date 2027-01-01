import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { Prisma } from '../../../infrastructure/database/generated/client.js';
import { SessionAuthGuard, type AuthenticatedRequest } from '../../auth/application/session-auth.guard.js';
import { SecurityAuditService } from '../../auth/application/security-audit.service.js';
import { NotificationsService } from '../../notifications/application/notifications.service.js';
import { PlatformPermissionsGuard } from '../security/platform-permissions.guard.js';
import { RequirePlatformPermissions } from '../security/platform-permissions.decorator.js';

const PRODUCT_STATUSES = ['DRAFT', 'PENDING_REVIEW', 'ACTIVE', 'REJECTED', 'ARCHIVED'] as const;

class ListProductsQueryDto {
  @IsOptional()
  @IsString()
  @Length(1, 100)
  search?: string;

  @IsOptional()
  @IsIn(PRODUCT_STATUSES)
  status?: (typeof PRODUCT_STATUSES)[number];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

class ReviewProductDto {
  @IsIn(['APPROVE', 'REJECT'])
  decision!: 'APPROVE' | 'REJECT';

  @IsOptional()
  @IsString()
  @Length(3, 500)
  reason?: string;
}

@Controller('admin/products')
@UseGuards(SessionAuthGuard, PlatformPermissionsGuard)
export class AdminCatalogController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly audit: SecurityAuditService,
  ) {}

  @Get()
  @RequirePlatformPermissions('content:manage')
  async list(@Query() query: ListProductsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where: Prisma.ProductWhereInput = {
      deletedAt: null,
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { slug: { contains: query.search, mode: 'insensitive' } },
              { barcode: { contains: query.search } },
            ],
          }
        : {}),
    };
    const [rows, total, counts] = await Promise.all([
      this.prisma.product.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          name: true,
          slug: true,
          status: true,
          baseUnit: true,
          shortDescription: true,
          publishedAt: true,
          createdAt: true,
          updatedAt: true,
          categories: { select: { category: { select: { id: true, name: true, slug: true } }, isPrimary: true } },
          media: {
            orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
            take: 1,
            select: { id: true, storageKey: true, thumbnailKey: true, mediumKey: true, altText: true },
          },
          offers: {
            where: { deletedAt: null },
            select: {
              id: true,
              status: true,
              unitPrice: true,
              currency: true,
              minimumQuantity: true,
              createdAt: true,
              store: { select: { id: true, name: true, organizationId: true } },
            },
          },
        },
      }),
      this.prisma.product.count({ where }),
      this.prisma.product.groupBy({ by: ['status'], where: { deletedAt: null }, _count: { _all: true } }),
    ]);
    return {
      items: rows.map((row) => ({
        ...row,
        categories: row.categories.map((category) => category.category),
        offers: row.offers.map((offer) => ({
          ...offer,
          unitPrice: offer.unitPrice?.toString() ?? null,
          minimumQuantity: offer.minimumQuantity.toString(),
        })),
      })),
      total,
      page,
      limit,
      counts: counts.map((row) => ({ status: row.status, count: row._count._all })),
    };
  }

  @Get(':id')
  @RequirePlatformPermissions('content:manage')
  async detail(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    const product = await this.prisma.product.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true,
        name: true,
        slug: true,
        shortDescription: true,
        description: true,
        baseUnit: true,
        status: true,
        manufacturer: true,
        originCountry: true,
        barcode: true,
        publishedAt: true,
        createdAt: true,
        updatedAt: true,
        categories: { select: { category: { select: { id: true, name: true, slug: true } }, isPrimary: true } },
        media: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }], select: { id: true, storageKey: true, thumbnailKey: true, mediumKey: true, altText: true, isPrimary: true, sortOrder: true } },
        attributes: { orderBy: { sortOrder: 'asc' }, select: { id: true, name: true, value: true, unit: true } },
        variants: { select: { id: true, name: true, sku: true, unit: true, isActive: true, isDefault: true } },
        offers: {
          where: { deletedAt: null },
          select: {
            id: true,
            status: true,
            unitPrice: true,
            currency: true,
            minimumQuantity: true,
            maximumQuantity: true,
            quantityStep: true,
            preparationDays: true,
            sellerSku: true,
            createdAt: true,
            store: { select: { id: true, name: true, organizationId: true, status: true, organization: { select: { id: true, name: true, status: true } } } },
          },
        },
      },
    });
    if (!product) throw new NotFoundException('محصول مورد نظر یافت نشد.');
    return {
      ...product,
      media: product.media.map((media) => ({
        ...media,
        url: `/media/${encodeURIComponent(media.mediumKey ?? media.storageKey)}`,
      })),
      categories: product.categories.map((category) => category.category),
      offers: product.offers.map((offer) => ({
        ...offer,
        unitPrice: offer.unitPrice?.toString() ?? null,
        minimumQuantity: offer.minimumQuantity.toString(),
        maximumQuantity: offer.maximumQuantity?.toString() ?? null,
        quantityStep: offer.quantityStep.toString(),
      })),
    };
  }

  @Post(':id/review')
  @RequirePlatformPermissions('content:manage')
  async review(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() body: ReviewProductDto,
    @Req() request: AuthenticatedRequest,
  ) {
    if (body.decision === 'REJECT' && !body.reason?.trim()) {
      throw new BadRequestException('دلیل رد محصول را وارد کنید.');
    }
    const actorId = request.auth!.user.id;

    const result = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "products" WHERE "id" = ${id}::uuid FOR UPDATE`;
      if (!locked.length) throw new NotFoundException('محصول مورد نظر یافت نشد.');
      const product = await tx.product.findUnique({
        where: { id },
        select: {
          id: true,
          name: true,
          status: true,
          deletedAt: true,
          offers: { where: { deletedAt: null }, select: { id: true, status: true, store: { select: { organizationId: true } } } },
        },
      });
      if (!product || product.deletedAt) throw new NotFoundException('محصول مورد نظر یافت نشد.');
      if (product.status !== 'PENDING_REVIEW') throw new ConflictException('این محصول در وضعیت بررسی نیست.');
      const approve = body.decision === 'APPROVE';
      const now = new Date();
      const updated = await tx.product.update({
        where: { id },
        data: {
          status: approve ? 'ACTIVE' : 'REJECTED',
          ...(approve ? { publishedAt: now } : {}),
        },
        select: { id: true, name: true, status: true, publishedAt: true, updatedAt: true },
      });
      if (approve) {
        await tx.sellerOffer.updateMany({
          where: { productId: id, deletedAt: null, status: 'DRAFT' },
          data: { status: 'ACTIVE', publishedAt: now },
        });
      }
      await this.audit.record({
        eventType: approve ? 'ADMIN_PRODUCT_APPROVED' : 'ADMIN_PRODUCT_REJECTED',
        outcome: 'SUCCESS',
        actorUserId: actorId,
        sessionId: request.auth!.sessionId,
        ipAddress: request.ip ?? request.socket?.remoteAddress ?? null,
        metadata: { productId: id, reason: body.reason?.trim() ?? null },
      }, tx);
      return {
        ...updated,
        organizationIds: [...new Set(product.offers.map((offer) => offer.store.organizationId))],
      };
    });

    for (const organizationId of result.organizationIds) {
      await this.notifications.notifyOrganization(organizationId, {
        type: body.decision === 'APPROVE' ? 'PRODUCT_APPROVED' : 'PRODUCT_REJECTED',
        title: body.decision === 'APPROVE' ? `محصول «${result.name}» تأیید شد` : `محصول «${result.name}» رد شد`,
        body: body.decision === 'APPROVE' ? 'محصول شما اکنون در فروشگاه نمایش داده می‌شود.' : body.reason?.trim() ?? 'محصول شما نیاز به اصلاح دارد.',
        link: '/seller/products',
        data: { productId: result.id, decision: body.decision },
      });
    }

    return { id: result.id, name: result.name, status: result.status, publishedAt: result.publishedAt, updatedAt: result.updatedAt };
  }
}
