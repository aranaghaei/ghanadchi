# Ghanadchi — Master Business & Technical Architecture

**Status:** Baseline architecture (living document)  
**Scope:** B2B marketplace and trade-operations platform  
**Architecture decision:** Modular monolith first; extract services only when operational scale and team boundaries justify it.

## 1. Product definition

Ghanadchi is not a consumer storefront with wholesale prices. It is a multi-organization B2B trading platform that coordinates discovery, supplier qualification, commercial negotiation, procurement, order execution, inventory, delivery, payment, settlement, and after-sales workflows.

The platform must support at least these business relationships:

- A user may belong to multiple organizations.
- An organization may act as buyer, seller, or both.
- A seller organization may operate multiple stores and warehouses.
- A buyer checkout may contain offers from multiple seller stores.
- A buyer order is the commercial parent; each seller fulfills and settles its own seller order.
- Inventory is owned by the seller organization and is reserved against a specific offer/warehouse/lot.

## 2. Actors and authorization boundaries

| Actor | Primary responsibilities |
|---|---|
| Platform operator | Platform policy, verification, moderation, support, risk controls |
| Organization owner/admin | Organization profile, memberships, business settings |
| Buyer/purchasing manager | RFQ, negotiation, carts, purchase orders, approvals |
| Finance manager | Invoices, receivables/payables, payment allocation, reconciliation |
| Seller manager | Catalog, offers, quotations, seller orders, commercial terms |
| Warehouse manager | Warehouses, lots, reservations, movements, fulfillment |
| Carrier/fulfillment operator | Shipment milestones and proof of delivery (future integration) |

Authorization is two-layered: platform-level permissions and organization membership/role permissions. Every organization-owned resource must be scoped by the authenticated organization context on the server. A client-supplied organization ID is a selector, never proof of access. Every resource lookup must include ownership/tenant predicates; checking only a UUID is insufficient.

## 3. Bounded business modules

1. **Identity & Organization** — users, sessions, organizations, memberships, invitations, verification.
2. **Supplier & Buyer Profiles** — legal/business identity, qualification, risk status, ratings and performance.
3. **Catalog** — normalized products, variants, attributes, media, categories and brands.
4. **Offers & Pricing** — seller-specific offer, currency, MOQ, quantity step, tier pricing, validity and negotiation policy.
5. **RFQ & Negotiation** — request for quotation, supplier invitations, quote versions, counteroffers, acceptance and expiry.
6. **Procurement & Cart** — buyer cart, approvals, purchase intent and idempotent checkout.
7. **Order Management** — buyer order, seller orders, immutable item snapshots, state machine, cancellation and dispute.
8. **Inventory & Warehouse** — warehouses, lots, stock levels, reservations, allocations, movements and stock reconciliation.
9. **Finance** — invoices, credit terms, payment intents, payment receipts, allocations, refunds, fees and seller settlement.
10. **Shipping & Logistics** — shipment, packages, carrier, tracking events, delivery evidence and freight charges.
11. **Returns & Disputes** — return authorization, inspection, restock/write-off, refund and dispute resolution.
12. **CRM & Communication** — buyer/seller conversations, notifications, tasks and account history.
13. **Analytics & Reporting** — operational dashboards, sales/purchase analysis, supplier performance and financial reporting.

Each module owns its domain rules and exposes application-level use cases. Cross-module workflows use explicit application services/events rather than direct writes into another module's tables.

## 4. Core transaction lifecycle

### 4.1 Quote-to-order

`RFQ Draft → RFQ Published → Supplier Quotes → Negotiation → Quote Accepted → Buyer Approval → Checkout → Buyer Order + Seller Orders`

An accepted quote is versioned and immutable. Checkout snapshots product title, variant, SKU, unit, quantity, price, currency, discount, tax, shipping terms and seller identity. A price change after acceptance must not silently mutate an existing order.

### 4.2 Multi-seller order model

One buyer order may fan out into one seller order per seller store. Each seller order owns its fulfillment lifecycle, shipment, seller invoice and settlement calculation. An order item must reference an offer belonging to the same store as its seller order. Cross-seller fulfillment inside one seller order is prohibited.

### 4.3 Inventory reservation

Reservation is a temporary commitment, not a sale. The invariant is:

`inventory_level.reserved_quantity = SUM(quantity of ACTIVE reservations)`

A reservation must match its warehouse, offer, seller owner and (when order-linked) order item. Total ACTIVE + CONFIRMED reservation quantity for an order item must never exceed its ordered quantity. Confirmation must re-check reservation expiry, lot expiry, seller/warehouse active state, order state and all ownership links after acquiring locks. Lock order must be consistent across all stock writers.

