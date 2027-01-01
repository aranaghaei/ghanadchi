import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, NotFoundException, Post, Req, UseGuards } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { SessionAuthGuard, type AuthenticatedRequest } from '../../auth/application/session-auth.guard.js';
import { CurrentOrganization } from '../../organizations/security/organization-context.decorator.js';
import { OrganizationContextGuard, type OrganizationPrincipal } from '../../organizations/security/organization-context.guard.js';
import { NotificationsService } from '../../notifications/application/notifications.service.js';

const SELLER_ROLES = ['OWNER', 'ADMIN', 'SELLER_MANAGER', 'FINANCE_MANAGER'] as const;
const PAYOUT_ROLES = ['OWNER', 'ADMIN', 'FINANCE_MANAGER'] as const;
const OPEN_PAYOUT_STATUSES = ['PENDING', 'APPROVED'];

type SettlementRow = {
  id: string; sellerOrderId: string; orderNumber: string; sellerOrderNumber: string;
  grossAmountRials: bigint; commissionBps: number; commissionRials: bigint; netAmountRials: bigint;
  status: string; payoutReference: string | null; payoutNote: string | null; createdAt: Date; paidAt: Date | null;
};
type PayoutRow = {
  id: string; amountRials: bigint; currency: string; status: string; note: string | null;
  adminNote: string | null; payoutReference: string | null; createdAt: Date; updatedAt: Date;
};

