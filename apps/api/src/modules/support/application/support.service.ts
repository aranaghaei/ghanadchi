import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Prisma } from '../../../infrastructure/database/generated/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { StorageService } from '../../../infrastructure/storage/storage.service.js';
import { RateLimitService } from '../../auth/application/rate-limit.service.js';
import { NotificationsService } from '../../notifications/application/notifications.service.js';

export const TICKET_CATEGORIES = [
  'ORDER',
  'PAYMENT',
  'SHIPPING',
  'PRODUCT',
  'ACCOUNT',
  'VERIFICATION',
  'SETTLEMENT',
  'OTHER',
] as const;
export const TICKET_PRIORITIES = ['LOW', 'NORMAL', 'HIGH', 'URGENT'] as const;
export const TICKET_STATUSES = ['OPEN', 'IN_PROGRESS', 'CLOSED'] as const;

const SELLER_ROLES = new Set(['OWNER', 'ADMIN', 'SELLER_MANAGER', 'STAFF']);
const MAX_ATTACHMENTS_PER_MESSAGE = 3;
const MAX_ATTACHMENT_BYTES = 2 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'application/pdf',
  'text/plain',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

export interface AttachmentInput {
  fileName: string;
  mimeType: string;
  contentBase64: string;
}

export interface CreateTicketInput {
  category: string;
  priority?: string | undefined;
  subject: string;
  body: string;
  orderId?: string | undefined;
  attachments?: AttachmentInput[] | undefined;
}

export interface ReplyTicketInput {
  body: string;
  isInternal?: boolean | undefined;
  attachments?: AttachmentInput[] | undefined;
}

type PreparedAttachment = {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storageKey: string;
  buffer: Buffer;
};

