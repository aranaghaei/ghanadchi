# Phase 19 — Refund Expired-Lease Recovery

## Purpose
Provide a controlled administrative recovery action for refund execution jobs whose processing lease has expired.

## Safety model
An expired lease does not prove that the provider did not execute the refund. The provider may have accepted the request immediately before a worker crashed or lost connectivity. Therefore Phase 19 deliberately does **not** requeue, retry, or call ZarinPal.

The administrator can quarantine an expired `PROCESSING` job into `MANUAL_REVIEW`. In one serializable database transaction the service:
1. validates the job is still `PROCESSING` and its lease has expired;
2. uses a compare-and-set update to move the job to `MANUAL_REVIEW` and clear its lease;
3. moves the associated refund request from `APPROVED`/`PROCESSING` to `MANUAL_REVIEW`;
4. appends an immutable-style payment audit event with actor, reason, and transition metadata.

If either compare-and-set fails, the transaction fails closed and no partial state is committed.

## API
`POST /admin/payments/refund-execution-jobs/:jobId/quarantine-expired-lease`

Body:
```json
{ "reason": "Provider outcome must be reconciled manually." }
```

The route inherits the existing session-authentication and `ADMIN`/`SUPER_ADMIN` platform-role guards.

## Operational constraints
- No schema change or migration is required.
- No provider API call is made.
- No automatic retry is performed.
- Manual review must reconcile the provider-side outcome before any future execution mechanism is enabled.
