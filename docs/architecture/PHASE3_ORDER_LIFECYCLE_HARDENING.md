# Phase 3 — Order lifecycle hardening

## Scope

This phase adds PostgreSQL-level guards for buyer-order and seller-order status transitions and lifecycle timestamps. It is designed to prevent status rollback, terminal-state resurrection, and independent timestamp fabrication even when writes bypass application services.

## Buyer order transitions

- `PENDING_CONFIRMATION` → `CONFIRMED`, `CANCELLED`, `REJECTED`
- `CONFIRMED` → `PROCESSING`, `PARTIALLY_SHIPPED`, `SHIPPED`, `CANCELLED`
- `PROCESSING` → `PARTIALLY_SHIPPED`, `SHIPPED`, `PARTIALLY_COMPLETED`, `COMPLETED`, `CANCELLED`
- `PARTIALLY_SHIPPED` → `SHIPPED`, `PARTIALLY_COMPLETED`, `COMPLETED`
- `SHIPPED` → `PARTIALLY_COMPLETED`, `COMPLETED`
- `PARTIALLY_COMPLETED` → `COMPLETED`

## Seller order transitions

- `PENDING_CONFIRMATION` → `CONFIRMED`, `CANCELLED`, `REJECTED`
- `CONFIRMED` → `PROCESSING`, `READY_TO_SHIP`, `CANCELLED`
- `PROCESSING` → `READY_TO_SHIP`, `CANCELLED`
- `READY_TO_SHIP` → `SHIPPED`
- `SHIPPED` → `DELIVERED`
- `DELIVERED` → `COMPLETED`

Lifecycle timestamps are set by the database on the matching transition and cannot be cleared or rewritten after being set. Application services should update status and let the trigger populate the corresponding timestamp; explicit caller-supplied timestamps are accepted only when they match the transition and do not overwrite an existing milestone.

## Deployment and verification

1. Back up the database and rehearse on a restored copy.
2. Before applying, compare the transition matrix with the actual product workflow and any existing service transitions. Adjust the matrix before production if the business workflow permits additional transitions.
3. Apply as the schema owner using the normal Prisma migration deployment process.
4. Run integration tests for every allowed edge, every rejected edge, timestamp backdating/clearing, and concurrent status updates.
5. Run the existing audit probes after migration.

This patch has not been executed against PostgreSQL in the authoring environment. No claim of runtime test success is made.
