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
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { IsIn, IsOptional, IsString, Length } from 'class-validator';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { SessionAuthGuard, type AuthenticatedRequest } from '../../auth/application/session-auth.guard.js';
import { SecurityAuditService } from '../../auth/application/security-audit.service.js';
import { NotificationsService } from '../../notifications/application/notifications.service.js';
import { PlatformPermissionsGuard } from '../security/platform-permissions.guard.js';
import { RequirePlatformPermissions } from '../security/platform-permissions.decorator.js';

const PAYOUT_STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'PAID'] as const;
const ATTEMPT_STATUSES = ['INITIATING', 'PENDING', 'VERIFYING', 'SUCCEEDED', 'FAILED', 'CANCELLED', 'EXPIRED', 'UNKNOWN'] as const;

class UpdatePayoutDto {
  @IsIn(['APPROVED', 'REJECTED', 'PAID'])
  status!: 'APPROVED' | 'REJECTED' | 'PAID';

  @IsOptional()
  @IsString()
  @Length(3, 1000)
  adminNote?: string;

  @IsOptional()
  @IsString()
  @Length(4, 160)
  payoutReference?: string;
}

@Controller('admin/finance')
@UseGuards(SessionAuthGuard, PlatformPermissionsGuard)
export class AdminFinanceController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly audit: SecurityAuditService,
  ) {}

  @Get('transactions')
  @RequirePlatformPermissions('finance:read')
  async transactions(@Query('status') status?: string, @Query('limit') limitRaw?: string) {
    if (status && !ATTEMPT_STATUSES.includes(status as (typeof ATTEMPT_STATUSES)[number])) {
      throw new BadRequestException('وضعیت تراکنش معتبر نیست.');
    }
    const limit = Math.min(100, Math.max(1, Number(limitRaw ?? 50) || 50));
    const where = status ? { status: status as (typeof ATTEMPT_STATUSES)[number] } : {};
    const [rows, groups] = await Promise.all([
      this.prisma.paymentAttempt.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: limit,
        select: {
          id: true,
          status: true,
          provider: true,
          amountRials: true,
          currency: true,
          authority: true,
          providerReferenceId: true,
          failureCode: true,
          createdAt: true,
          requestedAt: true,
          verifiedAt: true,
          paymentIntent: {
            select: {
              id: true,
              status: true,
              order: { select: { id: true, orderNumber: true, status: true, buyerOrganization: { select: { name: true } } } },
            },
          },
          refundRequests: {
            orderBy: { requestedAt: 'desc' },
            select: { id: true, status: true, amountRials: true },
          },
        },
      }),
      this.prisma.paymentAttempt.groupBy({
        by: ['status'],
        _count: { _all: true },
        _sum: { amountRials: true },
      }),
    ]);
    return {
      items: rows.map((row) => ({
        ...row,
        amountRials: row.amountRials.toString(),
        refundRequests: row.refundRequests.map((refund) => ({ ...refund, amountRials: refund.amountRials.toString() })),
      })),
      summary: groups.map((group) => ({
        status: group.status,
        count: group._count._all,
        amountRials: (group._sum.amountRials ?? 0n).toString(),
      })),
      currency: 'IRR',
    };
  }

  @Get('commissions')
  @RequirePlatformPermissions('finance:read')
  async commissions(@Query('limit') limitRaw?: string) {
    const limit = Math.min(100, Math.max(1, Number(limitRaw ?? 50) || 50));
    const [summary, rows] = await Promise.all([
      this.prisma.$queryRaw<Array<{ status: string; count: bigint; gross: bigint; commission: bigint; net: bigint }>>`
        SELECT status, COUNT(*)::bigint AS count,
          COALESCE(SUM("grossAmountRials"), 0)::bigint AS gross,
          COALESCE(SUM("commissionRials"), 0)::bigint AS commission,
          COALESCE(SUM("netAmountRials"), 0)::bigint AS net
        FROM seller_settlements GROUP BY status ORDER BY status
      `,
      this.prisma.$queryRaw<Array<{
        id: string; orderNumber: string; sellerOrderNumber: string; storeName: string; status: string;
        grossAmountRials: bigint; commissionBps: number; commissionRials: bigint; netAmountRials: bigint;
        createdAt: Date; paidAt: Date | null; payoutReference: string | null;
      }>>`
        SELECT ss.id, o."orderNumber", so."sellerOrderNumber", st.name AS "storeName", ss.status,
          ss."grossAmountRials", ss."commissionBps", ss."commissionRials", ss."netAmountRials",
          ss."createdAt", ss."paidAt", ss."payoutReference"
        FROM seller_settlements ss
        JOIN seller_orders so ON so.id = ss."sellerOrderId"
        JOIN orders o ON o.id = ss."orderId"
        JOIN seller_stores st ON st.id = ss."storeId"
        ORDER BY ss."createdAt" DESC
        LIMIT ${limit}
      `,
    ]);
    return {
      currency: 'IRR',
      summary: summary.map((row) => ({
        status: row.status,
        count: Number(row.count),
        grossAmountRials: row.gross.toString(),
        commissionRials: row.commission.toString(),
        netAmountRials: row.net.toString(),
      })),
      items: rows.map((row) => ({
        ...row,
        grossAmountRials: row.grossAmountRials.toString(),
        commissionRials: row.commissionRials.toString(),
        netAmountRials: row.netAmountRials.toString(),
        createdAt: row.createdAt.toISOString(),
        paidAt: row.paidAt?.toISOString() ?? null,
      })),
    };
  }

  @Get('payout-requests')
  @RequirePlatformPermissions('finance:read')
  async payoutRequests(@Query('status') status?: string) {
    if (status && !PAYOUT_STATUSES.includes(status as (typeof PAYOUT_STATUSES)[number])) {
      throw new BadRequestException('وضعیت درخواست تسویه معتبر نیست.');
    }
    const [rows, groups] = await Promise.all([
      this.prisma.sellerPayoutRequest.findMany({
        where: status ? { status } : {},
        orderBy: { createdAt: 'desc' },
        take: 100,
        select: {
          id: true,
          storeId: true,
          requestedById: true,
          amountRials: true,
          currency: true,
          status: true,
          note: true,
          adminNote: true,
          payoutReference: true,
          createdAt: true,
          updatedAt: true,
          store: { select: { id: true, name: true, organizationId: true, organization: { select: { id: true, name: true } } } },
        },
      }),
      this.prisma.sellerPayoutRequest.groupBy({ by: ['status'], _count: { _all: true }, _sum: { amountRials: true } }),
    ]);
    const requesterIds = [...new Set(rows.map((row) => row.requestedById))];
    const requesters = requesterIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: requesterIds } },
          select: { id: true, displayName: true, firstName: true, lastName: true, phone: true, email: true },
        })
      : [];
    const requesterMap = new Map(requesters.map((user) => [user.id, user]));
    return {
      currency: 'IRR',
      summary: groups.map((group) => ({
        status: group.status,
        count: group._count._all,
        amountRials: (group._sum.amountRials ?? 0n).toString(),
      })),
      items: rows.map((row) => ({
        ...row,
        amountRials: row.amountRials.toString(),
        requestedBy: requesterMap.get(row.requestedById) ?? null,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      })),
    };
  }

  @Patch('payout-requests/:id')
  @RequirePlatformPermissions('finance:reconcile')
  async updatePayoutRequest(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() body: UpdatePayoutDto,
    @Req() request: AuthenticatedRequest,
  ) {
    if (body.status === 'REJECTED' && !body.adminNote?.trim()) {
      throw new BadRequestException('دلیل رد درخواست تسویه را وارد کنید.');
    }
    if (body.status === 'PAID' && !body.payoutReference?.trim()) {
      throw new BadRequestException('شناسه پرداخت (کد پیگیری) برای ثبت تسویه الزامی است.');
    }
    const actorId = request.auth!.user.id;

    const result = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "seller_payout_requests" WHERE "id" = ${id}::uuid FOR UPDATE
      `;
      if (!locked.length) throw new NotFoundException('درخواست تسویه یافت نشد.');
      const current = await tx.sellerPayoutRequest.findUnique({
        where: { id },
        select: { id: true, storeId: true, status: true, amountRials: true, note: true },
      });
      if (!current) throw new NotFoundException('درخواست تسویه یافت نشد.');
      const allowed: Record<string, string[]> = {
        PENDING: ['APPROVED', 'REJECTED'],
        APPROVED: ['PAID', 'REJECTED'],
        REJECTED: [],
        PAID: [],
      };
      if (!allowed[current.status]?.includes(body.status)) {
        throw new ConflictException(`تغییر وضعیت از ${current.status} به ${body.status} مجاز نیست.`);
      }
      const updated = await tx.sellerPayoutRequest.update({
        where: { id },
        data: {
          status: body.status,
          ...(body.adminNote !== undefined ? { adminNote: body.adminNote.trim() } : {}),
          ...(body.status === 'PAID' ? { payoutReference: body.payoutReference?.trim() ?? null } : {}),
        },
        select: { id: true, status: true, adminNote: true, payoutReference: true, updatedAt: true, amountRials: true },
      });
      const store = await tx.sellerStore.findUnique({ where: { id: current.storeId }, select: { organizationId: true, name: true } });
      await this.audit.record({
        eventType: 'ADMIN_PAYOUT_REQUEST_' + body.status,
        outcome: 'SUCCESS',
        actorUserId: actorId,
        sessionId: request.auth!.sessionId,
        ipAddress: request.ip ?? request.socket?.remoteAddress ?? null,
        metadata: { payoutRequestId: id, storeId: current.storeId, fromStatus: current.status, toStatus: body.status, amountRials: current.amountRials.toString() },
      }, tx);
      return { ...updated, amountRials: updated.amountRials.toString(), organizationId: store?.organizationId ?? null };
    });

    if (result.organizationId) {
      const statusText: Record<string, string> = {
        APPROVED: 'درخواست تسویه شما تأیید شد و در صف پرداخت است.',
        REJECTED: 'درخواست تسویه شما رد شد.',
        PAID: 'مبلغ تسویه به حساب شما پرداخت شد.',
      };
      await this.notifications.notifyOrganization(
        result.organizationId,
        {
          type: 'SETTLEMENT_STATUS_CHANGED',
          title: `وضعیت درخواست تسویه: ${body.status === 'PAID' ? 'پرداخت‌شده' : body.status === 'APPROVED' ? 'تأییدشده' : 'ردشده'}`,
          body: body.status === 'PAID' ? `${statusText['PAID']} کد پیگیری: ${body.payoutReference?.trim()}` : body.status === 'REJECTED' ? `${statusText['REJECTED']} ${body.adminNote?.trim() ?? ''}` : statusText['APPROVED'] ?? '',
          link: '/seller/payments',
          data: { payoutRequestId: result.id, status: body.status },
        },
        ['OWNER', 'ADMIN', 'FINANCE_MANAGER'],
      );
    }

    return {
      id: result.id,
      status: result.status,
      adminNote: result.adminNote,
      payoutReference: result.payoutReference,
      updatedAt: result.updatedAt,
      amountRials: result.amountRials,
    };
  }
}
