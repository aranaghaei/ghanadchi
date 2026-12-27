"use client";

import Link from "next/link";
import { ProductSpecimen } from "@/components/marketplace/ProductSpecimen";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Badge, EmptyState } from "@/components/ui/Feedback";
import { Alert } from "@/components/ui/Surface";
import { findProduct } from "@/lib/mock/catalog";
import { formatToman, toPersianDigits } from "@/lib/format/persian";
import { useDemoStore } from "@/lib/state/demo-store";
import styles from "../../commerce.module.css";

function unitPriceFor(slug: string, quantity: number): number {
  const product = findProduct(slug);
  if (!product) return 0;
  const tier = [...product.wholesaleTiers].reverse().find((entry) => quantity >= entry.minQuantity);
  return tier?.unitPrice ?? product.basePrice;
}

export function CartClient() {
  const { cart, cartTotal, updateCartQuantity, removeFromCart, clearCart } = useDemoStore();
  const lines = cart
    .map((line) => ({ ...line, product: findProduct(line.slug) }))
    .filter((entry): entry is typeof entry & { product: NonNullable<typeof entry.product> } => entry.product !== undefined);

  const invalidLines = lines.filter((line) => line.quantity < line.product.minOrderQuantity || line.quantity > line.product.stockQuantity);
  const total = lines.reduce((sum, line) => sum + unitPriceFor(line.slug, line.quantity) * line.quantity, 0);

  return (
    <div className={styles.page}>
      <div className={styles.stepBar} aria-label="مراحل خرید">
        <span className={[styles.step, styles.stepActive].join(" ")}>۱. سبد خرید</span>
        <span className={styles.step}>۲. نشانی و ارسال</span>
        <span className={styles.step}>۳. بررسی نهایی</span>
      </div>

      <Alert tone="warning" title="سبد محلی پیش‌نمایش">
        کالاها فقط در مرورگر شما نگهداری می‌شوند. ثبت سفارش، استعلام موجودی زنده و پرداخت هنوز به سرویس بک‌اند متصل نشده است.
      </Alert>

      <div className={styles.layout} style={{ marginBlockStart: "var(--space-6)" }}>
        <section>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "var(--space-3)", marginBlockEnd: "var(--space-4)" }}>
            <h1 style={{ fontSize: "var(--text-2xl)" }}>سبد خرید</h1>
            {lines.length > 0 && (
              <button type="button" onClick={clearCart} style={{ color: "var(--danger)", fontSize: "var(--text-xs)", fontWeight: 700 }}>
                خالی‌کردن سبد
              </button>
            )}
          </div>

          {lines.length === 0 ? (
            <EmptyState
              icon="▣"
              title="سبد خرید خالی است"
              description="از کاتالوگ محصولات، کالاهای عمده موردنیاز خود را به سبد پیش‌نمایش اضافه کنید."
              action={<Link href="/products" className={buttonClasses("primary")}>مشاهده محصولات</Link>}
            />
          ) : (
            <div className={styles.cartLines}>
              {lines.map((line) => {
                const unitPrice = unitPriceFor(line.slug, line.quantity);
                const belowMoq = line.quantity < line.product.minOrderQuantity;
                const aboveStock = line.quantity > line.product.stockQuantity;
                return (
                  <article key={line.slug} className={styles.cartLine}>
                    <div className={styles.cartThumb}>
                      <ProductSpecimen
                        slug={line.slug}
                        title={line.product.title}
                        categorySlug={line.product.categorySlug}
                        compact
                        sizes="4.5rem"
                      />
                    </div>
                    <div style={{ display: "grid", gap: "var(--space-2)" }}>
                      <div className={styles.lineMeta}>
                        <div>
                          <Link href={`/products/${line.slug}`} style={{ fontWeight: 800, color: "var(--brand)" }}>
                            {line.product.title}
                          </Link>
                          <p style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)", marginBlockStart: "0.25rem" }}>
                            {line.product.supplierName} · حداقل سفارش {toPersianDigits(line.product.minOrderQuantity)} {line.product.unit}
                          </p>
                        </div>
                        <Badge tone={belowMoq || aboveStock ? "danger" : "success"}>
                          {belowMoq ? "کمتر از حداقل سفارش" : aboveStock ? "بیش از موجودی نمایشی" : "قابل ادامه"}
                        </Badge>
                      </div>
                      <div className={styles.lineMeta}>
                        <div className={styles.quantityControl}>
                          <button type="button" aria-label="کاهش تعداد" onClick={() => updateCartQuantity(line.slug, line.quantity - 1)}>−</button>
                          <input
                            type="number"
                            aria-label={`تعداد ${line.product.title}`}
                            min={1}
                            max={Math.max(line.product.stockQuantity, line.quantity)}
                            value={line.quantity}
                            onChange={(event) => updateCartQuantity(line.slug, Number(event.target.value))}
                          />
                          <button type="button" aria-label="افزایش تعداد" onClick={() => updateCartQuantity(line.slug, line.quantity + 1)}>+</button>
                        </div>
                        <strong>{formatToman(unitPrice)} / {line.product.unit}</strong>
                        <strong style={{ fontSize: "var(--text-base)" }}>{formatToman(unitPrice * line.quantity)}</strong>
                        <button
                          type="button"
                          onClick={() => removeFromCart(line.slug)}
                          style={{ fontSize: "var(--text-xs)", color: "var(--danger)", fontWeight: 700 }}
                        >
                          حذف
                        </button>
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
          <div className={styles.summaryRow}><span>جمع کالاها</span><strong>{formatToman(total || cartTotal)}</strong></div>
          <div className={styles.summaryRow}><span>هزینه ارسال</span><span>پس از استعلام</span></div>
          <div className={styles.summaryRow}><span>مالیات و عوارض</span><span>پس از صدور پیش‌فاکتور</span></div>
          <div className={styles.summaryTotal}><span>برآورد نمایشی</span><span>{formatToman(total)}</span></div>
          {invalidLines.length > 0 && (
            <Alert tone="danger">تعداد {toPersianDigits(invalidLines.length)} قلم خارج از محدوده حداقل سفارش یا موجودی نمایشی است.</Alert>
          )}
          <Link
            href={lines.length > 0 && invalidLines.length === 0 ? "/checkout" : "#"}
            className={buttonClasses("primary", "lg", true)}
            aria-disabled={lines.length === 0 || invalidLines.length > 0}
            style={(lines.length === 0 || invalidLines.length > 0) ? { pointerEvents: "none", opacity: 0.5 } : undefined}
          >
            ادامه به نشانی و ارسال ←
          </Link>
          <Link href="/products" className={buttonClasses("ghost", "sm", true)}>افزودن کالای دیگر</Link>
          <Button variant="secondary" size="sm" fullWidth onClick={() => window.print()}>چاپ فهرست پیش‌نمایش</Button>
        </aside>
      </div>
    </div>
  );
}