@Controller('seller/payments')
@UseGuards(SessionAuthGuard, OrganizationContextGuard)
export class SellerPaymentsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  private async storeFor(organization: OrganizationPrincipal) {
    if (!organization?.id) throw new BadRequestException('Organization context is required.');
    if (!SELLER_ROLES.includes(organization.role as (typeof SELLER_ROLES)[number])) {
      throw new ForbiddenException('Your organization role cannot view seller financial information.');
    }
    const store = await this.prisma.sellerStore.findUnique({
      where: { organizationId: organization.id },
      select: { id: true, status: true, name: true },
    });
    if (!store || store.status !== 'ACTIVE') throw new NotFoundException('An active seller store was not found.');
    return store;
  }

  private mapSettlement(row: SettlementRow) {
    return {
      id: row.id,
      sellerOrderId: row.sellerOrderId,
      orderNumber: row.orderNumber,
      sellerOrderNumber: row.sellerOrderNumber,
      grossAmountRials: row.grossAmountRials.toString(),
      commissionBps: row.commissionBps,
      commissionRials: row.commissionRials.toString(),
      netAmountRials: row.netAmountRials.toString(),
      status: row.status,
      payoutReference: row.payoutReference,
      payoutNote: row.payoutNote,
      createdAt: row.createdAt.toISOString(),
      paidAt: row.paidAt?.toISOString() ?? null,
    };
  }

  private mapPayout(row: PayoutRow) {
    return {
      id: row.id,
      amountRials: row.amountRials.toString(),
      currency: row.currency,
      status: row.status,
      note: row.note,
      adminNote: row.adminNote,
      payoutReference: row.payoutReference,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private async loadSettlements(storeId: string) {
    const rows = await this.prisma.$queryRaw<SettlementRow[]>`
      SELECT ss.id, ss."sellerOrderId", o."orderNumber", so."sellerOrderNumber",
        ss."grossAmountRials", ss."commissionBps", ss."commissionRials", ss."netAmountRials",
        ss.status, ss."payoutReference", ss."payoutNote", ss."createdAt", ss."paidAt"
      FROM seller_settlements ss
      JOIN seller_orders so ON so.id = ss."sellerOrderId"
      JOIN orders o ON o.id = ss."orderId"
      WHERE ss."storeId" = ${storeId}::uuid
      ORDER BY ss."createdAt" DESC
      LIMIT 200
    `;
    return rows.map((row) => this.mapSettlement(row));
  }

  private async loadPayouts(storeId: string) {
    const rows = await this.prisma.$queryRaw<PayoutRow[]>`
      SELECT id, "amountRials", currency, status, note, "adminNote", "payoutReference", "createdAt", "updatedAt"
      FROM seller_payout_requests
      WHERE "storeId" = ${storeId}::uuid
      ORDER BY "createdAt" DESC
      LIMIT 100
    `;
    return rows.map((row) => this.mapPayout(row));
  }

  @Get()
  async overview(@CurrentOrganization() organization: OrganizationPrincipal) {
    const store = await this.storeFor(organization);

    const sellerOrders = await this.prisma.sellerOrder.findMany({
      where: { storeId: store.id },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        sellerOrderNumber: true,
        status: true,
        currency: true,
        totalAmount: true,
        createdAt: true,
        order: {
          select: {
            orderNumber: true,
            paymentIntent: {
              select: {
                status: true,
                amountRials: true,
                succeededAt: true,
                attempts: {
                  orderBy: { createdAt: 'desc' as const },
                  take: 1,
                  select: { providerReferenceId: true, status: true },
                },
              },
            },
          },
        },
      },
    });

    const rows = sellerOrders.map((row) => {
      const intent = row.order.paymentIntent;
      const paid = intent?.status === 'SUCCEEDED';
      return {
        id: row.id,
        sellerOrderNumber: row.sellerOrderNumber,
        orderNumber: row.order.orderNumber,
        orderStatus: row.status,
        currency: row.currency,
        amountRials: row.totalAmount.toString(),
        paymentStatus: paid ? 'PAID' : intent?.status ?? 'NOT_STARTED',
        paidAt: intent?.succeededAt?.toISOString() ?? null,
        providerReference: intent?.attempts[0]?.providerReferenceId ?? null,
        createdAt: row.createdAt.toISOString(),
      };
    });

    const [settlements, payoutRequests] = await Promise.all([
      this.loadSettlements(store.id),
      this.loadPayouts(store.id),
    ]);

    const paidAmount = sellerOrders.reduce((sum, row) => sum + (row.order.paymentIntent?.status === 'SUCCEEDED' ? row.totalAmount : 0n), 0n);
    const pendingAmount = sellerOrders.reduce((sum, row) => sum + (row.order.paymentIntent?.status !== 'SUCCEEDED' ? row.totalAmount : 0n), 0n);

    const sumBy = (statuses: string[]) => settlements
      .filter((s) => statuses.includes(s.status))
      .reduce((sum, s) => sum + BigInt(s.netAmountRials), 0n);
    const grossSettled = settlements.reduce((sum, s) => sum + BigInt(s.grossAmountRials), 0n);
    const commissionTotal = settlements.reduce((sum, s) => sum + BigInt(s.commissionRials), 0n);
    const netTotal = settlements.reduce((sum, s) => sum + BigInt(s.netAmountRials), 0n);
    const paidOut = sumBy(['PAID']);
    const readyNet = sumBy(['READY']);
    const openPayouts = payoutRequests
      .filter((p) => OPEN_PAYOUT_STATUSES.includes(p.status))
      .reduce((sum, p) => sum + BigInt(p.amountRials), 0n);
    const completedPayouts = payoutRequests
      .filter((p) => p.status === 'PAID')
      .reduce((sum, p) => sum + BigInt(p.amountRials), 0n);
    const available = readyNet - openPayouts > 0n ? readyNet - openPayouts : 0n;

    return {
      storeName: store.name,
      currency: 'IRR',
      summary: {
        orderCount: sellerOrders.length,
        paidOrderCount: rows.filter((row) => row.paymentStatus === 'PAID').length,
        pendingOrderCount: rows.filter((row) => row.paymentStatus !== 'PAID').length,
        paidAmountRials: paidAmount.toString(),
        pendingAmountRials: pendingAmount.toString(),
        grossSettledRials: grossSettled.toString(),
        commissionRials: commissionTotal.toString(),
        netRevenueRials: netTotal.toString(),
        paidOutRials: paidOut.toString(),
        completedPayoutsRials: completedPayouts.toString(),
        availableForPayoutRials: available.toString(),
        openPayoutRequestsRials: openPayouts.toString(),
        settlementCount: settlements.length,
        payoutRequestCount: payoutRequests.length,
        payoutStatus: settlements.length > 0 ? 'SETTLEMENT_LEDGER_ACTIVE' : 'NO_SETTLEMENTS_YET',
      },
      rows,
      settlements,
      payoutRequests,
      note: 'فروش و درآمد بر پایه سفارش‌های تکمیل‌شده و دفترکل تسویه فروشنده محاسبه می‌شود. درخواست تسویه فقط ثبت درخواست است و انتقال بانکی توسط مدیریت انجام می‌شود.',
    };
  }

  @Get('payout-requests')
  async listPayoutRequests(@CurrentOrganization() organization: OrganizationPrincipal) {
    const store = await this.storeFor(organization);
    return { items: await this.loadPayouts(store.id) };
  }

  @Post('payout-requests')
  async createPayoutRequest(
    @CurrentOrganization() organization: OrganizationPrincipal,
    @Req() req: AuthenticatedRequest,
    @Body() body: { amountRials?: unknown; note?: unknown },
  ) {
    const store = await this.storeFor(organization);
    if (!PAYOUT_ROLES.includes(organization.role as (typeof PAYOUT_ROLES)[number])) {
      throw new ForbiddenException('Your organization role cannot request payouts.');
    }
    const rawAmount = typeof body?.amountRials === 'number' ? String(body.amountRials) : String(body?.amountRials ?? '').trim();
    if (!/^\d{1,15}$/.test(rawAmount)) throw new BadRequestException('مبلغ درخواست تسویه باید عددی صحیح به ریال باشد.');
    const amount = BigInt(rawAmount);
    if (amount <= 0n) throw new BadRequestException('مبلغ درخواست تسویه باید بزرگ‌تر از صفر باشد.');
    const note = typeof body?.note === 'string' ? body.note.trim().slice(0, 1000) : null;
    const userId = req.auth!.user.id;

    const result = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`seller-payout:${store.id}`}, 0))`;
      const settled = await tx.$queryRaw<Array<{ ready: bigint | null }>>`
        SELECT COALESCE(SUM("netAmountRials"), 0)::bigint AS ready
        FROM seller_settlements
        WHERE "storeId" = ${store.id}::uuid AND status = 'READY'
      `;
      const reserved = await tx.$queryRaw<Array<{ open: bigint | null }>>`
        SELECT COALESCE(SUM("amountRials"), 0)::bigint AS open
        FROM seller_payout_requests
        WHERE "storeId" = ${store.id}::uuid AND status IN ('PENDING', 'APPROVED')
      `;
      const available = (settled[0]?.ready ?? 0n) - (reserved[0]?.open ?? 0n);
      if (amount > available) {
        throw new ConflictException('مبلغ درخواستی از موجودی قابل تسویه بیشتر است.');
      }
      const inserted = await tx.$queryRaw<PayoutRow[]>`
        INSERT INTO seller_payout_requests (id, "storeId", "requestedById", "amountRials", currency, status, note, "createdAt", "updatedAt")
        VALUES (gen_random_uuid(), ${store.id}::uuid, ${userId}::uuid, ${amount}::bigint, 'IRR', 'PENDING', ${note}, NOW(), NOW())
        RETURNING id, "amountRials", currency, status, note, "adminNote", "payoutReference", "createdAt", "updatedAt"
      `;
      return { message: 'درخواست تسویه ثبت شد و در انتظار بررسی مدیریت است.', request: this.mapPayout(inserted[0]!) };
    });

    await this.notifications.notifyPlatformStaff(
      {
        type: 'SETTLEMENT_REQUESTED',
        title: `درخواست تسویه جدید از ${store.name}`,
        body: `مبلغ درخواستی: ${rawAmount} ریال`,
        link: '/admin/finance/seller-settlements',
        data: { payoutRequestId: result.request.id, storeId: store.id, amountRials: rawAmount },
      },
      ['FINANCE', 'ADMIN', 'SUPER_ADMIN'],
    );
    return result;
  }
}
