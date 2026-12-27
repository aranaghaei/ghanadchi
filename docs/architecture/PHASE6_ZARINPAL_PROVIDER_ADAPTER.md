# Phase 6 — ZarinPal provider adapter

## Source review

The uploaded `PowerSell.zip` contains a ZarinPal v4 transport adapter and an order-payment workflow. Reviewed source files:

- `lib/server/payment-providers/zarinpal.ts`
- `lib/domains/payments/infrastructure/providers/zarinpal.provider.ts`
- `lib/domains/payments/infrastructure/order-payment-workflow.ts`
- `lib/domains/payments/application/http/legacy/order/checkout.ts`
- `lib/domains/payments/application/http/legacy/order/callback.ts`

The prior implementation includes server-derived payment amount, IRR-only gateway amount, authority validation, server-to-server verification, idempotent callback inbox, and a local capture workflow. The full workflow is PowerSell-specific: it depends on commerce tables, regional database routing, and capture/ledger services absent from Ghanadchi. It has therefore not been copied wholesale.

## What this phase adds

- NestJS `ZarinpalGatewayService` for ZarinPal v4 request and verify calls.
- Live/sandbox endpoint selection and production sandbox guard.
- Merchant UUID, authority, callback URL, and amount validation.
- Rial-only `bigint` amount input to avoid floating-point conversion.
- Bounded response size, timeout, redirect rejection, and stable error codes.
- Handling for provider response codes 100 (verified) and 101 (already verified).
- Unit tests for request payload, verification, callback URL substitution, amount bounds, and invalid merchant configuration.
- `PaymentsModule` registration in the API application.

## Required environment

Set these values in the API runtime environment; never commit real credentials:

```dotenv
ZARINPAL_MERCHANT_ID=<merchant UUID>
ZARINPAL_SANDBOX=false
ZARINPAL_CALLBACK_URL=https://<public-api-host>/api/v1/payments/zarinpal/callback
# Optional:
ZARINPAL_BASE_URL=https://payment.zarinpal.com/pg/v4/payment
```

Production callback and gateway URLs must use HTTPS. Sandbox mode is blocked in production unless `ZARINPAL_ALLOW_SANDBOX_IN_PRODUCTION=true` is explicitly set; do not enable this override for the live merchant.

## Important boundary — not yet a complete payment feature

The current Ghanadchi Prisma schema has orders and seller orders, but no local payment intents/attempts, provider sessions, durable callback inbox, capture records, refunds, or financial ledger. The API also has no payment checkout or callback controller/use case yet.

This phase deliberately adds only the provider transport boundary. It does **not** create a payable intent, trust browser callbacks, mark orders paid, confirm stock reservations, create seller balances/settlements, or process refunds.

Do not expose this adapter directly to clients. The next phase must add payment persistence and a transactional workflow: create/lock an intent from server-owned order totals; persist authority and amount; accept callbacks into a durable idempotent inbox; call provider verification server-to-server; then capture payment and update order/stock through a defined transactional workflow. Provider code 101 must only be reconciled against a previously persisted matching local attempt; it cannot independently establish a local successful payment.

## Validation status

Unit tests were added but not executed in this environment. Prisma generation, API build, live gateway calls, and PostgreSQL integration tests remain outstanding. Test with a sandbox merchant before enabling the live merchant.
