# Phase 13 — Refund request and approval foundation

Adds an auditable refund-request lifecycle for verified successful ZarinPal attempts. Refund amounts are reserved against the captured attempt amount, idempotency keys prevent duplicate submission, and approval/rejection is recorded with actor and reason.

## API (platform ADMIN / SUPER_ADMIN)
- `POST /admin/payments/attempts/:attemptId/refunds` — request a refund (`amountRials`, `reason`, `idempotencyKey`).
- `GET /admin/payments/refunds?status=REQUESTED` — list up to 100 requests.
- `POST /admin/payments/refunds/:refundId/approve` — approve with a reason.
- `POST /admin/payments/refunds/:refundId/reject` — reject with a reason.

## Safety boundary
Approval is not execution. This phase does not call a ZarinPal refund/payout endpoint, does not mark any refund as paid, and does not alter order, inventory, or ledger state. Provider refund capabilities and contractual semantics must be verified before implementing execution. Approved requests must remain operationally pending until a later execution/reconciliation phase.

The database trigger locks the payment attempt and enforces that active/reserved plus completed refund requests do not exceed the successful attempt amount. Run the migration after the existing payment migrations in order.
