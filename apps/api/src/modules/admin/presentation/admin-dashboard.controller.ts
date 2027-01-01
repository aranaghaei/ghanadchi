import { Controller, Get, UseGuards } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { SessionAuthGuard } from '../../auth/application/session-auth.guard.js';
import { PlatformPermissionsGuard } from '../security/platform-permissions.guard.js';
import { RequirePlatformPermissions } from '../security/platform-permissions.decorator.js';

@Controller('admin')
@UseGuards(SessionAuthGuard, PlatformPermissionsGuard)
export class AdminDashboardController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('dashboard')
  @RequirePlatformPermissions('admin:dashboard')
  async dashboard() {
    const [
      totalUsers,
      activeUsers,
      suspendedUsers,
      buyerOrganizations,
      totalSellers,
      activeSellers,
      totalProducts,
      activeProducts,
      totalOrders,
      pendingOrders,
      salesAggregate,
      paymentAttempts,
      ticketsByStatus,
      pendingVerifications,
      pendingProducts,
      pendingRefunds,
      openPayouts,
      recentOrders,
      recentTickets,
    ] = await Promise.all([
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.user.count({ where: { deletedAt: null, status: 'ACTIVE' } }),
      this.prisma.user.count({ where: { deletedAt: null, status: 'SUSPENDED' } }),
      this.prisma.organization.count({ where: { deletedAt: null, store: { is: null } } }),
      this.prisma.sellerStore.count(),
      this.prisma.sellerStore.count({ where: { status: 'ACTIVE' } }),
      this.prisma.product.count({ where: { deletedAt: null } }),
      this.prisma.product.count({ where: { deletedAt: null, status: 'ACTIVE' } }),
      this.prisma.order.count(),
      this.prisma.order.count({ where: { status: 'PENDING_CONFIRMATION' } }),
      this.prisma.paymentAttempt.aggregate({ where: { status: 'SUCCEEDED' }, _sum: { amountRials: true } }),
      this.prisma.paymentAttempt.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.supportTicket.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.verificationCase.count({ where: { status: { in: ['PENDING', 'UNDER_REVIEW'] } } }),
      this.prisma.product.count({ where: { deletedAt: null, status: 'PENDING_REVIEW' } }),
      this.prisma.paymentRefundRequest.count({ where: { status: { in: ['REQUESTED', 'APPROVED', 'PROCESSING', 'MANUAL_REVIEW'] } } }),
      this.prisma.$queryRaw<Array<{ count: bigint; amount: bigint }>>`
        SELECT COUNT(*)::bigint AS count, COALESCE(SUM("amountRials"), 0)::bigint AS amount
        FROM seller_payout_requests WHERE status IN ('PENDING', 'APPROVED')
      `,
      this.prisma.order.findMany({
        orderBy: { placedAt: 'desc' },
        take: 8,
        select: {
          id: true,
          orderNumber: true,
          status: true,
          totalAmount: true,
          currency: true,
          placedAt: true,
          buyerOrganization: { select: { name: true } },
          paymentIntent: { select: { status: true } },
        },
      }),
      this.prisma.supportTicket.findMany({
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: { id: true, ticketNumber: true, audience: true, subject: true, status: true, priority: true, createdAt: true },
      }),
    ]);

    const countByStatus = (rows: Array<{ status: string; _count: { _all: number } }>, status: string) =>
      rows.find((row) => row.status === status)?._count._all ?? 0;

    return {
      users: { total: totalUsers, active: activeUsers, suspended: suspendedUsers },
      buyers: { organizations: buyerOrganizations },
      sellers: { total: totalSellers, active: activeSellers, pendingVerification: pendingVerifications },
      products: { total: totalProducts, active: activeProducts, pendingReview: pendingProducts },
      orders: { total: totalOrders, pending: pendingOrders },
      sales: { totalRials: (salesAggregate._sum.amountRials ?? 0n).toString(), currency: 'IRR' },
      payments: {
        successful: countByStatus(paymentAttempts, 'SUCCEEDED'),
        failed: countByStatus(paymentAttempts, 'FAILED'),
        pending: countByStatus(paymentAttempts, 'PENDING') + countByStatus(paymentAttempts, 'INITIATING') + countByStatus(paymentAttempts, 'VERIFYING'),
        unknown: countByStatus(paymentAttempts, 'UNKNOWN'),
      },
      tickets: {
        open: countByStatus(ticketsByStatus, 'OPEN'),
        inProgress: countByStatus(ticketsByStatus, 'IN_PROGRESS'),
        closed: countByStatus(ticketsByStatus, 'CLOSED'),
        total: ticketsByStatus.reduce((sum, row) => sum + row._count._all, 0),
      },
      finance: {
        pendingVerifications,
        pendingRefunds,
        pendingPayouts: Number(openPayouts[0]?.count ?? 0n),
        pendingPayoutAmountRials: (openPayouts[0]?.amount ?? 0n).toString(),
      },
      recentOrders: recentOrders.map((order) => ({
        ...order,
        totalAmount: order.totalAmount.toString(),
        paymentStatus: order.paymentIntent?.status ?? null,
      })),
      recentTickets,
    };
  }
}
