import Link from "next/link";
import type { ReactNode } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { SupplierCard } from "@/components/marketplace/EntityCards";
import { ProductCard } from "@/components/marketplace/ProductCard";
import { DemoNotice } from "@/components/ui/Surface";
import { DEMO_CATEGORIES, DEMO_PRODUCTS, DEMO_SUPPLIERS } from "@/lib/mock/catalog";
import { formatToman, toPersianDigits } from "@/lib/format/persian";
import styles from "../home-page.module.css";

function SectionIntro({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className={styles.sectionHeader}>
      <div className={styles.sectionHeaderMain}>
        <span className={styles.eyebrow}>{eyebrow}</span>
        <h2 className={styles.sectionTitle}>{title}</h2>
        {subtitle ? <p className={styles.sectionSubtitle}>{subtitle}</p> : null}
      </div>
      {action ? <div>{action}</div> : null}
    </div>
  );
}

export function HeroSection() {
  return (
    <section className={styles.hero} aria-label="معرفی بازار قنادچی">
      <div className={styles.heroBanner} data-dark-surface="true">
        <div className={styles.heroInner}>
          <span className={styles.heroEyebrow}>پلتفرم تخصصی تأمین مواد قنادی و نانوایی</span>
          <h1 className={styles.heroTitle}>
            تأمین حرفه‌ای مواد اولیه
            <br />
            <span className={styles.heroHighlight}>برای کسب‌وکارهایی که کیفیت و قیمت را جدی می‌گیرند</span>
          </h1>
          <p className={styles.heroDescription}>
            قنادچی تولیدکنندگان، تأمین‌کنندگان و خریداران حرفه‌ای را در یک بازار تخصصی کنار هم می‌آورد؛
            با قیمت‌گذاری پله‌ای شفاف، حداقل سفارش مشخص و مسیر خریدی مطمئن برای رشد کسب‌وکار شما.
          </p>
          <div className={styles.heroActions}>
            <Link href="/products" className={`${buttonClasses("primary", "lg")} ${styles.heroPrimaryAction}`}>
              مشاهده محصولات عمده
            </Link>
            <Link href="/seller/register" className={`${buttonClasses("ghost", "lg")} ${styles.heroSecondaryAction}`}>
              همکاری به‌عنوان تأمین‌کننده
            </Link>
          </div>

          <form action="/search" className={styles.heroSearch} role="search">
            <label htmlFor="home-search" className="sr-only">جست‌وجوی کالا، برند یا تأمین‌کننده</label>
            <input
              id="home-search"
              name="q"
              type="search"
              placeholder="جست‌وجوی شکلات، خامه، مغز آجیل، ابزار یا برند..."
            />
            <button type="submit" className={buttonClasses("primary")}>جست‌وجو</button>
          </form>
        </div>

        <div className={styles.heroTrust} aria-label="مزیت‌های کلیدی">
          <div className={styles.trustItem}>
            <span className={styles.trustIcon} aria-hidden="true">◈</span>
            <div className={styles.trustText}>
              <strong>تأمین‌کنندگان منتخب</strong>
              <span>شبکه فروشندگان تخصصی بازار</span>
            </div>
          </div>
          <div className={styles.trustItem}>
            <span className={styles.trustIcon} aria-hidden="true">▤</span>
            <div className={styles.trustText}>
              <strong>قیمت پله‌ای شفاف</strong>
              <span>تصمیم‌گیری سریع برای خرید عمده</span>
            </div>
          </div>
          <div className={styles.trustItem}>
            <span className={styles.trustIcon} aria-hidden="true">✓</span>
            <div className={styles.trustText}>
              <strong>خرید حرفه‌ای و مطمئن</strong>
              <span>مناسب قنادی، کافه و تولید</span>
            </div>
          </div>
        </div>
      </div>

      <aside className={styles.roleCards} aria-label="مسیرهای ورود به بازار" data-dark-surface="true">
        <div className={styles.indexHeader}>
          <span className={styles.indexEyebrow}>نمای کلی بازار</span>
          <h2 className={styles.indexTitle}>مسیرهای همکاری</h2>
          <p className={styles.indexSubtitle}>
            بسته به نقش کسب‌وکار خود، وارد فضای متناسب با نیاز خرید یا عرضه شوید.
          </p>
        </div>

        <div className={styles.roleCard}>
          <span className={styles.roleTag} data-index="01">برای خریداران حرفه‌ای</span>
          <h3 className={styles.roleTitle}>تأمین هوشمند برای کسب‌وکار شما</h3>
          <p className={styles.roleText}>مقایسه کالا، بررسی شرایط تأمین‌کنندگان و ثبت سفارش عمده.</p>
          <Link href="/login?role=buyer" className={styles.roleAction}>ورود خریدار ←</Link>
        </div>

        <div className={styles.roleCard}>
          <span className={styles.roleTag} data-index="02">برای فروشندگان و تولیدکنندگان</span>
          <h3 className={styles.roleTitle}>محصولات شما، در معرض خریداران واقعی</h3>
          <p className={styles.roleText}>حضور حرفه‌ای در بازار تخصصی و توسعه هدفمند فروش عمده.</p>
          <Link href="/seller/register" className={styles.roleAction}>ثبت‌نام تأمین‌کننده ←</Link>
        </div>

        <div className={styles.roleCard}>
          <span className={styles.roleTag} data-index="03">برای تیم‌های عملیاتی</span>
          <h3 className={styles.roleTitle}>نظارت و مدیریت یکپارچه پلتفرم</h3>
          <p className={styles.roleText}>دسترسی تخصصی به احراز هویت، سفارش‌ها و گزارش‌های مالی.</p>
          <Link href="/admin/login" className={styles.roleAction}>ورود مدیریت ←</Link>
        </div>

        <div className={styles.indexFooter}>
          <div className={styles.indexStat}>
            <strong>{toPersianDigits(DEMO_CATEGORIES.length)}</strong>
            <span>دسته تخصصی</span>
          </div>
          <div className={styles.indexStat}>
            <strong>{toPersianDigits(DEMO_PRODUCTS.length)}</strong>
            <span>کالای پیش‌نمایش</span>
          </div>
          <div className={styles.indexStat}>
            <strong>{toPersianDigits(DEMO_SUPPLIERS.length)}</strong>
            <span>تأمین‌کننده نمونه</span>
          </div>
        </div>
      </aside>
    </section>
  );
}

