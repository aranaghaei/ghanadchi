import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";
import { PageTitle } from "@/components/ui/Surface";

export default function NotFound() {
  return (
    <main style={{ maxWidth: "40rem", marginInline: "auto", padding: "var(--space-12) var(--space-4)", textAlign: "center" }}>
      <p style={{ fontSize: "3rem", fontWeight: 900, color: "var(--brand)" }}>۴۰۴</p>
      <PageTitle title="صفحه مورد نظر یافت نشد" description="آدرس واردشده ممکن است تغییر کرده یا وجود نداشته باشد." />
      <div style={{ display: "flex", justifyContent: "center", gap: "var(--space-3)", marginBlockStart: "var(--space-6)" }}>
        <Link href="/" className={buttonClasses("primary")}>بازگشت به صفحه اصلی</Link>
        <Link href="/products" className={buttonClasses("secondary")}>مشاهده محصولات</Link>
      </div>
    </main>
  );
}
