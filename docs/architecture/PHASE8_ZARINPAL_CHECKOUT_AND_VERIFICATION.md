# Phase 8 — ZarinPal checkout and callback verification

## Scope

This phase connects the payment persistence foundation to an authenticated checkout endpoint and a public ZarinPal return endpoint. It creates an immutable order-amount snapshot, persists each checkout attempt before contacting the provider, persists the returned authority/session, stores callback events in the durable inbox, and verifies `Status=OK` server-to-server before marking the local payment intent/attempt successful.

## API

- `POST /api/v1/payments/orders/:orderId/checkout`
  - Requires the existing session cookie and `X-Organization-ID` context.
  - Accepts `Idempotency-Key` (8–120 ASCII letters/digits/period/underscore/colon/hyphen).
  - Only the order's buyer organization can pay. Payer roles: OWNER, ADMIN, BUYER, PURCHASING_MANAGER, FINANCE_MANAGER.
  - The amount is loaded from the database; no client-supplied amount is accepted.
  - Returns `paymentIntentId`, `paymentAttemptId`, `amountRials`, `currency`, `redirectUrl`, and session expiry.
- `GET /api/v1/payments/zarinpal/callback?Authority=...&Status=OK|NOK`
  - Public provider return route; callback values are treated as untrusted input.
  - `NOK` is retained as a non-authoritative browser return and does not cancel the attempt; this prevents a forged callback URL from releasing the one-live-attempt lock. The pending attempt remains blocked until a reconciliation/expiry workflow is available.
  - `OK` is not proof of payment. The server calls ZarinPal verify with the stored amount and authority.
  - Provider code 100 is persisted as success. Code 101 is not accepted as proof unless a matching successful local attempt/reference is already stored; otherwise the payment is placed into reconciliation.

## Concurrency and idempotency

- Order row is locked before intent creation, serializing concurrent checkout starts for one order.
- Intent amount/currency are copied from the locked order and guarded by database triggers.
- Every attempt has a unique hash-derived idempotency key.
- A partial unique index permits at most one live attempt (`INITIATING`, `PENDING`, `VERIFYING`, `UNKNOWN`) per intent.
- Provider request creation is never retried automatically after a timeout or an uncertain response. The attempt becomes `UNKNOWN` and the intent requires reconciliation.
- The callback inbox is unique by provider/event key. Payment state settlement is protected by intent and attempt row locks.
- Provider reference and authority uniqueness are enforced by PostgreSQL.

## Deliberate business boundary

A successful verification changes only `PaymentAttempt`, `PaymentIntent`, `PaymentSession`, and `PaymentWebhookInbox`. It does **not** confirm the buyer order, seller orders, or stock reservations. The current order lifecycle has separate seller-confirmation semantics, and the codebase has no defined capture/ledger/refund workflow yet. Automatically confirming orders or consuming stock at gateway callback time would couple payment acceptance to an unverified business rule. A later phase must define whether payment is due before seller confirmation, whether stock reservations are committed at payment time, and how cancellations/refunds/reconciliation are represented.

## Database rollout

Apply migrations in order, including:

1. `20261228230000_payment_persistence_foundation`
2. `20261228233000_payment_attempt_idempotency`

Then regenerate the Prisma client from `apps/api/prisma/schema.prisma`. Back up and rehearse on a database copy before production. Do not manually insert into payment tables outside the application services.

## Required environment

- `ZARINPAL_MERCHANT_ID`: merchant UUID.
- `ZARINPAL_SANDBOX`: `true` or `false` (default `false`).
- `ZARINPAL_CALLBACK_URL`: exact public callback URL, including `/api/v1/payments/zarinpal/callback`.
- `ZARINPAL_BASE_URL`: optional API base override; normally leave unset.
- `ZARINPAL_ALLOW_SANDBOX_IN_PRODUCTION`: default `false`; do not enable for production payments.

Production requires a merchant id and HTTPS callback URL. Sandbox is blocked in production unless an explicit override is set; production use should keep that override false.

## Validation status and limitations

Unit tests were added for input boundaries, environment validation, and gateway behavior. This environment has no installed workspace dependencies, Prisma CLI, or PostgreSQL service, so Vitest, Prisma schema validation/client generation, migrations, and live gateway calls were not executed. This phase is not a production certification. Before enabling live payments, verify merchant-specific limits/fees and the current provider account/API contract, run migrations on staging, test success/cancel/timeout/duplicate callbacks, and add operational reconciliation tooling.
