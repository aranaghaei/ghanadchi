# Phase 27 — TypeScript compilation fixes

This patch addresses the compilation errors reported after applying the OTP endpoint wiring patch.

## Changes
- Refund administration services now import the Prisma namespace from the project's generated Prisma Client output (`src/infrastructure/database/generated/client.js`) rather than `@prisma/client`. The project config generates its client into that custom path.
- OTP rate-limit responses now use NestJS `HttpException` with `HttpStatus.TOO_MANY_REQUESTS`; NestJS does not export `TooManyRequestsException`.
- Payment reconciliation duplicate-reference lookup now uses the already-resolved `referenceId` variable. The prior `result` variable was scoped to the preceding conditional block.

## Apply
Copy the `apps` and `docs` contents into the repository, preserving paths. No database migration is included or required. Prisma Client was already generated after the OTP migration; regenerate it only if the schema changes later.
