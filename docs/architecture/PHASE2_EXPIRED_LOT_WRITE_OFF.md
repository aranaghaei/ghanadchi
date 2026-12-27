# Phase 2 — Expired inventory lot write-off

## Purpose

An expired lot is excluded from new reservations and cannot be sold at confirmation, but its remaining physical quantity continues to be included in the inventory aggregate. This creates an inflated on-hand figure and leaves expired stock in the operational balance indefinitely.

## Change

`WriteOffExpiredInventoryLotService` provides a controlled, transactional write-off:

1. Validates the organization and lot UUIDs.
2. Locks the lot through a tenant-scoped warehouse/organization query.
3. Locks the corresponding inventory aggregate in the same order used by stock writers.
4. Requires the lot to be expired and have positive remaining quantity.
5. Refuses write-off while any ACTIVE reservation allocation still references the lot.
6. Sets lot remaining quantity to zero and decrements aggregate on-hand quantity by the same amount.
7. Appends an `EXPIRATION` stock movement with a deterministic per-lot idempotency key.

All updates occur in one database transaction. Existing deferred database constraints continue to verify that aggregate on-hand equals the sum of lot remaining quantities and that active allocations do not exceed lot availability.

## Operational notes

- This service is exported by `InventoryModule`; a future controller/job must obtain `organizationId` from trusted authenticated organization context, never from an untrusted request body.
- The caller should first expire/release active reservations on the lot. The service intentionally refuses to write off reserved stock rather than silently breaking commitments.
- The deterministic movement key makes concurrent retries safe: the lot row lock serializes callers, and a completed retry sees zero remaining quantity and becomes a no-op.
- The service does not automatically deactivate the seller offer. Other unexpired lots may still contain sellable stock.

## Validation status

Unit tests were added for successful write-off, cross-tenant non-disclosure, active-reservation protection, and non-expired lots. They have not been executed in this environment because project dependencies and a PostgreSQL test database are unavailable. Run the API test suite and concurrency/database audit before deployment.
