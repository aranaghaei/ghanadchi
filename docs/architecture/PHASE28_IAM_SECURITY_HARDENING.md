# Phase 28: IAM Hardening (OTP, Passwords, MFA, Sessions, RBAC/ABAC, Admin, Audit)

## Goal

Deliver a production-grade, defense-in-depth IAM baseline for Ghanadchi without unnecessary rewrites, preserving existing NestJS/Prisma/Next.js conventions and marketplace flows.

## Stack / constraints honored

- NestJS 12 ESM API, Prisma 7.10.1 + `@prisma/adapter-pg`, PostgreSQL.
- Next.js 16.5.3 App Router (`cacheComponents: true`, `partialPrefetching: true`), React 19, TypeScript strict.
- pnpm monorepo, Vitest 5 for API tests.
- No major framework upgrades.
- No `prisma migrate reset`, no `prisma db push`, no `prisma migrate dev` against real dev DB.

## Delivered backend controls

### Identity and lifecycle
- Canonical Iranian mobile normalization to `09xxxxxxxxx` (supports Persian/Arabic digits).
- Platform roles separated from organization memberships.
- Account statuses enforced server-side; suspended/deleted accounts cannot authenticate.

### Passwords
- Argon2id hashing for new passwords (`memoryCost 19456`, `timeCost 3`, `parallelism 1`).
- Legacy scrypt hash verification + transparent rehash on successful login.
- Password policy: 12-128 chars, letter + digit, complexity, common-password blocklist, personal-info blocklist.
- Password change: current-password required, session rotation for current session, revokes other sessions.
- Password reset: single-use hashed token, expiry, uniform responses, revokes sessions on success.

### Phone OTP (SMS)
- CSPRNG OTP, HMAC-SHA256 stored hash (`OTP_HMAC_SECRET`) bound to challenge/purpose.
- Purpose binding (`LOGIN` / `REGISTER`), anti-replay, one-time consume, max 5 attempts.
- Resend cooldown (120s), OTP TTL (5 min), challenge TTL (15 min).
- Enumeration-safe request/verify behavior for unknown/suspended/privileged cases.
- SMS delivery failure invalidates challenge and returns 503.
- Public OTP register/login creates/authenticates only non-privileged `USER` accounts.

### MFA / TOTP
- Privileged platform roles require TOTP. Optional TOTP for non-privileged users becomes mandatory once enrolled.
- RFC 6238 TOTP (SHA1/6/30s, ±1 window) with AES-256-GCM encrypted secret at rest (`MFA_ENCRYPTION_KEY`).
- Pending enrollment becomes active only after verification.
- Atomic anti-replay via DB compare-and-advance on `lastUsedStep`.
- Recovery codes: 10 one-time codes, normalized, HMAC-hashed at rest, atomic consume.
- Recovery codes do not grant step-up.
- Admin MFA reset requires `admin:mfa:reset` + fresh step-up + reason; revokes target sessions.

### Sessions / CSRF
- Opaque random session token in HttpOnly cookie; DB stores SHA-256 hash only.
- Idle + absolute timeout; rotation for sensitive auth transitions; absolute expiry not extended.
- CSRF double-submit token (readable cookie) + server-side session CSRF hash check; Origin allowlist check; `GET /auth/csrf` bootstrap.
- Session revocation on logout/logout-all/password change/reset/suspension/role change/MFA reset.

### RBAC / ABAC
- Central platform permission matrix + guards/decorators.
- Step-up guard for sensitive admin/finance operations.
- Admin IAM endpoints for user list/status/role/MFA reset/audit list with reasoned audit records.
- Organization routes enforce membership/role and prevent cross-tenant IDOR.

### Audit
- Append-only `security_audit_events` (DB trigger blocks UPDATE/DELETE; TRUNCATE revoked).
- Metadata redaction removes secrets/tokens/password/OTP/cookie/authorization fields.
- Auth/admin sensitive events recorded with actor/subject/outcome/request metadata.

## Frontend delivered

- Real API client (`credentials: 'include'`, CSRF bootstrap + one retry on CSRF_INVALID, typed `ApiError`).
- Server-side protected workspace guards (`ProtectedWorkspace`, `MfaSessionGuard`) using backend `/auth/me` (fail closed).
- Auth pages: login (password + OTP tab), register OTP flow, forgot/reset password, verify OTP, MFA enroll/challenge/recovery, access-denied, session-expired, suspended.
- Standalone admin auth pages: `/admin/login`, `/admin/mfa`.
- Account security panel (password change, TOTP enroll/verify/recovery-codes display, disable where allowed, sessions list/revoke/logout-all).
- Buyer personal profile wired to real `/auth/me` + `PATCH /auth/me/profile`.
- Admin IAM panels/pages wired to real endpoints: users, roles matrix/change, access context, audit logs, refunds review UI (permission + step-up + SoD aware).

## Database migration

- Reversible migration: `apps/api/prisma/migrations/20261229000000_iam_hardening/migration.sql`
- Rollback: `apps/api/prisma/migrations/20261229000000_iam_hardening/rollback.sql` (manual, operator-approved; enum labels remain)
- Adds IAM tables/columns/indexes/constraints and `security_audit_events` immutability triggers.

## Environment / operations

- Production requires strong `OTP_HMAC_SECRET` and `MFA_ENCRYPTION_KEY` (32-byte key; hex/base64/base64url accepted). Keys must differ.
- `STEP_UP_TTL_MINUTES` default 5.
- `PUBLIC_WEB_URL` used for reset link composition.
- `KAVENEGAR_*` settings used for OTP/reset delivery; delivery failures do not create false-positive auth/reset success.

## Verification

Executed on 2026-12-30:

- `apps/api`: `pnpm test` ✅ (23 files, 146 tests)
- `apps/api`: `pnpm test:e2e` ✅ (2 files, 35 tests; IAM suite 31/31) on isolated PostgreSQL `127.0.0.1:55439`
- `apps/web`: `pnpm lint` ✅
- `apps/web`: `pnpm run build` ✅ (Next.js 16.5.3 Turbopack)

Notes:
- E2E uses `apps/api/test/e2e-setup.ts` safety guard (test DB only, local isolated port).
- Real dev DB (`ghanadchi_dev`, port 55438) was not migrated/reset/touched by this verification.

## Deferred / follow-ups

- WebAuthn/passkeys and OAuth/OIDC federation.
- Full admin UI for every finance/refund workflow edge case (core read/review flows are wired; advanced reconciliation actions remain API-first).
- Production key rotation runbook automation (MFA encryption key versioning support exists in envelope format).
- External delivery provider observability/alerting and SMS template hardening in infrastructure.
