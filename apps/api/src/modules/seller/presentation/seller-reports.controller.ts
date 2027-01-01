import { BadRequestException, Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { SessionAuthGuard, type AuthenticatedRequest } from '../../auth/application/session-auth.guard.js';
import { SellerContextService } from '../application/seller-context.service.js';

const EXCLUDED_ORDER_STATUSES = ['CANCELLED', 'REJECTED'] as const;

@Controller('seller/reports')
@UseGuards(SessionAuthGuard)
export class SellerReportsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly context: SellerContextService,
  ) {}

  private parseRange(from?: string, to?: string) {
    const toDate = to ? new Date(to) : new Date();
    const fromDate = from ? new Date(from) : new Date(toDate.getTime() - 90 * 24 * 60 * 60 * 1000);
    if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime())) throw new BadRequestException('بازه تاریخ معتبر نیست.');
    if (fromDate > toDate) throw new BadRequestException('تاریخ شروع نباید بعد از تاریخ پایان باشد.');
    return { fromDate, toDate };
  }

  private async categoryBreakdown(storeId: string, createdAt?: { gte: Date; lte: Date }) {
    const items = await this.prisma.orderItem.findMany({
      where: {
        sellerOrder: {
          storeId,
          status: { notIn: [...EXCLUDED_ORDER_STATUSES] },
          ...(createdAt ? { createdAt } : {}),
        },
      },
      select: {
        quantity: true,
        lineTotalAmount: true,
        offer: {
          select: {
            product: {
              select: {
                categories: { where: { isPrimary: true }, take: 1, select: { category: { select: { id: true, name: true, slug: true } } } },
              },
            },
          },
        },
      },
    });
    const map = new Map<string, { id: string; name: string; slug: string; quantity: number; revenueRials: bigint }>();
    let totalRevenue = 0n;
    for (const item of items) {
      const cat = item.offer.product.categories[0]?.category ?? { id: 'uncategorized', name: 'بدون دسته‌بندی', slug: 'uncategorized' };
      const key = cat.id;
      const row = map.get(key) ?? { id: cat.id, name: cat.name, slug: cat.slug, quantity: 0, revenueRials: 0n };
      row.quantity += Number(item.quantity.toString());
      row.revenueRials += item.lineTotalAmount;
      map.set(key, row);
      totalRevenue += item.lineTotalAmount;
    }
    return {
      totalRevenue,
      rows: [...map.values()]
        .map((row) => ({
          categoryId: row.id,
          name: row.name,
          slug: row.slug,
          quantity: Math.round(row.quantity * 1000) / 1000,
          revenueRials: row.revenueRials.toString(),
          sharePercent: totalRevenue > 0n ? Math.round(Number((row.revenueRials * 10000n) / totalRevenue) / 100) : 0,
        }))
        .sort((a, b) => Number(BigInt(b.revenueRials) - BigInt(a.revenueRials))),
    };
  }

  @Get('sales')
  async sales(@Req() req: AuthenticatedRequest, @Query('from') from?: string, @Query('to') to?: string) {
    const ctx = await this.context.requireStore(req.auth!.user.id, { allowAnyOrganizationStatus: true, roles: SellerContextService.storeManagerRoles });
    const { fromDate, toDate } = this.parseRange(from, to);
    const orders = await this.prisma.sellerOrder.findMany({
      where: { storeId: ctx.store.id, status: { notIn: [...EXCLUDED_ORDER_STATUSES] }, createdAt: { gte: fromDate, lte: toDate } },
      orderBy: { createdAt: 'asc' },
      select: { id: true, totalAmount: true, createdAt: true, items: { select: { quantity: true } } },
    });
    const revenue = orders.reduce((sum, o) => sum + o.totalAmount, 0n);
    const quantity = orders.reduce((sum, o) => sum + o.items.reduce((s, i) => s + Number(i.quantity.toString()), 0), 0);
    const average = orders.length > 0 ? revenue / BigInt(orders.length) : 0n;
    const breakdown = await this.categoryBreakdown(ctx.store.id, { gte: fromDate, lte: toDate });

    // Daily trend for the last up-to-14 days of the selected range.
    const trendDays = 14;
    const trendStart = new Date(Math.max(fromDate.getTime(), toDate.getTime() - (trendDays - 1) * 24 * 60 * 60 * 1000));
    const buckets = new Map<string, { revenueRials: bigint; ordersCount: number }>();
    for (let i = 0; i < trendDays; i++) {
      const d = new Date(trendStart.getTime() + i * 24 * 60 * 60 * 1000);
      buckets.set(d.toISOString().slice(0, 10), { revenueRials: 0n, ordersCount: 0 });
    }
    for (const order of orders) {
      const key = order.createdAt.toISOString().slice(0, 10);
      const bucket = buckets.get(key);
      if (bucket) {
        bucket.revenueRials += order.totalAmount;
        bucket.ordersCount += 1;
      }
    }
    return {
      range: { from: fromDate.toISOString(), to: toDate.toISOString() },
      summary: {
        ordersCount: orders.length,
        totalQuantity: Math.round(quantity * 1000) / 1000,
        revenueRials: revenue.toString(),
        averageOrderRials: average.toString(),
      },
      byCategory: breakdown.rows,
      trend: [...buckets.entries()].map(([date, v]) => ({ date, revenueRials: v.revenueRials.toString(), ordersCount: v.ordersCount })),
    };
  }

  @Get('revenue')
  async revenue(@Req() req: AuthenticatedRequest) {
    const ctx = await this.context.requireStore(req.auth!.user.id, { allowAnyOrganizationStatus: true, roles: SellerContextService.storeManagerRoles });
    const [orders, settlements, breakdown] = await Promise.all([
      this.prisma.sellerOrder.findMany({
        where: { storeId: ctx.store.id, status: { notIn: [...EXCLUDED_ORDER_STATUSES] } },
        select: { totalAmount: true },
      }),
      this.prisma.sellerSettlement.findMany({
        where: { storeId: ctx.store.id },
        select: { status: true, grossAmountRials: true, commissionRials: true, netAmountRials: true, paidAt: true, createdAt: true },
      }),
      this.categoryBreakdown(ctx.store.id),
    ]);
    const grossSales = orders.reduce((sum, o) => sum + o.totalAmount, 0n);
    const sumBy = (rows: typeof settlements, pick: (r: (typeof settlements)[number]) => bigint) => rows.reduce((sum, r) => sum + pick(r), 0n);
    const paid = settlements.filter((s) => s.status === 'PAID');
    const ready = settlements.filter((s) => s.status === 'READY');
    const review = settlements.filter((s) => s.status === 'REVIEW');
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const monthOrders = await this.prisma.sellerOrder.findMany({
      where: { storeId: ctx.store.id, status: { notIn: [...EXCLUDED_ORDER_STATUSES] }, createdAt: { gte: monthStart } },
      select: { totalAmount: true },
    });
    const monthRevenue = monthOrders.reduce((sum, o) => sum + o.totalAmount, 0n);
    return {
      summary: {
        ordersCount: orders.length,
        grossSalesRials: grossSales.toString(),
        monthRevenueRials: monthRevenue.toString(),
        settledNetRials: sumBy(settlements, (s) => s.netAmountRials).toString(),
        commissionRials: sumBy(settlements, (s) => s.commissionRials).toString(),
        paidOutRials: sumBy(paid, (s) => s.netAmountRials).toString(),
        readyForPayoutRials: sumBy(ready, (s) => s.netAmountRials).toString(),
        needsReviewRials: sumBy(review, (s) => s.netAmountRials).toString(),
        settlementsCount: settlements.length,
      },
      byCategory: breakdown.rows,
      settlements: settlements
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .slice(0, 50)
        .map((s) => ({
          status: s.status,
          grossAmountRials: s.grossAmountRials.toString(),
          commissionRials: s.commissionRials.toString(),
          netAmountRials: s.netAmountRials.toString(),
          paidAt: s.paidAt ? s.paidAt.toISOString() : null,
          createdAt: s.createdAt.toISOString(),
        })),
    };
  }
}
