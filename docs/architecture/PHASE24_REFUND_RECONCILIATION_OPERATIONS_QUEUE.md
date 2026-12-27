# Phase 24 — Refund Reconciliation Operations Queue

## Goal
Provide administrators with a read-only operational queue for refunds whose execution job and refund request are both in `MANUAL_REVIEW`.

## API

`GET /admin/payments/refund-reconciliation-operations?limit=50`

- `limit` is optional and defaults to 50.
- Accepted range: integer 1–100.
- Results are ordered by oldest job update first, then job ID.
- Each row includes refund/job context and the newest reconciliation evidence, with its independent review, amount match, and final disposition.

## Derived stages

- `EVIDENCE_REQUIRED`: no evidence has been recorded.
- `EVIDENCE_REVIEW_REQUIRED`: newest evidence has no accepted independent review.
- `AMOUNT_MATCH_REQUIRED`: newest evidence has an accepted review but no amount match.
- `DISPOSITION_REQUIRED`: accepted evidence and an amount match exist, but no disposition is recorded.
- `DISPOSITION_RECORDED`: a disposition exists for the newest evidence.

The stage is an operational hint, not a financial status. `MISMATCH`, `NEEDS_REVIEW`, `HOLD`, and `ESCALATE` remain visible in their underlying decision fields and are not upgraded or treated as successful settlement.

## Safety boundary

This endpoint is read-only. It does not create audit events, change refund/job/order/payment statuses, modify a ledger, release refund capacity, or call ZarinPal. The queue only includes records already in `MANUAL_REVIEW`; it does not infer that any transfer occurred. No database migration is required.
