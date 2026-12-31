import {
  BadRequestException,
  Controller,
  ForbiddenException,
  Get,
  Post,
  Body,
  Req,
  UseGuards,
  Param,
  UploadedFile,
  UseInterceptors,
  ParseUUIDPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { SellerProductMediaService } from '../application/seller-product-media.service.js';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { SessionAuthGuard, type AuthenticatedRequest } from '../../auth/application/session-auth.guard.js';
import { CreateSellerProductDto } from './seller-product.dto.js';

const SELLER_ROLES = ['OWNER', 'ADMIN', 'SELLER_MANAGER'] as const;

@Controller('seller/products')
@UseGuards(SessionAuthGuard)
export class SellerProductController {
  constructor(
  private readonly prisma: PrismaService,
  private readonly productMediaService: SellerProductMediaService,
) {}

  private async getSellerContext(userId: string) {
    const membership = await this.prisma.organizationMembership.findFirst({
      where: {
        userId,
        status: 'ACTIVE',
        role: { in: [...SELLER_ROLES] },
        organization: {
          status: 'ACTIVE',
          deletedAt: null,
          store: { isNot: null },
        },
      },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
      select: { organizationId: true },
    });
    if (!membership) throw new ForbiddenException('دسترسی فروشندگی برای سازمان فعال شما تأیید نشد.');

    const store = await this.prisma.sellerStore.findUnique({
      where: { organizationId: membership.organizationId },
      select: { id: true, preparationDays: true, status: true },
    });
    if (!store || store.status === 'SUSPENDED' || store.status === 'CLOSED') {
      throw new ForbiddenException('فروشگاه شما در حال حاضر امکان مدیریت کالا ندارد.');
    }
    return { organizationId: membership.organizationId, store };
  }

@Post(':productId/images')
@UseInterceptors(
  FileInterceptor('file', {
    limits: {
      fileSize: 2 * 1024 * 1024,
      files: 1,
    },
  }),
)
async uploadProductImage(
  @Param('productId', new ParseUUIDPipe({ version: '4' }))
  productId: string,
  @UploadedFile()
  file: { buffer: Buffer; size: number } | undefined,
  @Req() req: AuthenticatedRequest,
) {
  if (!file?.buffer || file.size === 0) {
    throw new BadRequestException(
      'لطفاً یک تصویر معتبر انتخاب کنید.',
    );
  }

  const { store } = await this.getSellerContext(
    req.auth!.user.id,
  );

  return this.productMediaService.upload(
    productId,
    store.id,
    file.buffer,
  );
}

  @Get()
  async list(@Req() req: AuthenticatedRequest) {
    const { store } = await this.getSellerContext(req.auth!.user.id);
    const items = await this.prisma.sellerOffer.findMany({
      where: { storeId: store.id, deletedAt: null, product: { deletedAt: null } },
      orderBy: { createdAt: 'desc' },
      include: {
        product: {
          include: {
            categories: { include: { category: { select: { id: true, name: true, slug: true } } } },
            variants: true,
          },
        },
        inventoryLevels: { include: { warehouse: { select: { name: true } } } },
      },
    });
    return { items };
  }

  @Post()
  async create(@Body() body: CreateSellerProductDto, @Req() req: AuthenticatedRequest) {
    const name = Array.from(body.name)
  .filter((character) => {
    const code = character.charCodeAt(0);
    return code > 0x1f && code !== 0x7f;
  })
  .join('')
  .trim();
    const priceToman = BigInt(body.priceToman);
    const minimumQuantity = Number(body.minimumQuantity);
    const stockQuantity = Number(body.stockQuantity);
    if (!Number.isFinite(minimumQuantity) || minimumQuantity <= 0 || minimumQuantity > 999999999.999 ||
        !Number.isFinite(stockQuantity) || stockQuantity < 0 || stockQuantity > 999999999.999 ||
        name.length < 3 || priceToman <= 0n) {
      throw new BadRequestException('نام، قیمت، حداقل سفارش یا موجودی معتبر نیست.');
    }

    const category = await this.prisma.category.findFirst({
      where: { id: body.categoryId, isActive: true },
      select: { id: true },
    });
    if (!category) throw new BadRequestException('دسته‌بندی انتخاب‌شده فعال یا معتبر نیست.');

    const { organizationId, store } = await this.getSellerContext(req.auth!.user.id);
    const slugBase = name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 180) || 'product';
    const slug = `${slugBase}-${randomUUID().slice(0, 8)}`;

    return this.prisma.$transaction(async (tx) => {
      let warehouse = await tx.warehouse.findFirst({
        where: { organizationId, status: 'ACTIVE', deletedAt: null },
        orderBy: { isDefault: 'desc' },
      });
      if (!warehouse) {
        warehouse = await tx.warehouse.create({
          data: { organizationId, name: 'انبار اصلی', code: `MAIN-${randomUUID().slice(0, 8)}`, isDefault: true },
        });
      }

      const product = await tx.product.create({
        data: {
          name,
          slug,
          shortDescription: body.shortDescription?.trim() || null,
          description: body.description?.trim() || null,
          baseUnit: body.unit,
          status: 'DRAFT',
          categories: { create: { categoryId: category.id, isPrimary: true } },
          variants: {
            create: { name: name.slice(0, 200), unit: body.unit, sku: body.sku?.trim() || null, isDefault: true },
          },
        },
        include: {
          variants: true,
          categories: { include: { category: { select: { id: true, name: true, slug: true } } } },
        },
      });
      const offer = await tx.sellerOffer.create({
        data: {
          storeId: store.id,
          productId: product.id,
          variantId: product.variants[0]!.id,
          status: 'DRAFT',
          unitPrice: priceToman * 10n,
          currency: 'IRR',
          minimumQuantity: body.minimumQuantity,
          quantityStep: '1',
          preparationDays: store.preparationDays,
        },
        select: { id: true, status: true, unitPrice: true, currency: true, minimumQuantity: true, createdAt: true },
      });
      const inventory = await tx.inventoryLevel.create({
        data: { warehouseId: warehouse.id, offerId: offer.id, onHandQuantity: body.stockQuantity, reservedQuantity: '0' },
        select: { id: true, onHandQuantity: true, reservedQuantity: true },
      });
      return { product, offer, inventory, message: 'کالا با موفقیت ثبت شد و در وضعیت پیش‌نویس قرار گرفت.' };
    });
  }
}
