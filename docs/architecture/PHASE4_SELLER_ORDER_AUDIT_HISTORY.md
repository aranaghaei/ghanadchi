# Phase 4 — Seller order audit history

## Scope

This phase adds an append-only, database-generated history for seller-side order status. It records the initial status and every subsequent status transition in `seller_order_status_history`.

## Guarantees

- Every newly inserted seller order gets an initial history row.
- Every actual `seller_orders.status` change gets a matching history row in the same transaction.
- The actor is read from the transaction-local PostgreSQL setting `app.user_id` only when it is a valid UUID. If the application has not set it, `changedBy` remains null rather than trusting a caller-supplied history value.
- The runtime role `gh_runtime`, when present, can read but cannot insert, update, delete, or truncate the history table.
- A defensive trigger rejects UPDATE and DELETE even if table privileges are accidentally broadened later.

## Application integration

Before changing a seller order status, the authenticated request transaction should set the actor with a transaction-local setting, for example:

```sql
SELECT set_config('app.user_id', '<authenticated-user-uuid>', true);
```

Do not accept this UUID from an untrusted request body. Derive it from the authenticated principal. If this setting is omitted, the history still records the transition with a null actor.

## Deployment

1. Back up the database and rehearse restore.
2. Apply this migration using the schema-owner migration role, not `gh_runtime`.
3. Regenerate Prisma Client from `apps/api/prisma/schema.prisma`.
4. Verify the initial history row for pre-existing seller orders is not backfilled by this migration; this migration records new inserts and future status transitions only. If historical backfill is required, perform a separately reviewed, explicitly labeled baseline import.
5. Run API tests and PostgreSQL integration tests for insert, transition, rollback, actor propagation, and denied direct writes.

## Validation status

The migration and Prisma schema were reviewed statically. PostgreSQL execution, Prisma validation/client generation, and automated tests were not run in this environment.
