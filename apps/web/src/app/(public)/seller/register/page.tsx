import type { Metadata } from "next";
import Image from "next/image";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { DemoNotice } from "@/components/ui/Surface";
import { SellerRegisterForm } from "./_components/SellerRegisterForm";
import styles from "../../public-pages.module.css";

export const metadata: Metadata = { title: "ثبت‌نام تأمین‌کننده" };

const BENEFITS = [
  "معرفی محصولات به خریداران حرفه‌ای قنادی، شیرینی‌پزی و رستورانی",
  "تعریف قیمت‌گذاری پله‌ای و حداقل سفارش متناسب با تعرفه تولید",
  "فضای کاری جداگانه برای مدیریت کالای موجود و سفارش‌ها",
  "مسیر معتبر احراز هویت و بارگذاری اطلاعات تعرفه",
];

export default function SellerRegisterPage() {
  return (
    <div className={styles.pageWrap}>
      <div style={{ paddingBlockStart: "var(--space-3)" }}>
        <Breadcrumbs items={[{ label: "خانه", href: "/" }, { label: "ثبت‌نام تأمین‌کننده" }]} />
      </div>

      <section className={styles.sellerHero} aria-label="ثبت‌نام تأمین‌کننده در قنادچی">
        <div className={styles.sellerHeroMedia} aria-hidden="true">
          <Image src="/images/brand/ghanadchi-ath.webp" alt="" fill priority sizes="100vw" className={styles.sellerHeroImage} />
          <div className={styles.sellerHeroOverlay} />
        </div>
        <div className={styles.sellerHeroInner}>
          <p className={styles.sellerHeroEyebrow}>همکاری در بازار قنادچی</p>
          <h1 className={styles.sellerHeroTitle}>
            کالای خود را به
            <br />
            خریداران حرفه‌ای برسانید.
          </h1>
          <p className={styles.sellerHeroLead}>
            اطلاعات کسب‌وکار خود را ثبت کنید تا پس از بررسی و فعال‌سازی، محصولات و قیمت‌گذاری عمده‌تان در قنادچی نمایش داده شود.
          </p>
          <div className={styles.sellerHeroMeta}>
            <span>بررسی مدارک کسب‌وکار</span>
            <span className={styles.sellerHeroMetaSep} aria-hidden="true" />
            <span>نمایش حرفه‌ای محصولات</span>
          </div>
        </div>
      </section>

      <div className={styles.sellerRegisterLayout}>
        <div className={styles.sellerRegisterAside}>
          <p className={styles.sellerAsideEyebrow}>مزایای همکاری</p>
          <h2 className={styles.sellerAsideTitle}>یک ویترین حرفه‌ای برای عرضه مواد اولیه</h2>
          <ul className={styles.sellerBenefitList}>
            {BENEFITS.map((item) => (
              <li key={item} className={styles.sellerBenefitItem}>
                <span className={styles.sellerBenefitDot} aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <div className={styles.sellerAsideNote}>
            <h3>مدارک موردنیاز پس از ثبت</h3>
            <ul>
              <li>پروانه کسب یا کارت صنفی معتبر</li>
              <li>اطلاعات شناسایی، نشانی و شماره تماس کسب‌وکار</li>
              <li>مشخصات مسئول پیگیری و کد اقتصادی</li>
            </ul>
          </div>
          <DemoNotice />
        </div>
        <div className={styles.sellerRegisterFormCol}>
          <SellerRegisterForm />
        </div>
      </div>
    </div>
  );
}
