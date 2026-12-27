# Ghanadchi — Finance Implementation Contract

This document is the required design contract for the first finance implementation. It is intentionally provider-neutral until a gateway and the commercial rules are selected.

## 1. Monetary representation

- Store money as integer minor units (`BIGINT`) and always store an ISO currency code.
- Define and test the conversion between provider units and platform units per provider/account. Rial/toman conversion must be explicit, never inferred from display formatting.
- Do not add or compare amounts with different currencies.
- Use deterministic integer allocation. Persist any remainder allocation rule and ensure the sum of allocations equals the source receipt exactly.
- Snapshot all fee rates and commercial terms used to calculate a transaction; later configuration changes must not rewrite historical results.

## 2. Payment attempt lifecycle

Recommended states: `CREATED`, `PENDING_PROVIDER`, `REQUIRES_ACTION`, `SUCCEEDED`, `FAILED`, `CANCELLED`, `EXPIRED`, `REVIEW_REQUIRED`.

Allowed transitions must be centralized and monotonic. `SUCCEEDED` is terminal for the attempt; a refund is a separate lifecycle. A timeout is not proof of failure: query the provider before allowing a new charge attempt where the provider may have processed the original request.

Every attempt binds to exactly one buyer order, buyer organization, amount, currency, provider account and immutable request hash. The server computes amount and ownership from persisted order data. The client can request initiation but cannot set authoritative amount/currency/merchant reference.

## 3. Webhook inbox

Persist webhook deliveries before business processing. Required attributes: provider, provider-account key, provider event ID (when supplied), received timestamp, raw-body SHA-256 digest, signature-verification result, normalized event type, processing status, retry count and safe error code.

Use a unique constraint on `(provider, provider_account_id, provider_event_id)` when event IDs exist. If a provider has no stable event ID, define a documented deduplication key from signed immutable fields and retain the raw-body digest. Do not use an untrusted request header as the sole deduplication key.

Webhook handler sequence:
1. Read raw bytes and verify signature before trusting parsed fields.
2. Persist delivery/inbox record idempotently.
3. Return the provider-required acknowledgement promptly.
4. Process asynchronously under a row lock / claim token.
5. Verify with provider API when required.
6. Compare provider amount, currency, account, merchant reference and transaction ID with the attempt.
7. In one DB transaction, mark verified receipt, create allocations and post ledger entries exactly once.
8. Record processing outcome; retries must not duplicate financial effects.

## 4. Double-entry ledger

Use journal header plus journal lines. Each posted journal must have at least two lines and satisfy, per currency:

`SUM(debits) = SUM(credits)`

A journal is immutable after posting. Draft journals may be edited only before posting under controlled application permissions. Posted journals are corrected only with a linked reversing journal and replacement journal. Enforce balanced posting in a database transaction and add a deferred database constraint/trigger where feasible.

Do not store a mutable wallet balance as the accounting source of truth. A cached balance may exist only as a rebuildable projection with reconciliation to posted journal lines.

## 5. Receipt allocation

A receipt allocation must reference a verified receipt and an eligible receivable/order balance. Enforce that total active allocations cannot exceed the receipt amount and cannot over-allocate an order obligation. Reversal is a new compensating allocation, not deletion. Multi-seller allocation rules must be persisted and sum exactly to the collected amount, including platform charges and shipping/tax treatment.

## 6. Refunds and chargebacks

Refund request, provider refund attempt, and verified refund receipt are distinct records. A refund request does not reduce the ledger liability until provider outcome is verified or policy explicitly records a pending liability. Partial refunds must be bounded by the remaining refundable amount after prior successful refunds. Chargebacks/disputes are separate events and must not be silently modeled as ordinary refunds.

## 7. Seller settlement

Settlement is computed from posted ledger balances and approved policy, not mutable order totals. Settlement lines must explain gross sales, platform commission, shipping, taxes, refunds, chargebacks, reserves, adjustments and net payable. A settlement batch is immutable after approval; corrections use adjustment batches. Payout attempts are idempotent and require provider confirmation before marking paid.

## 8. Authorization and audit

All finance queries are scoped by authenticated organization context and role. Buyer users may see their organization's payments; seller users may see only their seller organization's settlement detail; platform finance roles require explicit permission and audited access. Provider callbacks are authenticated by provider signature, not by user session. Runtime role is not table owner and cannot mutate append-only financial records.

## 9. Mandatory test matrix

- Duplicate webhook, duplicate provider transaction ID, duplicate payment initiation.
- Same idempotency key with changed amount/order/currency.
- Forged signature, stale signature, malformed payload and unknown provider event.
- Callback arrives before redirect; redirect arrives without successful provider verification.
- Out-of-order success/failure callbacks and provider API timeout.
- Amount, currency, account, order, buyer and transaction-ID mismatch.
- Concurrent callbacks and concurrent allocation/refund attempts.
- Partial allocation, rounding remainder and multi-seller order allocation.
- Balanced ledger invariant and failed transaction rollback.
- Partial/full refund, duplicate refund callback, chargeback and reversal.
- Seller tenant isolation, payout duplicate and payout failure/retry.
- Statement reconciliation: missing, duplicate, amount mismatch and unknown provider rows.
