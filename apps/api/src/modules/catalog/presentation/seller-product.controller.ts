import {
  BadRequestException,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  Post,
  Patch,
  Put,
  Delete,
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
import { CreateSellerProductDto, SELLER_PRODUCT_UNITS } from './seller-product.dto.js';
import { validateTierLadder } from '../application/tier-pricing.js';

const SELLER_ROLES = ['OWNER', 'ADMIN', 'SELLER_MANAGER'] as const;
const PRODUCT_UNITS = new Set<string>(SELLER_PRODUCT_UNITS);
const EDITABLE_PRODUCT_STATUSES = new Set(['DRAFT', 'PENDING_REVIEW', 'REJECTED', 'ACTIVE']);
const MAX_ATTRIBUTES = 30;

function cleanText(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return Array.from(value)
    .filter((character) => {
      const code = character.charCodeAt(0);
      return code > 0x1f && code !== 0x7f;
    })
    .join('')
    .trim()
    .slice(0, max);
}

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

  /** Finds an offer owned by this store with its product. All mutations go through this check. */
  private async ownedOffer(offerId: string, storeId: string) {
    const offer = await this.prisma.sellerOffer.findFirst({
      where: { id: offerId, storeId, deletedAt: null, product: { deletedAt: null } },
      select: {
        id: true,
        productId: true,
        variantId: true,
        status: true,
        product: { select: { id: true, status: true, publishedAt: true } },
      },
    });
    if (!offer) throw new ForbiddenException('این کالا متعلق به فروشگاه شما نیست.');
    return offer;
  }

  private async ownedProduct(productId: string, storeId: string) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, deletedAt: null, offers: { some: { storeId, deletedAt: null } } },
      select: { id: true, status: true },
    });
    if (!product) throw new ForbiddenException('این کالا متعلق به فروشگاه شما نیست.');
    return product;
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
      throw new BadRequestException('لطفاً یک تصویر معتبر انتخاب کنید.');
    }

    const { store } = await this.getSellerContext(req.auth!.user.id);

    return this.productMediaService.upload(productId, store.id, file.buffer);
  }

  @Patch(':productId/media/:mediaId/primary')
  async setPrimaryImage(
    @Param('productId', new ParseUUIDPipe({ version: '4' })) productId: string,
    @Param('mediaId', new ParseUUIDPipe({ version: '4' })) mediaId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const { store } = await this.getSellerContext(req.auth!.user.id);
    return this.productMediaService.setPrimary(productId, store.id, mediaId);
  }

  @Delete(':productId/media/:mediaId')
  async deleteImage(
    @Param('productId', new ParseUUIDPipe({ version: '4' })) productId: string,
    @Param('mediaId', new ParseUUIDPipe({ version: '4' })) mediaId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const { store } = await this.getSellerContext(req.auth!.user.id);
    return this.productMediaService.remove(productId, store.id, mediaId);
  }

  @Put(':productId/attributes')
  async replaceAttributes(
    @Param('productId', new ParseUUIDPipe({ version: '4' })) productId: string,
    @Body() body: { attributes?: unknown },
    @Req() req: AuthenticatedRequest,
  ) {
    const { store } = await this.getSellerContext(req.auth!.user.id);
    const product = await this.ownedProduct(productId, store.id);
    if (product.status === 'ARCHIVED') throw new ConflictException('امکان ویرایش ویژگی‌های کالای غیرفعال وجود ندارد.');
    if (!Array.isArray(body?.attributes) || body.attributes.length > MAX_ATTRIBUTES) {
      throw new BadRequestException(`فهرست ویژگی‌ها باید آرایه‌ای با حداکثر ${MAX_ATTRIBUTES} مورد باشد.`);
    }
    const rows = body.attributes.map((raw, index) => {
      const item = (raw ?? {}) as Record<string, unknown>;
      const name = cleanText(item.name, 120);
      const value = cleanText(item.value, 500);
      const unit = cleanText(item.unit, 50);
      if (!name || !value) throw new BadRequestException(`ویژگی ردیف ${index + 1} باید نام و مقدار داشته باشد.`);
      return { productId, name, value, unit: unit || null, sortOrder: index };
    });

    return this.prisma.$transaction(async (tx) => {
      await tx.productAttribute.deleteMany({ where: { productId } });
      if (rows.length > 0) await tx.productAttribute.createMany({ data: rows });
      const attributes = await tx.productAttribute.findMany({
        where: { productId },
        orderBy: { sortOrder: 'asc' },
        select: { id: true, name: true, value: true, unit: true, sortOrder: true },
      });
      return { message: 'ویژگی‌های کالا ذخیره شد.', attributes };
    });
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
            media: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }] },
            attributes: { orderBy: { sortOrder: 'asc' } },
          },
        },
        inventoryLevels: { include: { warehouse: { select: { id: true, name: true } } } },
        priceTiers: { orderBy: { minimumQuantity: 'asc' } },
      },
    });
    return {
      items: items.map((item) => ({
        ...item,
        unitPrice: item.unitPrice?.toString() ?? null,
        minimumQuantity: item.minimumQuantity.toString(),
        maximumQuantity: item.maximumQuantity?.toString() ?? null,
        quantityStep: item.quantityStep.toString(),
        priceTiers: item.priceTiers.map((tier) => ({
          id: tier.id,
          minimumQuantity: tier.minimumQuantity.toString(),
          maximumQuantity: tier.maximumQuantity?.toString() ?? null,
          unitPrice: tier.unitPrice.toString(),
        })),
        inventoryLevels: item.inventoryLevels.map((level) => ({
          ...level,
          onHandQuantity: level.onHandQuantity.toString(),
          reservedQuantity: level.reservedQuantity.toString(),
        })),
      })),
    };
  }

  @Post()
  async create(@Body() body: CreateSellerProductDto, @Req() req: AuthenticatedRequest) {
    const name = cleanText(body.name, 255);
    const priceToman = BigInt(body.priceToman);
    const minimumQuantity = Number(body.minimumQuantity);
    const stockQuantity = Number(body.stockQuantity);
    if (
      !Number.isFinite(minimumQuantity) || minimumQuantity <= 0 || minimumQuantity > 999999999.999 ||
      !Number.isFinite(stockQuantity) || stockQuantity < 0 || stockQuantity > 999999999.999 ||
      name.length < 3 || priceToman <= 0n
    ) {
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
          shortDescription: cleanText(body.shortDescription, 500) || null,
          description: cleanText(body.description, 10000) || null,
          baseUnit: body.unit,
          status: 'DRAFT',
          categories: { create: { categoryId: category.id, isPrimary: true } },
          variants: {
            create: { name: name.slice(0, 200), unit: body.unit, sku: cleanText(body.sku, 100) || null, isDefault: true },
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

  /** Edits product data, category, price, MOQ and preparation days for a seller offer. */
  @Patch(':offerId')
  async update(
    @Param('offerId', new ParseUUIDPipe({ version: '4' })) offerId: string,
    @Body() body: Record<string, unknown>,
    @Req() req: AuthenticatedRequest,
  ) {
    const { store } = await this.getSellerContext(req.auth!.user.id);
    const offer = await this.ownedOffer(offerId, store.id);
    if (!EDITABLE_PRODUCT_STATUSES.has(offer.product.status) || offer.status === 'ARCHIVED') {
      throw new ConflictException('این کالا در وضعیت فعلی قابل ویرایش نیست.');
    }

    const productData: Record<string, unknown> = {};
    const variantData: Record<string, unknown> = {};
    const offerData: Record<string, unknown> = {};

    if (body.name !== undefined) {
      const name = cleanText(body.name, 255);
      if (name.length < 3) throw new BadRequestException('نام کالا باید حداقل ۳ نویسه باشد.');
      productData.name = name;
      variantData.name = name.slice(0, 200);
    }
    if (body.shortDescription !== undefined) productData.shortDescription = cleanText(body.shortDescription, 500) || null;
    if (body.description !== undefined) productData.description = cleanText(body.description, 10000) || null;
    if (body.unit !== undefined) {
      if (typeof body.unit !== 'string' || !PRODUCT_UNITS.has(body.unit)) throw new BadRequestException('واحد اندازه‌گیری معتبر نیست.');
      productData.baseUnit = body.unit;
      variantData.unit = body.unit;
    }
    if (body.sku !== undefined) variantData.sku = cleanText(body.sku, 100) || null;

    if (body.priceToman !== undefined) {
      const raw = String(body.priceToman).trim();
      if (!/^\d{1,15}$/.test(raw) || BigInt(raw) <= 0n) throw new BadRequestException('قیمت باید عددی صحیح و بزرگ‌تر از صفر به تومان باشد.');
      offerData.unitPrice = BigInt(raw) * 10n;
    }
    if (body.minimumQuantity !== undefined) {
      const raw = String(body.minimumQuantity).trim();
      if (!/^\d{1,9}(\.\d{1,3})?$/.test(raw) || Number(raw) <= 0) throw new BadRequestException('حداقل سفارش معتبر نیست.');
      offerData.minimumQuantity = raw;
    }
    if (body.preparationDays !== undefined) {
      const days = Number(body.preparationDays);
      if (!Number.isInteger(days) || days < 1 || days > 30) throw new BadRequestException('مدت آماده‌سازی باید عددی صحیح بین ۱ تا ۳۰ روز باشد.');
      offerData.preparationDays = days;
    }

    let categoryId: string | null = null;
    if (body.categoryId !== undefined) {
      if (typeof body.categoryId !== 'string' || !/^[0-9a-f-]{36}$/i.test(body.categoryId)) throw new BadRequestException('شناسه دسته‌بندی معتبر نیست.');
      const category = await this.prisma.category.findFirst({ where: { id: body.categoryId, isActive: true }, select: { id: true } });
      if (!category) throw new BadRequestException('دسته‌بندی انتخاب‌شده فعال یا معتبر نیست.');
      categoryId = category.id;
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        if (categoryId) {
          await tx.productCategory.deleteMany({ where: { productId: offer.productId, isPrimary: true } });
          await tx.productCategory.upsert({
            where: { productId_categoryId: { productId: offer.productId, categoryId } },
            create: { productId: offer.productId, categoryId, isPrimary: true },
            update: { isPrimary: true },
          });
        }
        if (Object.keys(productData).length > 0) {
          await tx.product.update({ where: { id: offer.productId }, data: productData as never });
        }
        if (offer.variantId && Object.keys(variantData).length > 0) {
          await tx.productVariant.update({ where: { id: offer.variantId }, data: variantData as never });
        }
        if (Object.keys(offerData).length > 0) {
          await tx.sellerOffer.update({ where: { id: offer.id }, data: offerData as never });
        }
        const updated = await tx.sellerOffer.findUniqueOrThrow({
          where: { id: offer.id },
          select: { id: true, status: true, unitPrice: true, minimumQuantity: true, preparationDays: true, updatedAt: true, product: { select: { id: true, name: true, status: true, baseUnit: true } } },
        });
        return {
          message: 'اطلاعات کالا به‌روزرسانی شد.',
          offer: { ...updated, unitPrice: updated.unitPrice?.toString() ?? null, minimumQuantity: updated.minimumQuantity.toString() },
        };
      });
    } catch (error) {
      if (typeof error === 'object' && error !== null && 'code' in error && (error as { code?: string }).code === 'P2002') {
        throw new ConflictException('این کد کالا (SKU) قبلاً ثبت شده است.');
      }
      throw error;
    }
  }

  /** Replaces the complete wholesale price ladder for a seller offer. */
  @Put(':offerId/price-tiers')
  async replacePriceTiers(
    @Param('offerId', new ParseUUIDPipe({ version: '4' })) offerId: string,
    @Body() body: { tiers?: unknown },
    @Req() req: AuthenticatedRequest,
  ) {
    const { store } = await this.getSellerContext(req.auth!.user.id);
    const offer = await this.ownedOffer(offerId, store.id);
    if (offer.status === 'ARCHIVED' || offer.product.status === 'ARCHIVED') {
      throw new ConflictException('امکان تغییر پله‌های قیمت کالای غیرفعال وجود ندارد.');
    }
    if (!Array.isArray(body?.tiers)) throw new BadRequestException('فهرست پله‌های قیمت الزامی است.');
    let rows: Array<{ minimumQuantity: string; maximumQuantity: string | null; unitPrice: bigint }>;
    try {
      rows = validateTierLadder(body.tiers as never);
    } catch (error) {
      throw new BadRequestException(error instanceof Error ? error.message : 'پله‌های قیمت معتبر نیستند.');
    }
    const saved = await this.prisma.$transaction(async (tx) => {
      await tx.offerPriceTier.deleteMany({ where: { offerId: offer.id } });
      if (rows.length > 0) {
        await tx.offerPriceTier.createMany({
          data: rows.map((row) => ({
            offerId: offer.id,
            minimumQuantity: row.minimumQuantity,
            maximumQuantity: row.maximumQuantity,
            unitPrice: row.unitPrice,
          })),
        });
      }
      return tx.offerPriceTier.findMany({ where: { offerId: offer.id }, orderBy: { minimumQuantity: 'asc' } });
    });
    return {
      message: rows.length > 0 ? 'پله‌های قیمت عمده ذخیره شد.' : 'پله‌های قیمت عمده حذف شد؛ قیمت پایه اعمال می‌شود.',
      tiers: saved.map((tier) => ({
        id: tier.id,
        minimumQuantity: tier.minimumQuantity.toString(),
        maximumQuantity: tier.maximumQuantity?.toString() ?? null,
        unitPrice: tier.unitPrice.toString(),
      })),
    };
  }

  /** Submits a draft product for admin review. */
  @Post(':offerId/submit')
  async submitForReview(
    @Param('offerId', new ParseUUIDPipe({ version: '4' })) offerId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const { store } = await this.getSellerContext(req.auth!.user.id);
    const offer = await this.ownedOffer(offerId, store.id);
    if (!['DRAFT', 'REJECTED'].includes(offer.product.status) || !['DRAFT', 'REJECTED'].includes(offer.status)) {
      throw new ConflictException('فقط کالای پیش‌نویس یا ردشده قابل ارسال برای تأیید است.');
    }
    const mediaCount = await this.prisma.productMedia.count({ where: { productId: offer.productId } });
    if (mediaCount === 0) throw new BadRequestException('پیش از ارسال برای تأیید، حداقل یک تصویر برای کالا بارگذاری کنید.');
    const [product] = await this.prisma.$transaction([
      this.prisma.product.update({ where: { id: offer.productId }, data: { status: 'PENDING_REVIEW' }, select: { id: true, status: true } }),
    ]);
    return { message: 'کالا برای بررسی و تأیید به مدیریت ارسال شد.', product };
  }

  /** Withdraws a pending product back to draft. */
  @Post(':offerId/withdraw')
  async withdrawFromReview(
    @Param('offerId', new ParseUUIDPipe({ version: '4' })) offerId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const { store } = await this.getSellerContext(req.auth!.user.id);
    const offer = await this.ownedOffer(offerId, store.id);
    if (offer.product.status !== 'PENDING_REVIEW') throw new ConflictException('این کالا در وضعیت بررسی نیست.');
    const product = await this.prisma.product.update({ where: { id: offer.productId }, data: { status: 'DRAFT' }, select: { id: true, status: true } });
    return { message: 'کالا به وضعیت پیش‌نویس بازگردانده شد.', product };
  }

  /** Deactivates the seller offer so it is no longer for sale. */
  @Post(':offerId/deactivate')
  async deactivate(
    @Param('offerId', new ParseUUIDPipe({ version: '4' })) offerId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const { store } = await this.getSellerContext(req.auth!.user.id);
    const offer = await this.ownedOffer(offerId, store.id);
    if (offer.status === 'ARCHIVED' && offer.product.status === 'ARCHIVED') {
      throw new ConflictException('این کالا پیش‌تر غیرفعال شده است.');
    }
    return this.prisma.$transaction(async (tx) => {
      await tx.sellerOffer.update({ where: { id: offer.id }, data: { status: 'ARCHIVED' } });
      const otherActive = await tx.sellerOffer.count({
        where: { productId: offer.productId, id: { not: offer.id }, deletedAt: null, status: { notIn: ['ARCHIVED', 'REJECTED'] } },
      });
      let productStatus = offer.product.status;
      if (otherActive === 0) {
        const product = await tx.product.update({ where: { id: offer.productId }, data: { status: 'ARCHIVED' }, select: { status: true } });
        productStatus = product.status;
      }
      return { message: 'کالا غیرفعال شد و از فروش خارج گردید.', productStatus };
    });
  }
}
