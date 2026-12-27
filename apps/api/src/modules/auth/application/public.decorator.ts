import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'ghanadchi:is-public';
export const ALLOW_MFA_PENDING_KEY = 'ghanadchi:allow-mfa-pending';

/** Explicitly exempts an endpoint from MFA-pending restrictions. Does not bypass CSRF. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/** Allows a session that has not completed MFA yet to call this specific endpoint (e.g. /auth/mfa/challenge). */
export const AllowMfaPending = () => SetMetadata(ALLOW_MFA_PENDING_KEY, true);
