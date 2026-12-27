const COMMON_PASSWORDS = new Set([
  '123456789012', '1234567890123', '1234567890ab', 'qwertyuiop12', 'qwerty123456',
  'password1234', 'password123!', 'password1234!', 'password12345', 'passw0rd1234',
  'p@ssw0rd1234', 'p@ssword1234', 'admin1234567', 'admin123456!', 'administrator1',
  'iloveyou1234', 'welcome12345', 'welcome123!', 'letmein123456', 'changeme1234',
  'dragon123456', 'football1234', 'baseball1234', 'monkey123456', 'master123456',
  'superman1234', 'batman123456', 'trustno12345', 'whatever1234', 'abc123456789',
  'aaaaaa123456', '111111111111', '000000000000', 'qazwsxedc123', 'zaq12wsxcde3',
  '1q2w3e4r5t6y', '1qaz2wsx3edc', '1qaz@wsx#edc', 'qweasdzxc123',
  'ghanadchi12', 'ghanadchi123', 'ghanadchi123!', 'ghanadchi2024', 'ghanadchi2025',
  'ghanadchi2026', 'ghanadchi@123', 'iran12345678', 'tehran123456', 'persian12345',
  'asdfghjkl123', 'zxcvbnm12345', 'poiuytrewq12',
]);

export interface PasswordPolicyContext {
  email?: string | null;
  phone?: string | null;
  displayName?: string | null;
}

export interface PasswordPolicyResult {
  valid: boolean;
  errors: string[];
}

export function validatePasswordStrength(
  password: unknown,
  context: PasswordPolicyContext = {},
): PasswordPolicyResult {
  const errors: string[] = [];
  if (typeof password !== 'string') {
    return { valid: false, errors: ['رمز عبور باید رشته متنی باشد.'] };
  }

  if (password.length < 12) {
    errors.push('رمز عبور باید حداقل ۱۲ نویسه باشد.');
  }
  if (password.length > 128 || Buffer.byteLength(password, 'utf8') > 512) {
    errors.push('رمز عبور نمی‌تواند بیش از ۱۲۸ نویسه باشد.');
  }
 if (
  Array.from(password).some((character) => {
    const code = character.charCodeAt(0);
    return code <= 0x1f || code === 0x7f;
  })
) {
    errors.push('رمز عبور نباید شامل نویسه‌های کنترلی باشد.');
  }
  if (/\s/.test(password)) {
    errors.push('رمز عبور نباید شامل فاصله باشد.');
  }

  const hasLetter = /\p{L}/u.test(password);
  const hasDigit = /[0-9\u06f0-\u06f9\u0660-\u0669]/.test(password);
  const hasLower = /\p{Ll}/u.test(password);
  const hasUpper = /\p{Lu}/u.test(password);
  const hasSymbol = /[^\p{L}\d\s]/u.test(password);

  if (!hasLetter) errors.push('رمز عبور باید حداقل یک حرف داشته باشد.');
  if (!hasDigit) errors.push('رمز عبور باید حداقل یک رقم داشته باشد.');
  const classCount = [hasLower, hasUpper, hasDigit, hasSymbol].filter(Boolean).length;
  if (!hasSymbol && classCount < 3) {
    errors.push('رمز عبور باید شامل ترکیب حروف بزرگ و کوچک یا نویسه‌های ویژه باشد.');
  }

  const lower = password.toLowerCase();
  if (COMMON_PASSWORDS.has(lower) || COMMON_PASSWORDS.has(lower.replace(/[^a-z0-9]/g, ''))) {
    errors.push('این رمز عبور بسیار رایج است و قابل حدس زدن است.');
  }
  if (/^(?:123456789012|012345678901|987654321098)$/.test(password)) {
    errors.push('رمز عبور نباید دنباله‌ای از اعداد باشد.');
  }

  if (context.email) {
    const local = context.email.split('@')[0]?.toLowerCase() ?? '';
    if (local.length >= 4 && lower.includes(local)) {
      errors.push('رمز عبور نباید بخشی از ایمیل شما باشد.');
    }
  }
  if (context.phone) {
    const digitsOnly = toLatinDigitsOnly(context.phone);
    const pwdDigits = toLatinDigitsOnly(password);
    if (digitsOnly.length >= 10 && pwdDigits.includes(digitsOnly.slice(-10))) {
      errors.push('رمز عبور نباید شامل شماره همراه شما باشد.');
    }
  }

  return { valid: errors.length === 0, errors };
}

function toLatinDigitsOnly(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/\D/g, '');
}
