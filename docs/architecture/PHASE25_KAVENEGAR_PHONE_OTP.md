# Phase 25 — Kavenegar phone OTP login

## Implemented
- `POST /auth/otp/request` accepts an Iranian mobile number and sends a six-digit OTP through Kavenegar's Verify Lookup API using template `login1` by default.
- `POST /auth/otp/verify` verifies the challenge and creates the normal Ghanadchi session.
- OTPs are generated with a cryptographically secure RNG, stored only as HMAC-SHA256 hashes, expire after five minutes, are single-use, and allow at most five verification attempts.
- A random opaque challenge token is stored in an HttpOnly, SameSite=Strict cookie; only its SHA-256 hash is persisted.
- A two-minute resend cooldown is serialized per phone using a PostgreSQL advisory transaction lock.
- Phone input accepts Persian/Arabic digits and normalizes Iranian mobile numbers to E.164.
- SMS provider credentials and HMAC secret are read only from backend environment variables.

## Environment
Set on the API service:
- `KAVENEGAR_API_KEY`: API key from the Kavenegar panel.
- `KAVENEGAR_OTP_TEMPLATE=login1`: exact Verify Lookup template name.
- `OTP_HMAC_SECRET`: at least 32 random characters; use `openssl rand -hex 32`.

Do not commit real credentials or send them through chat.

## Apply
Run the new migration `20261228320000_auth_phone_otp` after the existing migrations, regenerate Prisma Client if your deployment process requires it, then restart the API. No Prisma model was added because challenge reads/writes use parameterized SQL.

## API
1. `POST /auth/otp/request` JSON: `{ "phone": "09123456789" }`. Browser receives an HttpOnly challenge cookie. Response intentionally does not disclose whether the phone belongs to an active account.
2. `POST /auth/otp/verify` JSON: `{ "code": "123456" }`. On success, the standard Ghanadchi session cookie is issued.

## Security boundary / notes
- OTP login authenticates only an existing ACTIVE non-admin user whose phone matches the challenge. It does not create accounts, grant roles, or bypass any later organization/seller verification.
- `ADMIN` and `SUPER_ADMIN` accounts are deliberately excluded from this SMS-only flow so this endpoint cannot become an MFA bypass. They must continue using the existing password login until an independent administrator MFA flow is implemented.
- Unknown/inactive phone numbers do not receive an SMS; the public request response remains generic.

- Kavenegar API delivery and PostgreSQL migration were not executed in this environment. Confirm the panel template `login1` is configured for the `token` variable and that the Kavenegar API key has Verify Lookup permission.
