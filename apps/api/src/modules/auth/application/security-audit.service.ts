import { Injectable, Logger } from '@nestjs/common';
import { createHmac, randomUUID } from 'node:crypto';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import type { Prisma } from '../../../infrastructure/database/generated/client.js';

function stripControlCharacters(value: string): string {
  return Array.from(value)
    .filter((character) => {
      const code = character.charCodeAt(0);
      return code > 0x1f && code !== 0x7f;
    })
    .join('');
}

export type AuditOutcome = 'SUCCESS' | 'FAILURE';

export interface SecurityAuditInput {
  eventType: string;
  outcome: AuditOutcome;
  actorUserId?: string | null;
  subjectUserId?: string | null;
  sessionId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, unknown>;
  requestId?: string | null;
}

const SENSITIVE_KEY_RE =
  /password|passphrase|secret|token|otp|code|hash|cookie|authorization|credential|cipher|payload|key/i;

function redactMetadata(
  input: Record<string, unknown> | undefined,
  depth = 0,
): Record<string, Prisma.InputJsonValue> {
  if (!input || typeof input !== 'object' || depth > 2) return {};
  const output: Record<string, Prisma.InputJsonValue> = {};
  for (const [key, value] of Object.entries(input).slice(0, 24)) {
    if (SENSITIVE_KEY_RE.test(key) || value === null) continue;
    if (typeof value === 'boolean' || typeof value === 'number') {
      output[key] = typeof value === 'number' && !Number.isFinite(value) ? String(value) : value;
    } else if (typeof value === 'string') {
      output[key] = stripControlCharacters(value).slice(0, 200);
    } else if (Array.isArray(value) && depth < 2) {
      output[key] = value.slice(0, 20).map((item) =>
        typeof item === 'string' ? item.slice(0, 100) : typeof item === 'number' || typeof item === 'boolean' ? item : '[redacted]',
      );
    } else if (typeof value === 'object' && depth < 2) {
      output[key] = redactMetadata(value as Record<string, unknown>, depth + 1);
    }
  }
  return output;
}

function cleanUserAgent(value: string | null | undefined): string | null {
  if (!value || typeof value !== 'string') return null;
  const cleaned = stripControlCharacters(value).slice(0, 500);
  return cleaned || null;
}

@Injectable()
export class SecurityAuditService {
  private readonly logger = new Logger(SecurityAuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  hashIp(ipAddress: string | null | undefined): string | null {
    if (!ipAddress) return null;
    const secret = process.env.OTP_HMAC_SECRET;
    if (!secret || secret.length < 32) {
      // Fallback digest without logging raw IP if OTP key is unavailable in local dev.
      return createHmac('sha256', 'ghanadchi-local-audit-ip-salt').update(ipAddress).digest('hex');
    }
    return createHmac('sha256', secret).update(`audit-ip:${ipAddress}`).digest('hex');
  }

  buildRow(input: SecurityAuditInput) {
    const metadata = redactMetadata(input.metadata);
    return {
      id: randomUUID(),
      eventType: input.eventType.slice(0, 80),
      outcome: input.outcome,
      actorUserId: input.actorUserId ?? null,
      subjectUserId: input.subjectUserId ?? null,
      sessionId: input.sessionId ?? null,
      ipHash: this.hashIp(input.ipAddress),
      userAgent: cleanUserAgent(input.userAgent),
      metadata,
      requestId: input.requestId ? input.requestId.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64) || null : null,
    };
  }

  /**
   * Appends an immutable audit event. Pass `tx` to commit atomically with a
   * privileged business mutation; omit `tx` to persist independently (e.g. failed login).
   */
  async record(
    input: SecurityAuditInput,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    const row = this.buildRow(input);
    const run = async (client: Pick<PrismaService, 'securityAuditEvent'> | Prisma.TransactionClient) => {
      await client.securityAuditEvent.create({ data: row });
    };

    try {
      if (tx) {
        await run(tx);
      } else {
        await run(this.prisma);
      }
    } catch (error) {
      if (tx) throw error; // fail closed when atomicity with business mutation is required
      this.logger.error(`Security audit persistence failed for ${row.eventType} (${error instanceof Error ? error.name : 'Error'})`);
    }
  }

  async list(params: {
    eventType?: string | undefined;
    outcome?: string | undefined;
    actorUserId?: string | undefined;
    subjectUserId?: string | undefined;
    limit?: number | undefined;
    offset?: number | undefined;
  }) {
    const where: Prisma.SecurityAuditEventWhereInput = {};
    if (params.eventType && /^[A-Z0-9_]{2,80}$/.test(params.eventType)) where.eventType = params.eventType;
    if (params.outcome === 'SUCCESS' || params.outcome === 'FAILURE') where.outcome = params.outcome;
    if (params.actorUserId && /^[0-9a-f-]{36}$/i.test(params.actorUserId)) where.actorUserId = params.actorUserId;
    if (params.subjectUserId && /^[0-9a-f-]{36}$/i.test(params.subjectUserId)) where.subjectUserId = params.subjectUserId;
    const take = Math.min(100, Math.max(1, Number(params.limit) || 50));
    const skip = Math.max(0, Math.min(100_000, Number(params.offset) || 0));
    const [items, total] = await Promise.all([
      this.prisma.securityAuditEvent.findMany({
        where,
        orderBy: { occurredAt: 'desc' },
        take,
        skip,
        select: {
          id: true,
          occurredAt: true,
          eventType: true,
          outcome: true,
          actorUserId: true,
          subjectUserId: true,
          sessionId: true,
          userAgent: true,
          metadata: true,
          requestId: true,
          // Never expose IP hashes or raw identifiers unnecessarily.
        },
      }),
      this.prisma.securityAuditEvent.count({ where }),
    ]);
    return { items, total, limit: take, offset: skip };
  }
}
