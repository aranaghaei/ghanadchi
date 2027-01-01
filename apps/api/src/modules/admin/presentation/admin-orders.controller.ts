import { BadRequestException, Controller, Get, NotFoundException, Param, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { Prisma } from '../../../infrastructure/database/generated/client.js';
import { SessionAuthGuard } from '../../auth/application/session-auth.guard.js';
import { PlatformPermissionsGuard } from '../security/platform-permissions.guard.js';
import { RequirePlatformPermissions } from '../security/platform-permissions.decorator.js';

const ORDER_STATUSES = [
  'PENDING_CONFIRMATION',
  'CONFIRMED',
  'PROCESSING',
  'PARTIALLY_SHIPPED',
  'SHIPPED',
  'PARTIALLY_COMPLETED',
  'COMPLETED',
  'CANCELLED',
  'REJECTED',
] as const;
const PAYMENT_STATUSES = [
  'PENDING',
  'PROCESSING',
  'SUCCEEDED',
  'FAILED',
  'CANCELLED',
  'EXPIRED',
  'REQUIRES_RECONCILIATION',
] as const;

@Controller('admin/orders')
@UseGuards(SessionAuthGuard, PlatformPermissionsGuard)
export class AdminOrdersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequirePlatformPermissions('operations:manage')
  async list(
    @Query('status') status?: string,
    @Query('paymentStatus') paymentStatus?: string,
    @Query('search') search?: string,
    @Query('problem') problem?: string,
    @Query('page') pageRaw?: string,
    @Query('limit') limitRaw?: string,
  ) {
    if (status && !ORDER_STATUSES.includes(status as (typeof ORDER_STATUSES)[number])) {
      throw new BadRequestException('وضعیت سفارش معتبر نیست.');
    }
    if (paymentStatus && !PAYMENT_STATUSES.includes(paymentStatus as (typeof PAYMENT_STATUSES)[number])) {
      throw new BadRequestException('وضعیت پرداخت معتبر نیست.');
    }
    const page = Math.max(1, Number(pageRaw ?? 1) || 1);
    const limit = Math.min(100, Math.max(1, Number(limitRaw ?? 20) || 20));
    const where: Prisma.OrderWhereInput = {
      ...(status ? { status: status as (typeof ORDER_STATUSES)[number] } : {}),
      ...(paymentStatus ? { paymentIntent: { is: { status: paymentStatus as (typeof PAYMENT_STATUSES)[number] } } } : {}),
      ...(search
        ? {
            OR: [
              { orderNumber: { contains: search.trim(), mode: 'insensitive' } },
              { buyerOrganization: { name: { contains: search.trim(), mode: 'insensitive' } } },
            ],
          }
        : {}),
    };
    if (problem === 'true' || problem === '1') {
      const staleBefore = new Date(Date.now() - 30 * 60 * 1000);
      where.AND = [
        ...(Array.isArray(where.AND) ? where.AND : where.AND ? [where.AND] : []),
        {
          OR: [
            { status: { in: ['CANCELLED', 'REJECTED'] } },
            { paymentIntent: { is: { status: { in: ['FAILED', 'REQUIRES_RECONCILIATION'] } } } },
            { AND: [{ status: 'PENDING_CONFIRMATION' }, { placedAt: { lt: staleBefore } }] },
            { sellerOrders: { some: { shipments: { some: { status: { in: ['FAILED', 'RETURNED'] } } } } } },
          ],
        },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        orderBy: { placedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          orderNumber: true,
          status: true,
          currency: true,
          totalAmount: true,
          placedAt: true,
          confirmedAt: true,
          cancelledAt: true,
          buyerOrganization: { select: { id: true, name: true } },
          paymentIntent: { select: { id: true, status: true, amountRials: true, succeededAt: true } },
          sellerOrders: {
            select: {
              id: true,
              sellerOrderNumber: true,
              status: true,
              store: { select: { id: true, name: true } },
              _count: { select: { shipments: true, items: true } },
            },
          },
        },
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      items: rows.map((row) => ({
        ...row,
        totalAmount: row.totalAmount.toString(),
        paymentIntent: row.paymentIntent
          ? {
              ...row.paymentIntent,
              amountRials: row.paymentIntent.amountRials.toString(),
              isProblem: ['FAILED', 'REQUIRES_RECONCILIATION'].includes(row.paymentIntent.status),
            }
          : null,
        isProblem:
          ['CANCELLED', 'REJECTED'].includes(row.status) ||
          (row.paymentIntent ? ['FAILED', 'REQUIRES_RECONCILIATION'].includes(row.paymentIntent.status) : false) ||
          (row.status === 'PENDING_CONFIRMATION' && row.placedAt.getTime() < Date.now() - 30 * 60 * 1000),
        sellerOrders: row.sellerOrders.map((sellerOrder) => ({
          ...sellerOrder,
          shipmentCount: sellerOrder._count.shipments,
          itemCount: sellerOrder._count.items,
          _count: undefined,
        })),
      })),
      total,
      page,
      limit,
    };
  }

  @Get(':id')
  @RequirePlatformPermissions('operations:manage')
  async detail(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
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
        customerNote: true,
        placedAt: true,
        confirmedAt: true,
        cancelledAt: true,
        shippingAddressSnapshot: true,
        billingAddressSnapshot: true,
        buyerOrganization: { select: { id: true, name: true, legalName: true, phone: true, email: true, nationalId: true } },
        createdByUser: { select: { id: true, displayName: true, phone: true, email: true } },
        statusHistory: { orderBy: { createdAt: 'asc' }, select: { fromStatus: true, toStatus: true, reason: true, note: true, changedBy: true, createdAt: true } },
        paymentIntent: {
          select: {
            id: true,
            status: true,
            amountRials: true,
            currency: true,
            succeededAt: true,
            createdAt: true,
            attempts: {
              orderBy: { createdAt: 'desc' },
              select: {
                id: true,
                status: true,
                provider: true,
                amountRials: true,
                providerReferenceId: true,
                failureCode: true,
                createdAt: true,
                verifiedAt: true,
              },
            },
          },
        },
        sellerOrders: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            sellerOrderNumber: true,
            status: true,
            subtotalAmount: true,
            totalAmount: true,
            confirmedAt: true,
            shippedAt: true,
            deliveredAt: true,
            completedAt: true,
            cancelledAt: true,
            store: { select: { id: true, name: true, supportPhone: true, supportEmail: true, organization: { select: { id: true, name: true } } } },
            items: {
              select: {
                id: true,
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
            statusHistory: { orderBy: { createdAt: 'asc' }, select: { fromStatus: true, toStatus: true, reason: true, createdAt: true } },
            shipments: {
              orderBy: { createdAt: 'desc' },
              select: {
                id: true,
                status: true,
                carrierName: true,
                carrierService: true,
                trackingCode: true,
                shippedAt: true,
                deliveredAt: true,
                createdAt: true,
                events: { orderBy: { occurredAt: 'asc' }, select: { status: true, location: true, note: true, occurredAt: true } },
              },
            },
            settlement: { select: { id: true, status: true, grossAmountRials: true, commissionRials: true, netAmountRials: true, paidAt: true } },
          },
        },
        supportTickets: {
          orderBy: { createdAt: 'desc' },
          take: 10,
          select: { id: true, ticketNumber: true, audience: true, subject: true, status: true, priority: true, createdAt: true },
        },
      },
    });
    if (!order) throw new NotFoundException('سفارش مورد نظر یافت نشد.');
    return {
      ...order,
      subtotalAmount: order.subtotalAmount.toString(),
      discountAmount: order.discountAmount.toString(),
      shippingAmount: order.shippingAmount.toString(),
      taxAmount: order.taxAmount.toString(),
      totalAmount: order.totalAmount.toString(),
      paymentIntent: order.paymentIntent
        ? {
            ...order.paymentIntent,
            amountRials: order.paymentIntent.amountRials.toString(),
            attempts: order.paymentIntent.attempts.map((attempt) => ({ ...attempt, amountRials: attempt.amountRials.toString() })),
          }
        : null,
      sellerOrders: order.sellerOrders.map((sellerOrder) => ({
        ...sellerOrder,
        subtotalAmount: sellerOrder.subtotalAmount.toString(),
        totalAmount: sellerOrder.totalAmount.toString(),
        items: sellerOrder.items.map((item) => ({
          ...item,
          quantity: item.quantity.toString(),
          unitPrice: item.unitPrice.toString(),
          discountAmount: item.discountAmount.toString(),
          taxAmount: item.taxAmount.toString(),
          lineTotalAmount: item.lineTotalAmount.toString(),
        })),
        settlement: sellerOrder.settlement
          ? {
              ...sellerOrder.settlement,
              grossAmountRials: sellerOrder.settlement.grossAmountRials.toString(),
              commissionRials: sellerOrder.settlement.commissionRials.toString(),
              netAmountRials: sellerOrder.settlement.netAmountRials.toString(),
            }
          : null,
      })),
    };
  }
}
