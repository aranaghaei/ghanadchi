import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { SessionAuthGuard, type AuthenticatedRequest } from '../../auth/application/session-auth.guard.js';
import { CurrentOrganization } from '../../organizations/security/organization-context.decorator.js';
import { OrganizationContextGuard, type OrganizationPrincipal } from '../../organizations/security/organization-context.guard.js';

const SELLER_ROLES = ['OWNER', 'ADMIN', 'SELLER_MANAGER', 'STAFF'] as const;
const TRANSITIONS: Record<string, readonly string[]> = {
  // Rejection is intentionally disabled until seller-order scoped inventory
  // reservation release is implemented atomically.
  PENDING_CONFIRMATION: ['CONFIRMED'],
  CONFIRMED: ['PROCESSING'],
  PROCESSING: ['READY_TO_SHIP'],
  READY_TO_SHIP: ['SHIPPED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: ['COMPLETED'],
};
const VALID_STATUSES = new Set(Object.values(TRANSITIONS).flat());

@Controller('seller/orders')
@UseGuards(SessionAuthGuard, OrganizationContextGuard)
export class SellerOrdersController {
  constructor(private readonly prisma: PrismaService) {}

  private async storeFor(organization: OrganizationPrincipal) {
    if (!organization?.id) throw new BadRequestException('Organization context is required.');
    if (!SELLER_ROLES.includes(organization.role as (typeof SELLER_ROLES)[number])) {
      throw new ForbiddenException('Your organization role cannot manage seller orders.');
    }
    const store = await this.prisma.sellerStore.findUnique({ where: { organizationId: organization.id }, select: { id: true, status: true } });
    if (!store || store.status !== 'ACTIVE') throw new NotFoundException('An active seller store was not found.');
    return store;
  }

  @Get()
  async list(@CurrentOrganization() organization: OrganizationPrincipal) {
    const store = await this.storeFor(organization);
    const rows = await this.prisma.sellerOrder.findMany({
      where: { storeId: store.id }, orderBy: { createdAt: 'desc' }, take: 100,
      select: {
        id: true, sellerOrderNumber: true, status: true, currency: true, totalAmount: true,
        confirmedAt: true, shippedAt: true, deliveredAt: true, createdAt: true, sellerNote: true,
        order: { select: { orderNumber: true, placedAt: true, customerNote: true, shippingAddressSnapshot: true, buyerOrganization: { select: { name: true } } } },
        items: { select: { productTitle: true, variantTitle: true, quantity: true, productUnit: true, lineTotalAmount: true } },
        statusHistory: { orderBy: { createdAt: 'desc' }, take: 8, select: { fromStatus: true, toStatus: true, reason: true, createdAt: true } },
      },
    });
    return rows.map((row) => ({ ...row, totalAmount: row.totalAmount.toString(), items: row.items.map((item) => ({ ...item, quantity: item.quantity.toString(), lineTotalAmount: item.lineTotalAmount.toString() })) }));
  }

  @Post(':sellerOrderId/status')
  async updateStatus(
    @Param('sellerOrderId', new ParseUUIDPipe({ version: '4' })) sellerOrderId: string,
    @CurrentOrganization() organization: OrganizationPrincipal,
    @Req() req: AuthenticatedRequest,
    @Body() body: { status?: unknown; reason?: unknown },
  ) {
    const store = await this.storeFor(organization);
    if (typeof body?.status !== 'string' || !VALID_STATUSES.has(body.status)) throw new BadRequestException('A valid next status is required.');
    const requestedStatus = body.status;
    const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
    if (reason.length > 500) throw new BadRequestException('Status note cannot exceed 500 characters.');

    return this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT so."id" FROM "seller_orders" so
        WHERE so."id" = ${sellerOrderId}::uuid AND so."storeId" = ${store.id}::uuid
        FOR UPDATE
      `;
      if (!locked.length) throw new NotFoundException('Seller order not found.');
      const current = await tx.sellerOrder.findUnique({ where: { id: sellerOrderId }, select: { id: true, status: true } });
      if (!current) throw new NotFoundException('Seller order not found.');
      if (!(TRANSITIONS[current.status] ?? []).includes(requestedStatus as string)) {
        throw new ConflictException(`Status transition ${current.status} → ${requestedStatus} is not allowed.`);
      }
      const nextStatus = requestedStatus as never;
      const updated = await tx.sellerOrder.update({
        where: { id: current.id },
        data: {
          status: nextStatus,
          ...(requestedStatus === 'CONFIRMED' ? { confirmedAt: new Date() } : {}),
          ...(requestedStatus === 'SHIPPED' ? { shippedAt: new Date() } : {}),
          ...(requestedStatus === 'DELIVERED' ? { deliveredAt: new Date() } : {}),
          ...(requestedStatus === 'COMPLETED' ? { completedAt: new Date() } : {}),
          ...(requestedStatus === 'REJECTED' || requestedStatus === 'CANCELLED' ? { cancelledAt: new Date() } : {}),
        },
      });
      await tx.sellerOrderStatusHistory.create({ data: { sellerOrderId: current.id, fromStatus: current.status, toStatus: nextStatus, reason: reason || null, changedBy: req.auth!.user.id } });
      return updated;
    });
  }
}