Expired lots require an explicit expiration workflow and compensating stock movement; merely excluding an expired lot from allocation must not leave sellable aggregate stock overstated.

### 4.4 Order state machine

Order and seller-order state transitions must be centralized in application services. A transition must validate the previous state, actor permission, business preconditions and timestamp fields, then write state and history atomically. No API or background worker may insert history independently of the corresponding state transition.

### 4.5 Financial model

All monetary amounts are integer minor units with an explicit ISO currency code. Quantity × unit price uses a documented rounding rule at line level. Buyer order totals reconcile to seller-order totals; seller-order totals reconcile to immutable item snapshots plus shipping. Payment records are not order status flags: payment receipts, allocations, refunds and settlements are separate append-only financial records.

## 5. Data and platform standards

- PostgreSQL is the source of truth; Prisma is the application data mapper.
- All absolute instants use `TIMESTAMPTZ(3)` and are persisted in UTC. Local calendars/timezones are presentation concerns.
- Quantities use fixed precision `DECIMAL(14,3)`; never use JavaScript floating point for quantity arithmetic.
- Money uses integer minor units (`BIGINT`) plus a currency code; never mix currencies in one financial aggregate.
- Mutating commands accept idempotency keys and detect key reuse with a different payload.
- Critical invariants are enforced in both application logic and database constraints/triggers where practical.
- Audit/ledger records are append-only for the application runtime role. Corrections use compensating records.
- Runtime DB role is not the schema/table owner and must not have DDL, trigger-management, truncate or audit-delete privileges.
- Background jobs are retry-safe, observable, bounded, and use the same domain services as synchronous commands.

## 6. API and frontend contract

- REST endpoints are versioned and documented from DTO contracts.
- Authentication identifies a user; organization context identifies the active tenant; authorization checks role/permission and resource ownership.
- API responses expose stable domain states, not raw database implementation details.
- UI status must distinguish `UI_ONLY`, `API_CONNECTED`, and `BUSINESS_FLOW_VERIFIED`. A screen is not considered delivered merely because it renders.
- Demo/mock data must be visibly separated from production API data and must never be used as a fallback that looks like a successful live transaction.

## 7. Required operational controls before production

- Automated unit, integration, concurrency, authorization and end-to-end tests.
- Tenant-isolation test matrix for every organization-owned resource and command.
- Database migration rehearsal against a production-like copy and rollback/forward-recovery plan.
- Structured logs with request/correlation IDs; metrics for checkout, reservation, payment and fulfillment failures.
- Secrets management, TLS, rate limiting, session revocation, backup restore drills and disaster recovery objectives.
- Reconciliation jobs for inventory levels, reservation allocations, order totals, payment allocations and seller settlements.

## 8. Delivery sequence

### Phase 0 — Foundation hardening

Tenant/resource authorization, database timestamp semantics, order/offer/store integrity, quantity and money invariants, reservation concurrency, append-only permissions, migration safety and regression suites.

### Phase 1 — Complete one vertical transaction

Verified buyer and seller organizations → catalog offer → cart/checkout → buyer order + seller order → stock reservation/confirmation → invoice/payment record → shipment/delivery → seller settlement.

### Phase 2 — Commercial depth

RFQ, quotation versions, negotiation, purchase approvals, credit terms, returns and disputes.

### Phase 3 — Scale and intelligence

Carrier/payment integrations, supplier scoring, advanced analytics, automation and service extraction only where justified.

## 9. Definition of done for a business capability

A capability is complete only when all of the following exist:

1. Domain model and invariants.
2. Authorization and tenant isolation.
3. Application use case and API contract.
4. Database migration/constraints where required.
5. Unit and integration tests, including negative cases.
6. Concurrency/idempotency tests for money, stock and order operations.
7. UI connected to the real API with loading, empty, error and success states.
8. Audit trail, observability and operational recovery path.
9. Documentation and acceptance criteria.

## 10. Known gaps to close

The supplied audit artifacts demonstrate historical failures involving cross-tenant inventory access, over-reservation of an order line, cross-seller fulfillment, stale time checks under lock waits, timestamp behavior under non-UTC database sessions, order/line financial mismatches, and audit-table privileges. Some current service code already contains partial remediations; the audit suite must be rerun against the exact current commit before any issue is marked closed. Finance/ledger, RFQ/negotiation, logistics, returns/disputes and end-to-end live workflows remain incomplete in the supplied codebase.
