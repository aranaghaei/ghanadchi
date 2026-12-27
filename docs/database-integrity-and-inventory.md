# Database integrity and inventory concurrency

## Migration ownership

The initial migration includes PostgreSQL-specific `CHECK` constraints, partial
unique indexes, trigger functions, and deferred constraint triggers. These
features are deliberately kept in migration SQL because Prisma Schema Language
does not fully express the cross-row invariants.

Do not regenerate or replace `20261228111727_init/migration.sql` from the Prisma
schema. Keep the custom SQL when reviewing or creating later migrations. Run
migration diff/status against the configured shadow database before deploying.

## Inventory invariants enforced by PostgreSQL

- A seller offer's variant, when present, belongs to the same product.
- A warehouse and its seller offer belong to the same organization.
- A stock movement's lot belongs to the same warehouse and offer.
- A reservation allocation's lot belongs to the reservation's warehouse and offer.
- Scope-defining ownership fields cannot be reassigned after inventory history
  or dependent records exist.
- Every reservation's allocation quantities sum exactly to its reservation
  quantity (deferred until transaction commit).
- Active allocations for a lot cannot exceed that lot's remaining quantity.
- An inventory level's on-hand quantity equals the sum of its lot remaining
  quantities (deferred until transaction commit).
- An inventory level's reserved quantity equals the sum of ACTIVE reservations
  for that warehouse and offer (deferred until transaction commit).
- Numeric quantities, monetary values, dates, ratings, and coordinates are
  bounded by database `CHECK` constraints.
- Price tiers for an offer cannot have overlapping quantity ranges.
- Email uniqueness is case-insensitive, and URL slugs must be non-empty, lowercase, and trimmed.
- Stock movements, reservation allocations, and order status history are append-only; corrections use compensating records.
- Reservation lifecycle timestamps and transitions are checked by PostgreSQL.
- Partial unique indexes enforce at most one default address per organization
  and address type, one default warehouse per organization, one default
  variant per product, one primary media item per product, and one primary
  category per product.

## Required lock order for all future stock-writing services

Use one transaction for every stock operation. Preserve this lock order:

1. Acquire the relevant transaction-scoped advisory lock for idempotency or
   reservation lifecycle operations.
2. For an existing reservation lifecycle operation, lock its reservation row
   with `SELECT ... FOR UPDATE`.
3. When creating a new reservation, take shared locks on the warehouse and
   organization, then on the seller offer, store, and organization while
   validating their active state and ownership.
4. For an order-linked reservation, lock its `order_items` row with
   `SELECT ... FOR UPDATE` before the inventory aggregate. Sum its ACTIVE and
   CONFIRMED reservations while holding that lock; never allow the committed
   reservation quantity to exceed the order-item quantity.
5. Lock the `inventory_levels` row(s) with `SELECT ... FOR UPDATE`.
6. If lot rows must be changed, lock them in deterministic ascending UUID
   byte/codepoint order.
7. Update lot quantities, aggregate quantities, reservation/allocation state,
   and stock movement audit rows in that same transaction.

Reservation confirmation follows the same warehouse -> offer -> order item ->
inventory level -> lot order after it has locked the reservation row. Recheck
reservation and lot expiration only after all potentially blocking locks have
been acquired; timestamps captured before a lock wait are not valid for the
final expiry decision.

For transfers involving multiple warehouse/offer aggregates, lock all
`inventory_levels` rows in a stable sorted order before locking any lot rows.
All services that mutate a reservation must use the same advisory-lock key
format: `stock-reservation:<reservationId>`.

The deferred database checks also lock the corresponding inventory aggregate
row when validating lot/allocation totals. Do not introduce a stock-writing
path that bypasses these invariants or performs part of a stock operation
outside its transaction.

## Runtime database access

Use a dedicated non-superuser runtime database role in production. Keep schema
ownership and migration privileges in a separate deployment/migration role.
Do not grant `CREATEDB`, `CREATEROLE`, or superuser privileges to the API role.
Use TLS with certificate verification for remote production PostgreSQL
connections. Normalize email addresses to lowercase before writes and lookups;
the database also has a case-insensitive unique index as a backstop.

The Prisma PostgreSQL pool is configured for 10 connections per API instance;
budget this against the PostgreSQL connection limit and the number of running
instances before scaling horizontally. Connection acquisition, lock waits,
statements, and idle-in-transaction sessions have bounded timeouts.

## Prisma major-version policy

This repository currently uses Prisma ORM 7.10.1 and the `schema.prisma` /
`prisma migrate` workflow. Prisma ORM 8.0.1 is now the current major release,
but it replaces that workflow and requires a dedicated migration of the
contract, generated client, query layer, and deployment process. Prisma 7
remains maintained with bug and security fixes through 22 June 2028. Keep the
CLI and runtime packages pinned to the same Prisma 7 line until that separate
upgrade has been planned and tested; do not install Prisma 8 CLI over this
project as a routine patch.
