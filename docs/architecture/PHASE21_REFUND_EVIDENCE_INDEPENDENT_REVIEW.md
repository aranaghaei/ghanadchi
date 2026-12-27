# Phase 21 — Refund Evidence Independent Review

## Goal
Add a second-person review record for reconciliation evidence collected while a refund is in `MANUAL_REVIEW`.

## Behavior
- An authenticated platform administrator may review a single evidence record once.
- The reviewer must differ from the evidence submitter, original refund requester, and original refund approver/rejector.
- Decisions are `ACCEPTED`, `REJECTED`, or `NEEDS_MORE_INFO`.
- `ACCEPTED` is disallowed for `UNKNOWN` observations or `OTHER` sources.
- A unique evidence constraint and idempotency key make the review single-write and replay-safe.
- Review records are append-only at the database layer and create a payment audit event in the same serializable transaction.
- Evidence listings include the review summary.

## Critical financial boundary
This phase does not change refund request status, execution job status, payment state, ledger, order, inventory, or provider state. An accepted evidence review is an internal control outcome, not proof that funds moved. No ZarinPal refund API is called.

## API
`POST /admin/payments/refund-reconciliation-evidence/:evidenceId/review`

Body:
- `decision`: `ACCEPTED | REJECTED | NEEDS_MORE_INFO`
- `reason`: 10–1000 characters
- `idempotencyKey`: 8–120 URL-safe characters

The existing evidence listing endpoint returns a `review` object when one exists.

## Migration
Apply `20261228290000_refund_evidence_independent_review` after migrations through Phase 20, then regenerate Prisma Client.

## Validation
Unit tests were added but require the repository's installed dependencies to execute. Build, Prisma validation/generation, and PostgreSQL migration execution must be performed in the project environment before deployment.
