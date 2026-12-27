# Phase 1 — Reservation lifecycle hardening

## Change

`stock_reservations.expiresAt` is now immutable after the reservation is created.
The database lifecycle trigger rejects changes to this field in every state,
including `ACTIVE` reservations. The rejection uses SQLSTATE `23514` and the
constraint identifier `stock_reservations_expiration_immutable`.

## Why

The previous trigger protected expiration only after a reservation became
terminal. A direct SQL update could therefore extend an active reservation
indefinitely, bypassing the application workflow and expiry worker. No current
application service legitimately changes `expiresAt` after INSERT, so the
stronger invariant does not remove a supported workflow.

## Deployment

1. Back up the database and verify the Phase 0 migration is recorded as applied.
2. Apply this migration with the schema-owner migration role, not `gh_runtime`.
3. Verify a normal reservation can still transition ACTIVE → CONFIRMED,
   ACTIVE → RELEASED, and ACTIVE → EXPIRED.
4. Verify an UPDATE changing `expiresAt` fails with
   `stock_reservations_expiration_immutable`.
5. Run the inventory service unit tests and the reservation concurrency audit.

This patch was statically reviewed only in the current workspace. PostgreSQL
execution and automated tests have not been run here because the database and
project dependencies are not available in this environment.
