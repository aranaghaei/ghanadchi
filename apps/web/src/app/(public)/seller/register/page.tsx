import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { DemoNotice, PageTitle } from "@/components/ui/Surface";
import { SellerRegisterForm } from "./_components/SellerRegisterForm";
import styles from "../../public-pages.module.css";

export const metadata: Metadata = { title: "ثبت‌نام تأمین‌کننده" };

const BENEFITS = [
  "معرفی محصولات به خریداران حرفه‌ای قنادی، شیرینی‌پزی و نانوایی",
  "تعریف پله‌های قیمتی و حداقل سفارش متناسب با ظرفیت تولید",
  "فضای کاری جداگانه برای مدیریت کالا، موجودی و سفارش‌ها",
  "مسیر مشخص احراز هویت و بازبینی اطلاعات صنفی",
];

export default function SellerRegisterPage() {
  return (
    <div className={styles.pageWrap}>
      <div style={{ paddingBlockStart: "var(--space-3)" }}>
        <Breadcrumbs items={[{ label: "خانه", href: "/" }, { label: "ثبت‌نام تأمین‌کننده" }]} />
        <PageTitle
          eyebrow="همکاری در بازار"
          title="به جمع تأمین‌کنندگان قنادچی بپیوندید"
          description="اطلاعات کسب‌وکار خود را آماده کنید تا پس از اتصال سرویس پذیرش، برای بازبینی احراز هویت ارسال شود."
          action={<DemoNotice />}
        />
      </div>

      <div className={styles.grid2} style={{ marginBlockStart: "var(--space-6)", alignItems: "start" }}>
        <div className={styles.article}>
          <h2 style={{ marginBlockStart: 0 }}>مزایای همکاری</h2>
          <ul>{BENEFITS.map((item) => <li key={item}>{item}</li>)}</ul>
          <h3>مدارک موردنیاز پس از اتصال سرویس</h3>
          <ul>
            <li>پروانه کسب یا کارت صنفی معتبر</li>
            <li>اطلاعات شناسه ملی / کد ملی و کد اقتصادی</li>
            <li>نشانی محل فعالیت و شماره تماس کسب‌وکار</li>
          </ul>
        </div>
        <SellerRegisterForm />
      </div>
    </div>
  );
}
