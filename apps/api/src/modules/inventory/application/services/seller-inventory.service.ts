import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../../../infrastructure/database/generated/client.js';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';

const SELLER_ROLES = ['OWNER', 'ADMIN', 'SELLER_MANAGER', 'STAFF'] as const;

function toMilli(v: string | number): bigint {
  const n = String(v).trim();
  if (!/^-?\d{1,11}(\.\d{1,3})?$/.test(n)) throw new BadRequestException('Quantity must be a decimal with at most 3 decimal places.');
  const sign = n.startsWith('-') ? -1n : 1n;
  const abs = n.replace('-', '');
  const [w, f = ''] = abs.split('.');
  return sign * (BigInt(w) * 1000n + BigInt(f.padEnd(3, '0')));
}
function fromMilli(v: bigint): string { const s = v < 0n ? -1n : 1n; const a = v * s; const whole = a / 1000n; const frac = String(a % 1000n).padStart(3, '0'); return `${s < 0n ? '-' : ''}${whole}.${frac}`; }

@Injectable()
export class SellerInventoryService {
  constructor(private readonly prisma: PrismaService) {}

  private async storeFor(org: { id: string; role: string } | null | undefined) {
    if (!org?.id) throw new BadRequestException('Organization context is required.');
    if (!SELLER_ROLES.includes(org.role as any)) throw new ForbiddenException('Your organization role cannot manage inventory.');
    const store = await this.prisma.sellerStore.findFirst({ where: { organizationId: org.id, status: 'ACTIVE' }, select: { id: true, organizationId: true } });
    if (!store) throw new NotFoundException('Active seller store not found.');
    return store;
  }

  async listForSeller(org: { id: string; role: string } | null | undefined) {
    const store = await this.storeFor(org);
    const levels = await this.prisma.inventoryLevel.findMany({
      where: { offer: { storeId: store.id, deletedAt: null }, warehouse: { organizationId: store.organizationId, deletedAt: null } },
      include: {
        warehouse: { select: { id: true, name: true, code: true } },
        offer: { select: { id: true, sellerSku: true, unitPrice: true, product: { select: { id: true, name: true, slug: true, baseUnit: true } } } },
      },
      orderBy: { updatedAt: 'desc' },
      take: 200,
    });
    const reservations = await this.prisma.stockReservation.findMany({
      where: { offer: { storeId: store.id }, status: 'ACTIVE' },
      select: { id: true, quantity: true, status: true, expiresAt: true, orderItemId: true, referenceType: true, referenceId: true, createdAt: true, offerId: true, warehouseId: true },
      orderBy: { createdAt: 'desc' }, take: 100,
    });
    const movements = await this.prisma.stockMovement.findMany({
      where: { offer: { storeId: store.id } },
      select: { id: true, type: true, quantity: true, referenceType: true, referenceId: true, note: true, createdAt: true, offerId: true, warehouseId: true },
      orderBy: { createdAt: 'desc' }, take: 100,
    });
    return {
      items: levels.map((l) => {
        const onHand = toMilli(String(l.onHandQuantity));
        const reserved = toMilli(String(l.reservedQuantity));
        return { ...l, onHandQuantity: String(l.onHandQuantity), reservedQuantity: String(l.reservedQuantity), availableQuantity: fromMilli(onHand - reserved) };
      }),
      reservations: reservations.map((r) => ({ ...r, quantity: String(r.quantity) })),
      movements: movements.map((m) => ({ ...m, quantity: String(m.quantity) })),
    };
  }

  async adjust(org: { id: string; role: string } | null | undefined, userId: string, body: any) {
    const store = await this.storeFor(org);
    const warehouseId = String(body?.warehouseId ?? '');
    const offerId = String(body?.offerId ?? '');
    const direction = typeof body?.direction === 'string' ? body.direction.trim().toUpperCase() : '';
    const rawQuantity = body?.quantity ?? body?.delta ?? '0';
    let delta = toMilli(rawQuantity);
    if (direction === 'IN' || direction === 'OUT') {
      if (delta <= 0n) throw new BadRequestException('Quantity must be positive for stock in/out.');
      delta = direction === 'OUT' ? -delta : delta;
    }
    const note = typeof body?.note === 'string' ? body.note.trim().slice(0, 500) : null;
    const idempotencyKey = typeof body?.idempotencyKey === 'string' ? body.idempotencyKey.trim().slice(0, 120) : '';
    if (!warehouseId || !offerId) throw new BadRequestException('warehouseId and offerId are required.');
    if (delta === 0n) throw new BadRequestException('Adjustment quantity cannot be zero.');
    if (idempotencyKey.length < 8) throw new BadRequestException('idempotencyKey is required.');

    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`inv-adjust:${idempotencyKey}`}, 0))`;
      const existingMove = await tx.stockMovement.findUnique({ where: { idempotencyKey } });
      if (existingMove) return { reused: true, movementId: existingMove.id };

      const level = await tx.inventoryLevel.findFirst({ where: { warehouseId, offerId, offer: { storeId: store.id, deletedAt: null }, warehouse: { organizationId: store.organizationId, deletedAt: null } } });
      if (!level) throw new NotFoundException('Inventory level not found for this seller.');
      await tx.$queryRaw`SELECT "id" FROM "inventory_levels" WHERE "id" = ${level.id}::uuid FOR UPDATE`;
      const fresh = await tx.inventoryLevel.findUnique({ where: { id: level.id } });
      if (!fresh) throw new NotFoundException('Inventory level not found.');
      const onHand = toMilli(String(fresh.onHandQuantity));
      const reserved = toMilli(String(fresh.reservedQuantity));
      const nextOnHand = onHand + delta;
      if (nextOnHand < 0n) throw new BadRequestException('Adjustment would make on-hand negative.');
      if (nextOnHand < reserved) throw new BadRequestException('Adjustment would make on-hand lower than reserved quantity.');

      await tx.inventoryLevel.update({ where: { id: fresh.id }, data: { onHandQuantity: fromMilli(nextOnHand) as any } });
      const movement = await tx.stockMovement.create({
        data: {
          warehouseId, offerId, type: delta > 0n ? 'ADJUSTMENT_INCREASE' : 'ADJUSTMENT_DECREASE',
          quantity: fromMilli(delta > 0n ? delta : -delta) as any,
          referenceType: 'SELLER_MANUAL_ADJUSTMENT', referenceId: userId, idempotencyKey, note,
        },
      });
      return { reused: false, movementId: movement.id, onHandQuantity: fromMilli(nextOnHand), reservedQuantity: fromMilli(reserved) };
    });
  }
}
