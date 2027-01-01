import {
  BadGatewayException, ConflictException, ForbiddenException, Injectable,
  NotFoundException, Optional, ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { ZarinpalGatewayError, ZarinpalGatewayService } from '../infrastructure/zarinpal-gateway.service.js';
import { NotificationsService } from '../../notifications/application/notifications.service.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const AUTHORITY_RE = /^(?:S|A)[0-9a-zA-Z]{20,64}$/;
const PAYER_ROLES = new Set(['OWNER', 'ADMIN', 'BUYER', 'PURCHASING_MANAGER', 'FINANCE_MANAGER']);

class ConcurrentCallbackClaimError extends Error {}

@Injectable()
export class PaymentCheckoutService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: ZarinpalGatewayService,
    private readonly config: ConfigService,
    @Optional() private readonly notifications?: NotificationsService,
  ) {}

  async startCheckout(input: { orderId: string; organizationId: string; organizationRole: string; idempotencyKey: string }) {
    if (!UUID_RE.test(input.orderId) || !UUID_RE.test(input.organizationId)) throw new NotFoundException('Order not found.');
    if (!PAYER_ROLES.has(input.organizationRole)) throw new ForbiddenException('This organization role cannot initiate payment.');
    const clientKey = input.idempotencyKey?.trim();
    if (!clientKey || clientKey.length > 120 || !/^[A-Za-z0-9._:-]{8,120}$/.test(clientKey)) {
      throw new ConflictException('A valid Idempotency-Key header is required.');
    }
    const attemptKey = createHash('sha256').update(`${input.orderId}:${clientKey}`).digest('hex');

    const prepared = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "orders" WHERE "id" = ${input.orderId}::uuid
        AND "buyerOrganizationId" = ${input.organizationId}::uuid FOR UPDATE`;
      if (!locked.length) throw new NotFoundException('Order not found.');
      const order = await tx.order.findFirst({
        where: { id: input.orderId, buyerOrganizationId: input.organizationId },
        select: { id: true, status: true, currency: true, totalAmount: true },
      });
      if (!order) throw new NotFoundException('Order not found.');
      if (['CANCELLED', 'REJECTED'].includes(order.status)) throw new ConflictException('This order is not payable.');
      if (order.currency !== 'IRR' || order.totalAmount <= 0n) throw new ConflictException('Order amount or currency is not supported.');

      let intent = await tx.paymentIntent.findUnique({ where: { orderId: order.id } });
      if (!intent) intent = await tx.paymentIntent.create({ data: {
        orderId: order.id, amountRials: order.totalAmount, currency: 'IRR',
        idempotencyKey: `order:${order.id}`, status: 'PENDING',
        expiresAt: new Date(Date.now() + 30 * 60_000),
      } });
      if (intent.amountRials !== order.totalAmount || intent.currency !== order.currency) throw new ConflictException('Payment amount no longer matches the order.');
      if (intent.status === 'SUCCEEDED') throw new ConflictException('This order has already been paid.');
      if (intent.status === 'REQUIRES_RECONCILIATION') throw new ConflictException('Payment requires reconciliation before another attempt.');

      const existing = await tx.paymentAttempt.findUnique({ where: { idempotencyKey: attemptKey }, include: { session: true } });
      if (existing) {
        if (existing.status === 'PENDING' && existing.session && existing.session.expiresAt > new Date()) {
          return { attemptId: existing.id, intentId: intent.id, amountRials: intent.amountRials, redirectUrl: existing.session.redirectUrl, reused: true };
        }
        throw new ConflictException('This idempotent checkout attempt cannot be restarted.');
      }
      const active = await tx.paymentAttempt.findFirst({
        where: { paymentIntentId: intent.id, status: { in: ['INITIATING', 'PENDING', 'VERIFYING', 'UNKNOWN'] } },
        include: { session: true }, orderBy: { createdAt: 'desc' },
      });
      if (active) {
        if (active.status === 'PENDING' && active.session && active.session.expiresAt > new Date()) {
          return { attemptId: active.id, intentId: intent.id, amountRials: intent.amountRials, redirectUrl: active.session.redirectUrl, reused: true };
        }
        throw new ConflictException('An earlier payment attempt is pending or requires reconciliation.');
      }
      const attempt = await tx.paymentAttempt.create({ data: {
        paymentIntentId: intent.id, provider: 'ZARINPAL', idempotencyKey: attemptKey,
        amountRials: intent.amountRials, currency: 'IRR', status: 'INITIATING',
      } });
      await tx.paymentIntent.update({ where: { id: intent.id }, data: { status: 'PROCESSING' } });
      return { attemptId: attempt.id, intentId: intent.id, amountRials: intent.amountRials, redirectUrl: undefined, reused: false };
    });

    if (prepared.redirectUrl) return {
      paymentIntentId: prepared.intentId, paymentAttemptId: prepared.attemptId,
      amountRials: prepared.amountRials.toString(), currency: 'IRR',
      redirectUrl: prepared.redirectUrl, reused: true,
    };

    let checkout: Awaited<ReturnType<ZarinpalGatewayService['createCheckout']>>;
    try {
      checkout = await this.gateway.createCheckout({
        intentId: prepared.intentId,
        amountRials: prepared.amountRials,
        callbackUrl: this.config.getOrThrow<string>('ZARINPAL_CALLBACK_URL'),
        description: `Ghanadchi order payment ${prepared.intentId}`,
      });
    } catch (error) {
      const uncertain = error instanceof ZarinpalGatewayError && error.transient;
      await this.prisma.$transaction(async (tx) => {
        await tx.paymentAttempt.updateMany({ where: { id: prepared.attemptId, status: 'INITIATING' }, data: {
          status: uncertain ? 'UNKNOWN' : 'FAILED',
          failureCode: error instanceof ZarinpalGatewayError ? error.code : 'CHECKOUT_INITIALIZATION_FAILED',
        } });
        await tx.paymentIntent.update({ where: { id: prepared.intentId }, data: { status: uncertain ? 'REQUIRES_RECONCILIATION' : 'PENDING' } });
      });
      if (uncertain) throw new ServiceUnavailableException('Provider response is uncertain; reconciliation is required.');
      throw new BadGatewayException('Payment provider could not initialize checkout.');
    }

    const expiresAt = new Date(Date.now() + 15 * 60_000);
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "payment_intents" WHERE "id" = ${prepared.intentId}::uuid FOR UPDATE`;
        const current = await tx.paymentAttempt.findUnique({ where: { id: prepared.attemptId } });
        if (!current || current.status !== 'INITIATING') throw new ConflictException('Payment attempt state changed during checkout initialization.');
        await tx.paymentAttempt.update({ where: { id: prepared.attemptId }, data: { authority: checkout.authority, status: 'PENDING', requestedAt: new Date() } });
        await tx.paymentSession.create({ data: { attemptId: prepared.attemptId, redirectUrl: checkout.redirectUrl, expiresAt } });
      });
    } catch {
      // Resolve an ambiguous commit before classifying the provider request.
      const persisted = await this.prisma.paymentAttempt.findUnique({
        where: { id: prepared.attemptId }, include: { session: true },
      }).catch(() => null);
      if (persisted?.status === 'PENDING' && persisted.authority === checkout.authority && persisted.session) {
        return {
          paymentIntentId: prepared.intentId, paymentAttemptId: prepared.attemptId,
          amountRials: prepared.amountRials.toString(), currency: 'IRR',
          redirectUrl: persisted.session.redirectUrl, expiresAt: persisted.session.expiresAt.toISOString(), reused: true,
        };
      }
      // Provider may already have issued an authority. Preserve it in a
      // separate best-effort transaction; never issue a second request.
      await this.prisma.$transaction(async (tx) => {
        await tx.paymentAttempt.updateMany({ where: { id: prepared.attemptId, status: 'INITIATING' }, data: {
          authority: checkout.authority, status: 'UNKNOWN', failureCode: 'AUTHORITY_PERSISTENCE_FAILED',
        } });
        await tx.paymentIntent.update({ where: { id: prepared.intentId }, data: { status: 'REQUIRES_RECONCILIATION' } });
      });
      throw new ServiceUnavailableException('Payment request was created but could not be safely persisted; reconciliation is required.');
    }
    return {
      paymentIntentId: prepared.intentId, paymentAttemptId: prepared.attemptId,
      amountRials: prepared.amountRials.toString(), currency: 'IRR',
      redirectUrl: checkout.redirectUrl, expiresAt: expiresAt.toISOString(), reused: false,
    };
  }

  async handleZarinpalCallback(authority: string, providerStatus: string) {
    if (!AUTHORITY_RE.test(authority) || !['OK', 'NOK'].includes(providerStatus)) throw new ConflictException('Invalid payment callback.');
    const attempt = await this.prisma.paymentAttempt.findUnique({
      where: { provider_authority: { provider: 'ZARINPAL', authority } },
      include: { paymentIntent: { include: { order: true } } },
    });
    if (!attempt) return { status: 'not-found', duplicate: false, orderId: '' };

    const eventKey = createHash('sha256').update(`${authority}:${providerStatus}`).digest('hex');
    const inbox = await this.prisma.paymentWebhookInbox.upsert({
      where: { provider_eventKey: { provider: 'ZARINPAL', eventKey } },
      create: { provider: 'ZARINPAL', eventKey, authority, payload: { authority, status: providerStatus }, status: 'RECEIVED' },
      update: {},
    });
    if (inbox.status === 'PROCESSED') return { status: 'processed', duplicate: true, orderId: attempt.paymentIntent.orderId };
    if (attempt.status === 'SUCCEEDED' && attempt.providerReferenceId) {
      await this.markInboxProcessed(inbox.id);
      return { status: 'already-paid', duplicate: true, referenceId: attempt.providerReferenceId, orderId: attempt.paymentIntent.orderId };
    }
    if (!['PENDING', 'UNKNOWN', 'VERIFYING'].includes(attempt.status)) {
      await this.prisma.paymentWebhookInbox.update({ where: { id: inbox.id }, data: {
        status: 'FAILED', lastError: 'PAYMENT_STATE_REQUIRES_RECONCILIATION',
      } });
      return { status: 'reconciliation-required', duplicate: false, orderId: attempt.paymentIntent.orderId };
    }

    if (providerStatus === 'NOK') {
      // NOK is an unauthenticated browser return, not signed provider evidence.
      // Keep the attempt pending; only server verification or reconciliation
      // may release the active-attempt lock and permit another charge.
      await this.prisma.paymentWebhookInbox.update({ where: { id: inbox.id }, data: {
        status: 'PROCESSED', processedAt: new Date(),
        processingTries: { increment: 1 }, lastError: 'NON_AUTHORITATIVE_NOK_RETURN',
      } });
      if (this.notifications) {
        try {
          const order = attempt.paymentIntent.order;
          await this.notifications.notifyOrganization(
            order.buyerOrganizationId,
            {
              type: 'PAYMENT_FAILED',
              title: `پرداخت سفارش ${order.orderNumber} ناموفق بود`,
              body: 'پرداخت انجام نشد یا لغو شد. می‌توانید دوباره تلاش کنید.',
              link: `/buyer/orders/${order.id}`,
              data: { orderId: order.id, orderNumber: order.orderNumber },
            },
            ['OWNER', 'ADMIN', 'BUYER', 'PURCHASING_MANAGER', 'FINANCE_MANAGER'],
          );
        } catch {
          // Notification failures must not change the payment callback result.
        }
      }
      return { status: 'cancel-return-recorded', duplicate: false, orderId: attempt.paymentIntent.orderId };
    }

    // Phase 9 CAS claim: exactly one callback may move the inbox and attempt
    // into PROCESSING/VERIFYING and reach the provider verify endpoint.
    let claimed = false;
    try {
      await this.prisma.$transaction(async (tx) => {
        const inboxClaim = await tx.paymentWebhookInbox.updateMany({
          where: { id: inbox.id, status: { in: ['RECEIVED', 'FAILED'] } },
          data: { status: 'PROCESSING', processingTries: { increment: 1 }, lastError: null },
        });
        if (inboxClaim.count !== 1) throw new ConcurrentCallbackClaimError();

        const attemptClaim = await tx.paymentAttempt.updateMany({
          where: { id: attempt.id, status: { in: ['PENDING', 'UNKNOWN'] } },
          data: { status: 'VERIFYING' },
        });
        if (attemptClaim.count !== 1) throw new ConcurrentCallbackClaimError();

        await tx.paymentIntent.updateMany({
          where: { id: attempt.paymentIntentId, status: { not: 'SUCCEEDED' } },
          data: { status: 'PROCESSING' },
        });
      });
      claimed = true;
    } catch (error) {
      if (!(error instanceof ConcurrentCallbackClaimError)) throw error;
    }

    if (!claimed) {
      const latest = await this.prisma.paymentAttempt.findUnique({
        where: { id: attempt.id },
        select: { status: true, providerReferenceId: true },
      });
      if (latest?.status === 'SUCCEEDED' && latest.providerReferenceId) {
        return { status: 'already-paid', duplicate: true, referenceId: latest.providerReferenceId };
      }
      return { status: 'verification-in-progress', duplicate: true, orderId: attempt.paymentIntent.orderId };
    }

    try {
      const verification = await this.gateway.verify({ authority, amountRials: attempt.amountRials });
      if (verification.status === 'already-verified') {
        const latest = await this.prisma.paymentAttempt.findUnique({ where: { id: attempt.id } });
        if (latest?.status === 'SUCCEEDED' && latest.providerReferenceId) {
          await this.markInboxProcessed(inbox.id);
          return { status: 'already-paid', duplicate: true, referenceId: latest.providerReferenceId };
        }
        await this.requireReconciliation(attempt.id, attempt.paymentIntentId, inbox.id, 'PROVIDER_ALREADY_VERIFIED_WITHOUT_LOCAL_REFERENCE');
        return { status: 'reconciliation-required', duplicate: false, orderId: attempt.paymentIntent.orderId };
      }

      const settled = await this.prisma.$transaction(async (tx) => {
        // Match checkout's lock order: order -> intent -> attempt.
        await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${attempt.paymentIntent.orderId}::uuid FOR UPDATE`;
        await tx.$queryRaw`SELECT "id" FROM "payment_intents" WHERE "id" = ${attempt.paymentIntentId}::uuid FOR UPDATE`;
        await tx.$queryRaw`SELECT "id" FROM "payment_attempts" WHERE "id" = ${attempt.id}::uuid FOR UPDATE`;
        const intent = await tx.paymentIntent.findUnique({ where: { id: attempt.paymentIntentId } });
        const currentAttempt = await tx.paymentAttempt.findUnique({ where: { id: attempt.id } });
        const order = await tx.order.findUnique({ where: { id: attempt.paymentIntent.orderId } });
        if (!intent || !currentAttempt || !order) throw new NotFoundException('Payment record not found.');
        if (currentAttempt.status === 'SUCCEEDED') {
          if (currentAttempt.providerReferenceId !== verification.referenceId) {
            await tx.paymentIntent.update({ where: { id: intent.id }, data: { status: 'REQUIRES_RECONCILIATION' } });
            await tx.paymentWebhookInbox.update({ where: { id: inbox.id }, data: { status: 'FAILED', lastError: 'REFERENCE_ID_MISMATCH' } });
            return false;
          }
          await tx.paymentWebhookInbox.update({ where: { id: inbox.id }, data: { status: 'PROCESSED', processedAt: new Date() } });
          return true;
        }
        const otherSuccess = await tx.paymentAttempt.findFirst({ where: { paymentIntentId: intent.id, status: 'SUCCEEDED', id: { not: currentAttempt.id } }, select: { id: true } });
        if (
          otherSuccess ||
          ['CANCELLED', 'REJECTED'].includes(order.status) ||
          intent.amountRials !== currentAttempt.amountRials ||
          intent.amountRials !== order.totalAmount ||
          currentAttempt.amountRials !== order.totalAmount ||
          intent.currency !== order.currency ||
          currentAttempt.currency !== intent.currency
        ) {
          await tx.paymentIntent.update({ where: { id: intent.id }, data: { status: 'REQUIRES_RECONCILIATION' } });
          await tx.paymentAttempt.update({ where: { id: currentAttempt.id }, data: { status: 'UNKNOWN', failureCode: 'SETTLEMENT_INVARIANT_FAILED' } });
          await tx.paymentWebhookInbox.update({ where: { id: inbox.id }, data: { status: 'FAILED', lastError: 'SETTLEMENT_INVARIANT_FAILED' } });
          return false;
        }
        await tx.paymentAttempt.update({ where: { id: currentAttempt.id }, data: {
          status: 'SUCCEEDED', providerReferenceId: verification.referenceId, verifiedAt: new Date(), failureCode: null,
        } });
        await tx.paymentIntent.update({ where: { id: intent.id }, data: { status: 'SUCCEEDED', succeededAt: new Date() } });

        // Mark order paid (idempotent). Do this only after a verified successful attempt is recorded.
        const paidOrder = await tx.order.findUnique({ where: { id: intent.orderId }, select: { id: true, status: true } });
        if (paidOrder && !['CANCELLED', 'REJECTED'].includes(paidOrder.status)) {
          if (paidOrder.status !== 'CONFIRMED' && paidOrder.status !== 'PROCESSING' && paidOrder.status !== 'SHIPPED' && paidOrder.status !== 'COMPLETED' && paidOrder.status !== 'PARTIALLY_SHIPPED' && paidOrder.status !== 'PARTIALLY_COMPLETED') {
            await tx.order.update({ where: { id: paidOrder.id }, data: { status: 'CONFIRMED' } });
            await tx.orderStatusHistory.create({ data: { orderId: paidOrder.id, fromStatus: paidOrder.status, toStatus: 'CONFIRMED', note: 'Payment verified (Zarinpal).' } });
            await tx.sellerOrder.updateMany({ where: { orderId: paidOrder.id, status: 'PENDING_CONFIRMATION' }, data: { status: 'CONFIRMED', confirmedAt: new Date() } });
          }
          // Confirm stock reservations for this order (idempotent). Runs inside the same DB tx as payment success.
          try {
            await this.confirmOrderReservations(tx, paidOrder.id, `payment:${currentAttempt.id}`);
          } catch (e) {
            // Payment is already verified/succeeded; do not roll it back. Mark for manual reconciliation.
            const reason = `RESERVATION_CONFIRMATION_FAILED:${((e as Error).message ?? 'unknown').slice(0, 400)}`;
            await tx.orderStatusHistory.create({ data: { orderId: paidOrder.id, fromStatus: 'CONFIRMED', toStatus: 'CONFIRMED', note: `Payment succeeded but reservation confirmation needs reconciliation: ${((e as Error).message ?? 'unknown').slice(0, 300)}` } });
            await tx.paymentReconciliationJob.upsert({
              where: { attemptId: currentAttempt.id },
              create: { attemptId: currentAttempt.id, status: 'PENDING', availableAt: new Date(), lastError: reason },
              update: { status: 'PENDING', availableAt: new Date(), lastError: reason },
            });
          }
        }

        await tx.paymentSession.updateMany({ where: { attemptId: currentAttempt.id, consumedAt: null }, data: { consumedAt: new Date() } });
        await tx.paymentWebhookInbox.update({ where: { id: inbox.id }, data: { status: 'PROCESSED', processedAt: new Date(), lastError: null } });
        return true;
      });
      if (settled && this.notifications) {
        try {
          const order = attempt.paymentIntent.order;
          await this.notifications.notifyOrganization(
            order.buyerOrganizationId,
            {
              type: 'PAYMENT_SUCCEEDED',
              title: `پرداخت سفارش ${order.orderNumber} با موفقیت انجام شد`,
              body: `کد پیگیری پرداخت: ${verification.referenceId}`,
              link: `/buyer/orders/${order.id}`,
              data: { orderId: order.id, orderNumber: order.orderNumber, referenceId: verification.referenceId },
            },
            ['OWNER', 'ADMIN', 'BUYER', 'PURCHASING_MANAGER', 'FINANCE_MANAGER'],
          );
          const sellerStores = await this.prisma.sellerOrder.findMany({
            where: { orderId: order.id },
            select: { store: { select: { organizationId: true } } },
          });
          for (const organizationId of [...new Set(sellerStores.map((row) => row.store.organizationId))]) {
            await this.notifications.notifyOrganization(
              organizationId,
              {
                type: 'PAYMENT_SUCCEEDED',
                title: `سفارش ${order.orderNumber} پرداخت شد`,
                body: 'پرداخت سفارش تأیید شد؛ برای تأیید و آماده‌سازی به سفارش‌ها مراجعه کنید.',
                link: '/seller/orders',
                data: { orderId: order.id, orderNumber: order.orderNumber },
              },
              ['OWNER', 'ADMIN', 'SELLER_MANAGER'],
            );
          }
        } catch {
          // Notification failures must not change the payment callback result.
        }
      }
      return settled ? { status: 'paid', duplicate: false, referenceId: verification.referenceId, orderId: attempt.paymentIntent.orderId } : { status: 'reconciliation-required', duplicate: false, orderId: attempt.paymentIntent.orderId };
    } catch (error) {
      await this.requireReconciliation(attempt.id, attempt.paymentIntentId, inbox.id,
        error instanceof ZarinpalGatewayError ? error.code : 'VERIFICATION_FAILED');
      if (error instanceof NotFoundException) throw error;
      return { status: 'verification-pending', duplicate: false, orderId: attempt.paymentIntent.orderId };
    }
  }

  private async confirmOrderReservations(tx: any, orderId: string, idempotencyPrefix: string) {
    const reservations = await tx.stockReservation.findMany({
      where: { orderItem: { sellerOrder: { orderId } }, status: { in: ['ACTIVE', 'CONFIRMED'] } },
      select: { id: true, status: true, warehouseId: true, offerId: true, quantity: true, warehouse: { select: { organizationId: true } } },
      orderBy: { id: 'asc' },
    });
    for (const reservation of reservations) {
      if (reservation.status === 'CONFIRMED') continue;
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`stock-reservation:${reservation.id}`}, 0))`;
      const locked = await tx.stockReservation.findUnique({ where: { id: reservation.id }, include: { allocations: true } });
      if (!locked || locked.status !== 'ACTIVE') continue;
      const warehouse = await tx.warehouse.findUnique({ where: { id: locked.warehouseId }, select: { organizationId: true, status: true, deletedAt: true, organization: { select: { status: true } } } });
      if (!warehouse || warehouse.status !== 'ACTIVE' || warehouse.deletedAt || warehouse.organization.status !== 'ACTIVE') {
        throw new ConflictException('Reservation warehouse is no longer active.');
      }
      const offer = await tx.sellerOffer.findUnique({ where: { id: locked.offerId }, select: { status: true, deletedAt: true, store: { select: { organizationId: true, status: true, organization: { select: { status: true } } } } } });
      if (!offer || offer.status !== 'ACTIVE' || offer.deletedAt || offer.store.status !== 'ACTIVE' || offer.store.organization.status !== 'ACTIVE') {
        throw new ConflictException('Seller offer is no longer active.');
      }
      if (warehouse.organizationId !== offer.store.organizationId) throw new ConflictException('Reservation ownership mismatch.');
      await tx.$queryRaw`SELECT "id" FROM "inventory_levels" WHERE "warehouseId" = ${locked.warehouseId}::uuid AND "offerId" = ${locked.offerId}::uuid FOR UPDATE`;
      const level = await tx.inventoryLevel.findUnique({ where: { warehouseId_offerId: { warehouseId: locked.warehouseId, offerId: locked.offerId } } });
      if (!level) throw new ConflictException('Reservation inventory level no longer exists.');
      const requested = this.toMilliUnits(locked.quantity.toString());
      const allocations = [...locked.allocations].sort((a: any, b: any) => a.lotId.localeCompare(b.lotId));
      const allocated = allocations.reduce((s: bigint, a: any) => s + this.toMilliUnits(a.quantity.toString()), 0n);
      if (allocated !== requested) throw new ConflictException('Reservation allocations do not match reserved quantity.');
      for (const allocation of allocations) {
        await tx.$queryRaw`SELECT "id" FROM "inventory_lots" WHERE "id" = ${allocation.lotId}::uuid FOR UPDATE`;
      }
      const lots = await tx.inventoryLot.findMany({ where: { id: { in: allocations.map((a: any) => a.lotId) } } });
      if (lots.length !== allocations.length) throw new ConflictException('Allocated inventory lot missing.');
      const lotsById = new Map(lots.map((l: any) => [l.id, l]));
      const now = new Date();
      if (locked.expiresAt.getTime() <= now.getTime()) throw new ConflictException('Stock reservation has expired and cannot be confirmed.');
      for (const allocation of allocations) {
        const lot: any = lotsById.get(allocation.lotId);
        const lotQty = this.toMilliUnits(lot.remainingQuantity.toString());
        const allocQty = this.toMilliUnits(allocation.quantity.toString());
        if (lotQty < allocQty) throw new ConflictException('Inventory lot no longer has enough quantity.');
        await tx.inventoryLot.update({ where: { id: allocation.lotId }, data: { remainingQuantity: this.fromMilliUnits(lotQty - allocQty) as any } });
        await tx.stockMovement.create({ data: { warehouseId: locked.warehouseId, offerId: locked.offerId, lotId: allocation.lotId, type: 'SALE', quantity: this.fromMilliUnits(allocQty) as any, referenceType: 'STOCK_RESERVATION', referenceId: locked.id, idempotencyKey: `reservation-sale:${locked.id}:${allocation.lotId}` } });
      }
      const onHand = this.toMilliUnits(level.onHandQuantity.toString());
      const reserved = this.toMilliUnits(level.reservedQuantity.toString());
      if (onHand < requested || reserved < requested) throw new ConflictException('Inventory quantities are inconsistent with this reservation.');
      await tx.inventoryLevel.update({ where: { id: level.id }, data: { onHandQuantity: this.fromMilliUnits(onHand - requested) as any, reservedQuantity: this.fromMilliUnits(reserved - requested) as any } });
      await tx.stockReservation.update({ where: { id: locked.id }, data: { status: 'CONFIRMED', confirmedAt: new Date(), releasedAt: null } });
    }
  }

  private toMilliUnits(value: string): bigint {
    const normalized = String(value).trim();
    if (!/^\d+(\.\d{1,3})?$/.test(normalized)) throw new ConflictException('Invalid inventory quantity data.');
    const [whole, fraction = ''] = normalized.split('.');
    return BigInt(whole) * 1000n + BigInt(fraction.padEnd(3, '0'));
  }
  private fromMilliUnits(value: bigint): string {
    const whole = value / 1000n;
    const fraction = String(value % 1000n).padStart(3, '0');
    return `${whole}.${fraction}`;
  }

  private async markInboxProcessed(id: string) {
    await this.prisma.paymentWebhookInbox.update({ where: { id }, data: { status: 'PROCESSED', processedAt: new Date(), lastError: null } });
  }

  private async requireReconciliation(attemptId: string, intentId: string, inboxId: string, reason: string) {
    await this.prisma.$transaction(async (tx) => {
      await tx.paymentAttempt.updateMany({ where: { id: attemptId, status: { not: 'SUCCEEDED' } }, data: { status: 'UNKNOWN', failureCode: reason.slice(0, 100) } });
      await tx.paymentIntent.updateMany({ where: { id: intentId, status: { not: 'SUCCEEDED' } }, data: { status: 'REQUIRES_RECONCILIATION' } });
      await tx.paymentWebhookInbox.updateMany({ where: { id: inboxId, status: { not: 'PROCESSED' } }, data: { status: 'FAILED', lastError: reason.slice(0, 500) } });
      await tx.paymentReconciliationJob.upsert({
        where: { attemptId },
        create: { attemptId, status: 'PENDING', availableAt: new Date(), lastError: reason.slice(0, 500) },
        update: {},
      });
    });
  }
}









