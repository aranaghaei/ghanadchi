import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../../infrastructure/database/generated/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { NotificationsService } from '../../notifications/application/notifications.service.js';

const SELLER_ROLES = ['OWNER', 'ADMIN', 'SELLER_MANAGER', 'STAFF'] as const;
const SHIPMENT_STATUSES = ['PREPARING','READY_TO_SHIP','SHIPPED','IN_TRANSIT','DELIVERED','RETURNED','FAILED'] as const;
type ShipmentStatus = typeof SHIPMENT_STATUSES[number];

const ALLOWED: Record<ShipmentStatus, ShipmentStatus[]> = {
  PREPARING: ['READY_TO_SHIP', 'SHIPPED', 'FAILED'],
  READY_TO_SHIP: ['SHIPPED', 'FAILED'],
  SHIPPED: ['IN_TRANSIT', 'DELIVERED', 'RETURNED', 'FAILED'],
  IN_TRANSIT: ['DELIVERED', 'RETURNED', 'FAILED'],
  DELIVERED: [],
  RETURNED: [],
  FAILED: [],
};

@Injectable()
export class ShippingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  private async getSellerStore(org: { id: string; role: string } | null | undefined) {
    if (!org?.id) throw new BadRequestException('Organization context is required.');
    if (!SELLER_ROLES.includes(org.role as any)) throw new ForbiddenException('Your organization role cannot manage shipping.');
    const store = await this.prisma.sellerStore.findUnique({ where: { organizationId: org.id }, select: { id: true, status: true } });
    if (!store || store.status !== 'ACTIVE') throw new NotFoundException('An active seller store was not found.');
    return store;
  }

  async listForSeller(org: { id: string; role: string } | null | undefined) {
    const store = await this.getSellerStore(org);
    return this.prisma.shipment.findMany({
      where: { sellerOrder: { storeId: store.id } },
      orderBy: { createdAt: 'desc' },
      include: { sellerOrder: { select: { id: true, sellerOrderNumber: true, status: true, order: { select: { orderNumber: true } } } }, events: { orderBy: { occurredAt: 'desc' }, take: 20 } },
      take: 100,
    });
  }

  async createForSeller(org: { id: string; role: string } | null | undefined, userId: string, input: any) {
    const store = await this.getSellerStore(org);
    const sellerOrderId = String(input?.sellerOrderId ?? '');
    if (!sellerOrderId) throw new BadRequestException('sellerOrderId is required.');
    const carrierName = typeof input?.carrierName === 'string' ? input.carrierName.trim().slice(0,120) : null;
    const carrierService = typeof input?.carrierService === 'string' ? input.carrierService.trim().slice(0,120) : null;
    const trackingCode = typeof input?.trackingCode === 'string' ? input.trackingCode.trim().slice(0,120) : null;
    const packageCount = Number.isFinite(Number(input?.packageCount)) ? Math.max(1, Math.min(999, Math.trunc(Number(input.packageCount)))) : 1;
    const totalWeightGrams = input?.totalWeightGrams == null || input?.totalWeightGrams === '' ? null : Math.max(0, Math.trunc(Number(input.totalWeightGrams)));
    const notes = typeof input?.notes === 'string' ? input.notes.trim().slice(0,2000) : null;

    let target: { orderId: string; orderNumber: string; buyerOrganizationId: string } | null = null;
    const shipment = await this.prisma.$transaction(async (tx) => {
      const so = await tx.sellerOrder.findFirst({
        where: { id: sellerOrderId, storeId: store.id },
        select: { id: true, status: true, order: { select: { id: true, orderNumber: true, buyerOrganizationId: true } } },
      });
      if (!so) throw new NotFoundException('Seller order not found.');
      if (!['CONFIRMED', 'PROCESSING', 'READY_TO_SHIP'].includes(so.status)) {
        throw new BadRequestException('Shipment can only be created for confirmed or processing seller orders.');
      }
      target = { orderId: so.order.id, orderNumber: so.order.orderNumber, buyerOrganizationId: so.order.buyerOrganizationId };
      const created = await tx.shipment.create({
        data: { sellerOrderId: so.id, status: 'PREPARING', carrierName, carrierService, trackingCode, packageCount, totalWeightGrams, notes, createdByUserId: userId,
          events: { create: { status: 'PREPARING', note: notes ?? 'بسته ایجاد شد.', createdById: userId } } },
        include: { events: true },
      });
      return created;
    });
    if (target) {
      const info = target as { orderId: string; orderNumber: string; buyerOrganizationId: string };
      await this.notifications.notifyOrganization(
        info.buyerOrganizationId,
        {
          type: 'SHIPMENT_CREATED',
          title: `مرسوله سفارش ${info.orderNumber} ثبت شد`,
          body: carrierName ? `حمل‌کننده: ${carrierName}${trackingCode ? ` - کد رهگیری: ${trackingCode}` : ''}` : 'مرسوله سفارش شما آماده‌سازی شد.',
          link: `/buyer/orders/${info.orderId}`,
          data: { orderId: info.orderId, shipmentId: shipment.id },
        },
        ['OWNER', 'ADMIN', 'BUYER', 'PURCHASING_MANAGER', 'FINANCE_MANAGER'],
      );
    }
    return shipment;
  }

  async updateStatus(org: { id: string; role: string } | null | undefined, userId: string, shipmentId: string, input: any) {
    const store = await this.getSellerStore(org);
    const next = String(input?.status ?? '') as ShipmentStatus;
    if (!SHIPMENT_STATUSES.includes(next)) throw new BadRequestException('Invalid shipment status.');
    const note = typeof input?.note === 'string' ? input.note.trim().slice(0,1000) : null;
    const location = typeof input?.location === 'string' ? input.location.trim().slice(0,200) : null;
    const trackingCode = typeof input?.trackingCode === 'string' ? input.trackingCode.trim().slice(0,120) : undefined;
    const carrierName = typeof input?.carrierName === 'string' ? input.carrierName.trim().slice(0,120) : undefined;

    let target: { orderId: string; orderNumber: string; buyerOrganizationId: string } | null = null;
    const updatedShipment = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`SELECT s.id FROM shipments s JOIN seller_orders so ON so.id=s."sellerOrderId" WHERE s.id=${shipmentId}::uuid AND so."storeId"=${store.id}::uuid FOR UPDATE`;
      if (!locked.length) throw new NotFoundException('Shipment not found.');
      const current = await tx.shipment.findUnique({ where: { id: shipmentId }, include: { sellerOrder: { select: { id: true, status: true, order: { select: { id: true, orderNumber: true, buyerOrganizationId: true } } } } } });
      if (!current) throw new NotFoundException('Shipment not found.');
      target = { orderId: current.sellerOrder.order.id, orderNumber: current.sellerOrder.order.orderNumber, buyerOrganizationId: current.sellerOrder.order.buyerOrganizationId };
      if (current.status !== next && !ALLOWED[current.status as ShipmentStatus].includes(next)) {
        throw new BadRequestException(`Shipment transition ${current.status} -> ${next} is not allowed.`);
      }
      const now = new Date();
      const data: Prisma.ShipmentUpdateInput = {
        status: next,
        ...(trackingCode !== undefined ? { trackingCode: trackingCode || null } : {}),
        ...(carrierName !== undefined ? { carrierName: carrierName || null } : {}),
        ...(next === 'SHIPPED' ? { shippedAt: current.shippedAt ?? now } : {}),
        ...(next === 'DELIVERED' ? { deliveredAt: current.deliveredAt ?? now } : {}),
        ...(next === 'RETURNED' ? { returnedAt: current.returnedAt ?? now } : {}),
      };
      const updated = await tx.shipment.update({ where: { id: shipmentId }, data });
      await tx.shipmentTrackingEvent.create({ data: { shipmentId, status: next, note, location, createdById: userId, occurredAt: now } });

      // Keep seller order status aligned when possible (non-destructive, best-effort sync).
      const soStatus = current.sellerOrder.status;
      const soPatch: any = {};
      if (next === 'READY_TO_SHIP' && ['CONFIRMED','PROCESSING'].includes(soStatus)) soPatch.status = 'READY_TO_SHIP';
      if ((next === 'SHIPPED' || next === 'IN_TRANSIT') && ['CONFIRMED','PROCESSING','READY_TO_SHIP'].includes(soStatus)) { soPatch.status = 'SHIPPED'; soPatch.shippedAt = now; }
      if (next === 'DELIVERED' && ['SHIPPED','READY_TO_SHIP','PROCESSING'].includes(soStatus)) { soPatch.status = 'DELIVERED'; soPatch.deliveredAt = now; }
      if (Object.keys(soPatch).length > 0) {
        await tx.sellerOrder.update({ where: { id: current.sellerOrderId }, data: soPatch });
        await tx.sellerOrderStatusHistory.create({ data: { sellerOrderId: current.sellerOrderId, fromStatus: soStatus as any, toStatus: (soPatch.status ?? soStatus) as any, reason: note ?? `Shipment ${next}`, changedBy: userId } });
      }
      return updated;
    });
    if (target) {
      const info = target as { orderId: string; orderNumber: string; buyerOrganizationId: string };
      await this.notifications.notifyOrganization(
        info.buyerOrganizationId,
        {
          type: 'SHIPMENT_STATUS_CHANGED',
          title: `وضعیت ارسال سفارش ${info.orderNumber} تغییر کرد`,
          body: `وضعیت جدید مرسوله: ${next}${updatedShipment.trackingCode ? ` - کد رهگیری: ${updatedShipment.trackingCode}` : ''}`,
          link: `/buyer/orders/${info.orderId}`,
          data: { orderId: info.orderId, shipmentId: updatedShipment.id, status: next },
        },
        ['OWNER', 'ADMIN', 'BUYER', 'PURCHASING_MANAGER', 'FINANCE_MANAGER'],
      );
    }
    return updatedShipment;
  }

  async listForAdmin() {
    return this.prisma.shipment.findMany({ orderBy: { createdAt: 'desc' }, take: 100, include: { sellerOrder: { select: { sellerOrderNumber: true, store: { select: { name: true } }, order: { select: { orderNumber: true } } } }, events: { orderBy: { occurredAt: 'desc' }, take: 10 } } });
  }

  async listForBuyerOrder(orderId: string, buyerOrgId: string) {
    return this.prisma.shipment.findMany({
      where: { sellerOrder: { orderId, order: { buyerOrganizationId: buyerOrgId } } },
      orderBy: { createdAt: 'desc' },
      include: { sellerOrder: { select: { sellerOrderNumber: true, store: { select: { name: true } } } }, events: { orderBy: { occurredAt: 'asc' } } },
    });
  }
}

