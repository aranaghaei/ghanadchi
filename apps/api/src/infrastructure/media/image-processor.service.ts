import { BadRequestException, Injectable } from '@nestjs/common';
import sharp from 'sharp';

const MAX_INPUT_BYTES = 2 * 1024 * 1024;
const MAX_INPUT_PIXELS = 16_000_000;
const WEBP_QUALITY = 82;

const ALLOWED_FORMATS = ['jpeg', 'png', 'webp'] as const;

export interface ProcessedImageVariant {
  buffer: Buffer;
  width: number;
  height: number;
  contentType: 'image/webp';
}

export interface ProcessedImage {
  thumbnail: ProcessedImageVariant;
  medium: ProcessedImageVariant;
  large: ProcessedImageVariant;
}

@Injectable()
export class ImageProcessorService {
  async process(buffer: Buffer): Promise<ProcessedImage> {
    if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
      throw new BadRequestException('فایل تصویر معتبر نیست.');
    }

    if (buffer.length > MAX_INPUT_BYTES) {
      throw new BadRequestException(
        'حجم تصویر نباید بیشتر از ۲ مگابایت باشد.',
      );
    }

    let metadata: Awaited<ReturnType<ReturnType<typeof sharp>['metadata']>>;

    try {
      metadata = await sharp(buffer, {
        failOn: 'error',
        limitInputPixels: MAX_INPUT_PIXELS,
        animated: false,
      }).metadata();
    } catch {
      throw new BadRequestException('خواندن تصویر امکان‌پذیر نیست.');
    }

    if (
      !metadata.format ||
      !ALLOWED_FORMATS.includes(
        metadata.format as (typeof ALLOWED_FORMATS)[number],
      )
    ) {
      throw new BadRequestException(
        'فرمت تصویر باید JPEG، PNG یا WebP باشد.',
      );
    }

    if (
      !metadata.width ||
      !metadata.height ||
      metadata.width * metadata.height > MAX_INPUT_PIXELS
    ) {
      throw new BadRequestException('ابعاد تصویر معتبر نیست.');
    }

    if (metadata.pages && metadata.pages > 1) {
      throw new BadRequestException(
        'تصاویر متحرک یا چندصفحه‌ای پشتیبانی نمی‌شوند.',
      );
    }

    const createVariant = async (
      width: number,
      height: number,
      fit: 'cover' | 'inside',
    ): Promise<ProcessedImageVariant> => {
      const result = await sharp(buffer, {
        failOn: 'error',
        limitInputPixels: MAX_INPUT_PIXELS,
      })
        .rotate()
        .resize(width, height, {
          fit,
          position: 'centre',
          withoutEnlargement: true,
        })
        .webp({
          quality: WEBP_QUALITY,
          effort: 4,
        })
        .toBuffer({ resolveWithObject: true });

      return {
        buffer: result.data,
        width: result.info.width,
        height: result.info.height,
        contentType: 'image/webp',
      };
    };

    try {
      const [thumbnail, medium, large] = await Promise.all([
        createVariant(150, 150, 'cover'),
        createVariant(600, 600, 'inside'),
        createVariant(1200, 1200, 'inside'),
      ]);

      return { thumbnail, medium, large };
    } catch {
      throw new BadRequestException(
        'پردازش تصویر با خطا مواجه شد.',
      );
    }
  }
}