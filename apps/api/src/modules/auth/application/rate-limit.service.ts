import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

export interface RateLimitBucketResult {
  bucketKey: string;
  attempts: number;
}

@Injectable()
export class RateLimitService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Atomically increments fixed-window buckets in PostgreSQL and returns counts.
   * Never stores raw identifiers or IPs — keys are SHA-256 digests of scope:value.
   */
  async consume(
    scope: string,
    values: Array<string | null | undefined>,
    windowMs: number,
  ): Promise<RateLimitBucketResult[]> {
    const normalized = [...new Set(values.map((value) => value ?? 'unknown'))];
    const keys = normalized.map((value) =>
      createHash('sha256').update(`${scope}:${value}`).digest('hex'),
    );
    const rows = await this.prisma.$queryRawUnsafe<Array<{ bucketKey: string; attempts: number }>>(
      `INSERT INTO "auth_login_attempts" ("bucketKey", "windowStartedAt", "attempts", "updatedAt")
       SELECT input.bucket_key, CURRENT_TIMESTAMP, 1, CURRENT_TIMESTAMP
       FROM unnest($1::text[]) AS input(bucket_key)
       ON CONFLICT ("bucketKey") DO UPDATE SET
         "attempts" = CASE WHEN "auth_login_attempts"."windowStartedAt" <= CURRENT_TIMESTAMP - ($2 * INTERVAL '1 millisecond')
           THEN 1 ELSE "auth_login_attempts"."attempts" + 1 END,
         "windowStartedAt" = CASE WHEN "auth_login_attempts"."windowStartedAt" <= CURRENT_TIMESTAMP - ($2 * INTERVAL '1 millisecond')
           THEN CURRENT_TIMESTAMP ELSE "auth_login_attempts"."windowStartedAt" END,
         "updatedAt" = CURRENT_TIMESTAMP
       RETURNING "bucketKey", "attempts"`,
      keys,
      windowMs,
    );
    return keys.map((bucketKey) => ({
      bucketKey,
      attempts: rows.find((row) => row.bucketKey === bucketKey)?.attempts ?? 0,
    }));
  }

  async assertWithinLimits(
    scope: string,
    entries: Array<{ value: string | null | undefined; limit: number }>,
    windowMs: number,
    message = 'تعداد درخواست‌ها بیش از حد مجاز است. کمی بعد تلاش کنید.',
  ): Promise<void> {
    const results = await this.consume(scope, entries.map((entry) => entry.value), windowMs);
    const exceeded = entries.some((entry, index) => (results[index]?.attempts ?? 0) > entry.limit);
    if (exceeded) {
      throw new HttpException(message, HttpStatus.TOO_MANY_REQUESTS);
    }
  }

  async reset(scope: string, values: Array<string | null | undefined>): Promise<void> {
    const keys = [...new Set(values.map((value) => value ?? 'unknown'))].map((value) =>
      createHash('sha256').update(`${scope}:${value}`).digest('hex'),
    );
    await this.prisma.$executeRawUnsafe(
      'DELETE FROM "auth_login_attempts" WHERE "bucketKey" = ANY($1::text[])',
      keys,
    );
  }
}
