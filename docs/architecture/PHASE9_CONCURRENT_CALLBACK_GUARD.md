# Phase 9 — Concurrent Callback Verification Guard

## Scope

This phase hardens the existing ZarinPal callback path against concurrent browser
returns (refreshes, duplicate tabs, and provider/browser retries). It does not
change order status, inventory, accounting, refunds, or settlement policy.

## Change

`PaymentCheckoutService.handleZarinpalCallback` now claims both the durable
callback inbox row and the payment attempt using conditional `updateMany`
compare-and-set operations inside one database transaction.

- The inbox can be claimed only from `RECEIVED` or retryable `FAILED`.
- The attempt can be claimed only from `PENDING` or `UNKNOWN`.
- Both claims must succeed; otherwise the transaction rolls back.
- Only the callback that successfully claims the attempt calls ZarinPal's
  server-to-server `verify` endpoint.
- A concurrent callback returns `verification-in-progress`, or reports the
  already-persisted successful reference if the first callback has completed.
- Existing `SUCCEEDED` and non-authoritative `NOK` handling remains in place.

This prevents concurrent callbacks from issuing competing verify requests and
from interpreting provider code 101 before the first callback has persisted the
reference ID.

## Operational notes

A process crash after claiming leaves the attempt in `VERIFYING` and inbox in
`PROCESSING`. This is intentionally fail-closed: it does not permit a new
charge. A future reconciliation worker/operator workflow must inspect stale
claims and decide whether to retry verification. Do not automatically reset
stale `VERIFYING` attempts to `PENDING` without checking provider state.

## Validation

A unit test covers the losing concurrent callback path and asserts that the
provider verify method is not called. Tests/build/Prisma validation and
PostgreSQL concurrency testing must be run in the project environment before
deployment; they are not claimed as executed in this delivery.
