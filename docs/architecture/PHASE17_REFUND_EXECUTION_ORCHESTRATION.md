# Phase 17 — Refund Execution Orchestration Foundation

## Scope
This phase adds a durable execution-intent record for each approved refund. It does **not** call ZarinPal, dispatch money, or mark a refund successful.

## Behavior
- Approval creates one `PaymentRefundExecutionJob` in the same Prisma transaction as the approval and audit event.
- A database trigger provides a second integrity layer: any transition to `APPROVED` creates the unique job if it does not already exist.
- The job starts as `BLOCKED_PROVIDER_UNCONFIRMED`; this is intentional until the merchant's refund API endpoint, authentication, request/response contract, limits, and account entitlement are confirmed.
- The readiness endpoint now exposes the associated execution-job state.
- Unique `refundRequestId` prevents duplicate execution intents.
- Lease fields and indexes are reserved for a later worker, but no worker is allowed to claim blocked jobs.

## Apply
Apply migrations in order, including `20261228270000_refund_execution_orchestration`, then regenerate Prisma Client.

## Operational safety
Do not manually change a job to `PENDING`. First obtain written confirmation and technical documentation from ZarinPal for this merchant. A future dispatcher must use provider-supported idempotency or a reconciliation-safe protocol; a timeout must never trigger a blind second refund request.

## Validation limitations
Unit tests are added but were not executed in this environment. Prisma validation, application build, and PostgreSQL migration execution were not available here.
