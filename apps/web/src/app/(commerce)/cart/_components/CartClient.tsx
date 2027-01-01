"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { EmptyState, Skeleton } from "@/components/ui/Feedback";
import { Alert } from "@/components/ui/Surface";
import { formatToman, toPersianDigits } from "@/lib/format/persian";
import { apiRequest, ApiError } from "@/lib/api/client";
import type { ApiCart } from "@/lib/api/commerce";
import styles from "../../commerce.module.css";

function rialToToman(v: string | null) { if (!v) return 0; return Number(BigInt(v) / 10n); }

export function CartClient() {
  const [cart, setCart] = useState<ApiCart | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      void (async () => {
        if (!active) return;
        setLoading(true); setError(null);
        try {
          const data = await apiRequest<ApiCart>("/buyer/cart");
          if (active) setCart(data);
        } catch (e) {
          if (active) setError(e instanceof ApiError ? e.message : "خطا در دریافت سبد خرید.");
        } finally {
          if (active) setLoading(false);
        }
      })();
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  const updateQty = async (id: string, quantity: number) => {
    setBusyId(id); setError(null);
    try { setCart(await apiRequest<ApiCart>(`/buyer/cart/items/${id}`, { method: "PATCH", body: JSON.stringify({ quantity }) })); window.dispatchEvent(new Event('cart:changed')); }
    catch (e) { setError(e instanceof ApiError ? e.message : "به‌روزرسانی تعداد ناموفق بود."); }
    finally { setBusyId(null); }
  };
  const removeLine = async (id: string) => {
    setBusyId(id); setError(null);
    try { setCart(await apiRequest<ApiCart>(`/buyer/cart/items/${id}`, { method: "DELETE" })); window.dispatchEvent(new Event('cart:changed')); }
    catch (e) { setError(e instanceof ApiError ? e.message : "حذف کالا ناموفق بود."); }
    finally { setBusyId(null); }
  };
  const clear = async () => {
    setError(null);
    try { setCart(await apiRequest<ApiCart>("/buyer/cart", { method: "DELETE" })); window.dispatchEvent(new Event('cart:changed')); }
    catch (e) { setError(e instanceof ApiError ? e.message : "خالی کردن سبد ناموفق بود."); }
  };

  const lines = cart?.items ?? [];
  const total = rialToToman(cart?.total ?? "0");

  return (
    <div className={styles.page}>
      <div className={styles.stepBar} aria-label="مراحل خرید">
        <span className={[styles.step, styles.stepActive].join(" ")}>۱. سبد خرید</span>
        <span className={styles.step}>۲. نشانی و ارسال</span>
        <span className={styles.step}>۳. بررسی نهایی</span>
      </div>

      {error && <Alert tone="danger" title="خطا">{error}</Alert>}
      {loading && <Skeleton lines={6} />}

      {!loading && (
        <div className={styles.layout} style={{ marginBlockStart: "var(--space-6)" }}>
          <section>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "var(--space-3)", marginBlockEnd: "var(--space-4)" }}>
              <h1 style={{ fontSize: "var(--text-2xl)" }}>سبد خرید</h1>
              {lines.length > 0 && (
                <button type="button" onClick={() => void clear()} style={{ color: "var(--danger)", fontSize: "var(--text-xs)", fontWeight: 700 }}>
                  خالی کردن سبد
                </button>
              )}
            </div>

            {lines.length === 0 ? (
              <EmptyState
                icon="🛒"
                title="سبد خرید خالی است"
                description="از کاتالوگ محصولات، کالای موردنظر خود را به سبد اضافه کنید."
                action={<Link href="/products" className={buttonClasses("primary")}>مشاهده محصولات</Link>}
              />
            ) : (
              <div className={styles.cartLines}>
                {lines.map((line) => {
                  const qty = Number(line.quantity);
                  const min = Number(line.minQuantity);
                  const max = line.maxQuantity ? Number(line.maxQuantity) : null;
                  const step = Number(line.quantityStep) || 1;
                  const available = Number(line.availableQuantity);
                  const invalid = qty < min || (max !== null && qty > max) || qty > available;
                  return (
                    <article key={line.id} className={styles.cartLine}>
                      <div style={{ display: "grid", gap: "var(--space-2)" }}>
                        <div className={styles.lineMeta}>
                          <div>
                            <Link href={`/products/${line.productSlug}`} style={{ fontWeight: 800, color: "var(--brand)" }}>
                              {line.productName}
                            </Link>
                            <p style={{ color: "var(--foreground-muted)", fontSize: "var(--text-xs)", marginBlockStart: "0.25rem" }}>
                              فروشنده: {line.storeName} {line.sellerSku ? `• کد: ${line.sellerSku}` : ""}
                            </p>
                          </div>
                          <button type="button" onClick={() => void removeLine(line.id)} disabled={busyId === line.id} style={{ color: "var(--foreground-muted)", fontSize: "var(--text-xs)" }}>حذف</button>
                        </div>

                        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "var(--space-3)" }}>
                          <div>
                            <div className={styles.qtyControl} aria-label={`تعداد ${line.productName}`}>
                              <button type="button" className={styles.qtyButton} disabled={busyId === line.id} onClick={() => void updateQty(line.id, Math.max(min, qty - step))} aria-label="کاهش">−</button>
                              <span className={styles.qtyValue}>{toPersianDigits(qty)}</span>
                              <button type="button" className={styles.qtyButton} disabled={busyId === line.id} onClick={() => void updateQty(line.id, qty + step)} aria-label="افزایش">+</button>
                            </div>
                            <p style={{ marginBlockStart: "0.35rem", fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>
                              حداقل {toPersianDigits(min)} • گام {toPersianDigits(step)} • موجودی قابل تخصیص {toPersianDigits(available)} {line.baseUnit}
                            </p>
                            {invalid && <p style={{ marginBlockStart: "0.35rem", fontSize: "var(--text-xs)", color: "var(--danger)", fontWeight: 700 }}>تعداد انتخابی با موجودی/شرایط فروش هم‌خوانی ندارد.</p>}
                          </div>
                          <div style={{ textAlign: "end" }}>
                            <p style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>قیمت واحد: {line.unitPrice ? formatToman(rialToToman(line.unitPrice)) : "نامشخص"}</p>
                            <p style={{ fontWeight: 900, color: "var(--brand)" }}>{line.unitPrice ? formatToman(rialToToman(line.unitPrice) * qty) : "—"}</p>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <aside className={styles.summary}>
            <h2 style={{ fontSize: "var(--text-lg)" }}>خلاصه سبد</h2>
            <div className={styles.summaryRow}><span>تعداد اقلام</span><strong>{toPersianDigits(lines.length)}</strong></div>
            <div className={styles.summaryRow}><span>جمع کالاها</span><strong>{formatToman(total)}</strong></div>
            <div className={styles.summaryRow}><span>هزینه ارسال</span><span>در مرحله بعد محاسبه می‌شود</span></div>
            <div className={styles.summaryTotal}><span>مبلغ قابل پرداخت (برآورد)</span><span>{formatToman(total)}</span></div>
            {lines.length > 0 ? (
              <Link href="/checkout" className={buttonClasses("primary", "lg", true)}>ادامه به ثبت سفارش</Link>
            ) : (
              <Button disabled fullWidth>ادامه به ثبت سفارش</Button>
            )}
            <p style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)", textAlign: "center" }}>
              قیمت و موجودی نهایی در مرحله ثبت سفارش توسط سرور کنترل می‌شود.
            </p>
          </aside>
        </div>
      )}
    </div>
  );
}
