import { validatePasswordStrength } from './password-policy.js';
import { normalizeIranPhone, tryNormalizeIranPhone } from './phone.js';

describe('validatePasswordStrength', () => {
  it('accepts strong passphrases with mixed case or symbols and digits', () => {
    expect(validatePasswordStrength('KhoobShirin!2026').valid).toBe(true);
    expect(validatePasswordStrength('KhoobShirin2026!').valid).toBe(true);
    expect(validatePasswordStrength('رمزعبورقوی۱۴۰۵!abc').valid).toBe(true);
  });

  it('rejects weak, short, common and personal-data passwords', () => {
    expect(validatePasswordStrength('short1!').valid).toBe(false);
    expect(validatePasswordStrength('onlylettersnosymbol').valid).toBe(false);
    expect(validatePasswordStrength('password1234!').valid).toBe(false);
    expect(validatePasswordStrength('ghanadchi123!').valid).toBe(false);
    expect(validatePasswordStrength('111111111111').valid).toBe(false);
    expect(validatePasswordStrength('NoDigitsHere!!!').valid).toBe(false);
    expect(validatePasswordStrength('abc123456789', { email: 'abc123456789@example.com' }).valid).toBe(false);
    expect(validatePasswordStrength('MyPass09121234567!', { phone: '09121234567' }).valid).toBe(false);
    expect(validatePasswordStrength('has space 1234!').valid).toBe(false);
  });
});

describe('Iranian phone normalization', () => {
  it('normalizes Persian, Arabic, international and formatted numbers to 09xxxxxxxxx', () => {
    for (const input of [
      '09123456789',
      '۰۹۱۲۳۴۵۶۷۸۹',
      '٠٩١٢٣٤٥٦٧٨٩',
      '+989123456789',
      '00989123456789',
      '989123456789',
      '+98 912 345 6789',
      '0912-345-6789',
      ' ۰۹۱۲ ۳۴۵ ۶۷۸۹ ',
    ]) {
      expect(normalizeIranPhone(input)).toBe('09123456789');
    }
  });

  it('rejects landlines, short numbers and non-digit garbage', () => {
    for (const input of ['02112345678', '0912345', 'abc', '', '+98912345678', '08912345678']) {
      expect(tryNormalizeIranPhone(input)).toBeNull();
    }
    expect(() => normalizeIranPhone('02112345678')).toThrow();
  });
});
