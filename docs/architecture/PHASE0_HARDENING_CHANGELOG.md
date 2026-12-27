# Phase 0 hardening — change log and rollout notes

## Changed artifacts

- `apps/api/prisma/schema.prisma`: all `DateTime` fields now explicitly map to `TIMESTAMPTZ(3)`.
- `apps/api/prisma/migrations/20261228190000_b2b_integrity_hardening/migration.sql`:
  - Converts legacy `TIMESTAMP WITHOUT TIME ZONE` columns by interpreting existing values as UTC.
  - Rejects order items whose offer belongs to another seller store.
  - Enforces item currency and line-total arithmetic.
  - Defers seller-order and buyer-order financial rollup checks until transaction commit.
  - Revokes UPDATE/DELETE/TRUNCATE privileges on append-only ledgers from `gh_runtime` when that role exists.
- Inventory reserve/confirm/release commands now require the caller's `organizationId`; reservation reads, idempotent replays, warehouse locks and offer locks are tenant-scoped before returning or mutating records.
- Confirmation revalidates warehouse/offer ownership and the total reservation commitment against the linked order-line quantity while holding the order-item lock.
- Inventory unit tests cover cross-organization access attempts and over-committed order lines.
- `docs/architecture/GHANADCHI_MASTER_BUSINESS_TECHNICAL_ARCHITECTURE.md`: canonical business and technical architecture baseline.

## Important migration preconditions

1. Take a verified database backup and rehearse restore before applying this migration.
2. Confirm legacy timestamp values were written as UTC wall-clock values. The migration deliberately uses `value AT TIME ZONE 'UTC'`; if any legacy values were written in local server time, reconcile them before migration.
3. Apply migrations with the dedicated migration/schema-owner role, never with `gh_runtime`.
4. Regenerate Prisma Client from the updated schema and deploy the matching application build.
5. Run the full API test suite and the audit/concurrency suite against the migrated database.
6. Validate representative buyer and seller orders so that line, seller-order and buyer-order totals reconcile exactly.

## Verification status

The source-level changes and regression test were added in this delivery. A live PostgreSQL migration rehearsal, Prisma Client regeneration, and full test run were not possible in this execution environment because the project package manager/dependencies and database service were not available. Do not mark Phase 0 complete or deploy to production until those checks pass.

## Remaining Phase 0 work

- Add request-level tenant/resource authorization to every future inventory/order command endpoint; service-level ownership checks must remain even when guards exist.
- Add database-level order status/history transition enforcement and complete the centralized state-machine service.
- Implement expired-lot accounting and reconciliation movements so expired inventory cannot remain in aggregate on-hand quantities.
- Add explicit idempotency, concurrency and tenant-isolation tests for every write endpoint.
- Establish payment/ledger, invoice, shipment, return and settlement workflows before claiming end-to-end B2B readiness.
