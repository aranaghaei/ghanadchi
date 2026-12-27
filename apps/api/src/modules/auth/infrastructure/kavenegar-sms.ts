import { ServiceUnavailableException } from '@nestjs/common';

export async function sendKavenegarOtp(phone: string, code: string): Promise<void> {
  const apiKey = process.env.KAVENEGAR_API_KEY?.trim();
  const template = process.env.KAVENEGAR_OTP_TEMPLATE?.trim() || 'login1';
  if (!apiKey) throw new ServiceUnavailableException('SMS provider is not configured.');

  const endpoint = `https://api.kavenegar.com/v1/${encodeURIComponent(apiKey)}/verify/lookup.json`;
  const body = new URLSearchParams({ receptor: phone, token: code, template });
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
    const payload = await response.json().catch(() => null) as {
      return?: { status?: number; message?: string };
    } | null;
    if (!response.ok || payload?.return?.status !== 200) {
      // Do not log or expose provider payloads, recipient numbers, or OTP values.
      throw new ServiceUnavailableException('ارسال پیامک تأیید ناموفق بود.');
    }
  } catch {
    throw new ServiceUnavailableException('ارسال پیامک تأیید در دسترس نیست.');
  } finally {
    clearTimeout(timeout);
  }
}
