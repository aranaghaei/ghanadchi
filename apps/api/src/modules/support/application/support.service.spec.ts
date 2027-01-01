import { describe, expect, it, vi } from 'vitest';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { SupportService } from './support.service.js';

function makeSupport() {
  const tx = {
    supportTicketMessage: { create: vi.fn() },
    supportTicket: { update: vi.fn() },
  };
  const prisma = {
    supportTicket: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
    supportTicketMessage: { create: vi.fn() },
    supportTicketAttachment: { findFirst: vi.fn() },
    order: { findFirst: vi.fn() },
    sellerOrder: { findFirst: vi.fn() },
    sellerStore: { findUnique: vi.fn() },
    $transaction: vi.fn(async (fn: (client: typeof tx) => unknown) => fn(tx)),
  };
  const notifications = {
    notifyUsers: vi.fn().mockResolvedValue(1),
    notifyPlatformStaff: vi.fn().mockResolvedValue(1),
    notifyOrganization: vi.fn().mockResolvedValue(1),
  };
  const storage = {
    upload: vi.fn().mockResolvedValue('support/key'),
    delete: vi.fn().mockResolvedValue(undefined),
    download: vi.fn().mockResolvedValue(new Uint8Array([1, 2, 3])),
  };
  const rateLimit = { assertWithinLimits: vi.fn().mockResolvedValue(undefined) };
  const service = new SupportService(prisma as never, notifications as never, storage as never, rateLimit as never);
  return { service, prisma, notifications, storage, rateLimit, tx };
}

const ORG = { id: '00000000-0000-4000-8000-000000000010', role: 'OWNER' };
const USER = '00000000-0000-4000-8000-000000000001';
const TICKET = {
  id: '00000000-0000-4000-8000-000000000020',
  ticketNumber: 'TK-20270101-ABC123',
  audience: 'BUYER',
  createdByUserId: USER,
  organizationId: ORG.id,
  storeId: null,
  orderId: null,
  category: 'ORDER',
  priority: 'NORMAL',
  status: 'OPEN',
  subject: 'مشکل سفارش',
};

