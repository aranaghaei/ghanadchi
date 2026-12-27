import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ZarinpalGatewayError,
  ZarinpalGatewayService,
} from './zarinpal-gateway.service.js';

const MERCHANT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const INTENT = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const AUTHORITY = 'A000000000000000000000000001234';

function configure() {
  process.env.NODE_ENV = 'test';
  process.env.ZARINPAL_MERCHANT_ID = MERCHANT;
  process.env.ZARINPAL_SANDBOX = 'true';
  process.env.ZARINPAL_CALLBACK_URL = 'https://api.example.test/api/v1/payments/zarinpal/callback';
  delete process.env.ZARINPAL_BASE_URL;
}

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  process.env.NODE_ENV = 'test';
  delete process.env.ZARINPAL_MERCHANT_ID;
  delete process.env.ZARINPAL_SANDBOX;
  delete process.env.ZARINPAL_CALLBACK_URL;
  delete process.env.ZARINPAL_BASE_URL;
});

describe('ZarinpalGatewayService', () => {
  it('creates a checkout using server-supplied IRR and configured callback', async () => {
    configure();
    const fetchMock = vi.fn().mockResolvedValue(response({
      data: { code: 100, authority: AUTHORITY },
    }));
    vi.stubGlobal('fetch', fetchMock);
    const service = new ZarinpalGatewayService();

    const result = await service.createCheckout({
      intentId: INTENT,
      amountRials: 125_000n,
      callbackUrl: process.env.ZARINPAL_CALLBACK_URL!,
      description: 'Ghanadchi order 1001',
    });

    expect(result.authority).toBe(AUTHORITY);
    expect(result.redirectUrl).toContain(`/pg/StartPay/${AUTHORITY}`);
    const request = JSON.parse(String(fetchMock.mock.calls[0][1].body));
    expect(request.amount).toBe(125_000);
    expect(request.merchant_id).toBe(MERCHANT);
    expect(request.callback_url).toBe(process.env.ZARINPAL_CALLBACK_URL);
  });

  it('verifies the exact authority and amount and returns provider reference', async () => {
    configure();
    const fetchMock = vi.fn().mockResolvedValue(response({
      data: { code: 100, ref_id: 987654321 },
    }));
    vi.stubGlobal('fetch', fetchMock);
    const service = new ZarinpalGatewayService();

    await expect(service.verify({
      authority: AUTHORITY,
      amountRials: 125_000n,
    })).resolves.toEqual({
      status: 'verified',
      referenceId: '987654321',
    });

    const request = JSON.parse(String(fetchMock.mock.calls[0][1].body));
    expect(request.authority).toBe(AUTHORITY);
    expect(request.amount).toBe(125_000);
  });

  it('recognizes provider code 101 without inventing a reference', async () => {
    configure();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({
      data: { code: 101 },
    })));
    const service = new ZarinpalGatewayService();

    await expect(service.verify({
      authority: AUTHORITY,
      amountRials: 125_000n,
    })).resolves.toEqual({ status: 'already-verified' });
  });

  it('rejects callback URL substitution before calling the provider', async () => {
    configure();
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const service = new ZarinpalGatewayService();

    await expect(service.createCheckout({
      intentId: INTENT,
      amountRials: 125_000n,
      callbackUrl: 'https://attacker.example/callback',
      description: 'test',
    })).rejects.toBeInstanceOf(ZarinpalGatewayError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects out-of-range or fractional rial amounts', async () => {
    configure();
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const service = new ZarinpalGatewayService();

    await expect(service.verify({
      authority: AUTHORITY,
      amountRials: 999n,
    })).rejects.toThrow('ZARINPAL_AMOUNT_INVALID');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fails closed when the merchant identifier is missing or invalid', async () => {
    configure();
    process.env.ZARINPAL_MERCHANT_ID = 'not-a-merchant-id';
    const service = new ZarinpalGatewayService();

    await expect(service.verify({
      authority: AUTHORITY,
      amountRials: 125_000n,
    })).rejects.toThrow('ZARINPAL_MERCHANT_ID_INVALID');
  });

  it('uses the production StartPay host for live transactions', async () => {
    process.env.NODE_ENV = 'production';
    process.env.ZARINPAL_MERCHANT_ID = MERCHANT;
    process.env.ZARINPAL_SANDBOX = 'false';
    process.env.ZARINPAL_CALLBACK_URL = 'https://api.example.test/api/v1/payments/zarinpal/callback';
    delete process.env.ZARINPAL_BASE_URL;
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({
      data: { code: 100, authority: AUTHORITY },
    })));
    const service = new ZarinpalGatewayService();
    const result = await service.createCheckout({
      intentId: INTENT,
      amountRials: 125_000n,
      callbackUrl: process.env.ZARINPAL_CALLBACK_URL,
      description: 'Production test',
    });
    expect(result.redirectUrl).toBe(`https://www.zarinpal.com/pg/StartPay/${AUTHORITY}`);
  });

});
