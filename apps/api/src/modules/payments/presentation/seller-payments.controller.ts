import { BadRequestException, Controller, ForbiddenException, Get, NotFoundException, UseGuards } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { SessionAuthGuard } from '../../auth/application/session-auth.guard.js';
import { CurrentOrganization } from '../../organizations/security/organization-context.decorator.js';
import { OrganizationContextGuard, type OrganizationPrincipal } from '../../organizations/security/organization-context.guard.js';

const SELLER_ROLES = ['OWNER', 'ADMIN', 'SELLER_MANAGER', 'FINANCE_MANAGER'] as const;

@Controller('seller/payments')
@UseGuards(SessionAuthGuard, OrganizationContextGuard)
export class SellerPaymentsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async overview(@CurrentOrganization() organization: OrganizationPrincipal) {
    if (!organization?.id) throw new BadRequestException('Organization context is required.');
    if (!SELLER_ROLES.includes(organization.role as (typeof SELLER_ROLES)[number])) {
      throw new ForbiddenException('Your organization role cannot view seller financial information.');
    }
    const store = await this.prisma.sellerStore.findUnique({
      where: { organizationId: organization.id },
      select: { id: true, status: true, name: true },
    });
    if (!store || store.status !== 'ACTIVE') throw new NotFoundException('An active seller store was not found.');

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

    const paidAmount = sellerOrders.reduce((sum, row) => sum + (row.order.paymentIntent?.status === 'SUCCEEDED' ? row.totalAmount : 0n), 0n);
    const pendingAmount = sellerOrders.reduce((sum, row) => sum + (row.order.paymentIntent?.status !== 'SUCCEEDED' ? row.totalAmount : 0n), 0n);
    return {
      storeName: store.name,
      currency: 'IRR',
      summary: {
        orderCount: sellerOrders.length,
        paidOrderCount: rows.filter((row) => row.paymentStatus === 'PAID').length,
        pendingOrderCount: rows.filter((row) => row.paymentStatus !== 'PAID').length,
        paidAmountRials: paidAmount.toString(),
        pendingAmountRials: pendingAmount.toString(),
        payoutStatus: 'NOT_IMPLEMENTED',
      },
      rows,
      note: 'پرداخت سفارش از درگاه ثبت و تأیید می‌شود؛ تسویه بانکی با فروشنده هنوز در این سرویس پیاده‌سازی نشده است.',
    };
  }
}
