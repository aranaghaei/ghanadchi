# Ghanadchi — Phase 5 Finance Gap Assessment

**Status:** Repository-backed assessment; no payment or settlement implementation added in this phase.  
**Scope:** Payment, accounting ledger, refund, reconciliation and seller settlement readiness.

## Executive finding

The current Prisma schema contains buyer orders, seller orders, order items, inventory movements and reservations. It does **not** contain payment intents, provider transactions, webhook inbox/events, payment allocations, refunds, a general ledger, seller payable balances, settlement batches or payout records. The `apps/api/src/modules/payments` directory exists but is empty. The invoices module directory is also empty.

Consequently, there is no existing payment flow to secure, no gateway contract to validate, and no ledger behavior to reconcile. Adding a migration that guesses provider semantics or seller fee/tax rules would create false guarantees. This phase therefore establishes the implementation contract and blocks unsafe assumptions rather than introducing a speculative schema.

## Evidence in repository

- `apps/api/prisma/schema.prisma` defines `Order`, `SellerOrder`, and `OrderItem`, but no finance/payment models.
- `apps/api/src/modules/payments/` has no source files.
- `apps/api/src/modules/invoices/` has no source files.
- The architecture baseline already states that payment receipts, allocations, refunds and settlements must be separate append-only financial records, not order status flags.

## Required decisions before implementation

1. **Payment providers:** supported gateway(s), merchant account ownership, sandbox credentials, signature algorithm, callback retry behavior, query/verify API and provider transaction identifier guarantees.
2. **Collection model:** full prepayment, partial payment, deposit, pay-on-delivery, buyer credit terms, or a configurable combination.
3. **Currency and minor units:** currency allowlist and provider-specific amount unit mapping. Never assume every provider uses the same rial/toman unit.
4. **Commercial allocation:** seller shipping, platform commission, discounts, tax, gateway fees, withholding, reserves and rounding ownership.
5. **Settlement policy:** when seller funds become payable (paid, shipped, delivered, return window elapsed), reserve/hold rules, payout rails and minimum payout.
6. **Refund policy:** partial/full refunds, return approval dependency, refund timeouts, chargebacks and dispute ownership.
7. **Accounting policy:** chart of accounts, revenue recognition, tax treatment, liability treatment and accounting period close requirements.

## Non-negotiable security requirements

- A browser redirect or client callback is never proof of payment. Verify server-to-server with the provider.
- Verify webhook signature against the raw request body, enforce timestamp/replay window where supported, and persist every delivery before processing.
- Provider event IDs and merchant idempotency keys must be unique within provider/account scope.
- A duplicate callback must return the prior result without creating another receipt, allocation, ledger posting or settlement.
- A repeated idempotency key with a different canonical request hash must be rejected.
- Amount, currency, merchant account, order reference and provider transaction ID must all match the pending payment record.
- Never accept a client-supplied organization, seller, payable amount, commission or settlement destination as authoritative.
- A payment receipt is not a ledger posting; every posting must be balanced and immutable. Corrections use reversing entries.
- A payment for a multi-seller buyer order must be allocated deterministically to seller orders and platform charges; no cross-currency netting.
- Seller payout must be derived from posted ledger balances, not recalculated from mutable order fields at payout time.
- Runtime database role must not update/delete/truncate ledger, provider-event, receipt, refund or settlement audit records.
- Secrets and provider credentials must never be stored in payment rows or logs.

## Proposed bounded contexts

| Context | Responsibility | Immutable records |
|---|---|---|
| Payment orchestration | Initiate/expire/cancel payment attempts and verify provider result | Payment attempt snapshots and provider references |
| Provider webhook inbox | Authenticate, deduplicate and queue provider events | Raw-body digest, headers allowlist, provider event ID, receipt time and processing outcome |
| Payment receipts | Record verified money received | Provider receipt and verification evidence |
| Allocation | Apply receipts to buyer order / seller orders / fees | Allocation records and reversals |
| Refunds | Request and verify money returned | Refund attempts, provider refund references and refund receipts |
| Ledger | Double-entry accounting source of truth | Journal entries and balanced lines |
| Seller settlement | Calculate payable, holds, adjustments and payout | Settlement batch, lines, payout attempts and provider confirmations |
| Reconciliation | Compare internal records with provider statements | Imported statement rows, match results and exceptions |

## Recommended implementation order

1. Approve provider and commercial/accounting decisions above.
2. Design database model and unique constraints, including provider/account-scoped idempotency.
3. Implement a webhook inbox with signature verification and asynchronous idempotent processing.
4. Implement payment attempts and server-side verification; do not transition orders to paid from a redirect.
5. Implement payment receipt allocation and a balanced double-entry ledger in one database transaction.
6. Implement refunds as compensating postings and provider-confirmed refund records.
7. Implement seller settlement from ledger balances, then payout and reconciliation.
8. Add concurrency tests, duplicate/reordered webhook tests, cross-tenant tests, currency/amount tampering tests and production-like migration rehearsal.

## Definition of done

Finance is not production-ready until provider sandbox and production-like tests prove: duplicate and out-of-order webhook safety; signature failure rejection; amount/currency mismatch rejection; exact-once accounting effect; balanced journal entries; multi-seller allocation correctness; refund reversal correctness; tenant isolation; payout idempotency; and provider statement reconciliation.
