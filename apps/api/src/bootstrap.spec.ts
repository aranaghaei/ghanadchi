import { describe, expect, it } from 'vitest';
import { bigintJsonReplacer } from './bootstrap.js';

describe('bigintJsonReplacer', () => {
  it('serializes BigInt values as base-10 strings without precision loss', () => {
    const payload = {
      amount: 9_007_199_254_740_993n,
      nested: { balance: -12345678901234567890n },
    };

    expect(JSON.stringify(payload, bigintJsonReplacer)).toBe(
      '{"amount":"9007199254740993","nested":{"balance":"-12345678901234567890"}}',
    );
  });

  it('preserves ordinary JSON values', () => {
    expect(JSON.stringify({ count: 3, label: 'IRR' }, bigintJsonReplacer)).toBe(
      '{"count":3,"label":"IRR"}',
    );
  });
});
