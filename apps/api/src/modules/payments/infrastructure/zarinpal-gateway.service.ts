import { Injectable } from '@nestjs/common';

const MERCHANT_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const AUTHORITY_RE = /^(?:S|A)[0-9a-zA-Z]{20,64}$/;
const MAX_RESPONSE_BYTES = 64 * 1024;
const MIN_AMOUNT_RIALS = 1_000;
const MAX_AMOUNT_RIALS = 100_000_000;

export type ZarinpalCheckoutInput = {
  /** Stable internal payment-intent UUID; never accept an amount from the browser. */
  intentId: string;
  amountRials: bigint;
  callbackUrl: string;
  description: string;
  email?: string;
  mobile?: string;
};

export type ZarinpalCheckout = {
  authority: string;
  redirectUrl: string;
};

export type ZarinpalVerification =
  | { status: 'verified'; referenceId: string; cardPan?: string; cardHash?: string }
  | { status: 'already-verified' };

type GatewayEnvelope = {
  data?: {
    code?: number;
    authority?: string;
    ref_id?: number;
    card_pan?: string;
    card_hash?: string;
  };
  errors?: Array<{ code?: number }>;
};

export class ZarinpalGatewayError extends Error {
  constructor(
    readonly code: string,
    readonly transient = false,
  ) {
    super(code);
    this.name = 'ZarinpalGatewayError';
  }
}

/**
 * ZarinPal v4 transport adapter only. It does not create or mark local
 * payments as paid; that must happen in a separate, transactional use case
 * after verify() succeeds and the local payment intent is re-locked.
 */
@Injectable()
export class ZarinpalGatewayService {
  private config() {
    const merchantId = (process.env.ZARINPAL_MERCHANT_ID ?? '').trim();
    if (!MERCHANT_ID_RE.test(merchantId)) {
      throw new ZarinpalGatewayError('ZARINPAL_MERCHANT_ID_INVALID');
    }

    const sandbox = process.env.ZARINPAL_SANDBOX === 'true';
    if (
      process.env.NODE_ENV === 'production' &&
      sandbox &&
      process.env.ZARINPAL_ALLOW_SANDBOX_IN_PRODUCTION !== 'true'
    ) {
      throw new ZarinpalGatewayError('ZARINPAL_SANDBOX_BLOCKED_IN_PRODUCTION');
    }

    const apiBase =
      (process.env.ZARINPAL_BASE_URL ?? '').trim() ||
      (sandbox
        ? 'https://sandbox.zarinpal.com/pg/v4/payment'
        : 'https://payment.zarinpal.com/pg/v4/payment');
    let apiUrl: URL;
    try {
      apiUrl = new URL(apiBase);
    } catch {
      throw new ZarinpalGatewayError('ZARINPAL_BASE_URL_INVALID');
    }
    if (
      !['https:', ...(process.env.NODE_ENV === 'production' ? [] : ['http:'])].includes(apiUrl.protocol) ||
      apiUrl.username ||
      apiUrl.password
    ) {
      throw new ZarinpalGatewayError('ZARINPAL_BASE_URL_INVALID');
    }

    const path = apiUrl.pathname.replace(/\/+$/, '');
    const paymentPath = path.endsWith('/v4/payment')
  ? path
  : path.endsWith('/pg')
    ? `${path}/v4/payment`
    : `${path}/pg/v4/payment`;
    const callbackOverride = (process.env.ZARINPAL_CALLBACK_URL ?? '').trim();
    if (!callbackOverride) {
      throw new ZarinpalGatewayError('ZARINPAL_CALLBACK_URL_REQUIRED');
    }
    let callback: URL;
    try {
      callback = new URL(callbackOverride);
    } catch {
      throw new ZarinpalGatewayError('ZARINPAL_CALLBACK_URL_INVALID');
    }
    if (
      !['https:', ...(process.env.NODE_ENV === 'production' ? [] : ['http:'])].includes(callback.protocol) ||
      callback.username ||
      callback.password
    ) {
      throw new ZarinpalGatewayError('ZARINPAL_CALLBACK_URL_INVALID');
    }

    const startOrigin = sandbox
      ? 'https://sandbox.zarinpal.com'
      : 'https://www.zarinpal.com';
    return {
      merchantId,
      requestUrl: `${apiUrl.origin}${paymentPath}/request.json`,
      verifyUrl: `${apiUrl.origin}${paymentPath}/verify.json`,
      startUrl: `${startOrigin}/pg/StartPay`,
      callbackUrl: callback.toString(),
    };
  }

