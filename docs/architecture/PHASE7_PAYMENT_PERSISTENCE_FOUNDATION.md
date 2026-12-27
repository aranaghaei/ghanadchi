# Phase 7 — Payment persistence foundation

## Scope

This phase adds durable records for a full-order payment using ZarinPal in IRR:

- `PaymentIntent`: one financial snapshot per buyer `Order`.
- `PaymentAttempt`: each provider request/retry, including unique provider authority and provider reference.
- `PaymentSession`: persisted redirect URL/expiry for one attempt.
- `PaymentWebhookInbox`: idempotent callback inbox that retains the original payload.

A single intent per order is deliberate: this schema represents one full payment for the whole buyer order. It does not model split tender, partial payment, seller-by-seller settlement, refunds, chargebacks, fees, tax allocation, or a general ledger.

## Financial and integrity rules

1. The intent is unique by `orderId`; its `amountRials`, `currency`, and idempotency key are immutable. Once an intent exists, the database also prevents changing the parent order total/currency.
2. At insertion, the database checks that the intent amount/currency match the order total/currency. The supported provider currency is currently constrained to `IRR`.
3. Every attempt snapshots the intent amount/currency. A database trigger checks the snapshot at insertion and prevents changing its financial identity later.
4. Provider authority and reference IDs are unique per provider when present. They cannot be reassigned after being set.
5. A redirect session is one-per-attempt. Its redirect URL and expiry are immutable; consuming it is one-way.
6. Callback payload identity and raw payload are immutable. Processing metadata can advance, and retry count cannot decrease.
7. Browser return/callback is not proof of payment. The application must call ZarinPal server-to-server verify and compare authority, attempt, amount, provider and order before any success transition.
8. ZarinPal response code `101` (“already verified”) must only be accepted when a previously persisted successful attempt/reference can be reconciled. It must not create success from an uncorrelated callback.
9. No order status or inventory mutation is performed by this migration. A later application use case must lock the intent/attempt, verify, then atomically persist the verified result and apply the agreed order/inventory transition.

## Environment configuration

The Nest config allow-list and validation now include optional:

- `ZARINPAL_MERCHANT_ID`
- `ZARINPAL_SANDBOX`
- `ZARINPAL_ALLOW_SANDBOX_IN_PRODUCTION`
- `ZARINPAL_BASE_URL`
- `ZARINPAL_CALLBACK_URL`

The provider adapter still performs runtime policy checks. Configure a real HTTPS callback URL and merchant UUID before enabling the gateway. Never enable production sandbox unless there is an explicit, reviewed reason.

## Deployment sequence

1. Back up the database and rehearse the migration against a production-like PostgreSQL copy.
2. Apply the migration through the repository's normal Prisma migration deployment process.
3. Install the repository's locked dependencies and run Prisma client generation; this phase changes the Prisma schema but intentionally does not hand-edit generated client output.
4. Run API unit tests, Prisma schema validation, migration checks, and integration tests against PostgreSQL.
5. Only then implement the application use cases for intent creation, attempt creation, callback inbox ingestion, verification/reconciliation and atomic order/inventory settlement.

## Explicitly not complete

This phase does not provide payment HTTP endpoints, checkout UI, callback controller, payment orchestration, automatic retries, reconciliation worker, capture/settlement, refunds, ledger, or production certification. The provider adapter remains transport-only. The migration and tests have not been executed in this environment.
