import {
  Injectable,
  OnModuleDestroy,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';

import {
  DEFAULT_CACHE_CONTROL,
} from './storage.constants.js';

import type {
  UploadObjectInput,
  StoredObjectInfo,
} from './storage.types.js';

@Injectable()
export class StorageService implements OnModuleDestroy {
  private readonly client: S3Client | null;
  private readonly bucket: string | null;

  constructor(configService: ConfigService) {
    const endpoint = configService.get<string>('S3_ENDPOINT');
    const region = configService.get<string>('S3_REGION');
    const bucket = configService.get<string>('S3_BUCKET');
    const accessKeyId = configService.get<string>('S3_ACCESS_KEY_ID');
    const secretAccessKey = configService.get<string>('S3_SECRET_ACCESS_KEY');

    const configured = [
      endpoint,
      region,
      bucket,
      accessKeyId,
      secretAccessKey,
    ].every((value) => typeof value === 'string' && value.trim() !== '');

    if (!configured) {
      this.client = null;
      this.bucket = null;
      return;
    }

    this.bucket = bucket!;

    this.client = new S3Client({
      endpoint,
      region,
      forcePathStyle:
        configService.get<string>('S3_FORCE_PATH_STYLE') !== 'false',
      credentials: {
        accessKeyId: accessKeyId!,
        secretAccessKey: secretAccessKey!,
      },
    });
  }

  get isConfigured(): boolean {
    return this.client !== null && this.bucket !== null;
  }

  private getClient(): S3Client {
    if (!this.client || !this.bucket) {
      throw new ServiceUnavailableException(
        'Object storage is not configured',
      );
    }

    return this.client;
  }

  private getBucket(): string {
    if (!this.bucket) {
      throw new ServiceUnavailableException(
        'Object storage is not configured',
      );
    }

    return this.bucket;
  }

  private validateKey(key: string): void {
    if (
      !key ||
      key.startsWith('/') ||
      key.includes('\\') ||
      key.includes('\0') ||
      key.split('/').some((part) => part === '.' || part === '..')
    ) {
      throw new Error('Invalid storage object key');
    }
  }

  async upload(input: UploadObjectInput): Promise<string> {
    this.validateKey(input.key);

    await this.getClient().send(
      new PutObjectCommand({
        Bucket: this.getBucket(),
        Key: input.key,
        Body: input.body,
        ContentType: input.contentType,
        CacheControl:
          input.cacheControl ?? DEFAULT_CACHE_CONTROL,
        Metadata: input.metadata,
      }),
    );

    return input.key;
  }

  async delete(key: string): Promise<void> {
    this.validateKey(key);

    await this.getClient().send(
      new DeleteObjectCommand({
        Bucket: this.getBucket(),
        Key: key,
      }),
    );
  }

  async exists(key: string): Promise<boolean> {
    this.validateKey(key);

    try {
      await this.getClient().send(
        new HeadObjectCommand({
          Bucket: this.getBucket(),
          Key: key,
        }),
      );

      return true;
    } catch (error) {
      const status = (
        error as { $metadata?: { httpStatusCode?: number } }
      ).$metadata?.httpStatusCode;

      if (status === 404 || (error as { name?: string }).name === 'NotFound') {
        return false;
      }

      throw error;
    }
  }

  async getInfo(key: string): Promise<StoredObjectInfo | null> {
    this.validateKey(key);

    try {
      const result = await this.getClient().send(
        new HeadObjectCommand({
          Bucket: this.getBucket(),
          Key: key,
        }),
      );

      return {
        key,
        contentLength: result.ContentLength,
        contentType: result.ContentType,
        etag: result.ETag,
      };
    } catch (error) {
      const status = (
        error as { $metadata?: { httpStatusCode?: number } }
      ).$metadata?.httpStatusCode;

      if (status === 404 || (error as { name?: string }).name === 'NotFound') {
        return null;
      }

      throw error;
    }
  }

  async download(key: string): Promise<Uint8Array> {
    this.validateKey(key);
    const result = await this.getClient().send(
      new GetObjectCommand({ Bucket: this.getBucket(), Key: key }),
    );
    if (!result.Body) {
      throw new Error('Empty storage object');
    }
    return result.Body.transformToByteArray();
  }

  async onModuleDestroy(): Promise<void> {
    this.client?.destroy();
  }
}