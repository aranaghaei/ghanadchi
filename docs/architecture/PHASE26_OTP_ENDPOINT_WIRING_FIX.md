# Phase 26 — OTP endpoint wiring fix

## Scope
This patch connects the existing phone-login OTP challenge implementation to the NestJS auth module and the web verification form. It adds the missing `POST /api/v1/auth/otp/request` and `POST /api/v1/auth/otp/verify` routes, registers the OTP service, creates the Kavenegar Verify Lookup adapter using the `login1` template, and issues the normal session cookie only after successful OTP verification.

## Runtime configuration
API (`apps/api/.env`):
- `KAVENEGAR_API_KEY`
- `KAVENEGAR_OTP_TEMPLATE=login1`
- `OTP_HMAC_SECRET` (at least 32 characters; use a cryptographically random value)
- Existing `DATABASE_URL`, `PORT`, and `CORS_ORIGINS` remain required by the API configuration.

Web (`apps/web/.env.local`):
- `NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/api/v1` for local development.
- The origin must match the host used by the API and be included in API `CORS_ORIGINS`.

## Database
The OTP challenge migration is `20261228320000_auth_phone_otp`. It must exist in the repository's migration history and be applied to the same database used by the API. This patch includes the migration file for source-history consistency; if it is already recorded as applied, `prisma migrate deploy` should leave it unchanged when the checksum matches.

## Flow
1. The verification form posts the phone number to `/auth/otp/request`.
2. The API stores a short-lived challenge with token and HMAC hashes, then calls Kavenegar Verify Lookup (`login1`) for eligible active non-admin accounts.
3. The API places the opaque challenge token in an HttpOnly cookie scoped to `/auth/otp`.
4. The verification form posts the six-digit code to `/auth/otp/verify`.
5. On success, the challenge is consumed, `phoneVerifiedAt` is set if absent, and the regular HttpOnly session cookie is issued.

The public request response is intentionally generic to reduce account enumeration. OTP is for active non-admin phone-login accounts; admin and super-admin accounts continue using the existing password flow.

## Validation limits
- OTP validity: 5 minutes.
- Resend cooldown: 120 seconds.
- Maximum code attempts: 5.
- Challenge lifetime: 15 minutes.
- Request and verify rate limits use the existing `auth_login_attempts` table.

## Verification notes
The source patch was syntax-checked only. A real Kavenegar send, database-backed API test, frontend browser test, and full monorepo build must be run in the user's environment. Never commit real API keys or OTP HMAC secrets.
