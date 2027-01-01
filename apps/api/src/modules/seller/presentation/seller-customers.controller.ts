import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { SessionAuthGuard, type AuthenticatedRequest } from '../../auth/application/session-auth.guard.js';
import { SellerContextService } from '../application/seller-context.service.js';

@Controller('seller/customers')
@UseGuards(SessionAuthGuard)
export class SellerCustomersController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly context: SellerContextService,
  ) {}

  @Get()
  async list(@Req() req: AuthenticatedRequest) {
    const ctx = await this.context.requireStore(req.auth!.user.id, { allowAnyOrganizationStatus: true, roles: SellerContextService.storeManagerRoles });
    const orders = await this.prisma.sellerOrder.findMany({
      where: { storeId: ctx.store.id, status: { notIn: ['CANCELLED', 'REJECTED'] } },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, totalAmount: true, createdAt: true, status: true,
        order: {
          select: {
            buyerOrganization: { select: { id: true, name: true, type: true } },
            shippingAddressSnapshot: true,
          },
        },
      },
    });

    const byOrg = new Map<string, {
      organizationId: string; name: string; type: string; ordersCount: number;
      totalSpentRials: bigint; lastOrderAt: Date; cities: Set<string>;
    }>();
    for (const row of orders) {
      const org = row.order.buyerOrganization;
      let item = byOrg.get(org.id);
      if (!item) {
        item = { organizationId: org.id, name: org.name, type: org.type, ordersCount: 0, totalSpentRials: 0n, lastOrderAt: row.createdAt, cities: new Set<string>() };
        byOrg.set(org.id, item);
      }
      item.ordersCount += 1;
      item.totalSpentRials += row.totalAmount;
      if (row.createdAt > item.lastOrderAt) item.lastOrderAt = row.createdAt;
      const snapshot = row.order.shippingAddressSnapshot as Record<string, unknown> | null;
      if (snapshot && typeof snapshot.city === 'string' && snapshot.city.trim()) item.cities.add(snapshot.city.trim());
    }

    const now = Date.now();
    const items = [...byOrg.values()]
      .map((item) => {
        const status = item.ordersCount >= 2 ? 'repeat' : (now - item.lastOrderAt.getTime()) <= 90 * 24 * 60 * 60 * 1000 ? 'new' : 'inactive';
        return {
          organizationId: item.organizationId,
          name: item.name,
          type: item.type,
          ordersCount: item.ordersCount,
          totalSpentRials: item.totalSpentRials.toString(),
          lastOrderAt: item.lastOrderAt.toISOString(),
          city: [...item.cities][0] ?? null,
          status,
        };
      })
      .sort((a, b) => new Date(b.lastOrderAt).getTime() - new Date(a.lastOrderAt).getTime());

    return {
      summary: {
        totalCustomers: items.length,
        repeatCustomers: items.filter((i) => i.status === 'repeat').length,
        newCustomers: items.filter((i) => i.status === 'new').length,
        inactiveCustomers: items.filter((i) => i.status === 'inactive').length,
      },
      items,
    };
  }
}
