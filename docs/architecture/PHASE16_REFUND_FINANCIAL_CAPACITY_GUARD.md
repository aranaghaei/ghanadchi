# Phase 16 — Refund Financial Capacity Guard

## Scope

This phase strengthens the read-only refund execution-readiness endpoint. It calculates the remaining refundable capacity for a successful payment attempt while accounting for other refund requests that still reserve funds.

## Reservation policy

The following states reserve refund capacity:

- `REQUESTED`
- `APPROVED`
- `PROCESSING`
- `SUCCEEDED`
- `MANUAL_REVIEW`

`MANUAL_REVIEW` remains reserved because its external outcome is not known to be terminal. `REJECTED` and `FAILED` are not reserved.

The current refund is excluded from the aggregate so the readiness check compares its amount against capacity remaining after all *other* reservations. The response exposes `otherReservedAmountRials`, `remainingRefundableRials`, and `checks.amountWithinRemainingBalance` as decimal strings/boolean values safe for JSON serialization.

## Safety boundary

This endpoint remains read-only. It does not enqueue or execute a refund, call ZarinPal, alter refund state, or claim that a refund is executable. Automated execution remains blocked until the merchant's current refund API contract, endpoint, authentication, limits, and account enablement have been confirmed by ZarinPal.

## Files

- `apps/api/src/modules/admin/application/payment-refund-readiness.service.ts`
- `apps/api/src/modules/admin/application/payment-refund-readiness.service.spec.ts`

No Prisma schema change or migration is required.

## Validation

Unit tests were added/expanded for available capacity, failed prerequisites, and over-capacity refunds. They must be run in the project environment with installed dependencies. This delivery environment does not contain the project's `node_modules` or PostgreSQL service, so test execution, build, and database validation were not performed here.
