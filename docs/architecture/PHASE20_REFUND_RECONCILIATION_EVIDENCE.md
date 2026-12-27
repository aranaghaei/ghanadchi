# Phase 20 — Refund Reconciliation Evidence Ledger

## Scope

This phase adds an append-only evidence ledger for refund execution jobs already quarantined in `MANUAL_REVIEW`.

## API

- `POST /admin/payments/refund-execution-jobs/:jobId/reconciliation-evidence`
- `GET /admin/payments/refund-execution-jobs/:jobId/reconciliation-evidence`

Both endpoints inherit the existing session authentication and `ADMIN` / `SUPER_ADMIN` platform-role guard.

The POST body requires:

- `source`: `PROVIDER_DASHBOARD`, `PROVIDER_SUPPORT_CASE`, `BANK_STATEMENT`, or `OTHER`
- `observation`: `REFUNDED`, `NOT_REFUNDED`, or `UNKNOWN`
- `evidenceReference`: external case/reference label (3–160 chars)
- `reason`: explanation (10–1000 chars)
- `idempotencyKey`: stable client key (8–120 chars)

## Safety properties

- Evidence can only be appended while both the execution job and refund request are `MANUAL_REVIEW`.
- The original refund requester cannot submit reconciliation evidence for that request.
- Repeating the same idempotency key and identical payload returns the existing record; reusing it with a different payload is rejected.
- Evidence is immutable at the database level (UPDATE/DELETE trigger).
- Each evidence write and its payment audit event are committed in one serializable transaction.
- An observation is not proof that money moved. This phase does not change refund/job status, provider references, ledger balances, orders, or inventory.

## Migration

Apply `20261228280000_refund_reconciliation_evidence` after all earlier payment/refund migrations, including Phase 17's `20261228270000_refund_execution_orchestration`.

## Phase 19 dependency

The supplied project archive did not contain the Phase 19 expired-lease quarantine implementation. This delivery includes the previously delivered Phase 19 recovery service and its controller/module wiring so that Phase 20's `MANUAL_REVIEW` workflow is reachable. No Phase 19 migration is required.

## Verification status

Unit tests are included but were not executed in this environment. Prisma validation, generated-client refresh, build, and PostgreSQL migration execution must be run in the project environment before deployment.
