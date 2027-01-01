import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { ImageProcessorService } from '../../../infrastructure/media/image-processor.service.js';
import {
  MediaStorageService,
  type StoredImage,
} from '../../../infrastructure/media/media-storage.service.js';

const MAX_PRODUCT_IMAGES = 8;

@Injectable()
export class SellerProductMediaService {
  private readonly logger = new Logger(
    SellerProductMediaService.name,
  );

  constructor(
    private readonly prisma: PrismaService,
    private readonly imageProcessor: ImageProcessorService,
    private readonly mediaStorage: MediaStorageService,
  ) {}

  private async assertProductAccess(
    db: PrismaService | Parameters<
      Parameters<PrismaService['$transaction']>[0]
    >[0],
    productId: string,
    storeId: string,
  ): Promise<void> {
    const product = await db.product.findFirst({
      where: {
        id: productId,
        status: 'DRAFT',
        deletedAt: null,
        offers: {
          some: {
            storeId,
            deletedAt: null,
          },
          none: {
            storeId: { not: storeId },
            deletedAt: null,
            status: {
              notIn: ['ARCHIVED', 'REJECTED'],
            },
          },
        },
      },
      select: { id: true },
    });

    if (!product) {
      throw new ForbiddenException(
        'اجازه مدیریت تصاویر این محصول را ندارید.',
      );
    }
  }

  /** Access check for media management on products that are still editable by this store. */
  private async assertMediaManagementAccess(
    db: PrismaService | Parameters<
      Parameters<PrismaService['$transaction']>[0]
    >[0],
    productId: string,
    storeId: string,
  ): Promise<void> {
    const product = await db.product.findFirst({
      where: {
        id: productId,
        deletedAt: null,
        status: { notIn: ['ARCHIVED'] },
        offers: {
          some: { storeId, deletedAt: null },
          none: {
            storeId: { not: storeId },
            deletedAt: null,
            status: { notIn: ['ARCHIVED', 'REJECTED'] },
          },
        },
      },
      select: { id: true },
    });
    if (!product) {
      throw new ForbiddenException('اجازه مدیریت تصاویر این محصول را ندارید.');
    }
  }

  async setPrimary(
    productId: string,
    storeId: string,
    mediaId: string,
  ) {
    await this.assertMediaManagementAccess(this.prisma, productId, storeId);
    return this.prisma.$transaction(async (tx) => {
      const media = await tx.productMedia.findFirst({
        where: { id: mediaId, productId },
        select: { id: true },
      });
      if (!media) throw new NotFoundException('تصویر پیدا نشد.');
      await tx.productMedia.updateMany({ where: { productId }, data: { isPrimary: false } });
      const updated = await tx.productMedia.update({
        where: { id: media.id },
        data: { isPrimary: true },
        select: { id: true, isPrimary: true },
      });
      return { message: 'تصویر اصلی محصول تغییر کرد.', image: updated };
    });
  }

  async remove(productId: string, storeId: string, mediaId: string) {
    await this.assertMediaManagementAccess(this.prisma, productId, storeId);
    const media = await this.prisma.productMedia.findFirst({
      where: { id: mediaId, productId },
      select: { id: true, isPrimary: true, storageKey: true, thumbnailKey: true, mediumKey: true },
    });
    if (!media) throw new NotFoundException('تصویر پیدا نشد.');

    const variant = (key: string): StoredImage['thumbnail'] => ({
      key,
      width: 0,
      height: 0,
      contentType: 'image/webp',
      size: 0,
    });
    try {
      await this.mediaStorage.deleteImage({
        thumbnail: variant(media.thumbnailKey ?? media.storageKey),
        medium: variant(media.mediumKey ?? media.storageKey),
        large: variant(media.storageKey),
      });
    } catch {
      this.logger.error(`Image storage cleanup failed for product ${productId}`);
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.productMedia.delete({ where: { id: media.id } });
      if (media.isPrimary) {
        const next = await tx.productMedia.findFirst({
          where: { productId },
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
          select: { id: true },
        });
        if (next) await tx.productMedia.update({ where: { id: next.id }, data: { isPrimary: true } });
      }
      return { message: 'تصویر محصول حذف شد.' };
    });
  }

  async upload(
    productId: string,
    storeId: string,
    buffer: Buffer,
  ) {
    // بررسی اولیه دسترسی، پیش از پردازش و آپلود فایل
    await this.assertProductAccess(
      this.prisma,
      productId,
      storeId,
    );

    const processed = await this.imageProcessor.process(buffer);

    const stored: StoredImage =
      await this.mediaStorage.storeProductImage(
        productId,
        processed,
      );

    try {
      return await this.prisma.$transaction(async (tx) => {
        // قفل محصول برای جلوگیری از عبور هم‌زمان از سقف ۸ تصویر
        const locked = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id"
          FROM "products"
          WHERE "id" = ${productId}::uuid
          FOR UPDATE
        `;

        if (locked.length === 0) {
          throw new NotFoundException('محصول پیدا نشد.');
        }

        // بررسی مجدد دسترسی داخل تراکنش
        await this.assertProductAccess(
          tx as unknown as PrismaService,
          productId,
          storeId,
        );

        const currentCount = await tx.productMedia.count({
          where: { productId },
        });

        if (currentCount >= MAX_PRODUCT_IMAGES) {
          throw new ConflictException(
            'هر محصول حداکثر می‌تواند ۸ تصویر داشته باشد.',
          );
        }

        const aggregate = await tx.productMedia.aggregate({
          where: { productId },
          _max: { sortOrder: true },
        });

        const sortOrder =
          (aggregate._max.sortOrder ?? -1) + 1;

        const media = await tx.productMedia.create({
          data: {
            productId,
            type: 'IMAGE',
            storageKey: stored.large.key,
            thumbnailKey: stored.thumbnail.key,
            mediumKey: stored.medium.key,
            sortOrder,
            isPrimary: currentCount === 0,
          },
          select: {
            id: true,
            productId: true,
            type: true,
            altText: true,
            title: true,
            sortOrder: true,
            isPrimary: true,
            createdAt: true,
          },
        });

        return {
          message: 'تصویر محصول با موفقیت بارگذاری شد.',
          image: media,
        };
      });
    } catch (error) {
      // اگر ثبت دیتابیس شکست خورد، سه نسخه S3 را پاک می‌کنیم.
      try {
        await this.mediaStorage.deleteImage(stored);
      } catch {
        this.logger.error(
          `Orphan image cleanup failed for product ${productId}`,
        );
      }

      throw error;
    }
  }
}