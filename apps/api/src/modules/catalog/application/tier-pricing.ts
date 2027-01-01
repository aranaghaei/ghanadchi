/**
 * Wholesale tier pricing helpers. Prices are always resolved on the server from
 * persisted OfferPriceTier rows; the browser never sends a price or line total.
 */

type DecimalLike = string | number | bigint | { toString(): string };

export type TierRow = {
  minimumQuantity: DecimalLike;
  maximumQuantity?: DecimalLike | null;
  unitPrice: bigint | string | number;
};

export function toMilliUnits(value: DecimalLike): bigint {
  const normalized = typeof value === 'number' ? String(value) : String(value).trim();
  if (!/^\d+(\.\d{1,3})?$/.test(normalized)) {
    throw new Error('INVALID_QUANTITY');
  }
  const [whole, fraction = ''] = normalized.split('.');
  return BigInt(whole) * 1000n + BigInt(fraction.padEnd(3, '0'));
}

export function fromMilliUnits(value: bigint): string {
  const whole = value / 1000n;
  const fraction = String(value % 1000n).padStart(3, '0');
  return `${whole}.${fraction}`;
}

/**
 * Returns the tier that applies to the ordered quantity. Tiers are sorted by
 * minimumQuantity. A tier without maximumQuantity is open-ended upwards.
 */
export function resolveTierPrice(
  basePrice: bigint | null | undefined,
  tiers: TierRow[],
  quantity: string | number,
): bigint | null {
  const qty = toMilliUnits(quantity);
  let selected: bigint | null = null;
  let bestMin = -1n;
  const sorted = [...tiers].sort((a, b) => Number(toMilliUnits(a.minimumQuantity) - toMilliUnits(b.minimumQuantity)));
  for (const tier of sorted) {
    const min = toMilliUnits(tier.minimumQuantity);
    const max = tier.maximumQuantity != null ? toMilliUnits(tier.maximumQuantity) : null;
    if (qty < min) continue;
    if (max !== null && qty > max) continue;
    if (min >= bestMin) {
      bestMin = min;
      selected = BigInt(tier.unitPrice);
    }
  }
  if (selected !== null) return selected;
  return basePrice ?? null;
}

export function lineTotalFor(unitPrice: bigint, quantity: string | number): bigint {
  const qtyMilli = toMilliUnits(quantity);
  return (unitPrice * qtyMilli) / 1000n;
}

export type TierInput = {
  minimumQuantity: string;
  maximumQuantity?: string | null;
  unitPriceToman: string;
};

/**
 * Validates a complete tier ladder. Tiers must be positive, ascending,
 * non-overlapping and must cover quantities from the lowest tier upwards.
 */
export function validateTierLadder(tiers: TierInput[]): Array<{ minimumQuantity: string; maximumQuantity: string | null; unitPrice: bigint }> {
  if (!Array.isArray(tiers) || tiers.length > 20) {
    throw new Error('تعداد پله‌های قیمت باید حداکثر ۲۰ مورد باشد.');
  }
  const parsed = tiers.map((tier, index) => {
    const minRaw = String(tier.minimumQuantity ?? '').trim();
    const maxRaw = tier.maximumQuantity == null || String(tier.maximumQuantity).trim() === '' ? null : String(tier.maximumQuantity).trim();
    const priceRaw = String(tier.unitPriceToman ?? '').trim();
    const qtyRe = /^\d{1,9}(\.\d{1,3})?$/;
    if (!qtyRe.test(minRaw) || toMilliUnits(minRaw) <= 0n) {
      throw new Error(`حداقل تعداد پله ${index + 1} معتبر نیست.`);
    }
    const min = toMilliUnits(minRaw);
    let max: bigint | null = null;
    if (maxRaw !== null) {
      if (!qtyRe.test(maxRaw)) throw new Error(`حداکثر تعداد پله ${index + 1} معتبر نیست.`);
      max = toMilliUnits(maxRaw);
      if (max <= min) throw new Error(`حداکثر تعداد پله ${index + 1} باید بزرگ‌تر از حداقل آن باشد.`);
    }
    if (!/^\d{1,15}$/.test(priceRaw) || BigInt(priceRaw) <= 0n) {
      throw new Error(`قیمت واحد پله ${index + 1} باید عدد صحیح مثبت به تومان باشد.`);
    }
    return { min, max, minRaw, maxRaw, unitPrice: BigInt(priceRaw) * 10n, index };
  });
  parsed.sort((a, b) => Number(a.min - b.min));
  for (let i = 0; i < parsed.length; i++) {
    const current = parsed[i]!;
    const previous = parsed[i - 1];
    if (previous) {
      // Only the previous tier may be open-ended when no later tier exists.
      if (previous.max === null) {
        throw new Error(`پله ${previous.index + 1} باز است و نمی‌تواند پله بعدی داشته باشد؛ برای آن حداکثر تعداد تعیین کنید.`);
      }
      if (current.min <= previous.max) {
        throw new Error(`بازه پله ${current.index + 1} با پله قبلی هم‌پوشانی دارد.`);
      }
    }
  }
  return parsed.map((p) => ({
    minimumQuantity: fromMilliUnits(p.min),
    maximumQuantity: p.max !== null ? fromMilliUnits(p.max) : null,
    unitPrice: p.unitPrice,
  }));
}
