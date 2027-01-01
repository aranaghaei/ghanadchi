import { BadRequestException, ConflictException, Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { NotificationsService } from '../../notifications/application/notifications.service.js';

type SettlementRow = {
  id: string; sellerOrderId: string; orderNumber: string; sellerOrderNumber: string;
  storeName: string; currency: string; grossAmountRials: bigint; commissionBps: number;
  commissionRials: bigint; netAmountRials: bigint; status: string; payoutReference: string | null;
  payoutNote: string | null; createdAt: Date; paidAt: Date | null;
};

@Injectable()
export class SellerSettlementService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly notifications?: NotificationsService,
  ) {}

  private commissionBps(): number {
    const raw = process.env.PLATFORM_COMMISSION_BPS;
    if (raw === undefined || raw.trim() === '') throw new ConflictException('PLATFORM_COMMISSION_BPS must be configured before settlement generation.');
    if (!/^(0|[1-9][0-9]{0,4})$/.test(raw) || Number(raw) > 10_000) throw new BadRequestException('PLATFORM_COMMISSION_BPS must be an integer from 0 to 10000.');
    return Number(raw);
  }

  async generateReady(actorUserId: string) {
    const bps = this.commissionBps();
    const inserted = await this.prisma.$executeRaw`
      INSERT INTO seller_settlements ("sellerOrderId", "orderId", "storeId", currency, "grossAmountRials", "commissionBps", "commissionRials", "netAmountRials", status, "createdByUserId")
      SELECT so.id, so."orderId", so."storeId", so.currency, so."totalAmount", ${bps},
        FLOOR(so."totalAmount"::numeric * ${bps}::numeric / 10000)::bigint,
        so."totalAmount" - FLOOR(so."totalAmount"::numeric * ${bps}::numeric / 10000)::bigint, 'READY', ${actorUserId}::uuid
      FROM seller_orders so
      JOIN orders o ON o.id = so."orderId"
      JOIN payment_intents pi ON pi."orderId" = o.id AND pi.status = 'SUCCEEDED'
      WHERE so.status = 'COMPLETED' AND so."totalAmount" >= 0
      ON CONFLICT ("sellerOrderId") DO NOTHING
    `;
    return { createdCount: inserted, commissionBps: bps, currency: 'IRR', status: 'READY', note: 'Only completed seller orders with a successful payment are snapshotted; existing settlements are immutable and skipped.' };
  }

  async list(input?: { status?: string; limit?: string }) {
    const allowed = ['READY', 'PAID', 'REVIEW'];
    if (input?.status && !allowed.includes(input.status)) throw new BadRequestException('Invalid settlement status.');
    const limit = input?.limit === undefined ? 50 : Number(input.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new BadRequestException('Limit must be between 1 and 100.');
    const rows = await this.prisma.$queryRaw<SettlementRow[]>`
      SELECT ss.id, ss."sellerOrderId", o."orderNumber", so."sellerOrderNumber", st.name AS "storeName", ss.currency,
        ss."grossAmountRials", ss."commissionBps", ss."commissionRials", ss."netAmountRials", ss.status,
        ss."payoutReference", ss."payoutNote", ss."createdAt", ss."paidAt"
      FROM seller_settlements ss JOIN seller_orders so ON so.id = ss."sellerOrderId"
      JOIN orders o ON o.id = ss."orderId" JOIN seller_stores st ON st.id = ss."storeId"
      WHERE (${input?.status ?? null}::text IS NULL OR ss.status = ${input?.status ?? null})
      ORDER BY ss."createdAt" DESC LIMIT ${limit}
    `;
    const totals = await this.prisma.$queryRaw<Array<{ status: string; count: bigint; gross: bigint; fee: bigint; net: bigint }>>`
      SELECT status, COUNT(*)::bigint AS count, COALESCE(SUM("grossAmountRials"),0)::bigint AS gross,
        COALESCE(SUM("commissionRials"),0)::bigint AS fee, COALESCE(SUM("netAmountRials"),0)::bigint AS net
      FROM seller_settlements GROUP BY status ORDER BY status
    `;
    return { currency: 'IRR', rows: rows.map((row) => ({ ...row, grossAmountRials: row.grossAmountRials.toString(), commissionRials: row.commissionRials.toString(), netAmountRials: row.netAmountRials.toString(), createdAt: row.createdAt.toISOString(), paidAt: row.paidAt?.toISOString() ?? null })), totals: totals.map((row) => ({ status: row.status, count: row.count.toString(), grossAmountRials: row.gross.toString(), commissionRials: row.fee.toString(), netAmountRials: row.net.toString() })) };
  }

  async markPaid(input: { settlementId: string; actorUserId: string; payoutReference: string; note: string }) {
    const reference = input.payoutReference.trim();
    const note = input.note.trim();
    if (reference.length < 4 || reference.length > 160) throw new BadRequestException('A valid external payout reference is required.');
    if (note.length < 10 || note.length > 1000) throw new BadRequestException('Payout note must contain 10–1000 characters.');
    const updated = await this.prisma.$queryRaw<SettlementRow[]>`
      UPDATE seller_settlements SET status = 'PAID', "payoutReference" = ${reference}, "payoutNote" = ${note},
        "paidByUserId" = ${input.actorUserId}::uuid, "paidAt" = NOW(), "updatedAt" = NOW()
      WHERE id = ${input.settlementId}::uuid AND status = 'READY'
      RETURNING id, "sellerOrderId", ''::text AS "orderNumber", ''::text AS "sellerOrderNumber", ''::text AS "storeName", currency,
        "grossAmountRials", "commissionBps", "commissionRials", "netAmountRials", status, "payoutReference", "payoutNote", "createdAt", "paidAt"
    `;
    if (!updated.length) throw new ConflictException('Settlement not found or is no longer in READY status.');
    if (this.notifications) {
      try {
        const storeRows = await this.prisma.$queryRaw<Array<{ organizationId: string }>>`
          SELECT st."organizationId" FROM seller_settlements ss JOIN seller_stores st ON st.id = ss."storeId"
          WHERE ss.id = ${input.settlementId}::uuid
        `;
        const organizationId = storeRows[0]?.organizationId;
        if (organizationId) {
          await this.notifications.notifyOrganization(
            organizationId,
            {
              type: 'SETTLEMENT_STATUS_CHANGED',
              title: 'تسویه فروشنده پرداخت شد',
              body: `کد پیگیری پرداخت: ${reference}`,
              link: '/seller/payments',
              data: { settlementId: input.settlementId, status: 'PAID', payoutReference: reference },
            },
            ['OWNER', 'ADMIN', 'FINANCE_MANAGER'],
          );
        }
      } catch {
        // Notification failures must not change the settlement result.
      }
    }
    return { id: updated[0].id, status: updated[0].status, payoutReference: updated[0].payoutReference, paidAt: updated[0].paidAt?.toISOString() ?? null, netAmountRials: updated[0].netAmountRials.toString() };
  }
}
