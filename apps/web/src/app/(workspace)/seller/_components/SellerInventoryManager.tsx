"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { EmptyState, LoadingState, StatusBadge } from "@/components/ui/Feedback";
import { Field, Input, Select } from "@/components/ui/Form";
import { Alert, PageTitle, StatTile } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { ApiError } from "@/lib/api/client";
import { adjustSellerInventory, listSellerInventory, type SellerInventoryResponse } from "@/lib/api/seller";
import { formatJalaliDateTime, toPersianDigits } from "@/lib/format/persian";
import ws from "@/components/workspace/workspace.module.css";
import styles from "./seller.module.css";

const MOVEMENT_LABELS: Record<string, string> = {
  PURCHASE_RECEIPT: "ورود از تولید/خرید",
  SALE: "فروش",
  RETURN: "مرجوعی",
  ADJUSTMENT_INCREASE: "افزایش دستی",
  ADJUSTMENT_DECREASE: "کاهش دستی",
  TRANSFER_IN: "انتقال ورودی",
  TRANSFER_OUT: "انتقال خروجی",
  RESERVATION: "رزرو سفارش",
  RESERVATION_RELEASE: "آزادسازی رزرو",
  DAMAGE: "ضایعات",
  EXPIRATION: "انقضا",
};

function formatQty(value: string | number): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return toPersianDigits(String(value));
  return toPersianDigits(String(Number(n.toFixed(3))));
}

