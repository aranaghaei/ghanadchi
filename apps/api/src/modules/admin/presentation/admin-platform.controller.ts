import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { Prisma } from '../../../infrastructure/database/generated/client.js';
import { SessionAuthGuard, type AuthenticatedRequest } from '../../auth/application/session-auth.guard.js';
import { SecurityAuditService } from '../../auth/application/security-audit.service.js';
import { NotificationsService } from '../../notifications/application/notifications.service.js';
import { StorageService } from '../../../infrastructure/storage/storage.service.js';
import { PlatformPermissionsGuard } from '../security/platform-permissions.guard.js';
import { RequirePlatformPermissions } from '../security/platform-permissions.decorator.js';

const ORGANIZATION_STATUSES = ['PENDING', 'ACTIVE', 'SUSPENDED', 'REJECTED', 'ARCHIVED'] as const;
const ORGANIZATION_TYPES = ['INDIVIDUAL', 'COMPANY', 'FACTORY', 'DISTRIBUTOR', 'WHOLESALER', 'RETAILER', 'OTHER'] as const;
const STORE_STATUSES = ['DRAFT', 'PENDING_REVIEW', 'ACTIVE', 'SUSPENDED', 'CLOSED'] as const;
const VERIFICATION_STATUSES = ['PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'EXPIRED'] as const;

class ListQueryDto {
  @IsOptional()
  @IsString()
  @Length(1, 100)
  search?: string;

  @IsOptional()
  @IsIn(ORGANIZATION_STATUSES)
  status?: (typeof ORGANIZATION_STATUSES)[number];

  @IsOptional()
  @IsIn(ORGANIZATION_TYPES)
  type?: (typeof ORGANIZATION_TYPES)[number];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

class ChangeOrganizationStatusDto {
  @IsIn(['ACTIVE', 'SUSPENDED'])
  status!: 'ACTIVE' | 'SUSPENDED';

  @IsOptional()
  @IsString()
  @Length(3, 300)
  reason?: string;
}

class ChangeStoreStatusDto {
  @IsIn(STORE_STATUSES)
  status!: (typeof STORE_STATUSES)[number];

  @IsOptional()
  @IsString()
  @Length(3, 300)
  reason?: string;
}

class ReviewVerificationDto {
  @IsIn(['APPROVE', 'REJECT'])
  decision!: 'APPROVE' | 'REJECT';

  @IsOptional()
  @IsString()
  @Length(3, 500)
  reason?: string;

  @IsOptional()
  @IsString()
  @Length(3, 1000)
  internalNote?: string;
}

function requestMeta(request: AuthenticatedRequest) {
  return {
    ipAddress: request.ip ?? request.socket?.remoteAddress ?? null,
    userAgent: typeof request.headers['user-agent'] === 'string' ? request.headers['user-agent'] : null,
  };
}

@Controller('admin')
@UseGuards(SessionAuthGuard, PlatformPermissionsGuard)
export class AdminPlatformController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly audit: SecurityAuditService,
    private readonly storage: StorageService,
  ) {}

  @Get('organizations')
  @RequirePlatformPermissions('admin:users:read')
  async organizations(@Query() query: ListQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where: Prisma.OrganizationWhereInput = {
      deletedAt: null,
      ...(query.status ? { status: query.status } : {}),
      ...(query.type ? { type: query.type } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { legalName: { contains: query.search, mode: 'insensitive' } },
              { email: { contains: query.search, mode: 'insensitive' } },
              { phone: { contains: query.search } },
            ],
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.organization.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          name: true,
          legalName: true,
          slug: true,
          type: true,
          status: true,
          nationalId: true,
          economicCode: true,
          email: true,
          phone: true,
          createdAt: true,
          store: { select: { id: true, name: true, status: true } },
          _count: { select: { memberships: true, addresses: true, buyerOrders: true } },
        },
      }),
      this.prisma.organization.count({ where }),
    ]);
    return {
      items: rows.map((row) => ({
        ...row,
        membersCount: row._count.memberships,
        addressesCount: row._count.addresses,
        ordersCount: row._count.buyerOrders,
        _count: undefined,
      })),
      total,
      page,
      limit,
    };
  }

  @Get('buyers')
  @RequirePlatformPermissions('admin:users:read')
  async buyers(@Query() query: ListQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where: Prisma.OrganizationWhereInput = {
      deletedAt: null,
      store: { is: null },
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { legalName: { contains: query.search, mode: 'insensitive' } },
              { email: { contains: query.search, mode: 'insensitive' } },
              { phone: { contains: query.search } },
            ],
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.organization.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          name: true,
          legalName: true,
          type: true,
          status: true,
          email: true,
          phone: true,
          createdAt: true,
          _count: { select: { buyerOrders: true, memberships: true } },
          memberships: {
            where: { status: 'ACTIVE' },
            orderBy: { createdAt: 'asc' },
            take: 1,
            select: { user: { select: { id: true, displayName: true, firstName: true, lastName: true, email: true, phone: true } } },
          },
        },
      }),
      this.prisma.organization.count({ where }),
    ]);
    return {
      items: rows.map((row) => ({
        ...row,
        ordersCount: row._count.buyerOrders,
        membersCount: row._count.memberships,
        owner: row.memberships[0]?.user ?? null,
        _count: undefined,
        memberships: undefined,
      })),
      total,
      page,
      limit,
    };
  }

  @Get('sellers')
  @RequirePlatformPermissions('admin:users:read')
  async sellers(@Query() query: ListQueryDto & { storeStatus?: string }) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const status = (query as { storeStatus?: string }).storeStatus;
    if (status && !STORE_STATUSES.includes(status as (typeof STORE_STATUSES)[number])) {
      throw new BadRequestException('وضعیت فروشگاه معتبر نیست.');
    }
    const where: Prisma.SellerStoreWhereInput = {
      ...(status ? { status: status as (typeof STORE_STATUSES)[number] } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { organization: { name: { contains: query.search, mode: 'insensitive' } } },
              { organization: { nationalId: { contains: query.search } } },
            ],
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.sellerStore.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          name: true,
          slug: true,
          status: true,
          supportPhone: true,
          supportEmail: true,
          publishedAt: true,
          createdAt: true,
          organization: {
            select: {
              id: true,
              name: true,
              legalName: true,
              type: true,
              status: true,
              nationalId: true,
              economicCode: true,
              phone: true,
              email: true,
              verificationCases: {
                orderBy: { createdAt: 'desc' },
                take: 1,
                select: { id: true, type: true, status: true, createdAt: true, reviewedAt: true },
              },
            },
          },
          _count: { select: { offers: true, sellerOrders: true } },
        },
      }),
      this.prisma.sellerStore.count({ where }),
    ]);
    return {
      items: rows.map((row) => ({
        ...row,
        offersCount: row._count.offers,
        sellerOrdersCount: row._count.sellerOrders,
        latestVerification: row.organization.verificationCases[0] ?? null,
        organization: { ...row.organization, verificationCases: undefined },
        _count: undefined,
      })),
      total,
      page,
      limit,
    };
  }

  @Patch('organizations/:id/status')
  @RequirePlatformPermissions('admin:users:manage')
  async changeOrganizationStatus(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() body: ChangeOrganizationStatusDto,
    @Req() request: AuthenticatedRequest,
  ) {
    if (body.status === 'SUSPENDED' && !body.reason?.trim()) {
      throw new BadRequestException('دلیل تعلیق سازمان را وارد کنید.');
    }
    const org = await this.prisma.organization.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, name: true, status: true, store: { select: { id: true, status: true } } },
    });
    if (!org) throw new NotFoundException('سازمان مورد نظر یافت نشد.');

    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.organization.update({
        where: { id: org.id },
        data: { status: body.status },
        select: { id: true, name: true, status: true },
      });
      if (org.store) {
        const nextStoreStatus = body.status === 'SUSPENDED' ? 'SUSPENDED' : org.store.status === 'SUSPENDED' ? 'ACTIVE' : org.store.status;
        if (nextStoreStatus !== org.store.status) {
          await tx.sellerStore.update({ where: { id: org.store.id }, data: { status: nextStoreStatus } });
        }
      }
      await this.audit.record({
        eventType: body.status === 'SUSPENDED' ? 'ADMIN_ORGANIZATION_SUSPENDED' : 'ADMIN_ORGANIZATION_ACTIVATED',
        outcome: 'SUCCESS',
        actorUserId: request.auth!.user.id,
        sessionId: request.auth!.sessionId,
        ...requestMeta(request),
        metadata: { organizationId: org.id, reason: body.reason?.trim() ?? null, previousStatus: org.status },
      }, tx);
      return row;
    });

    await this.notifications.notifyOrganization(
      org.id,
      {
        type: body.status === 'SUSPENDED' ? 'ORGANIZATION_SUSPENDED' : 'ORGANIZATION_ACTIVATED',
        title: body.status === 'SUSPENDED' ? 'حساب سازمان شما تعلیق شد' : 'حساب سازمان شما فعال شد',
        body: body.status === 'SUSPENDED' ? body.reason?.trim() ?? null : 'دسترسی سازمان شما به پلتفرم فعال است.',
        link: '/buyer/profile',
        data: { organizationId: org.id },
      },
    );

    return updated;
  }

  @Post('sellers/:storeId/status')
  @RequirePlatformPermissions('operations:manage')
  async changeStoreStatus(
    @Param('storeId', new ParseUUIDPipe({ version: '4' })) storeId: string,
    @Body() body: ChangeStoreStatusDto,
    @Req() request: AuthenticatedRequest,
  ) {
    if (['SUSPENDED', 'CLOSED', 'DRAFT'].includes(body.status) && !body.reason?.trim()) {
      throw new BadRequestException('دلیل تغییر وضعیت فروشگاه را وارد کنید.');
    }
    const store = await this.prisma.sellerStore.findUnique({
      where: { id: storeId },
      select: { id: true, name: true, status: true, organizationId: true },
    });
    if (!store) throw new NotFoundException('فروشگاه مورد نظر یافت نشد.');

    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.sellerStore.update({
        where: { id: store.id },
        data: {
          status: body.status,
          ...(body.status === 'ACTIVE' ? { publishedAt: new Date() } : {}),
        },
        select: { id: true, name: true, status: true, publishedAt: true, updatedAt: true },
      });
      if (body.status === 'ACTIVE') {
        await tx.organization.updateMany({ where: { id: store.organizationId, status: { in: ['PENDING', 'REJECTED'] } }, data: { status: 'ACTIVE' } });
      }
      await this.audit.record({
        eventType: 'ADMIN_SELLER_STATUS_CHANGED',
        outcome: 'SUCCESS',
        actorUserId: request.auth!.user.id,
        sessionId: request.auth!.sessionId,
        ...requestMeta(request),
        metadata: { storeId: store.id, fromStatus: store.status, toStatus: body.status, reason: body.reason?.trim() ?? null },
      }, tx);
      return row;
    });

    const title = body.status === 'ACTIVE'
      ? 'فروشگاه شما تأیید و فعال شد'
      : body.status === 'SUSPENDED'
        ? 'حساب فروشنده تعلیق شد'
        : body.status === 'CLOSED'
          ? 'فروشگاه شما بسته شد'
          : 'وضعیت فروشگاه تغییر کرد';
    await this.notifications.notifyOrganization(store.organizationId, {
      type: body.status === 'ACTIVE' ? 'SELLER_APPROVED' : body.status === 'SUSPENDED' || body.status === 'CLOSED' ? 'SELLER_REJECTED' : 'SELLER_STATUS_CHANGED',
      title,
      body: body.reason?.trim() ?? null,
      link: '/seller',
      data: { storeId: store.id, status: body.status },
    });

    return updated;
  }

  @Get('sellers/verifications')
  @RequirePlatformPermissions('operations:manage')
  async verifications(@Query('status') status?: string) {
    if (status && !VERIFICATION_STATUSES.includes(status as (typeof VERIFICATION_STATUSES)[number])) {
      throw new BadRequestException('وضعیت احراز هویت معتبر نیست.');
    }
    const where: Prisma.VerificationCaseWhereInput = status ? { status: status as (typeof VERIFICATION_STATUSES)[number] } : {};
    const [items, counts] = await Promise.all([
      this.prisma.verificationCase.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 100,
        select: {
          id: true,
          type: true,
          status: true,
          referenceCode: true,
          submittedAt: true,
          reviewedAt: true,
          rejectionReason: true,
          internalNote: true,
          createdAt: true,
          organization: {
            select: {
              id: true,
              name: true,
              legalName: true,
              slug: true,
              type: true,
              status: true,
              nationalId: true,
              registrationNo: true,
              economicCode: true,
              email: true,
              phone: true,
              store: { select: { id: true, name: true, status: true } },
            },
          },
          createdBy: { select: { id: true, displayName: true, firstName: true, lastName: true, email: true, phone: true } },
          reviewedBy: { select: { id: true, displayName: true } },
          documents: {
            select: { id: true, documentType: true, originalName: true, mimeType: true, fileSize: true, isApproved: true, reviewNote: true, reviewedAt: true, createdAt: true },
          },
        },
      }),
      this.prisma.verificationCase.groupBy({ by: ['status'], _count: { _all: true } }),
    ]);
    return {
      items: items.map((item) => ({
        ...item,
        documents: item.documents.map((document) => ({ ...document, fileSize: document.fileSize.toString() })),
      })),
      counts: counts.map((row) => ({ status: row.status, count: row._count._all })),
    };
  }

  @Post('sellers/verifications/:id/review')
  @RequirePlatformPermissions('operations:manage')
  async reviewVerification(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() body: ReviewVerificationDto,
    @Req() request: AuthenticatedRequest,
  ) {
    if (body.decision === 'REJECT' && !body.reason?.trim()) {
      throw new BadRequestException('دلیل رد درخواست را وارد کنید.');
    }
    const actorId = request.auth!.user.id;

    const outcome = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "verification_cases" WHERE "id" = ${id}::uuid FOR UPDATE
      `;
      if (!locked.length) throw new NotFoundException('درخواست احراز هویت یافت نشد.');
      const verification = await tx.verificationCase.findUnique({
        where: { id },
        select: {
          id: true,
          organizationId: true,
          type: true,
          status: true,
          organization: { select: { id: true, name: true, status: true, store: { select: { id: true, name: true, status: true } } } },
        },
      });
      if (!verification) throw new NotFoundException('درخواست احراز هویت یافت نشد.');
      if (!['PENDING', 'UNDER_REVIEW'].includes(verification.status)) {
        throw new ConflictException('این درخواست قبلاً بررسی شده است.');
      }
      const approve = body.decision === 'APPROVE';
      const now = new Date();
      const updated = await tx.verificationCase.update({
        where: { id },
        data: {
          status: approve ? 'APPROVED' : 'REJECTED',
          reviewedById: actorId,
          reviewedAt: now,
          rejectionReason: approve ? null : body.reason?.trim() ?? null,
          internalNote: body.internalNote?.trim() ?? null,
        },
        select: { id: true, status: true, reviewedAt: true, rejectionReason: true },
      });
      await tx.verificationDocument.updateMany({
        where: { caseId: id },
        data: { isApproved: approve, reviewedById: actorId, reviewedAt: now, reviewNote: body.reason?.trim() ?? null },
      });
      if (approve) {
        await tx.organization.update({ where: { id: verification.organizationId }, data: { status: 'ACTIVE' } });
        if (verification.organization.store && ['DRAFT', 'PENDING_REVIEW'].includes(verification.organization.store.status)) {
          await tx.sellerStore.update({ where: { id: verification.organization.store.id }, data: { status: 'ACTIVE', publishedAt: now } });
        }
      }
      await this.audit.record({
        eventType: approve ? 'ADMIN_SELLER_VERIFICATION_APPROVED' : 'ADMIN_SELLER_VERIFICATION_REJECTED',
        outcome: 'SUCCESS',
        actorUserId: actorId,
        sessionId: request.auth!.sessionId,
        ...requestMeta(request),
        metadata: { verificationId: id, organizationId: verification.organizationId, reason: body.reason?.trim() ?? null },
      }, tx);
      return { ...updated, organizationId: verification.organizationId };
    });

    await this.notifications.notifyOrganization(outcome.organizationId, {
      type: body.decision === 'APPROVE' ? 'SELLER_APPROVED' : 'SELLER_REJECTED',
      title: body.decision === 'APPROVE' ? 'درخواست احراز هویت تأیید شد' : 'درخواست احراز هویت رد شد',
      body: body.decision === 'APPROVE' ? 'حساب فروشنده شما تأیید و فعال شد.' : body.reason?.trim() ?? 'درخواست شما رد شد.',
      link: '/seller/verification',
      data: { verificationId: id, decision: body.decision },
    });

    return { id: outcome.id, status: outcome.status, reviewedAt: outcome.reviewedAt, rejectionReason: outcome.rejectionReason };
  }

  @Get('sellers/verifications/:caseId/documents/:documentId/download')
  @RequirePlatformPermissions('operations:manage')
  async downloadVerificationDocument(
    @Param('caseId', new ParseUUIDPipe({ version: '4' })) caseId: string,
    @Param('documentId', new ParseUUIDPipe({ version: '4' })) documentId: string,
    @Res() res: Response,
  ) {
    const document = await this.prisma.verificationDocument.findFirst({
      where: { id: documentId, caseId },
      select: { storageKey: true, originalName: true, mimeType: true },
    });
    if (!document) throw new NotFoundException('مدرک مورد نظر یافت نشد.');
    const body = await this.storage.download(document.storageKey);
    res.setHeader('Content-Type', document.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(document.originalName)}`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(Buffer.from(body));
  }
}
