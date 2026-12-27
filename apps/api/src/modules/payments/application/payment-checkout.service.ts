import {
  BadGatewayException, ConflictException, ForbiddenException, Injectable,
  NotFoundException, ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { ZarinpalGatewayError, ZarinpalGatewayService } from '../infrastructure/zarinpal-gateway.service.js';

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
    if (!attempt) return { status: 'not-found', duplicate: false };

    const eventKey = createHash('sha256').update(`${authority}:${providerStatus}`).digest('hex');
    const inbox = await this.prisma.paymentWebhookInbox.upsert({
      where: { provider_eventKey: { provider: 'ZARINPAL', eventKey } },
      create: { provider: 'ZARINPAL', eventKey, authority, payload: { authority, status: providerStatus }, status: 'RECEIVED' },
      update: {},
    });
    if (inbox.status === 'PROCESSED') return { status: 'processed', duplicate: true };
    if (attempt.status === 'SUCCEEDED' && attempt.providerReferenceId) {
      await this.markInboxProcessed(inbox.id);
      return { status: 'already-paid', duplicate: true, referenceId: attempt.providerReferenceId };
    }
    if (!['PENDING', 'UNKNOWN', 'VERIFYING'].includes(attempt.status)) {
      await this.prisma.paymentWebhookInbox.update({ where: { id: inbox.id }, data: {
        status: 'FAILED', lastError: 'PAYMENT_STATE_REQUIRES_RECONCILIATION',
      } });
      return { status: 'reconciliation-required', duplicate: false };
    }

    if (providerStatus === 'NOK') {
      // NOK is an unauthenticated browser return, not signed provider evidence.
      // Keep the attempt pending; only server verification or reconciliation
      // may release the active-attempt lock and permit another charge.
      await this.prisma.paymentWebhookInbox.update({ where: { id: inbox.id }, data: {
        status: 'PROCESSED', processedAt: new Date(),
        processingTries: { increment: 1 }, lastError: 'NON_AUTHORITATIVE_NOK_RETURN',
      } });
      return { status: 'cancel-return-recorded', duplicate: false };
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
      return { status: 'verification-in-progress', duplicate: true };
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
        return { status: 'reconciliation-required', duplicate: false };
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
        await tx.paymentSession.updateMany({ where: { attemptId: currentAttempt.id, consumedAt: null }, data: { consumedAt: new Date() } });
        await tx.paymentWebhookInbox.update({ where: { id: inbox.id }, data: { status: 'PROCESSED', processedAt: new Date(), lastError: null } });
        return true;
      });
      return settled ? { status: 'paid', duplicate: false, referenceId: verification.referenceId } : { status: 'reconciliation-required', duplicate: false };
    } catch (error) {
      await this.requireReconciliation(attempt.id, attempt.paymentIntentId, inbox.id,
        error instanceof ZarinpalGatewayError ? error.code : 'VERIFICATION_FAILED');
      if (error instanceof NotFoundException) throw error;
      return { status: 'verification-pending', duplicate: false };
    }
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