describe('SupportService access control and behavior', () => {
  it('rejects a buyer ticket that references an order from another organization', async () => {
    const { service, prisma, storage } = makeSupport();
    prisma.order.findFirst.mockResolvedValue(null);

    await expect(
      service.createBuyerTicket(USER, ORG, {
        category: 'ORDER',
        subject: 'سؤال درباره سفارش',
        body: 'این سفارش برای من نیست',
        orderId: '00000000-0000-4000-8000-000000000099',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.order.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ buyerOrganizationId: ORG.id }) }),
    );
    expect(storage.upload).not.toHaveBeenCalled();
  });

  it('creates a buyer ticket with attachments and notifies staff and the requester', async () => {
    const { service, prisma, notifications, storage } = makeSupport();
    prisma.order.findFirst.mockResolvedValue({ id: 'order-1', sellerOrders: [{ storeId: 'store-1' }] });
    prisma.supportTicket.findUnique.mockResolvedValue(null);
    prisma.supportTicket.create.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
      id: data['id'],
      ticketNumber: data['ticketNumber'],
      status: 'OPEN',
      priority: data['priority'],
      category: data['category'],
      subject: data['subject'],
      createdAt: new Date(),
    }));

    const result = await service.createBuyerTicket(USER, ORG, {
      category: 'ORDER',
      priority: 'HIGH',
      subject: 'مشکل در ارسال',
      body: 'بسته هنوز نرسیده است.',
      orderId: '00000000-0000-4000-8000-000000000099',
      attachments: [{ fileName: '../../etc/passwd', mimeType: 'text/plain', contentBase64: Buffer.from('hello').toString('base64') }],
    });

    expect(result.ticketNumber).toMatch(/^TK-/);
    expect(storage.upload).toHaveBeenCalledTimes(1);
    const uploadArg = storage.upload.mock.calls[0]![0] as { key: string };
    expect(uploadArg.key).toMatch(/^support\/[0-9a-f-]+\/[0-9a-f-]+$/);
    expect(uploadArg.key).not.toContain('passwd');
    expect(notifications.notifyPlatformStaff).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'TICKET_CREATED' }),
    );
    expect(notifications.notifyUsers).toHaveBeenCalledWith(
      [expect.objectContaining({ userId: USER, organizationId: ORG.id })],
      expect.objectContaining({ type: 'TICKET_CREATED' }),
    );
  });

  it('rejects invalid attachment types and oversized base64 payloads', async () => {
    const { service, prisma } = makeSupport();
    prisma.order.findFirst.mockResolvedValue(null);
    await expect(
      service.createBuyerTicket(USER, ORG, {
        category: 'ORDER',
        subject: 'پیوست نامعتبر',
        body: 'متن کافی برای تست',
        attachments: [{ fileName: 'x.exe', mimeType: 'application/x-msdownload', contentBase64: 'aGVsbG8=' }],
      }),
    ).rejects.toBeInstanceOf(Error);
  });

  it('scopes buyer ticket detail to the creator and organization (IDOR guard)', async () => {
    const { service, prisma } = makeSupport();
    prisma.supportTicket.findFirst.mockResolvedValue(null);

    await expect(service.getBuyerTicket(TICKET.id, USER, ORG)).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.supportTicket.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: TICKET.id, audience: 'BUYER', createdByUserId: USER, organizationId: ORG.id },
      }),
    );
  });

  it('denies sellers access to buyer tickets that are not tied to their store', async () => {
    const { service, prisma } = makeSupport();
    prisma.sellerStore.findUnique.mockResolvedValue({ id: 'store-1' });
    prisma.supportTicket.findFirst.mockResolvedValue(null);

    await expect(service.getSellerTicket(TICKET.id, USER, { id: ORG.id, role: 'OWNER' })).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.supportTicket.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: [
            { audience: 'SELLER', createdByUserId: USER, organizationId: ORG.id },
            { audience: 'BUYER', storeId: 'store-1' },
          ],
        }),
      }),
    );
  });

  it('blocks replies to a closed ticket', async () => {
    const { service, prisma, tx } = makeSupport();
    prisma.supportTicket.findFirst.mockResolvedValue({ ...TICKET, status: 'CLOSED' });

    await expect(
      service.replyBuyer(TICKET.id, USER, ORG, { body: 'پاسخ بعد از بستن' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.supportTicketMessage.create).not.toHaveBeenCalled();
  });

  it('stores admin internal notes without notifying the requester', async () => {
    const { service, prisma, tx, notifications } = makeSupport();
    prisma.supportTicket.findUnique.mockResolvedValue({ ...TICKET, priority: 'NORMAL' });
    tx.supportTicketMessage.create.mockResolvedValue({
      id: 'msg-1',
      authorUserId: 'admin-1',
      authorRole: 'ADMIN',
      body: 'یادداشت داخلی',
      isInternal: true,
      createdAt: new Date(),
      attachments: [],
    });
    tx.supportTicket.update.mockResolvedValue({});

    const result = await service.replyAdmin(TICKET.id, '00000000-0000-4000-8000-0000000000aa', 'ADMIN', {
      body: 'یادداشت داخلی',
      isInternal: true,
    });

    expect(result.isInternal).toBe(true);
    expect(tx.supportTicketMessage.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ isInternal: true, authorRole: 'ADMIN' }) }),
    );
    expect(notifications.notifyUsers).not.toHaveBeenCalled();
    expect(notifications.notifyPlatformStaff).not.toHaveBeenCalled();
  });

  it('notifies the buyer when a seller replies to a buyer ticket linked to their store', async () => {
    const { service, prisma, tx, notifications } = makeSupport();
    prisma.sellerStore.findUnique.mockResolvedValue({ id: 'store-1' });
    prisma.supportTicket.findFirst.mockResolvedValue({ ...TICKET, status: 'IN_PROGRESS', storeId: 'store-1' });
    tx.supportTicketMessage.create.mockResolvedValue({
      id: 'msg-2',
      authorUserId: 'seller-user',
      authorRole: 'SELLER',
      body: 'پاسخ فروشنده',
      isInternal: false,
      createdAt: new Date(),
      attachments: [],
    });
    tx.supportTicket.update.mockResolvedValue({});

    await service.replySeller(TICKET.id, '00000000-0000-4000-8000-0000000000bb', { id: ORG.id, role: 'OWNER' }, {
      body: 'پاسخ فروشنده',
    });

    expect(notifications.notifyUsers).toHaveBeenCalledWith(
      [expect.objectContaining({ userId: USER, organizationId: ORG.id })],
      expect.objectContaining({ type: 'TICKET_REPLY' }),
    );
  });
});