  private async post(url: string, body: Record<string, unknown>): Promise<GatewayEnvelope> {
    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body),
        redirect: 'error',
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      });
    } catch (error) {
      const name =
        typeof error === 'object' && error !== null && 'name' in error
          ? String((error as { name: unknown }).name)
          : '';
      throw new ZarinpalGatewayError(
        name === 'TimeoutError' || name === 'AbortError'
          ? 'ZARINPAL_TIMEOUT'
          : 'ZARINPAL_NETWORK_ERROR',
        true,
      );
    }

    if (!response.ok) {
      throw new ZarinpalGatewayError(
        `ZARINPAL_HTTP_${response.status}`,
        response.status === 429 || response.status >= 500,
      );
    }

    let raw: string;
    try {
      const reader = response.body?.getReader();
      if (!reader) {
        raw = await response.text();
        if (Buffer.byteLength(raw, 'utf8') > MAX_RESPONSE_BYTES) {
          throw new ZarinpalGatewayError('ZARINPAL_RESPONSE_TOO_LARGE');
        }
      } else {
        const chunks: Uint8Array[] = [];
        let totalBytes = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          totalBytes += value.byteLength;
          if (totalBytes > MAX_RESPONSE_BYTES) {
            await reader.cancel();
            throw new ZarinpalGatewayError('ZARINPAL_RESPONSE_TOO_LARGE');
          }
          chunks.push(value);
        }
        raw = new TextDecoder().decode(Buffer.concat(chunks));
      }
    } catch (error) {
      if (error instanceof ZarinpalGatewayError) throw error;
      throw new ZarinpalGatewayError('ZARINPAL_RESPONSE_READ_FAILED', true);
    }
    try {
      return JSON.parse(raw) as GatewayEnvelope;
    } catch {
      throw new ZarinpalGatewayError('ZARINPAL_RESPONSE_INVALID_JSON', true);
    }
  }

  private amount(amountRials: bigint): number {
    if (
      amountRials < BigInt(MIN_AMOUNT_RIALS) ||
      amountRials > BigInt(MAX_AMOUNT_RIALS) ||
      amountRials > BigInt(Number.MAX_SAFE_INTEGER)
    ) {
      throw new ZarinpalGatewayError('ZARINPAL_AMOUNT_INVALID');
    }
    return Number(amountRials);
  }

  async createCheckout(input: ZarinpalCheckoutInput): Promise<ZarinpalCheckout> {
    if (!MERCHANT_ID_RE.test(input.intentId)) {
      throw new ZarinpalGatewayError('PAYMENT_INTENT_ID_INVALID');
    }
    const amount = this.amount(input.amountRials);
    const config = this.config();
    let callback: URL;
    try {
      callback = new URL(input.callbackUrl);
    } catch {
      throw new ZarinpalGatewayError('ZARINPAL_CALLBACK_URL_INVALID');
    }
    if (callback.toString() !== config.callbackUrl) {
      throw new ZarinpalGatewayError('ZARINPAL_CALLBACK_URL_MISMATCH');
    }

    // Deliberately do not retry request creation: a timeout can happen after
    // the provider has created an authority, producing an orphaned payment.
    const payload = await this.post(config.requestUrl, {
      merchant_id: config.merchantId,
      amount,
      callback_url: callback.toString(),
      description: input.description.trim().slice(0, 180),
      metadata: {
        order_id: input.intentId,
        ...(input.email ? { email: input.email } : {}),
        ...(input.mobile ? { mobile: input.mobile } : {}),
      },
    });

    const authority = payload.data?.authority;
    if (payload.data?.code === 100) {
      if (typeof authority !== 'string' || !AUTHORITY_RE.test(authority)) {
        // Provider may have created the authority even if its response is malformed.
        throw new ZarinpalGatewayError('ZARINPAL_AUTHORITY_INVALID', true);
      }
    } else if (typeof payload.data?.code === 'number') {
      throw new ZarinpalGatewayError(`ZARINPAL_PROVIDER_CODE_${Math.abs(payload.data.code)}`);
    } else {
      throw new ZarinpalGatewayError('ZARINPAL_RESPONSE_UNEXPECTED', true);
    }
    return {
      authority,
      redirectUrl: `${config.startUrl}/${encodeURIComponent(authority)}`,
    };
  }

  async verify(input: { authority: string; amountRials: bigint }): Promise<ZarinpalVerification> {
    if (!AUTHORITY_RE.test(input.authority)) {
      throw new ZarinpalGatewayError('ZARINPAL_AUTHORITY_INVALID');
    }
    const amount = this.amount(input.amountRials);
    const config = this.config();
    const payload = await this.post(config.verifyUrl, {
      merchant_id: config.merchantId,
      amount,
      authority: input.authority,
    });

    if (payload.data?.code === 101) return { status: 'already-verified' };
    if (payload.data?.code !== 100) {
      throw new ZarinpalGatewayError(
        typeof payload.data?.code === 'number'
          ? `ZARINPAL_PROVIDER_CODE_${Math.abs(payload.data.code)}`
          : 'ZARINPAL_RESPONSE_UNEXPECTED',
      );
    }
    const refId = payload.data.ref_id;
    if (!Number.isSafeInteger(refId) || (refId as number) <= 0) {
      throw new ZarinpalGatewayError('ZARINPAL_REFERENCE_INVALID');
    }
    return {
      status: 'verified',
      referenceId: String(refId),
      ...(payload.data.card_pan ? { cardPan: payload.data.card_pan } : {}),
      ...(payload.data.card_hash ? { cardHash: payload.data.card_hash } : {}),
    };
  }
}
