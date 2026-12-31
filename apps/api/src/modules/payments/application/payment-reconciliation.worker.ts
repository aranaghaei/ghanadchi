import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { ZarinpalGatewayError, ZarinpalGatewayService } from '../infrastructure/zarinpal-gateway.service.js';

const POLL_MS = 15_000;
const LEASE_MS = 45_000;
const MAX_TRIES = 8;
const BATCH_SIZE = 5;

type ClaimedJob = { id: string; attemptId: string; leaseToken: string; tries: number; providerReferenceId: string | null };

/** Durable, multi-instance-safe retry worker. It never creates a new provider payment. */
@Injectable()
export class PaymentReconciliationWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PaymentReconciliationWorker.name);
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(private readonly prisma: PrismaService, private readonly gateway: ZarinpalGatewayService) {}

  onModuleInit() {
    // Background polling is disabled under NODE_ENV=test to avoid leaked intervals
    // from unclosed test applications; tests invoke runBatch() directly instead.
    if (process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => void this.runBatch(), POLL_MS);
    this.timer.unref?.();
    void this.runBatch();
  }

  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }

  /** Public for deterministic integration tests and controlled operations. */
  async runBatch() {
    if (this.running) return;
    this.running = true;
    try {
      for (let i = 0; i < BATCH_SIZE; i += 1) {
        const job = await this.claimOne();
        if (!job) break;
        await this.process(job);
      }
    } catch (error) {
      this.logger.error('Payment reconciliation batch failed', error instanceof Error ? error.stack : undefined);
    } finally { this.running = false; }
  }

  private async claimOne(): Promise<ClaimedJob | null> {
    const token = randomUUID();
    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<ClaimedJob[]>`
        WITH candidate AS (
          SELECT "id" FROM "payment_reconciliation_jobs"
          WHERE ("status" = 'PENDING' AND "availableAt" <= NOW())
             OR ("status" = 'PROCESSING' AND "leaseUntil" < NOW())
          ORDER BY "availableAt" ASC, "createdAt" ASC
          FOR UPDATE SKIP LOCKED LIMIT 1
        )
        UPDATE "payment_reconciliation_jobs" AS job
        SET "status" = 'PROCESSING', "leaseToken" = ${token},
            "leaseUntil" = NOW() + (${LEASE_MS} * INTERVAL '1 millisecond'),
            "tries" = job."tries" + 1, "updatedAt" = NOW()
        FROM candidate WHERE job."id" = candidate."id"
        RETURNING job."id", job."attemptId", job."leaseToken", job."tries", job."providerReferenceId"`;
      return rows[0] ?? null;
    });
  }

  private async process(job: ClaimedJob) {
    const attempt = await this.prisma.paymentAttempt.findUnique({ where: { id: job.attemptId } });
    if (!attempt || !attempt.authority || !['UNKNOWN', 'VERIFYING', 'PENDING'].includes(attempt.status)) {
      await this.finish(job, 'MANUAL_REVIEW', 'ATTEMPT_NOT_ELIGIBLE_OR_AUTHORITY_MISSING');
      return;
    }
    try {
      let referenceId = job.providerReferenceId;
      if (!referenceId) {
        const result = await this.gateway.verify({ authority: attempt.authority, amountRials: attempt.amountRials });
        if (result.status === 'already-verified') {
          // Code 101 has no reference id. Without a previously persisted ref, do not guess.
          await this.finish(job, 'MANUAL_REVIEW', 'PROVIDER_ALREADY_VERIFIED_WITHOUT_LOCAL_REFERENCE');
          return;
        }
        referenceId = result.referenceId;
        const persisted = await this.prisma.paymentReconciliationJob.updateMany({
          where: { id: job.id, status: 'PROCESSING', leaseToken: job.leaseToken },
          data: { providerReferenceId: referenceId, lastError: null },
        });
        if (persisted.count !== 1) return; // lease lost; another worker owns recovery
      }
      const settled = await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "payment_intents" WHERE "id" = (SELECT "paymentIntentId" FROM "payment_attempts" WHERE "id" = ${attempt.id}::uuid) FOR UPDATE`;
        await tx.$queryRaw`SELECT "id" FROM "payment_attempts" WHERE "id" = ${attempt.id}::uuid FOR UPDATE`;
        const current = await tx.paymentAttempt.findUnique({ where: { id: attempt.id } });
        const intent = await tx.paymentIntent.findUnique({ where: { id: attempt.paymentIntentId }, include: { order: true } });
        if (!current || !intent) return false;
        if (current.status === 'SUCCEEDED') { await this.confirmOrderPaidAndReservations(tx, intent.orderId, current.id, 'Reconciled payment verified (Zarinpal).'); await tx.paymentReconciliationJob.updateMany({ where: { id: job.id, leaseToken: job.leaseToken }, data: { status: 'COMPLETED', completedAt: new Date(), leaseToken: null, leaseUntil: null, lastError: null } }); return current.providerReferenceId === referenceId; }
        if (!['UNKNOWN', 'VERIFYING', 'PENDING'].includes(current.status) || current.amountRials !== intent.amountRials || intent.status === 'SUCCEEDED') return false;
        const duplicateRef = await tx.paymentAttempt.findFirst({ where: { provider: current.provider, providerReferenceId: referenceId, id: { not: current.id } }, select: { id: true } });
        if (duplicateRef) return false;
        if (['CANCELLED','REJECTED'].includes(intent.order.status) || intent.amountRials !== intent.order.totalAmount || current.amountRials !== intent.order.totalAmount || intent.currency !== intent.order.currency || current.currency !== intent.currency) { return false; }
        await tx.paymentAttempt.update({ where: { id: current.id }, data: { status: 'SUCCEEDED', providerReferenceId: referenceId, verifiedAt: new Date(), failureCode: null } });
        await tx.paymentIntent.update({ where: { id: intent.id }, data: { status: 'SUCCEEDED', succeededAt: new Date() } });
        await this.confirmOrderPaidAndReservations(tx, intent.orderId, current.id, 'Reconciled payment verified (Zarinpal).');
        await tx.paymentSession.updateMany({ where: { attemptId: current.id, consumedAt: null }, data: { consumedAt: new Date() } });
        await tx.paymentReconciliationJob.updateMany({ where: { id: job.id, leaseToken: job.leaseToken }, data: { status: 'COMPLETED', completedAt: new Date(), leaseToken: null, leaseUntil: null, lastError: null } });
        return true;
      });
      if (!settled) await this.finish(job, 'MANUAL_REVIEW', 'LOCAL_SETTLEMENT_INVARIANT_FAILED');
    } catch (error) {
      const code = error instanceof ZarinpalGatewayError ? error.code : 'RECONCILIATION_WORKER_ERROR';
      if (job.tries >= MAX_TRIES || (error instanceof ZarinpalGatewayError && !error.transient)) {
        await this.finish(job, 'MANUAL_REVIEW', code);
        return;
      }
      const delayMs = Math.min(6 * 60 * 60_000, 30_000 * (2 ** Math.min(job.tries - 1, 10)));
      await this.prisma.paymentReconciliationJob.updateMany({ where: { id: job.id, status: 'PROCESSING', leaseToken: job.leaseToken }, data: {
        status: 'PENDING', availableAt: new Date(Date.now() + delayMs), leaseToken: null, leaseUntil: null, lastError: code.slice(0, 500),
      } });
    }
  }

  private async confirmOrderPaidAndReservations(tx: any, orderId: string, attemptId: string, note: string) {
    const paidOrder = await tx.order.findUnique({ where: { id: orderId }, select: { id: true, status: true } });
    if (!paidOrder || ['CANCELLED', 'REJECTED'].includes(paidOrder.status)) return;
    if (!['CONFIRMED', 'PROCESSING', 'SHIPPED', 'COMPLETED', 'PARTIALLY_SHIPPED', 'PARTIALLY_COMPLETED'].includes(paidOrder.status)) {
      await tx.order.update({ where: { id: paidOrder.id }, data: { status: 'CONFIRMED' } });
      await tx.orderStatusHistory.create({ data: { orderId: paidOrder.id, fromStatus: paidOrder.status, toStatus: 'CONFIRMED', note } });
      await tx.sellerOrder.updateMany({ where: { orderId: paidOrder.id, status: 'PENDING_CONFIRMATION' }, data: { status: 'CONFIRMED', confirmedAt: new Date() } });
    }
    const reservations = await tx.stockReservation.findMany({
      where: { orderItem: { sellerOrder: { orderId } }, status: { in: ['ACTIVE', 'CONFIRMED'] } },
      select: { id: true, status: true },
      orderBy: { id: 'asc' },
    });
    for (const reservation of reservations) {
      if (reservation.status === 'CONFIRMED') continue;
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`stock-reservation:${reservation.id}`}, 0))`;
      const locked = await tx.stockReservation.findUnique({ where: { id: reservation.id }, include: { allocations: true } });
      if (!locked || locked.status !== 'ACTIVE') continue;
      const warehouse = await tx.warehouse.findUnique({ where: { id: locked.warehouseId }, select: { organizationId: true, status: true, deletedAt: true, organization: { select: { status: true } } } });
      if (!warehouse || warehouse.status !== 'ACTIVE' || warehouse.deletedAt || warehouse.organization.status !== 'ACTIVE') throw new Error('Reservation warehouse is no longer active.');
      const offer = await tx.sellerOffer.findUnique({ where: { id: locked.offerId }, select: { status: true, deletedAt: true, store: { select: { organizationId: true, status: true, organization: { select: { status: true } } } } } });
      if (!offer || offer.status !== 'ACTIVE' || offer.deletedAt || offer.store.status !== 'ACTIVE' || offer.store.organization.status !== 'ACTIVE') throw new Error('Seller offer is no longer active.');
      if (warehouse.organizationId !== offer.store.organizationId) throw new Error('Reservation ownership mismatch.');
      await tx.$queryRaw`SELECT "id" FROM "inventory_levels" WHERE "warehouseId" = ${locked.warehouseId}::uuid AND "offerId" = ${locked.offerId}::uuid FOR UPDATE`;
      const level = await tx.inventoryLevel.findUnique({ where: { warehouseId_offerId: { warehouseId: locked.warehouseId, offerId: locked.offerId } } });
      if (!level) throw new Error('Reservation inventory level no longer exists.');
      const requested = this.toMilliUnits(locked.quantity.toString());
      const allocations = [...locked.allocations].sort((a: any, b: any) => a.lotId.localeCompare(b.lotId));
      const allocated = allocations.reduce((s: bigint, a: any) => s + this.toMilliUnits(a.quantity.toString()), 0n);
      if (allocated !== requested) throw new Error('Reservation allocations do not match reserved quantity.');
      for (const allocation of allocations) await tx.$queryRaw`SELECT "id" FROM "inventory_lots" WHERE "id" = ${allocation.lotId}::uuid FOR UPDATE`;
      const lots = await tx.inventoryLot.findMany({ where: { id: { in: allocations.map((a: any) => a.lotId) } } });
      if (lots.length !== allocations.length) throw new Error('Allocated inventory lot missing.');
      const lotsById = new Map(lots.map((l: any) => [l.id, l]));
      const now = new Date();
      if (locked.expiresAt.getTime() <= now.getTime()) throw new Error('Stock reservation has expired and cannot be confirmed.');
      for (const allocation of allocations) {
        const lot: any = lotsById.get(allocation.lotId);
        const lotQty = this.toMilliUnits(lot.remainingQuantity.toString());
        const allocQty = this.toMilliUnits(allocation.quantity.toString());
        if (lotQty < allocQty) throw new Error('Inventory lot no longer has enough quantity.');
        await tx.inventoryLot.update({ where: { id: allocation.lotId }, data: { remainingQuantity: this.fromMilliUnits(lotQty - allocQty) as any } });
        await tx.stockMovement.create({ data: { warehouseId: locked.warehouseId, offerId: locked.offerId, lotId: allocation.lotId, type: 'SALE', quantity: this.fromMilliUnits(allocQty) as any, referenceType: 'STOCK_RESERVATION', referenceId: locked.id, idempotencyKey: `reservation-sale:${locked.id}:${allocation.lotId}` } });
      }
      const onHand = this.toMilliUnits(level.onHandQuantity.toString());
      const reserved = this.toMilliUnits(level.reservedQuantity.toString());
      if (onHand < requested || reserved < requested) throw new Error('Inventory quantities are inconsistent with this reservation.');
      await tx.inventoryLevel.update({ where: { id: level.id }, data: { onHandQuantity: this.fromMilliUnits(onHand - requested) as any, reservedQuantity: this.fromMilliUnits(reserved - requested) as any } });
      await tx.stockReservation.update({ where: { id: locked.id }, data: { status: 'CONFIRMED', confirmedAt: new Date(), releasedAt: null } });
    }
  }

  private toMilliUnits(value: string): bigint {
    const normalized = String(value).trim();
    if (!/^\d+(\.\d{1,3})?$/.test(normalized)) throw new Error('Invalid inventory quantity data.');
    const [whole, fraction = ''] = normalized.split('.');
    return BigInt(whole) * 1000n + BigInt(fraction.padEnd(3, '0'));
  }
  private fromMilliUnits(value: bigint): string {
    const whole = value / 1000n;
    const fraction = String(value % 1000n).padStart(3, '0');
    return `${whole}.${fraction}`;
  }

  private async finish(job: ClaimedJob, status: 'MANUAL_REVIEW' | 'COMPLETED', reason: string) {
    await this.prisma.paymentReconciliationJob.updateMany({ where: { id: job.id, status: 'PROCESSING', leaseToken: job.leaseToken }, data: {
      status, lastError: reason.slice(0, 500), completedAt: status === 'COMPLETED' ? new Date() : null,
      leaseToken: null, leaseUntil: null,
    } });
  }
}