export function FeaturedCategories() {
  return (
    <section className={styles.section}>
      <SectionIntro
        eyebrow="دسته‌بندی‌های تخصصی"
        title="هر آنچه برای تولید حرفه‌ای نیاز دارید"
        subtitle="از مواد اولیه و مغزیجات تا ابزار و بسته‌بندی؛ در دسته‌بندی‌هایی دقیق برای انتخاب سریع و مطمئن."
        action={<Link href="/categories" className={`${buttonClasses("ghost", "sm")} ${styles.sectionAction}`}>مشاهده همه دسته‌ها</Link>}
      />
      <div className={styles.categoryGrid}>
        {DEMO_CATEGORIES.slice(0, 8).map((category, index) => (
          <Link key={category.slug} href={`/categories/${category.slug}`} className={styles.categoryIndexCard}>
            <div className={styles.categoryIndexTop}>
              <span className={styles.categoryIndexNum}>{toPersianDigits(String(index + 1).padStart(2, "0"))}</span>
              <span className={styles.categoryIndexIcon} aria-hidden="true">{category.icon}</span>
            </div>
            <h3 className={styles.categoryIndexTitle}>{category.title}</h3>
            <p className={styles.categoryIndexDesc}>{category.description}</p>
            <span className={styles.categoryIndexFoot}>
              {toPersianDigits(category.subcategories.length)} زیردسته ←
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function FeaturedProducts() {
  const [featured, ...rest] = DEMO_PRODUCTS;
  const bestTier = featured.wholesaleTiers[featured.wholesaleTiers.length - 1] ?? {
    minQuantity: 1,
    unitPrice: featured.basePrice,
  };

  return (
    <section className={styles.section}>
      <SectionIntro
        eyebrow="منتخب بازار"
        title="محصولات برگزیده برای خرید عمده"
        subtitle="نمونه کالاهای نمایشی با ساختار قیمت پله‌ای و اطلاعات شفاف برای تصمیم‌گیری سریع‌تر."
        action={<Link href="/products" className={`${buttonClasses("ghost", "sm")} ${styles.sectionAction}`}>مشاهده همه محصولات</Link>}
      />
      <DemoNotice />
      <div className={styles.featuredLayout} style={{ marginBlockStart: "var(--space-5)" }}>
        <article className={styles.featuredLot} data-dark-surface="true">
          <div>
            <span className={styles.featuredEyebrow}>کالای شاخص این هفته</span>
            <h3 className={styles.featuredTitle} style={{ marginBlockStart: "var(--space-3)" }}>
              <Link href={`/products/${featured.slug}`}>{featured.title}</Link>
            </h3>
            <p className={styles.featuredDesc} style={{ marginBlockStart: "var(--space-2)" }}>
              {featured.description}
            </p>
          </div>
          <div className={styles.featuredSpecs}>
            <div className={styles.featuredSpecRow}>
              <span>تأمین‌کننده</span>
              <strong>{featured.supplierName}</strong>
            </div>
            <div className={styles.featuredSpecRow}>
              <span>حداقل سفارش</span>
              <strong>{toPersianDigits(featured.minOrderQuantity)} {featured.unit}</strong>
            </div>
            <div className={styles.featuredSpecRow}>
              <span>پله نهایی قیمت</span>
              <strong>از {toPersianDigits(bestTier.minQuantity)} {featured.unit}</strong>
            </div>
          </div>
          <div className={styles.featuredFooter}>
            <div className={styles.featuredPrice}>
              <span>قیمت عمده هر {featured.unit}</span>
              <strong>{formatToman(bestTier.unitPrice)}</strong>
            </div>
            <Link href={`/products/${featured.slug}`} className={`${buttonClasses("primary", "sm")} ${styles.heroPrimaryAction}`}>
              بررسی کالا و پله‌ها
            </Link>
          </div>
        </article>

        <div className={styles.productGrid}>
          {rest.slice(0, 3).map((product) => (
            <ProductCard key={product.slug} product={product} />
          ))}
        </div>
      </div>
    </section>
  );
}

export function SupplierSpotlight() {
  return (
    <section className={styles.section}>
      <SectionIntro
        eyebrow="تأمین‌کنندگان منتخب"
        title="با عرضه‌کنندگان معتبر بازار آشنا شوید"
        subtitle="پروفایل تأمین‌کنندگان فعال را بررسی کنید و برای همکاری عمده انتخاب آگاهانه داشته باشید."
        action={<Link href="/suppliers" className={`${buttonClasses("ghost", "sm")} ${styles.sectionAction}`}>مشاهده همه تأمین‌کنندگان</Link>}
      />
      <div className={styles.supplierGrid}>
        {DEMO_SUPPLIERS.slice(0, 3).map((supplier) => (
          <SupplierCard key={supplier.slug} supplier={supplier} />
        ))}
      </div>
    </section>
  );
}

export function BenefitsSection() {
  const benefits = [
    {
      index: "01",
      title: "بازاری تخصصی و قابل اعتماد",
      body: "محیطی متمرکز بر نیاز واقعی قنادی‌ها، شیرینی‌پزی‌ها و تولیدکنندگان حرفه‌ای.",
    },
    {
      index: "02",
      title: "شفافیت در قیمت و شرایط خرید",
      body: "مقایسه قیمت پله‌ای، حداقل سفارش و شرایط تأمین در یک مسیر ساده و حرفه‌ای.",
    },
    {
      index: "03",
      title: "ارتباط مستقیم و هدفمند",
      body: "پیوند مؤثر میان خریداران و تأمین‌کنندگان برای تصمیم‌گیری سریع‌تر و خرید مطمئن‌تر.",
    },
  ];

  return (
    <section className={styles.sectionMuted}>
      <SectionIntro
        eyebrow="استاندارد تأمین"
        title="تجربه‌ای ساخته‌شده برای خرید حرفه‌ای"
        subtitle="ساختاری منظم برای کسب‌وکارهایی که به کیفیت، ثبات تأمین و سرعت تصمیم‌گیری اهمیت می‌دهند."
      />
      <div className={styles.valueBand}>
        {benefits.map((item) => (
          <div key={item.index} className={styles.benefitItem}>
            <span aria-hidden="true" className={styles.benefitIcon}>{item.index}</span>
            <strong>{item.title}</strong>
            <p>{item.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function CtaBand() {
  return (
    <section className={styles.section}>
      <div className={styles.ctaBand} data-dark-surface="true">
        <div className={styles.ctaContent}>
          <span className={styles.ctaEyebrow}>همکاری حرفه‌ای در بازار قنادچی</span>
          <h2 className={styles.ctaTitle}>برای تأمین مطمئن و رشد فروش عمده، کنار شما هستیم</h2>
          <p className={styles.ctaText}>
            چه خریدار حرفه‌ای باشید و چه تأمین‌کننده، قنادچی مسیری شفاف و معتبر برای همکاری‌های بلندمدت فراهم می‌کند.
          </p>
        </div>
        <div className={styles.ctaActions}>
          <Link href="/register" className={`${buttonClasses("primary", "lg")} ${styles.ctaPrimary}`}>شروع همکاری</Link>
          <Link href="/contact" className={`${buttonClasses("secondary", "lg")} ${styles.ctaSecondary}`}>مشاوره و تماس</Link>
        </div>
      </div>
    </section>
  );
}
