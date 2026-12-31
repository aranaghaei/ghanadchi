import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

import { StorageService } from '../storage/storage.service.js';
import type {
  ProcessedImage,
  ProcessedImageVariant,
} from './image-processor.service.js';

export interface StoredImageVariant {
  key: string;
  width: number;
  height: number;
  contentType: 'image/webp';
  size: number;
}

export interface StoredImage {
  thumbnail: StoredImageVariant;
  medium: StoredImageVariant;
  large: StoredImageVariant;
}

@Injectable()
export class MediaStorageService {
  private readonly logger = new Logger(MediaStorageService.name);

  constructor(private readonly storage: StorageService) {}

  async storeProductImage(
    productId: string,
    image: ProcessedImage,
  ): Promise<StoredImage> {
    const safeProductId = productId;

    if (
      !safeProductId ||
      !/^[0-9a-f-]{36}$/i.test(safeProductId)
    ) {
      throw new Error('Invalid product ID');
    }

    const imageId = randomUUID();

    const variants: Array<{
      name: keyof ProcessedImage;
      image: ProcessedImageVariant;
    }> = [
      { name: 'thumbnail', image: image.thumbnail },
      { name: 'medium', image: image.medium },
      { name: 'large', image: image.large },
    ];

    const uploadedKeys: string[] = [];

    const stored: Partial<StoredImage> = {};

    try {
      for (const variant of variants) {
        const key =
          `products/${safeProductId}/${imageId}/${variant.name}.webp`;

        await this.storage.upload({
          key,
          body: variant.image.buffer,
          contentType: 'image/webp',
          cacheControl: 'private, max-age=31536000, immutable',
        });

        uploadedKeys.push(key);

        stored[variant.name] = {
          key,
          width: variant.image.width,
          height: variant.image.height,
          contentType: 'image/webp',
          size: variant.image.buffer.length,
        };
      }

      return stored as StoredImage;
    } catch (error) {
      await Promise.allSettled(
        uploadedKeys.map((key) => this.storage.delete(key)),
      );

      this.logger.error(
        `Image upload failed for product ${safeProductId}`,
      );

      throw error;
    }
  }

  async deleteImage(image: StoredImage): Promise<void> {
    const keys = [
      image.thumbnail.key,
      image.medium.key,
      image.large.key,
    ];

    const results = await Promise.allSettled(
      keys.map((key) => this.storage.delete(key)),
    );

    const failures = results.filter(
      (result) => result.status === 'rejected',
    );

    if (failures.length > 0) {
      this.logger.error(
        `Failed to delete ${failures.length} image variant(s)`,
      );

      throw new Error('Failed to delete all image variants');
    }
  }
}