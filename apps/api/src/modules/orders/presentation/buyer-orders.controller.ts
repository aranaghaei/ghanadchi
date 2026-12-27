import { Controller, Get, UseGuards, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { SessionAuthGuard } from '../../auth/application/session-auth.guard.js';
import { CurrentOrganization } from '../../organizations/security/organization-context.decorator.js';
import { OrganizationContextGuard, type OrganizationPrincipal } from '../../organizations/security/organization-context.guard.js';

@Controller('buyer/orders')
export class BuyerOrdersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @UseGuards(SessionAuthGuard, OrganizationContextGuard)
  async list(@CurrentOrganization() organization: OrganizationPrincipal) {
    if (!organization?.id) throw new BadRequestException('Organization context is required.');
    const orders = await this.prisma.order.findMany({
      where: { buyerOrganizationId: organization.id },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true, orderNumber: true, status: true, currency: true,
        subtotalAmount: true, discountAmount: true, shippingAmount: true,
        taxAmount: true, totalAmount: true, placedAt: true, cancelledAt: true,
        sellerOrders: { select: {
          sellerOrderNumber: true, status: true, totalAmount: true,
          store: { select: { name: true } },
          items: { select: { productTitle: true, variantTitle: true, quantity: true, productUnit: true, lineTotalAmount: true } },
        } },
        statusHistory: { orderBy: { createdAt: 'desc' }, take: 10, select: { fromStatus: true, toStatus: true, reason: true, createdAt: true } },
      },
    });
    return orders.map((order) => ({
      ...order,
      subtotalAmount: order.subtotalAmount.toString(),
      discountAmount: order.discountAmount.toString(),
      shippingAmount: order.shippingAmount.toString(),
      taxAmount: order.taxAmount.toString(),
      totalAmount: order.totalAmount.toString(),
      sellerOrders: order.sellerOrders.map((sellerOrder) => ({
        ...sellerOrder,
        totalAmount: sellerOrder.totalAmount.toString(),
        items: sellerOrder.items.map((item) => ({ ...item, quantity: item.quantity.toString(), lineTotalAmount: item.lineTotalAmount.toString() })),
      })),
      statusHistory: order.statusHistory,
    }));
  }
}
