import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../../infrastructure/database/generated/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

export interface NotificationPayload {
  type: string;
  title: string;
  body?: string | null;
  link?: string | null;
  data?: Record<string, unknown>;
}

export type NotificationRecipient = { userId: string; organizationId?: string | null };

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async notifyUsers(recipients: NotificationRecipient[], payload: NotificationPayload): Promise<number> {
    const seen = new Set<string>();
    const rows: Prisma.NotificationCreateManyInput[] = [];
    for (const recipient of recipients) {
      const key = `${recipient.userId}:${recipient.organizationId ?? ''}`;
      if (!recipient.userId || seen.has(key)) continue;
      seen.add(key);
      rows.push({
        userId: recipient.userId,
        organizationId: recipient.organizationId ?? null,
        type: payload.type.slice(0, 60),
        title: payload.title.slice(0, 200),
        body: payload.body ?? null,
        link: payload.link ?? null,
        data: (payload.data ?? {}) as Prisma.InputJsonValue,
      });
    }
    if (rows.length === 0) return 0;
    const result = await this.prisma.notification.createMany({ data: rows });
    return result.count;
  }

  async notifyOrganization(
    organizationId: string,
    payload: NotificationPayload,
    roles?: readonly string[],
  ): Promise<number> {
    if (!organizationId) return 0;
    const memberships = await this.prisma.organizationMembership.findMany({
      where: {
        organizationId,
        status: 'ACTIVE',
        ...(roles?.length ? { role: { in: roles as never[] } } : {}),
      },
      select: { userId: true },
      take: 200,
    });
    return this.notifyUsers(
      memberships.map((membership) => ({ userId: membership.userId, organizationId })),
      payload,
    );
  }

  async notifyPlatformStaff(
    payload: NotificationPayload,
    roles: readonly string[] = ['SUPPORT', 'ADMIN', 'SUPER_ADMIN'],
  ): Promise<number> {
    const users = await this.prisma.user.findMany({
      where: {
        platformRole: { in: roles as never[] },
        status: 'ACTIVE',
        deletedAt: null,
      },
      select: { id: true },
      take: 200,
    });
    return this.notifyUsers(users.map((user) => ({ userId: user.id })), payload);
  }

  async list(userId: string, options?: { unreadOnly?: boolean; limit?: number }) {
    const limit = Math.min(100, Math.max(1, Math.trunc(options?.limit ?? 30)));
    const where: Prisma.NotificationWhereInput = {
      userId,
      ...(options?.unreadOnly ? { readAt: null } : {}),
    };
    const [items, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: limit,
        select: {
          id: true,
          type: true,
          title: true,
          body: true,
          link: true,
          data: true,
          readAt: true,
          createdAt: true,
        },
      }),
      this.prisma.notification.count({ where: { userId, readAt: null } }),
    ]);
    return { items, unreadCount };
  }

  async markRead(userId: string, notificationId: string) {
    const existing = await this.prisma.notification.findFirst({
      where: { id: notificationId, userId },
      select: { id: true, readAt: true },
    });
    if (!existing) throw new NotFoundException('اعلان مورد نظر یافت نشد.');
    if (!existing.readAt) {
      await this.prisma.notification.update({
        where: { id: existing.id },
        data: { readAt: new Date() },
      });
    }
    return { success: true, id: existing.id };
  }

  async markAllRead(userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { success: true, count: result.count };
  }
}
