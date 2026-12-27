# Phase 10 — Payment reconciliation visibility

## Scope
Adds a read-only platform-admin report for stale payment attempts and callback inbox records. It is intentionally a visibility and triage step, not an automated financial recovery mechanism.

## Endpoint
`GET /admin/payments/reconciliation?staleMinutes=10&limit=50`

Requires an authenticated platform `ADMIN` or `SUPER_ADMIN` session. `staleMinutes` is clamped to 1–1440; `limit` is clamped to 1–100. The response contains counts, a bounded list of stale `INITIATING`/`VERIFYING`/`UNKNOWN` attempts, and stale `RECEIVED`/`PROCESSING`/`FAILED` callback inbox records. BigInt amounts are serialized as decimal strings.

## Safety properties
- Read-only database queries; no provider calls and no writes.
- Does not mark an attempt paid, failed, or expired.
- Does not release an active-attempt guard or allow another charge.
- No raw callback payload, card data, email, or phone is returned.
- Bounded result size and bounded staleness parameters.

## Operational procedure
Use this report to identify records requiring manual investigation. For each item, reconcile the local authority, amount snapshot, provider verification result, and bank/provider settlement evidence. Never treat browser callback `Status=NOK` as authoritative evidence of non-payment. A provider `already-verified` response without a locally persisted reference remains a manual reconciliation case; do not fabricate a reference or infer success.

## Not included
No scheduler, automatic retry, automated settlement, refund, ledger posting, or order/inventory mutation is introduced. These require a separately reviewed durable job/lease model and explicit accounting and order lifecycle rules.

## Validation
Unit test added. Build, test execution, Prisma generation, and PostgreSQL integration checks must be run in the project environment before deployment.