@Injectable()
export class SupportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly storage: StorageService,
    private readonly rateLimit: RateLimitService,
  ) {}

  private validateCategory(category: string): string {
    if (!TICKET_CATEGORIES.includes(category as (typeof TICKET_CATEGORIES)[number])) {
      throw new BadRequestException('دسته‌بندی تیکت معتبر نیست.');
    }
    return category;
  }

  private validatePriority(priority: string | undefined): string {
    const value = priority ?? 'NORMAL';
    if (!TICKET_PRIORITIES.includes(value as (typeof TICKET_PRIORITIES)[number])) {
      throw new BadRequestException('اولویت تیکت معتبر نیست.');
    }
    return value;
  }

  private cleanText(value: string, max: number): string {
    return Array.from(value)
      .filter((character) => {
        const code = character.charCodeAt(0);
        return code >= 0x20 || code === 0x0a || code === 0x09;
      })
      .join('')
      .trim()
      .slice(0, max);
  }

  private sanitizeFileName(value: string): string {
    const base = value.replace(/\\/g, '/').split('/').pop() ?? 'file';
    const cleaned = Array.from(base)
      .filter((character) => character.charCodeAt(0) >= 0x20 && character.charCodeAt(0) !== 0x7f)
      .join('')
      .replace(/[^\p{L}\p{N}._\- ()]/gu, '_')
      .trim()
      .slice(0, 120);
    return cleaned || 'file';
  }

  private prepareAttachments(ticketId: string, inputs: AttachmentInput[] | undefined): PreparedAttachment[] {
    if (!inputs || inputs.length === 0) return [];
    if (inputs.length > MAX_ATTACHMENTS_PER_MESSAGE) {
      throw new BadRequestException(`حداکثر ${MAX_ATTACHMENTS_PER_MESSAGE} پیوست برای هر پیام مجاز است.`);
    }
    const prepared: PreparedAttachment[] = [];
    for (const input of inputs) {
      const mimeType = String(input.mimeType ?? '').trim().toLowerCase();
      if (!ALLOWED_MIME_TYPES.has(mimeType)) {
        throw new BadRequestException('نوع فایل پیوست مجاز نیست.');
      }
      const raw = String(input.contentBase64 ?? '').replace(/^data:[^;]+;base64,/, '').trim();
      if (!raw || raw.length > Math.ceil((MAX_ATTACHMENT_BYTES * 4) / 3) + 16 || !/^[A-Za-z0-9+/]+={0,2}$/.test(raw)) {
        throw new BadRequestException('محتوای فایل پیوست معتبر نیست.');
      }
      const buffer = Buffer.from(raw, 'base64');
      if (buffer.length === 0 || buffer.length > MAX_ATTACHMENT_BYTES) {
        throw new BadRequestException('حجم فایل پیوست باید کمتر از ۲ مگابایت باشد.');
      }
      prepared.push({
        fileName: this.sanitizeFileName(String(input.fileName ?? 'file')),
        mimeType,
        sizeBytes: buffer.length,
        storageKey: `support/${ticketId}/${randomUUID()}`,
        buffer,
      });
    }
    return prepared;
  }

  private async storeAttachments(attachments: PreparedAttachment[]): Promise<void> {
    for (const attachment of attachments) {
      await this.storage.upload({
        key: attachment.storageKey,
        body: attachment.buffer,
        contentType: attachment.mimeType,
      });
    }
  }

  private async cleanupAttachments(attachments: PreparedAttachment[]): Promise<void> {
    for (const attachment of attachments) {
      await this.storage.delete(attachment.storageKey).catch(() => undefined);
    }
  }

  private async assertWriteRate(userId: string): Promise<void> {
    await this.rateLimit.assertWithinLimits(
      'support-write',
      [{ value: userId, limit: 30 }],
      10 * 60 * 1000,
      'تعداد پیام‌های پشتیبانی بیش از حد مجاز است. کمی بعد تلاش کنید.',
    );
  }

  private async nextTicketNumber(): Promise<string> {
    const now = new Date();
    const y = now.getUTCFullYear();
    const m = String(now.getUTCMonth() + 1).padStart(2, '0');
    const d = String(now.getUTCDate()).padStart(2, '0');
    const prefix = `TK-${y}${m}${d}-`;
    for (let i = 0; i < 5; i++) {
      const candidate = `${prefix}${randomUUID().slice(0, 6).toUpperCase()}`;
      const exists = await this.prisma.supportTicket.findUnique({ where: { ticketNumber: candidate }, select: { id: true } });
      if (!exists) return candidate;
    }
    return `${prefix}${Date.now()}`;
  }

  async createBuyerTicket(
    userId: string,
    org: { id: string; role: string },
    input: CreateTicketInput,
  ) {
    if (!org?.id) throw new BadRequestException('Organization context is required.');
    await this.assertWriteRate(userId);
    const category = this.validateCategory(input.category);
    const priority = this.validatePriority(input.priority);
    const subject = this.cleanText(input.subject, 200);
    const body = this.cleanText(input.body, 5000);
    if (subject.length < 3) throw new BadRequestException('موضوع تیکت باید حداقل ۳ نویسه باشد.');
    if (body.length < 5) throw new BadRequestException('متن تیکت باید حداقل ۵ نویسه باشد.');

    let orderId: string | null = null;
    let storeId: string | null = null;
    if (input.orderId) {
      const order = await this.prisma.order.findFirst({
        where: { id: input.orderId, buyerOrganizationId: org.id },
        select: { id: true, sellerOrders: { select: { storeId: true }, take: 2 } },
      });
      if (!order) throw new NotFoundException('سفارش مورد نظر یافت نشد.');
      orderId = order.id;
      if (order.sellerOrders.length === 1) storeId = order.sellerOrders[0]!.storeId;
    }

    const ticketId = randomUUID();
    const attachments = this.prepareAttachments(ticketId, input.attachments);
    await this.storeAttachments(attachments);
    const ticketNumber = await this.nextTicketNumber();
    const now = new Date();
    try {
      const ticket = await this.prisma.supportTicket.create({
        data: {
          id: ticketId,
          ticketNumber,
          audience: 'BUYER',
          createdByUserId: userId,
          organizationId: org.id,
          storeId,
          orderId,
          category,
          priority,
          status: 'OPEN',
          subject,
          lastMessageAt: now,
          messages: {
            create: {
              authorUserId: userId,
              authorRole: 'BUYER',
              body,
              isInternal: false,
              attachments: {
                create: attachments.map((attachment) => ({
                  ticketId,
                  uploadedByUserId: userId,
                  fileName: attachment.fileName,
                  mimeType: attachment.mimeType,
                  sizeBytes: attachment.sizeBytes,
                  storageKey: attachment.storageKey,
                })),
              },
            },
          },
        },
        select: { id: true, ticketNumber: true, status: true, priority: true, category: true, subject: true, createdAt: true },
      });
      await this.notifications.notifyPlatformStaff({
        type: 'TICKET_CREATED',
        title: `تیکت جدید خریدار: ${ticket.ticketNumber}`,
        body: subject,
        link: `/admin/support?ticket=${ticket.id}`,
        data: { ticketId: ticket.id, audience: 'BUYER' },
      });
      await this.notifications.notifyUsers(
        [{ userId, organizationId: org.id }],
        {
          type: 'TICKET_CREATED',
          title: `تیکت ${ticket.ticketNumber} ثبت شد`,
          body: 'درخواست پشتیبانی شما دریافت شد و به‌زودی بررسی می‌شود.',
          link: `/buyer/support?ticket=${ticket.id}`,
          data: { ticketId: ticket.id },
        },
      );
      return ticket;
    } catch (error) {
      await this.cleanupAttachments(attachments);
      throw error;
    }
  }

  async createSellerTicket(
    userId: string,
    org: { id: string; role: string },
    input: CreateTicketInput,
  ) {
    if (!org?.id) throw new BadRequestException('Organization context is required.');
    if (!SELLER_ROLES.has(org.role)) throw new ForbiddenException('نقش سازمانی شما اجازه ثبت تیکت فروشنده را ندارد.');
    await this.assertWriteRate(userId);
    const store = await this.prisma.sellerStore.findUnique({ where: { organizationId: org.id }, select: { id: true, status: true } });
    if (!store || store.status === 'CLOSED') throw new NotFoundException('فروشگاه فعال برای این سازمان یافت نشد.');

    const category = this.validateCategory(input.category);
    const priority = this.validatePriority(input.priority);
    const subject = this.cleanText(input.subject, 200);
    const body = this.cleanText(input.body, 5000);
    if (subject.length < 3) throw new BadRequestException('موضوع تیکت باید حداقل ۳ نویسه باشد.');
    if (body.length < 5) throw new BadRequestException('متن تیکت باید حداقل ۵ نویسه باشد.');

    let orderId: string | null = null;
    if (input.orderId) {
      const so = await this.prisma.sellerOrder.findFirst({
        where: { id: input.orderId, storeId: store.id },
        select: { orderId: true },
      });
      if (!so) throw new NotFoundException('سفارش مورد نظر یافت نشد.');
      orderId = so.orderId;
    }

    const ticketId = randomUUID();
    const attachments = this.prepareAttachments(ticketId, input.attachments);
    await this.storeAttachments(attachments);
    const ticketNumber = await this.nextTicketNumber();
    const now = new Date();
    try {
      const ticket = await this.prisma.supportTicket.create({
        data: {
          id: ticketId,
          ticketNumber,
          audience: 'SELLER',
          createdByUserId: userId,
          organizationId: org.id,
          storeId: store.id,
          orderId,
          category,
          priority,
          status: 'OPEN',
          subject,
          lastMessageAt: now,
          messages: {
            create: {
              authorUserId: userId,
              authorRole: 'SELLER',
              body,
              isInternal: false,
              attachments: {
                create: attachments.map((attachment) => ({
                  ticketId,
                  uploadedByUserId: userId,
                  fileName: attachment.fileName,
                  mimeType: attachment.mimeType,
                  sizeBytes: attachment.sizeBytes,
                  storageKey: attachment.storageKey,
                })),
              },
            },
          },
        },
        select: { id: true, ticketNumber: true, status: true, priority: true, category: true, subject: true, createdAt: true },
      });
      await this.notifications.notifyPlatformStaff({
        type: 'TICKET_CREATED',
        title: `تیکت جدید فروشنده: ${ticket.ticketNumber}`,
        body: subject,
        link: `/admin/support?ticket=${ticket.id}`,
        data: { ticketId: ticket.id, audience: 'SELLER' },
      });
      await this.notifications.notifyUsers(
        [{ userId, organizationId: org.id }],
        {
          type: 'TICKET_CREATED',
          title: `تیکت ${ticket.ticketNumber} ثبت شد`,
          body: 'درخواست پشتیبانی شما دریافت شد و به‌زودی بررسی می‌شود.',
          link: `/seller/support?ticket=${ticket.id}`,
          data: { ticketId: ticket.id },
        },
      );
      return ticket;
    } catch (error) {
      await this.cleanupAttachments(attachments);
      throw error;
    }
  }

  private readonly ticketListSelect = {
    id: true,
    ticketNumber: true,
    audience: true,
    category: true,
    priority: true,
    status: true,
    subject: true,
    orderId: true,
    storeId: true,
    lastMessageAt: true,
    createdAt: true,
    updatedAt: true,
    _count: { select: { messages: true } },
  } as const;

  async listBuyerTickets(userId: string, org: { id: string }, status?: string) {
    if (!org?.id) throw new BadRequestException('Organization context is required.');
    return this.listRequesterTickets('BUYER', userId, org.id, status);
  }

  async listSellerTickets(userId: string, org: { id: string; role: string }, status?: string) {
    if (!org?.id) throw new BadRequestException('Organization context is required.');
    if (!SELLER_ROLES.has(org.role)) throw new ForbiddenException('نقش سازمانی شما اجازه مشاهده تیکت‌ها را ندارد.');
    const store = await this.prisma.sellerStore.findUnique({ where: { organizationId: org.id }, select: { id: true } });
    if (!store) throw new NotFoundException('فروشگاه فعال برای این سازمان یافت نشد.');
    const statusFilter = this.statusFilter(status);
    const rows = await this.prisma.supportTicket.findMany({
      where: {
        ...statusFilter,
        OR: [
          { audience: 'SELLER', createdByUserId: userId, organizationId: org.id },
          { audience: 'BUYER', storeId: store.id },
        ],
      },
      orderBy: { updatedAt: 'desc' },
      take: 100,
      select: this.ticketListSelect,
    });
    return rows.map((row) => ({
      ...row,
      messageCount: row._count.messages,
      _count: undefined,
    }));
  }

  private statusFilter(status?: string): { status?: string } {
    if (!status) return {};
    if (!TICKET_STATUSES.includes(status as (typeof TICKET_STATUSES)[number])) {
      throw new BadRequestException('وضعیت تیکت معتبر نیست.');
    }
    return { status };
  }

  private async listRequesterTickets(audience: 'BUYER' | 'SELLER', userId: string, organizationId: string, status?: string) {
    const statusFilter = this.statusFilter(status);
    const rows = await this.prisma.supportTicket.findMany({
      where: { audience, createdByUserId: userId, organizationId, ...statusFilter },
      orderBy: { updatedAt: 'desc' },
      take: 100,
      select: this.ticketListSelect,
    });
    return rows.map((row) => ({
      ...row,
      messageCount: row._count.messages,
      _count: undefined,
    }));
  }

  private async assertBuyerAccess(ticketId: string, userId: string, organizationId: string) {
    const ticket = await this.prisma.supportTicket.findFirst({
      where: { id: ticketId, audience: 'BUYER', createdByUserId: userId, organizationId },
    });
    if (!ticket) throw new NotFoundException('تیکت مورد نظر یافت نشد.');
    return ticket;
  }

  private async assertSellerAccess(ticketId: string, userId: string, org: { id: string; role: string }) {
    if (!SELLER_ROLES.has(org.role)) throw new ForbiddenException('نقش سازمانی شما اجازه دسترسی به تیکت‌ها را ندارد.');
    const store = await this.prisma.sellerStore.findUnique({ where: { organizationId: org.id }, select: { id: true } });
    if (!store) throw new NotFoundException('تیکت مورد نظر یافت نشد.');
    const ticket = await this.prisma.supportTicket.findFirst({
      where: {
        id: ticketId,
        OR: [
          { audience: 'SELLER', createdByUserId: userId, organizationId: org.id },
          { audience: 'BUYER', storeId: store.id },
        ],
      },
    });
    if (!ticket) throw new NotFoundException('تیکت مورد نظر یافت نشد.');
    return ticket;
  }

  private async loadTicketDetail(ticketId: string, includeInternal: boolean) {
    const ticket = await this.prisma.supportTicket.findUnique({
      where: { id: ticketId },
      select: {
        id: true,
        ticketNumber: true,
        audience: true,
        category: true,
        priority: true,
        status: true,
        subject: true,
        orderId: true,
        storeId: true,
        organizationId: true,
        createdByUserId: true,
        lastMessageAt: true,
        closedAt: true,
        createdAt: true,
        updatedAt: true,
        messages: {
          where: includeInternal ? {} : { isInternal: false },
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            authorUserId: true,
            authorRole: true,
            body: true,
            isInternal: true,
            createdAt: true,
            attachments: {
              select: { id: true, fileName: true, mimeType: true, sizeBytes: true, createdAt: true },
            },
          },
        },
      },
    });
    if (!ticket) throw new NotFoundException('تیکت مورد نظر یافت نشد.');
    return ticket;
  }

  async getBuyerTicket(ticketId: string, userId: string, org: { id: string }) {
    if (!org?.id) throw new BadRequestException('Organization context is required.');
    await this.assertBuyerAccess(ticketId, userId, org.id);
    return this.loadTicketDetail(ticketId, false);
  }

  async getSellerTicket(ticketId: string, userId: string, org: { id: string; role: string }) {
    if (!org?.id) throw new BadRequestException('Organization context is required.');
    await this.assertSellerAccess(ticketId, userId, org);
    return this.loadTicketDetail(ticketId, false);
  }

  async listAdminTickets(filters: { audience?: string; status?: string; priority?: string; category?: string }) {
    if (filters.audience && !['BUYER', 'SELLER'].includes(filters.audience)) throw new BadRequestException('نوع تیکت معتبر نیست.');
    const statusFilter = this.statusFilter(filters.status);
    const where: Prisma.SupportTicketWhereInput = {
      ...statusFilter,
      ...(filters.audience ? { audience: filters.audience } : {}),
      ...(filters.priority ? { priority: filters.priority } : {}),
      ...(filters.category ? { category: filters.category } : {}),
    };
    const [items, counts] = await Promise.all([
      this.prisma.supportTicket.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        take: 100,
        select: this.ticketListSelect,
      }),
      this.prisma.supportTicket.groupBy({ by: ['status'], _count: { _all: true } }),
    ]);
    return {
      items: items.map((row) => ({ ...row, messageCount: row._count.messages, _count: undefined })),
      counts: counts.map((row) => ({ status: row.status, count: row._count._all })),
    };
  }

  async getAdminTicket(ticketId: string) {
    const ticket = await this.loadTicketDetail(ticketId, true);
    return ticket;
  }

  private async notifyNewReply(ticket: { id: string; ticketNumber: string; audience: string; createdByUserId: string; organizationId: string | null }, authorRole: string, authorUserId: string, preview: string) {
    if (authorRole === 'ADMIN' || authorRole === 'SUPPORT') {
      const link = ticket.audience === 'SELLER' ? `/seller/support?ticket=${ticket.id}` : `/buyer/support?ticket=${ticket.id}`;
      await this.notifications.notifyUsers(
        [{ userId: ticket.createdByUserId, organizationId: ticket.organizationId }],
        {
          type: 'TICKET_REPLY',
          title: `پاسخ جدید به تیکت ${ticket.ticketNumber}`,
          body: preview,
          link,
          data: { ticketId: ticket.id },
        },
      );
      return;
    }

    // Requester or seller reply: notify staff, and the buyer when a seller answers.
    await this.notifications.notifyPlatformStaff({
      type: 'TICKET_REPLY',
      title: `پیام جدید در تیکت ${ticket.ticketNumber}`,
      body: preview,
      link: `/admin/support?ticket=${ticket.id}`,
      data: { ticketId: ticket.id },
    });
    if (authorUserId !== ticket.createdByUserId) {
      await this.notifications.notifyUsers(
        [{ userId: ticket.createdByUserId, organizationId: ticket.organizationId }],
        {
          type: 'TICKET_REPLY',
          title: `پاسخ جدید به تیکت ${ticket.ticketNumber}`,
          body: preview,
          link: ticket.audience === 'SELLER' ? `/seller/support?ticket=${ticket.id}` : `/buyer/support?ticket=${ticket.id}`,
          data: { ticketId: ticket.id },
        },
      );
    }
  }

  private async addReply(
    ticket: {
      id: string;
      ticketNumber: string;
      audience: string;
      createdByUserId: string;
      organizationId: string | null;
      status: string;
      priority: string;
      storeId: string | null;
    },
    authorUserId: string,
    authorRole: string,
    input: ReplyTicketInput,
    options?: { allowInternal?: boolean; notify?: boolean },
  ) {
    const body = this.cleanText(input.body, 5000);
    const isInternal = Boolean(options?.allowInternal && input.isInternal);
    if (!isInternal && body.length < 1) throw new BadRequestException('متن پیام را وارد کنید.');
    if (isInternal && body.length < 3) throw new BadRequestException('یادداشت داخلی باید حداقل ۳ نویسه باشد.');
    if (ticket.status === 'CLOSED') throw new ConflictException('این تیکت بسته شده است و امکان پاسخ وجود ندارد.');

    const attachments = this.prepareAttachments(ticket.id, isInternal ? [] : input.attachments);
    await this.storeAttachments(attachments);
    const now = new Date();
    try {
      const message = await this.prisma.$transaction(async (tx) => {
        const created = await tx.supportTicketMessage.create({
          data: {
            ticketId: ticket.id,
            authorUserId,
            authorRole,
            body,
            isInternal,
            attachments: {
              create: attachments.map((attachment) => ({
                ticketId: ticket.id,
                uploadedByUserId: authorUserId,
                fileName: attachment.fileName,
                mimeType: attachment.mimeType,
                sizeBytes: attachment.sizeBytes,
                storageKey: attachment.storageKey,
              })),
            },
          },
          select: {
            id: true,
            authorUserId: true,
            authorRole: true,
            body: true,
            isInternal: true,
            createdAt: true,
            attachments: { select: { id: true, fileName: true, mimeType: true, sizeBytes: true, createdAt: true } },
          },
        });
        const nextStatus = ticket.status === 'OPEN' && !isInternal ? 'IN_PROGRESS' : ticket.status;
        await tx.supportTicket.update({
          where: { id: ticket.id },
          data: { lastMessageAt: now, status: nextStatus },
        });
        return created;
      });
      if (!isInternal && options?.notify !== false) {
        await this.notifyNewReply(ticket, authorRole, authorUserId, body.slice(0, 300));
      }
      return message;
    } catch (error) {
      await this.cleanupAttachments(attachments);
      throw error;
    }
  }

  async replyBuyer(ticketId: string, userId: string, org: { id: string }, input: ReplyTicketInput) {
    await this.assertWriteRate(userId);
    const ticket = await this.assertBuyerAccess(ticketId, userId, org.id);
    return this.addReply(ticket, userId, 'BUYER', input);
  }

  async replySeller(ticketId: string, userId: string, org: { id: string; role: string }, input: ReplyTicketInput) {
    await this.assertWriteRate(userId);
    const ticket = await this.assertSellerAccess(ticketId, userId, org);
    return this.addReply(ticket, userId, 'SELLER', input);
  }

  async replyAdmin(ticketId: string, userId: string, platformRole: string, input: ReplyTicketInput) {
    const ticket = await this.prisma.supportTicket.findUnique({ where: { id: ticketId } });
    if (!ticket) throw new NotFoundException('تیکت مورد نظر یافت نشد.');
    const authorRole = platformRole === 'SUPPORT' ? 'SUPPORT' : 'ADMIN';
    return this.addReply(ticket, userId, authorRole, input, { allowInternal: true });
  }

  async closeByRequester(ticketId: string, userId: string, org: { id: string }, audience: 'BUYER' | 'SELLER') {
    const ticket = audience === 'BUYER'
      ? await this.assertBuyerAccess(ticketId, userId, org.id)
      : await this.assertSellerAccess(ticketId, userId, org as { id: string; role: string });
    if (ticket.status === 'CLOSED') return { success: true, status: 'CLOSED' };
    await this.prisma.supportTicket.update({
      where: { id: ticket.id },
      data: { status: 'CLOSED', closedAt: new Date(), closedByUserId: userId },
    });
    return { success: true, status: 'CLOSED' };
  }

  async updateAdminTicket(ticketId: string, actorUserId: string, input: { status?: string | undefined; priority?: string | undefined }) {
    const ticket = await this.prisma.supportTicket.findUnique({ where: { id: ticketId } });
    if (!ticket) throw new NotFoundException('تیکت مورد نظر یافت نشد.');
    const data: Prisma.SupportTicketUpdateInput = {};
    if (input.status !== undefined) {
      const statusFilter = this.statusFilter(input.status);
      data.status = statusFilter.status ?? undefined;
      if (input.status === 'CLOSED') {
        data.closedAt = new Date();
        data.closedByUserId = actorUserId;
      } else {
        data.closedAt = null;
        data.closedByUserId = null;
      }
    }
    if (input.priority !== undefined) data.priority = this.validatePriority(input.priority);
    if (Object.keys(data).length === 0) throw new BadRequestException('تغییری برای ذخیره وجود ندارد.');
    const updated = await this.prisma.supportTicket.update({
      where: { id: ticket.id },
      data,
      select: { id: true, ticketNumber: true, status: true, priority: true, closedAt: true, updatedAt: true },
    });
    if (input.status !== undefined && input.status !== ticket.status) {
      const link = ticket.audience === 'SELLER' ? `/seller/support?ticket=${ticket.id}` : `/buyer/support?ticket=${ticket.id}`;
      await this.notifications.notifyUsers(
        [{ userId: ticket.createdByUserId, organizationId: ticket.organizationId }],
        {
          type: 'TICKET_STATUS_CHANGED',
          title: `وضعیت تیکت ${ticket.ticketNumber} تغییر کرد`,
          body: input.status === 'CLOSED' ? 'تیکت شما بسته شد.' : input.status === 'IN_PROGRESS' ? 'تیکت شما در حال بررسی است.' : 'تیکت شما باز شد.',
          link,
          data: { ticketId: ticket.id, status: input.status },
        },
      );
    }
    return updated;
  }

  private async assertAttachmentAccess(ticketId: string, attachmentId: string, scope:
    | { kind: 'buyer'; userId: string; orgId: string }
    | { kind: 'seller'; userId: string; org: { id: string; role: string } }
    | { kind: 'admin' }) {
    let ticketIdAllowed = false;
    if (scope.kind === 'buyer') {
      const ticket = await this.assertBuyerAccess(ticketId, scope.userId, scope.orgId);
      ticketIdAllowed = Boolean(ticket);
    } else if (scope.kind === 'seller') {
      const ticket = await this.assertSellerAccess(ticketId, scope.userId, scope.org);
      ticketIdAllowed = Boolean(ticket);
    } else {
      const ticket = await this.prisma.supportTicket.findUnique({ where: { id: ticketId }, select: { id: true } });
      ticketIdAllowed = Boolean(ticket);
    }
    if (!ticketIdAllowed) throw new NotFoundException('فایل پیوست یافت نشد.');
    const attachment = await this.prisma.supportTicketAttachment.findFirst({
      where: { id: attachmentId, ticketId },
      select: { id: true, storageKey: true, fileName: true, mimeType: true, message: { select: { isInternal: true } } },
    });
    if (!attachment) throw new NotFoundException('فایل پیوست یافت نشد.');
    if (scope.kind !== 'admin' && attachment.message.isInternal) {
      throw new NotFoundException('فایل پیوست یافت نشد.');
    }
    return attachment;
  }

  async downloadAttachment(ticketId: string, attachmentId: string, scope:
    | { kind: 'buyer'; userId: string; orgId: string }
    | { kind: 'seller'; userId: string; org: { id: string; role: string } }
    | { kind: 'admin' }) {
    const attachment = await this.assertAttachmentAccess(ticketId, attachmentId, scope);
    const body = await this.storage.download(attachment.storageKey);
    return { body, fileName: attachment.fileName, mimeType: attachment.mimeType };
  }
}