export function SellerInventoryManager({ compact = false }: { compact?: boolean }) {
  const { notify } = useToast();
  const [data, setData] = useState<SellerInventoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [levelKey, setLevelKey] = useState("");
  const [direction, setDirection] = useState<"IN" | "OUT">("IN");
  const [quantity, setQuantity] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const result = await listSellerInventory();
      setData(result);
      setLevelKey((current) => {
        if (current) return current;
        const first = result.items[0];
        return first ? `${first.warehouseId}|${first.offerId}` : "";
      });
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "دریافت موجودی ناموفق بود.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const productName = useMemo(() => {
    const map = new Map<string, string>();
    data?.items.forEach((level) => map.set(level.offerId, level.offer.product.name));
    return map;
  }, [data]);

  const totals = useMemo(() => {
    return (data?.items ?? []).reduce(
      (acc, level) => {
        acc.onHand += Number(level.onHandQuantity);
        acc.reserved += Number(level.reservedQuantity);
        acc.available += Number(level.availableQuantity);
        return acc;
      },
      { onHand: 0, reserved: 0, available: 0 },
    );
  }, [data]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!levelKey) return notify("یک کالا و انبار انتخاب کنید.", "error");
    const raw = quantity.trim();
    if (!/^\d{1,11}(\.\d{1,3})?$/.test(raw) || Number(raw) <= 0) return notify("مقدار باید عددی مثبت با حداکثر ۳ رقم اعشار باشد.", "error");
    const [warehouseId, offerId] = levelKey.split("|");
    if (!warehouseId || !offerId) return notify("کالا و انبار انتخاب‌شده معتبر نیست.", "error");
    setSaving(true);
    try {
      const key = `seller-${Date.now()}-${typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID().slice(0, 12) : Math.random().toString(36).slice(2, 10)}`;
      const result = await adjustSellerInventory({ warehouseId, offerId, direction, quantity: raw, note: note.trim() || undefined, idempotencyKey: key });
      notify(result.reused ? "این درخواست قبلاً ثبت شده بود." : direction === "IN" ? "ورود موجودی ثبت شد." : "خروج موجودی ثبت شد.", "success");
      setQuantity(""); setNote("");
      await load();
    } catch (cause) {
      notify(cause instanceof ApiError ? cause.message : "ثبت تغییر موجودی ناموفق بود.", "error");
    } finally { setSaving(false); }
  };

  return (
    <main className={styles.page}>
      <PageTitle
        eyebrow="فضای تأمین‌کننده · انبار"
        title={compact ? "کنترل موجودی" : "موجودی انبار"}
        description="مشاهده موجودی واقعی، رزروشده و قابل فروش، ثبت ورود و خروج و تاریخچه تغییرات موجودی فروشگاه شما."
        action={<Button variant="secondary" size="sm" loading={loading} onClick={() => { setLoading(true); void load(); }}>به‌روزرسانی</Button>}
      />

      {error && <Alert tone="danger" title="بارگذاری ناموفق">{error}</Alert>}
      {loading && !data && !error && <LoadingState label="در حال دریافت موجودی…" />}

      {data && (
        <>
          <section className={styles.grid} aria-label="خلاصه موجودی">
            <StatTile label="موجودی واقعی (روی دست)" value={formatQty(totals.onHand)} detail={`${toPersianDigits(data.items.length)} ردیف انبار`} />
            <StatTile label="موجودی رزروشده" value={formatQty(totals.reserved)} detail={`${toPersianDigits(data.reservations.length)} رزرو فعال`} />
            <StatTile label="موجودی قابل فروش" value={formatQty(totals.available)} detail="بعد از کسر رزروها" />
            <StatTile label="تغییرات ثبت‌شده" value={toPersianDigits(data.movements.length)} detail="آخرین گردش‌های انبار" />
          </section>

          <section className={ws.panel}>
            <div className={ws.panelHeader}>
              <h2 className={ws.panelTitle}>ثبت ورود و خروج موجودی</h2>
              <p className={ws.panelSubtitle}>سیستم اجازه نمی‌دهد موجودی منفی شود یا از مقدار رزروشده کمتر گردد.</p>
            </div>
            <form onSubmit={submit} noValidate>
              <div className={ws.formGrid}>
                <Field label="کالا و انبار" htmlFor="inv-level" required>
                  <Select id="inv-level" value={levelKey} disabled={data.items.length === 0} onChange={(e) => setLevelKey(e.target.value)}>
                    <option value="">{data.items.length === 0 ? "موجودی ثبت نشده است" : "انتخاب کالا"}</option>
                    {data.items.map((level) => (
                      <option key={level.id} value={`${level.warehouseId}|${level.offerId}`}>
                        {level.offer.product.name} · {level.warehouse.name} (موجودی: {formatQty(level.onHandQuantity)} · رزرو: {formatQty(level.reservedQuantity)})
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="نوع تغییر" htmlFor="inv-direction" required>
                  <Select id="inv-direction" value={direction} onChange={(e) => setDirection(e.target.value as "IN" | "OUT")}>
                    <option value="IN">ورود موجودی (افزایش)</option>
                    <option value="OUT">خروج موجودی (کاهش)</option>
                  </Select>
                </Field>
                <Field label="مقدار" htmlFor="inv-qty" required>
                  <Input id="inv-qty" inputMode="decimal" value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="مثلاً ۲۵" />
                </Field>
                <Field label="توضیح / علت" htmlFor="inv-note">
                  <Input id="inv-note" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder="مثلاً ورود کالا از تولید" />
                </Field>
              </div>
              <div className={ws.actionRow}>
                <Button type="submit" loading={saving} disabled={data.items.length === 0}>ثبت تغییر موجودی</Button>
              </div>
            </form>
          </section>

          <section style={{ display: "grid", gap: "var(--space-3)" }}>
            <h2 style={{ fontSize: "var(--text-lg)" }}>موجودی به تفکیک کالا و انبار</h2>
            {data.items.length === 0 ? (
              <EmptyState title="موجودی ثبت نشده است" description="با ثبت محصول جدید، ردیف موجودی آن به‌صورت خودکار ساخته می‌شود." />
            ) : (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead><tr><th>کالا</th><th>انبار</th><th className={styles.numeric}>موجودی واقعی</th><th className={styles.numeric}>رزروشده</th><th className={styles.numeric}>قابل فروش</th><th>آخرین تغییر</th></tr></thead>
                  <tbody>
                    {data.items.map((level) => (
                      <tr key={level.id}>
                        <td>{level.offer.product.name}{level.offer.sellerSku ? <span className={styles.meta}> ({level.offer.sellerSku})</span> : null}</td>
                        <td>{level.warehouse.name}</td>
                        <td className={styles.numeric}>{formatQty(level.onHandQuantity)}</td>
                        <td className={styles.numeric}>{formatQty(level.reservedQuantity)}</td>
                        <td className={styles.numeric}><strong>{formatQty(level.availableQuantity)}</strong></td>
                        <td>{formatJalaliDateTime(level.updatedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {data.reservations.length > 0 && (
            <section style={{ display: "grid", gap: "var(--space-3)" }}>
              <h2 style={{ fontSize: "var(--text-lg)" }}>رزروهای فعال سفارش‌ها</h2>
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead><tr><th>کالا</th><th className={styles.numeric}>مقدار رزرو</th><th>وضعیت</th><th>انقضا</th><th>زمان ثبت</th></tr></thead>
                  <tbody>
                    {data.reservations.map((r) => (
                      <tr key={r.id}>
                        <td>{productName.get(r.offerId) ?? r.offerId.slice(0, 8)}</td>
                        <td className={styles.numeric}>{formatQty(r.quantity)}</td>
                        <td><StatusBadge status={r.status} label={r.status === "ACTIVE" ? "رزرو فعال" : r.status} /></td>
                        <td>{formatJalaliDateTime(r.expiresAt)}</td>
                        <td>{formatJalaliDateTime(r.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <section style={{ display: "grid", gap: "var(--space-3)" }}>
            <h2 style={{ fontSize: "var(--text-lg)" }}>تاریخچه تغییرات موجودی</h2>
            {data.movements.length === 0 ? (
              <EmptyState title="تغییر موجودی ثبت نشده است" description="ورود، خروج، فروش و رزروها در این جدول نمایش داده می‌شوند." />
            ) : (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead><tr><th>تاریخ</th><th>کالا</th><th>نوع</th><th className={styles.numeric}>مقدار</th><th>توضیح</th></tr></thead>
                  <tbody>
                    {data.movements.map((m) => (
                      <tr key={m.id}>
                        <td>{formatJalaliDateTime(m.createdAt)}</td>
                        <td>{productName.get(m.offerId) ?? m.offerId.slice(0, 8)}</td>
                        <td>{MOVEMENT_LABELS[m.type] ?? m.type}</td>
                        <td className={styles.numeric}>{formatQty(m.quantity)}</td>
                        <td>{m.note || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}
