import { BadRequestException } from '@nestjs/common';

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function toAsciiDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) => String(FA_DIGITS.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String(AR_DIGITS.indexOf(digit)))
    .replace(/[\u200B-\u200D\uFEFF\u200C]/g, '');
}

/**
 * Normalizes an Iranian mobile number to canonical national format `09xxxxxxxxx`.
 * Accepts Persian/Arabic/ASCII digits and +98 / 0098 / 98 / leading-zero prefixes.
 * Returns null for invalid inputs without throwing (for non-enumerating lookups).
 */
export function tryNormalizeIranPhone(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  let digits = toAsciiDigits(value).trim().replace(/[\s().-]/g, '');
  if (digits.startsWith('+')) digits = `00${digits.slice(1)}`;
  if (digits.startsWith('0098')) digits = `0${digits.slice(4)}`;
  else if (digits.startsWith('98') && digits.length === 12) digits = `0${digits.slice(2)}`;
  return /^09\d{9}$/.test(digits) ? digits : null;
}

export function normalizeIranPhone(value: string): string {
  const normalized = tryNormalizeIranPhone(value);
  if (!normalized) throw new BadRequestException('شماره همراه معتبر ایرانی وارد کنید.');
  return normalized;
}
