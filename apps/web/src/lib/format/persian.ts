const PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"] as const;

export function toPersianDigits(value: string | number): string {
  return String(value).replace(/\d/g, (digit) => PERSIAN_DIGITS[Number(digit)] ?? digit);
}

export function toLatinDigits(value: string): string {
  return value.replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit as (typeof PERSIAN_DIGITS)[number])));
}

/** Formats an integer amount in Iranian Toman with Persian grouping and digits. */
export function formatToman(amount: number): string {
  const formatted = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Math.round(amount));
  return `${toPersianDigits(formatted)} تومان`;
}

/** Compact price for dense cards and tables. */
export function formatTomanCompact(amount: number): string {
  if (amount >= 1_000_000_000) {
    return `${toPersianDigits((amount / 1_000_000_000).toFixed(1))} میلیارد تومان`;
  }
  if (amount >= 1_000_000) {
    return `${toPersianDigits((amount / 1_000_000).toFixed(1))} میلیون تومان`;
  }
  return formatToman(amount);
}

export function formatNumber(value: number): string {
  return toPersianDigits(new Intl.NumberFormat("en-US").format(value));
}

export function formatPercent(value: number): string {
  return `${toPersianDigits(value)}٪`;
}

/** Iranian calendar (Jalali) formatting, safe for SSR. */
export function formatJalaliDate(value: Date | string, options?: Intl.DateTimeFormatOptions): string {
  const date = typeof value === "string" ? new Date(value) : value;
  const formatter = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    year: "numeric",
    month: "long",
    day: "numeric",
    ...options,
  });
  return formatter.format(date);
}

export function formatJalaliDateTime(value: Date | string): string {
  return formatJalaliDate(value, { hour: "2-digit", minute: "2-digit" });
}

/** Formats 11-digit Iranian mobile numbers as ۰۹۱۲ ۳۴۵ ۶۷۸۹. */
export function formatIranianPhone(phone: string): string {
  const digits = toLatinDigits(phone).replace(/\D/g, "");
  if (digits.length !== 11) return toPersianDigits(phone);
  return toPersianDigits(`${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`);
}

export function formatIranianPostalCode(code: string): string {
  const digits = toLatinDigits(code).replace(/\D/g, "");
  if (digits.length !== 10) return toPersianDigits(code);
  return toPersianDigits(`${digits.slice(0, 5)}-${digits.slice(5)}`);
}

export function formatQuantity(quantity: number, unit = "کیلوگرم"): string {
  return `${toPersianDigits(quantity)} ${unit}`;
}

export const DEMO_NOTICE = "داده‌های نمایشی برای پیش‌نمایش رابط؛ هنوز به سرویس بک‌اند متصل نشده است.";
