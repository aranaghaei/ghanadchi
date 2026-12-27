# Phase 14 — Refund separation of duties

## Change
A refund request cannot be approved or rejected by the same platform user who created it. The rule is enforced in the application service inside the same database transaction used to read and transition the request.

## Why
Refund decisions are privileged financial actions. Requiring a different actor reduces self-approval risk and creates a basic maker-checker control without inventing provider execution semantics.

## API impact
No route or database migration is added. Existing `POST /admin/payments/refunds/:refundId/approve` and `/reject` endpoints now return `403` when the authenticated actor is also `requestedByUserId`.

## Safety boundary
This phase does not call ZarinPal, mark refunds as completed, update orders, alter inventory, or post ledger entries. Actual provider refund execution remains blocked until the merchant's ZarinPal refund service is enabled and its current API contract, authentication, amount limits, idempotency behavior, and result semantics are confirmed for this merchant account.

## Validation
Unit tests cover self-approval and self-rejection and assert no state update or audit event occurs. Execute the API test suite and build in the project environment before deployment.
