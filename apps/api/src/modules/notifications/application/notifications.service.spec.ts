import { describe, expect, it, vi } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { NotificationsService } from './notifications.service.js';

function makeNotifications() {
  const prisma = {
    notification: {
      createMany: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    organizationMembership: { findMany: vi.fn() },
    user: { findMany: vi.fn() },
  };
  const service = new NotificationsService(prisma as never);
  return { service, prisma };
}

describe('NotificationsService ownership and delivery', () => {
  it('deduplicates recipients and stores null-safe payloads', async () => {
    const { service, prisma } = makeNotifications();
    prisma.notification.createMany.mockResolvedValue({ count: 2 });

    const count = await service.notifyUsers(
      [
        { userId: 'u1', organizationId: 'org-1' },
        { userId: 'u1', organizationId: 'org-1' },
        { userId: 'u2' },
      ],
      { type: 'ORDER_PLACED', title: 'سفارش ثبت شد', link: '/buyer/orders/1' },
    );

    expect(count).toBe(2);
    const rows = (prisma.notification.createMany.mock.calls[0]![0] as { data: Array<Record<string, unknown>> }).data;
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ userId: 'u1', organizationId: 'org-1', body: null, link: '/buyer/orders/1' });
    expect(rows[1]).toMatchObject({ userId: 'u2', organizationId: null });
  });

  it('sends organization notifications only to active members with the requested roles', async () => {
    const { service, prisma } = makeNotifications();
    prisma.organizationMembership.findMany.mockResolvedValue([{ userId: 'owner-1' }, { userId: 'finance-1' }]);
    prisma.notification.createMany.mockResolvedValue({ count: 2 });

    await service.notifyOrganization('org-1', { type: 'SETTLEMENT_STATUS_CHANGED', title: 'تسویه پرداخت شد' }, ['OWNER', 'FINANCE_MANAGER']);

    expect(prisma.organizationMembership.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { organizationId: 'org-1', status: 'ACTIVE', role: { in: ['OWNER', 'FINANCE_MANAGER'] } },
      }),
    );
    const rows = (prisma.notification.createMany.mock.calls[0]![0] as { data: Array<Record<string, unknown>> }).data;
    expect(rows.map((row) => row['userId'])).toEqual(['owner-1', 'finance-1']);
    expect(rows.every((row) => row['organizationId'] === 'org-1')).toBe(true);
  });

  it('keeps lists scoped to the authenticated user', async () => {
    const { service, prisma } = makeNotifications();
    prisma.notification.findMany.mockResolvedValue([]);
    prisma.notification.count.mockResolvedValue(0);

    await service.list('user-a', { unreadOnly: true, limit: 10 });

    expect(prisma.notification.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'user-a', readAt: null }, take: 10 }),
    );
    expect(prisma.notification.count).toHaveBeenCalledWith({ where: { userId: 'user-a', readAt: null } });
  });

  it('refuses to mark a notification owned by another user as read', async () => {
    const { service, prisma } = makeNotifications();
    prisma.notification.findFirst.mockResolvedValue(null);

    await expect(service.markRead('user-a', 'notification-of-user-b')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.notification.update).not.toHaveBeenCalled();
    expect(prisma.notification.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'notification-of-user-b', userId: 'user-a' } }),
    );
  });

  it('marks only the owner’s notifications as read in bulk', async () => {
    const { service, prisma } = makeNotifications();
    prisma.notification.updateMany.mockResolvedValue({ count: 3 });

    const result = await service.markAllRead('user-a');

    expect(result).toEqual({ success: true, count: 3 });
    expect(prisma.notification.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'user-a', readAt: null } }),
    );
  });
});
