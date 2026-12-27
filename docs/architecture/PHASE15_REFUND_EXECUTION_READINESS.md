# Phase 15 — Refund execution readiness gate

## Scope

This phase adds a read-only administrative readiness endpoint for an approved refund. It checks that the refund is approved, the original payment succeeded, a provider reference exists, and no refund reference has already been recorded.

Endpoint: `GET /admin/payments/refunds/:refundId/execution-readiness`

The endpoint is protected by the existing session and platform-role guards (`ADMIN`, `SUPER_ADMIN`). It does not call ZarinPal, update a refund, change an order, or move money.

## Why execution remains disabled

ZarinPal's public announcements describe a refund product, but later public announcements also describe its temporary suspension and a changed future offering. Public material therefore does not establish a stable, generally available merchant API contract for this integration. Merchant-specific activation, endpoint, authentication, request/response contract, limits, and idempotency semantics must be confirmed directly with ZarinPal before implementing an automated call.

Until that confirmation is available, the endpoint always returns `executable: false` with `ZARINPAL_REFUND_API_NOT_CONFIRMED_FOR_THIS_MERCHANT`. Do not enable execution by setting an environment flag.

## Deployment

No database migration is required. Rebuild Prisma Client only if the project schema has changed independently. Run the API unit tests and build in the repository's normal dependency environment before deployment.

## Safety properties

- Read-only database access.
- No provider request and no retry.
- No automatic status transition to `PROCESSING`, `SUCCEEDED`, or `FAILED`.
- No order or inventory mutation.
- Existing Phase 14 separation-of-duties check is retained in `payment-refund.service.ts`.
