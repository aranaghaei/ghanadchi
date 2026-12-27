# Phase 11 — Durable Payment Reconciliation Worker

## Scope

Adds a PostgreSQL-backed retry queue for payment attempts that enter the existing `requireReconciliation` path. The worker uses `FOR UPDATE SKIP LOCKED`, expiring leases, bounded batches, exponential backoff, and a terminal manual-review state. Multiple API instances may run the worker safely; only the current lease token may update a claimed job.

## Safety properties

- The worker only calls ZarinPal `verify`; it never creates a new checkout or charge.
- It only processes an existing attempt with a persisted authority and a reconciliation-eligible state.
- A verified provider reference is persisted to the job before local settlement. If the process crashes after provider verification, the next worker reuses that reference instead of verifying again and losing it to provider code 101.
- Provider `already-verified` without a previously persisted local reference moves to `MANUAL_REVIEW`; no reference is fabricated.
- Local settlement locks the payment intent and attempt, checks amount/state invariants, and writes the payment records in one transaction. It does not transition the order or inventory.
- Transient failures are rescheduled with exponential backoff, capped at six hours; after eight tries they move to `MANUAL_REVIEW`.
- Expired PROCESSING leases can be reclaimed. Lease tokens prevent an old worker from overwriting a newer claim.

## Deployment

1. Back up the database and apply this migration after the payment persistence migrations.
2. Regenerate Prisma Client.
3. Deploy the API. The worker starts with the PaymentsModule and polls every 15 seconds, processing at most five jobs per batch.
4. Monitor `payment_reconciliation_jobs` counts by status. `MANUAL_REVIEW` requires an operator process; it is intentionally not auto-cleared.

## Known boundaries

- This queue is enqueued when the existing callback verification path calls `requireReconciliation`. It does not yet automatically discover every stale INITIATING attempt or orphaned provider authority.
- `MANUAL_REVIEW` requires a future audited operator workflow.
- No automatic order acceptance, inventory confirmation, ledger posting, refund, or payout is performed.
- The worker relies on the existing ZarinPal adapter and its current API contract; run sandbox integration tests before production.
