export const IRANIAN_MOBILE_PATTERN = /^09\d{9}$/;
export const IRANIAN_POSTAL_PATTERN = /^\d{10}$/;
export const IRANIAN_NATIONAL_ID_PATTERN = /^\d{10}$/;
export const ECONOMIC_CODE_PATTERN = /^\d{11}$/;

/** Converts Persian (۰-۹) and Arabic (٠-٩) digits to ASCII digits and strips invisible joiners. */
export function toAsciiDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[\u200B-\u200D\uFEFF]/g, "");
}

/** Mirrors backend tryNormalizeIranPhone (canonical 09xxxxxxxxx). */
export function normalizeMobile(input: string): string {
  let digits = toAsciiDigits(input).trim().replace(/[\s().-]/g, "");
  if (digits.startsWith("+")) digits = `00${digits.slice(1)}`;
  if (digits.startsWith("0098")) digits = `0${digits.slice(4)}`;
  else if (digits.startsWith("98") && digits.length === 12) digits = `0${digits.slice(2)}`;
  return digits;
}

export function isValidIranianMobile(input: string): boolean {
  return IRANIAN_MOBILE_PATTERN.test(normalizeMobile(input));
}

export function isValidOtp(input: string): boolean {
  return /^\d{6}$/.test(toAsciiDigits(input).replace(/[\s-]/g, ""));
}

export function isValidIranianNationalId(input: string): boolean {
  const digits = toAsciiDigits(input).replace(/\D/g, "");
  if (!IRANIAN_NATIONAL_ID_PATTERN.test(digits)) return false;
  const checksum = digits
    .slice(0, 9)
    .split("")
    .reduce((sum, digit, index) => sum + Number(digit) * (10 - index), 0);
  const remainder = checksum % 11;
  const control = remainder < 2 ? remainder : 11 - remainder;
  return control === Number(digits[9]);
}

export function isValidPostalCode(input: string): boolean {
  return IRANIAN_POSTAL_PATTERN.test(toAsciiDigits(input).replace(/\D/g, ""));
}

export function isValidEconomicCode(input: string): boolean {
  return ECONOMIC_CODE_PATTERN.test(toAsciiDigits(input).replace(/\D/g, ""));
}

export interface PasswordContext {
  phone?: string | null;
  email?: string | null;
  displayName?: string | null;
}

const COMMON_PASSWORDS = new Set([
  "123456789012", "1234567890123", "1234567890ab", "qwertyuiop12", "qwerty123456",
  "password1234", "password123!", "password1234!", "password12345", "passw0rd1234",
  "p@ssw0rd1234", "p@ssword1234", "admin1234567", "admin123456!", "administrator1",
  "iloveyou1234", "welcome12345", "welcome123!", "letmein123456", "changeme1234",
  "dragon123456", "football1234", "baseball1234", "monkey123456", "master123456",
  "superman1234", "batman123456", "trustno12345", "whatever1234", "abc123456789",
  "aaaaaa123456", "111111111111", "000000000000", "qazwsxedc123", "zaq12wsxcde3",
  "1q2w3e4r5t6y", "1qaz2wsx3edc", "1qaz@wsx#edc", "qweasdzxc123",
  "ghanadchi12", "ghanadchi123", "ghanadchi123!", "ghanadchi2024", "ghanadchi2025",
  "ghanadchi2026", "ghanadchi@123", "iran12345678", "tehran123456", "persian12345",
  "asdfghjkl123", "zxcvbnm12345", "poiuytrewq12",
]);

function toLatinDigitsOnly(value: string): string {
  return toAsciiDigits(value).replace(/\D/g, "");
}

function hasControlChars(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code < 32 || code === 127) return true;
  }
  return false;
}

/** Mirrors backend password-policy.ts exactly (authoritative check remains server-side). */
export function validatePasswordErrors(password: string, context: PasswordContext = {}): string[] {
  const errors: string[] = [];
  if (typeof password !== "string") return ["گذرواژه باید رشته متنی باشد."];

  if (password.length < 12) errors.push("گذرواژه باید حداقل ۱۲ نویسه باشد.");
  if (password.length > 128 || new TextEncoder().encode(password).length > 512) {
    errors.push("گذرواژه نمی‌تواند بیش از ۱۲۸ نویسه باشد.");
  }
  if (hasControlChars(password)) errors.push("گذرواژه نباید شامل نویسه‌های کنترلی باشد.");
  if (/\s/.test(password)) errors.push("گذرواژه نباید شامل فاصله باشد.");

  const hasLetter = /\p{L}/u.test(password);
  const hasDigit = /[0-9\u06f0-\u06f9\u0660-\u0669]/.test(password);
  const hasLower = /\p{Ll}/u.test(password);
  const hasUpper = /\p{Lu}/u.test(password);
  const hasSymbol = /[^\p{L}\d\s]/u.test(password);

  if (!hasLetter) errors.push("گذرواژه باید حداقل یک حرف داشته باشد.");
  if (!hasDigit) errors.push("گذرواژه باید حداقل یک رقم داشته باشد.");
  const classCount = [hasLower, hasUpper, hasDigit, hasSymbol].filter(Boolean).length;
  if (!hasSymbol && classCount < 3) {
    errors.push("گذرواژه باید شامل ترکیب حروف بزرگ و کوچک یا نویسه‌های ویژه باشد.");
  }

  const lower = password.toLowerCase();
  if (COMMON_PASSWORDS.has(lower) || COMMON_PASSWORDS.has(lower.replace(/[^a-z0-9]/g, ""))) {
    errors.push("این گذرواژه بسیار رایج است و قابل حدس زدن است.");
  }
  if (/^(?:123456789012|012345678901|987654321098)$/.test(password)) {
    errors.push("گذرواژه نباید دنباله‌ای از اعداد باشد.");
  }

  if (context.email) {
    const local = context.email.split("@")[0]?.toLowerCase() ?? "";
    if (local.length >= 4 && lower.includes(local)) {
      errors.push("گذرواژه نباید بخشی از ایمیل شما باشد.");
    }
  }
  if (context.phone) {
    const digitsOnly = toLatinDigitsOnly(context.phone);
    const pwdDigits = toLatinDigitsOnly(password);
    if (digitsOnly.length >= 10 && pwdDigits.includes(digitsOnly.slice(-10))) {
      errors.push("گذرواژه نباید شامل شماره همراه شما باشد.");
    }
  }

  return errors;
}

export function validatePassword(password: string, context: PasswordContext = {}): string | null {
  const errors = validatePasswordErrors(password, context);
  return errors.length > 0 ? errors[0]! : null;
}

export const PASSWORD_POLICY_HINT =
  "حداقل ۱۲ و حداکثر ۱۲۸ نویسه، شامل حرف و رقم و ترکیب حروف بزرگ/کوچک یا نویسه ویژه، بدون فاصله و نبودن در فهرست رمزهای رایج";
