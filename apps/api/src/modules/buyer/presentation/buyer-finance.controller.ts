import { BadRequestException, Controller, Get, NotFoundException, Param, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { SessionAuthGuard } from '../../auth/application/session-auth.guard.js';
import { CurrentOrganization } from '../../organizations/security/organization-context.decorator.js';
import { OrganizationContextGuard, type OrganizationPrincipal } from '../../organizations/security/organization-context.guard.js';

@Controller('buyer')
@UseGuards(SessionAuthGuard, OrganizationContextGuard)
export class BuyerFinanceController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('payments')
  async payments(@CurrentOrganization() org: OrganizationPrincipal) {
    if (!org?.id) throw new BadRequestException('Organization context is required.');
    const intents = await this.prisma.paymentIntent.findMany({
      where: { order: { buyerOrganizationId: org.id } },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        status: true,
        amountRials: true,
        currency: true,
        succeededAt: true,
        createdAt: true,
        order: { select: { id: true, orderNumber: true, status: true, placedAt: true } },
        attempts: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            status: true,
            provider: true,
            providerReferenceId: true,
            failureCode: true,
            amountRials: true,
            createdAt: true,
            verifiedAt: true,
          },
        },
      },
    });

    const rows = intents.map((intent) => ({
      id: intent.id,
      orderId: intent.order.id,
      orderNumber: intent.order.orderNumber,
      orderStatus: intent.order.status,
      placedAt: intent.order.placedAt,
      status: intent.status,
      amountRials: intent.amountRials.toString(),
      currency: intent.currency,
      succeededAt: intent.succeededAt,
      createdAt: intent.createdAt,
      attempts: intent.attempts.map((attempt) => ({
        ...attempt,
        amountRials: attempt.amountRials.toString(),
      })),
    }));

    const summary = {
      total: rows.length,
      successful: rows.filter((row) => row.status === 'SUCCEEDED').length,
      failed: rows.filter((row) => row.status === 'FAILED').length,
      pending: rows.filter((row) => ['PENDING', 'PROCESSING', 'REQUIRES_RECONCILIATION'].includes(row.status)).length,
      paidAmountRials: rows
        .filter((row) => row.status === 'SUCCEEDED')
        .reduce((sum, row) => sum + BigInt(row.amountRials), 0n)
        .toString(),
    };

    return { currency: 'IRR', summary, items: rows };
  }

  @Get('invoices')
  async invoices(@CurrentOrganization() org: OrganizationPrincipal) {
    if (!org?.id) throw new BadRequestException('Organization context is required.');
    const orders = await this.prisma.order.findMany({
      where: { buyerOrganizationId: org.id },
      orderBy: { placedAt: 'desc' },
      take: 100,
      select: {
        id: true,
        orderNumber: true,
        status: true,
        currency: true,
        subtotalAmount: true,
        discountAmount: true,
        shippingAmount: true,
        taxAmount: true,
        totalAmount: true,
        placedAt: true,
        paymentIntent: { select: { status: true, succeededAt: true, amountRials: true } },
        sellerOrders: {
          select: {
            store: { select: { name: true } },
            _count: { select: { items: true } },
          },
        },
      },
    });
    return {
      items: orders.map((order) => ({
        id: order.id,
        invoiceNumber: `INV-${order.orderNumber}`,
        orderId: order.id,
        orderNumber: order.orderNumber,
        orderStatus: order.status,
        paymentStatus: order.paymentIntent?.status ?? 'UNPAID',
        paidAt: order.paymentIntent?.succeededAt ?? null,
        currency: order.currency,
        subtotalRials: order.subtotalAmount.toString(),
        discountRials: order.discountAmount.toString(),
        shippingRials: order.shippingAmount.toString(),
        taxRials: order.taxAmount.toString(),
        totalRials: order.totalAmount.toString(),
        issuedAt: order.placedAt,
        itemCount: order.sellerOrders.reduce((sum, sellerOrder) => sum + sellerOrder._count.items, 0),
        sellers: order.sellerOrders.map((sellerOrder) => sellerOrder.store.name),
      })),
    };
  }

  @Get('invoices/:orderId')
  async invoice(
    @Param('orderId', new ParseUUIDPipe({ version: '4' })) orderId: string,
    @CurrentOrganization() org: OrganizationPrincipal,
  ) {
    if (!org?.id) throw new BadRequestException('Organization context is required.');
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, buyerOrganizationId: org.id },
      select: {
        id: true,
        orderNumber: true,
        status: true,
        currency: true,
        subtotalAmount: true,
        discountAmount: true,
        shippingAmount: true,
        taxAmount: true,
        totalAmount: true,
        placedAt: true,
        confirmedAt: true,
        shippingAddressSnapshot: true,
        billingAddressSnapshot: true,
        buyerOrganization: {
          select: {
            id: true,
            name: true,
            legalName: true,
            nationalId: true,
            registrationNo: true,
            economicCode: true,
            email: true,
            phone: true,
          },
        },
        paymentIntent: {
          select: {
            id: true,
            status: true,
            amountRials: true,
            currency: true,
            succeededAt: true,
            attempts: {
              orderBy: { createdAt: 'desc' },
              select: { status: true, provider: true, providerReferenceId: true, verifiedAt: true, failureCode: true },
            },
          },
        },
        sellerOrders: {
          orderBy: { createdAt: 'asc' },
          select: {
            sellerOrderNumber: true,
            status: true,
            subtotalAmount: true,
            discountAmount: true,
            shippingAmount: true,
            taxAmount: true,
            totalAmount: true,
            store: { select: { name: true, supportEmail: true, supportPhone: true } },
            items: {
              select: {
                productTitle: true,
                variantTitle: true,
                sellerSku: true,
                quantity: true,
                productUnit: true,
                unitPrice: true,
                discountAmount: true,
                taxAmount: true,
                lineTotalAmount: true,
              },
            },
          },
        },
      },
    });
    if (!order) throw new NotFoundException('فاکتور مورد نظر یافت نشد.');
    const successfulAttempt = order.paymentIntent?.attempts.find((attempt) => attempt.status === 'SUCCEEDED') ?? null;
    return {
      invoiceNumber: `INV-${order.orderNumber}`,
      issuedAt: order.placedAt,
      currency: order.currency,
      status: order.status,
      buyer: order.buyerOrganization,
      shippingAddress: order.shippingAddressSnapshot,
      billingAddress: order.billingAddressSnapshot,
      payment: {
        status: order.paymentIntent?.status ?? 'UNPAID',
        amountRials: order.paymentIntent?.amountRials.toString() ?? order.totalAmount.toString(),
        paidAt: order.paymentIntent?.succeededAt ?? null,
        method: successfulAttempt?.provider ?? order.paymentIntent?.attempts[0]?.provider ?? null,
        reference: successfulAttempt?.providerReferenceId ?? null,
      },
      totals: {
        subtotalRials: order.subtotalAmount.toString(),
        discountRials: order.discountAmount.toString(),
        shippingRials: order.shippingAmount.toString(),
        taxRials: order.taxAmount.toString(),
        totalRials: order.totalAmount.toString(),
      },
      sellers: order.sellerOrders.map((sellerOrder) => ({
        sellerOrderNumber: sellerOrder.sellerOrderNumber,
        status: sellerOrder.status,
        store: sellerOrder.store,
        totals: {
          subtotalRials: sellerOrder.subtotalAmount.toString(),
          discountRials: sellerOrder.discountAmount.toString(),
          shippingRials: sellerOrder.shippingAmount.toString(),
          taxRials: sellerOrder.taxAmount.toString(),
          totalRials: sellerOrder.totalAmount.toString(),
        },
        items: sellerOrder.items.map((item) => ({
          ...item,
          quantity: item.quantity.toString(),
          unitPrice: item.unitPrice.toString(),
          discountAmount: item.discountAmount.toString(),
          taxAmount: item.taxAmount.toString(),
          lineTotalAmount: item.lineTotalAmount.toString(),
        })),
      })),
    };
  }
}
