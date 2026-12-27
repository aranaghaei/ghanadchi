# Phase 18 — Refund Execution Operations Monitor

## Scope

Adds a read-only platform-admin API for observing durable refund execution jobs introduced in Phase 17. The endpoint exposes bounded job details and operational counts, including processing jobs whose lease has expired.

## API

`GET /admin/payments/refund-execution-jobs?status=<optional>&limit=<1..100>`

Access is inherited from `AdminPaymentsController`: authenticated platform users with `ADMIN` or `SUPER_ADMIN` roles only.

Supported statuses: `BLOCKED_PROVIDER_UNCONFIRMED`, `PENDING`, `PROCESSING`, `SUCCEEDED`, `FAILED`, `MANUAL_REVIEW`.

The response contains a summary and at most 100 recent jobs. Monetary values are serialized as decimal strings. Lease tokens are never selected or returned. Error text is bounded to 500 characters.

## Safety properties

- Read-only: no job claim, retry, lease extension, status transition, or provider request is performed.
- The endpoint does not make blocked jobs executable.
- Expired leases are counted for operator visibility; this phase does not automatically recover them.
- Provider execution remains disabled until the merchant's ZarinPal refund API contract and access are confirmed.

## Dependency

Phase 17 schema and migration are prerequisites. Apply migration `20261228270000_refund_execution_orchestration` after the prior refund workflow migration, then regenerate Prisma Client.

## Validation

Unit tests cover summary output, status filtering, bounded limits, and invalid input. Tests, Prisma generation, application build, and database migration must be run in the project's installed environment before deployment.
