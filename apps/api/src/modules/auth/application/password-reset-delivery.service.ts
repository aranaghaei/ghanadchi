import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';

export interface PasswordResetDeliveryPayload {
  userId: string;
  phone: string | null;
  email: string | null;
  token: string;
  expiresAt: Date;
}

/**
 * Delivery adapter for password-reset links. Overridable in tests and future
 * email providers. Never logs or returns the raw reset token.
 */
@Injectable()
export class PasswordResetDeliveryService {
  private readonly logger = new Logger(PasswordResetDeliveryService.name);

  async sendPasswordReset(payload: PasswordResetDeliveryPayload): Promise<void> {
    const apiKey = process.env.KAVENEGAR_API_KEY?.trim();
    const template = process.env.KAVENEGAR_RESET_TEMPLATE?.trim();
    const webUrl = (process.env.PUBLIC_WEB_URL?.trim() || 'http://localhost:3000').replace(/\/+$/, '');
    const link = `${webUrl}/reset-password?token=${encodeURIComponent(payload.token)}`;

    if (!apiKey || !template || !payload.phone) {
      // In non-production without a configured reset SMS template, fail delivery
      // cleanly (the caller still returns a uniform 202 and invalidates the token).
      this.logger.warn('Password reset delivery channel is not configured; token was not delivered.');
      throw new ServiceUnavailableException('Password reset delivery is unavailable.');
    }

    const endpoint = `https://api.kavenegar.com/v1/${encodeURIComponent(apiKey)}/verify/lookup.json`;
    const body = new URLSearchParams({ receptor: payload.phone, token: payload.token, token2: link.slice(0, 200), template });
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8_000);
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
        cache: 'no-store',
        signal: controller.signal,
      });
      const parsed = (await response.json().catch(() => null)) as { return?: { status?: number } } | null;
      if (!response.ok || parsed?.return?.status !== 200) {
        throw new ServiceUnavailableException('ارسال پیامک بازیابی رمز عبور ناموفق بود.');
      }
    } catch {
      throw new ServiceUnavailableException('ارسال پیامک بازیابی رمز عبور ناموفق بود.');
    } finally {
      clearTimeout(timeout);
    }
  }
}
