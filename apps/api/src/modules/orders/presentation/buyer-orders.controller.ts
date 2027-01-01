import { BadRequestException, Controller, Get, NotFoundException, Param, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
import { CurrentOrganization } from '../../organizations/security/organization-context.decorator.js';
import { OrganizationContextGuard, type OrganizationPrincipal } from '../../organizations/security/organization-context.guard.js';
import { SessionAuthGuard } from '../../auth/application/session-auth.guard.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

@Controller('buyer/orders')
@UseGuards(SessionAuthGuard, OrganizationContextGuard)
export class BuyerOrdersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(
    @CurrentOrganization() organization: OrganizationPrincipal,
    @Query('page') pageRaw?: string,
    @Query('pageSize') pageSizeRaw?: string,
  ) {
    if (!organization?.id) throw new BadRequestException('Organization context is required.');
    const page = Math.max(1, Number(pageRaw ?? 1) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(pageSizeRaw ?? 20) || 20));
    const where = { buyerOrganizationId: organization.id };
    const [total, items] = await this.prisma.$transaction([
      this.prisma.order.count({ where }),
      this.prisma.order.findMany({
        where,
        orderBy: { placedAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true, orderNumber: true, status: true, currency: true, subtotalAmount: true, discountAmount: true,
          shippingAmount: true, taxAmount: true, totalAmount: true, customerNote: true, placedAt: true, confirmedAt: true, cancelledAt: true,
          shippingAddressSnapshot: true,
          sellerOrders: {
            orderBy: { createdAt: 'asc' },
            select: {
              id: true, sellerOrderNumber: true, status: true, subtotalAmount: true, shippingAmount: true, discountAmount: true, taxAmount: true, totalAmount: true,
              store: { select: { name: true, slug: true } },
              items: { select: { productTitle: true, variantTitle: true, quantity: true, productUnit: true, unitPrice: true, lineTotalAmount: true } },
              shipments: { orderBy: { createdAt: 'desc' }, take: 3, select: { id: true, status: true, carrierName: true, trackingCode: true, shippedAt: true, deliveredAt: true } },
            },
          },
          paymentIntent: { select: { id: true, status: true, amountRials: true, currency: true, succeededAt: true } },
        },
      }),
    ]);
    return { items, total, page, pageSize };
  }

  @Get(':id')
  async detail(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @CurrentOrganization() organization: OrganizationPrincipal,
  ) {
    if (!organization?.id) throw new BadRequestException('Organization context is required.');
    const order = await this.prisma.order.findFirst({
      where: { id, buyerOrganizationId: organization.id },
      select: {
        id: true, orderNumber: true, status: true, currency: true, subtotalAmount: true, discountAmount: true,
        shippingAmount: true, taxAmount: true, totalAmount: true, customerNote: true, placedAt: true, confirmedAt: true, cancelledAt: true,
        shippingAddressSnapshot: true, billingAddressSnapshot: true,
        buyerOrganization: { select: { id: true, name: true, legalName: true, phone: true, email: true } },
        sellerOrders: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true, sellerOrderNumber: true, status: true, subtotalAmount: true, shippingAmount: true, discountAmount: true, taxAmount: true, totalAmount: true,
            confirmedAt: true, shippedAt: true, deliveredAt: true, completedAt: true, cancelledAt: true,
            store: { select: { name: true, slug: true, supportPhone: true, supportEmail: true } },
            items: { select: { productTitle: true, variantTitle: true, sellerSku: true, quantity: true, productUnit: true, unitPrice: true, lineTotalAmount: true } },
            statusHistory: { orderBy: { createdAt: 'asc' }, select: { fromStatus: true, toStatus: true, reason: true, createdAt: true } },
            shipments: {
              orderBy: { createdAt: 'desc' },
              select: {
                id: true, status: true, carrierName: true, carrierService: true, trackingCode: true, packageCount: true,
                shippedAt: true, deliveredAt: true, returnedAt: true, createdAt: true,
                events: { orderBy: { occurredAt: 'asc' }, select: { status: true, location: true, note: true, occurredAt: true } },
              },
            },
          },
        },
        statusHistory: { orderBy: { createdAt: 'asc' }, select: { fromStatus: true, toStatus: true, reason: true, note: true, createdAt: true } },
        paymentIntent: {
          select: {
            id: true, status: true, amountRials: true, currency: true, succeededAt: true, createdAt: true,
            attempts: {
              orderBy: { createdAt: 'desc' },
              select: { status: true, provider: true, providerReferenceId: true, failureCode: true, amountRials: true, createdAt: true, verifiedAt: true },
            },
          },
        },
      },
    });
    if (!order) throw new NotFoundException('Order not found.');
    return { ...order, invoiceNumber: `INV-${order.orderNumber}` };
  }
}
