import { SetMetadata } from '@nestjs/common';

export const REQUIRE_STEP_UP_KEY = 'ghanadchi:require-step-up';

/** Requires a recent TOTP step-up verification (within STEP_UP_TTL_MINUTES). */
export const RequireStepUp = () => SetMetadata(REQUIRE_STEP_UP_KEY, true);
