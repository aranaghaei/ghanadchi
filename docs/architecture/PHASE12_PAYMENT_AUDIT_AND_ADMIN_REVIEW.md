# Phase 12 — Payment Audit & Admin Review

Adds privileged payment investigation and append-only administrative notes.

## API
- `GET /admin/payments/attempts/:attemptId`: attempt, intent snapshot, session metadata, reconciliation job, callback inbox summaries and latest 50 audit events.
- `POST /admin/payments/attempts/:attemptId/notes`: accepts `{ "reason": "..." }` and records the authenticated administrator's note.

Both require a session and platform role `ADMIN` or `SUPER_ADMIN`.

## Integrity and safety
`payment_audit_events` references the attempt and acting user. A database trigger rejects UPDATE and DELETE. The API cannot mark payment successful, set a provider reference, capture funds, refund, or alter order/inventory state. An audit note is not settlement evidence.

## Deployment
The supplied Projects.zip did not include Phase 11 worker integration. This delivery includes its prerequisites. Apply `20261228240000_payment_reconciliation_jobs` before `20261228250000_payment_audit_events`, regenerate Prisma Client, then run tests/build in the project's normal environment.

## Validation
Source-level review only. Dependencies and PostgreSQL were unavailable; Prisma validation, TypeScript build, tests and migration execution were not run. Validate on staging first.
