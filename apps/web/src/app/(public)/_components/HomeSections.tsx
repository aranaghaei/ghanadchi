import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { SupplierCard } from "@/components/marketplace/EntityCards";
import { ProductCard } from "@/components/marketplace/ProductCard";
import { Reveal } from "@/components/motion/Reveal";
import type { PublicBrand, PublicCategory, PublicProduct, PublicSupplier } from "@/lib/api/catalog";
import { countCategoryTreeProducts, toToman, unitLabel } from "@/lib/api/catalog";
import { formatToman, toPersianDigits } from "@/lib/format/persian";
import { getCategoryImageSrc } from "@/lib/catalog-images";
import styles from "../home-page.module.css";

function SectionIntro({
  eyebrow,
  title,
  subtitle,
  action,
  id,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
  id?: string;
}) {
  return (
    <Reveal variant="up">
      <div className={styles.sectionHeader}>
        <div className={styles.sectionHeaderMain}>
          <span className={styles.eyebrow}>{eyebrow}</span>
          <h2 className={styles.sectionTitle} id={id}>{title}</h2>
          {subtitle ? <p className={styles.sectionSubtitle}>{subtitle}</p> : null}
        </div>
        {action ? <div>{action}</div> : null}
      </div>
    </Reveal>
  );
}

export function HeroSection() {
  return (
    <section className={styles.hero} aria-label="قنادچی؛ بازار تخصصی خرید عمده مواد اولیه قنادی">
      <div className={styles.heroBanner}>
        <span className={styles.heroAmbient} aria-hidden="true" />
        <span className={styles.heroSpot} aria-hidden="true" />
        <span className={styles.heroRule} aria-hidden="true" />
        <div className={styles.heroInner}>
          <p className={styles.heroEyebrow}>بازار تخصصی تأمین قنادی و شیرینی‌پزی</p>
          <h1 className={styles.heroTitle}>
            <span className={styles.heroTitleLine}>مواد اولیه خوب</span>
            <span className={styles.heroTitleLine}>شروع یک محصول ماندگار است</span>
          </h1>
          <p className={styles.heroDescription}>
            قنادچی؛ بازار تخصصی تأمین و خرید عمده برای صنعت قنادی، شیرینی‌پزی و نانوایی. بستری برای دسترسی به محصولات و مواد اولیه، کشف برندها و تأمین‌کنندگان، مقایسه قیمت و شرایط خرید و ارتباط مستقیم با عرضه‌کنندگان
          </p>

          <div className={styles.heroActions}>
            <Link href="/products" className={`${buttonClasses("primary", "lg")} ${styles.heroPrimaryAction}`}>
              مشاهده مواد اولیه
            </Link>
            <Link href="/seller/register" className={`${buttonClasses("secondary", "lg")} ${styles.heroSecondaryAction}`}>
              عرضه در قنادچی
            </Link>
          </div>

          <form action="/search" className={styles.heroSearch} role="search">
            <label htmlFor="home-search" className="sr-only">جست‌وجوی ماده اولیه، برند یا تأمین‌کننده</label>
            <input id="home-search" name="q" type="search" placeholder="نام ماده اولیه، برند یا تأمین‌کننده را جست‌وجو کنید…" />
            <button type="submit" className={buttonClasses("primary")}>جست‌وجو</button>
          </form>

          <p className={styles.heroNotes} aria-label="ویژگی‌های خرید در قنادچی">
            <span className={styles.heroNote}>تأمین‌کننده‌های بررسی‌شده</span>
            <span className={styles.heroNoteSep} aria-hidden="true" />
            <span className={styles.heroNote}>قیمت پله‌ای شفاف</span>
            <span className={styles.heroNoteSep} aria-hidden="true" />
            <span className={styles.heroNote}>خرید عمده با دید روشن</span>
          </p>
        </div>
      </div>

      <div className={styles.roleRail} aria-label="مسیرهای ورود به قنادچی">
        <p className={styles.roleRailLead}>
          <span className={styles.roleRailEyebrow}>مسیر شما</span>
          <span className={styles.roleRailTitle}>با نقشی که دارید وارد شوید.</span>
        </p>
        <div className={styles.roleList}>
          <Link href="/login?role=buyer" className={styles.roleItem} style={{ "--motion-delay": "700ms" } as CSSProperties}>
            <span className={styles.roleIndex} aria-hidden="true">۰۱</span>
            <span className={styles.roleBody}><strong>خریدار حرفه‌ای</strong><span>مقایسه کالا و سفارش عمده</span></span>
            <span className={styles.roleArrow} aria-hidden="true">←</span>
          </Link>
          <Link href="/seller/register" className={styles.roleItem} style={{ "--motion-delay": "760ms" } as CSSProperties}>
            <span className={styles.roleIndex} aria-hidden="true">۰۲</span>
            <span className={styles.roleBody}><strong>تأمین‌کننده</strong><span>عرضه کالا به خریدار واقعی</span></span>
            <span className={styles.roleArrow} aria-hidden="true">←</span>
          </Link>
          <Link href="/admin/login" className={styles.roleItem} style={{ "--motion-delay": "820ms" } as CSSProperties}>
            <span className={styles.roleIndex} aria-hidden="true">۰۳</span>
            <span className={styles.roleBody}><strong>تیم عملیاتی</strong><span>مدیریت و نظارت بازار</span></span>
            <span className={styles.roleArrow} aria-hidden="true">←</span>
          </Link>
        </div>
      </div>
    </section>
  );
}

export function FeaturedCategories({ categories }: { categories: PublicCategory[] }) {
  return (
    <section className={styles.section} aria-labelledby="home-categories-title">
      <SectionIntro
        id="home-categories-title"
        eyebrow="دسته‌بندی‌ها"
        title="آنچه میز کار شما می‌خواهد، اینجاست"
        subtitle="از مواد اولیه تا ابزار و بسته‌بندی؛ دسته‌بندی‌هایی دقیق برای اینکه سریع به آنچه می‌خواهید برسید"
        action={<Link href="/categories" className={`${buttonClasses("ghost", "sm")} ${styles.sectionAction}`}>همه دسته‌ها</Link>}
      />
      {categories.length === 0 ? (
        <div className={styles.infoPanel}>در حال حاضر دسته‌بندی فعالی در بازارگاه ثبت نشده است.</div>
      ) : (
        <div className={styles.categoryGrid}>
          {categories.slice(0, 8).map((category, index) => {
            const imageSrc = getCategoryImageSrc(category);
            return (
              <Reveal key={category.slug} className="motionItem" delay={Math.min(index, 7) * 55}>
                <Link href={`/categories/${category.slug}`} className={styles.categoryIndexCard}>
                  {imageSrc ? (
                    <Image
                      src={imageSrc}
                      alt=""
                      fill
                      sizes="(min-width: 64rem) 25vw, (min-width: 40rem) 50vw, 100vw"
                      className={styles.categoryIndexImage}
                    />
                  ) : null}
                  <span className={styles.categoryIndexOverlay} aria-hidden="true" />
                  <div className={styles.categoryIndexBody}>
                    <div className={styles.categoryIndexTop}>
                      <span className={styles.categoryIndexNum}>{toPersianDigits(String(index + 1).padStart(2, "0"))}</span>
                      <span className={styles.categoryIndexIcon} aria-hidden="true">{category.iconKey ?? "◆"}</span>
                    </div>
                    <h3 className={styles.categoryIndexTitle}>{category.name}</h3>
                    <p className={styles.categoryIndexDesc}>{category.description ?? ""}</p>
                    <span className={styles.categoryIndexFoot}>
                      {toPersianDigits(countCategoryTreeProducts(category))} کالا
                      {(category.children?.length ?? 0) > 0 ? <> · {toPersianDigits(category.children?.length ?? 0)} زیرمجموعه</> : null}{" "}
                      <span aria-hidden="true">←</span>
                    </span>
                  </div>
                </Link>
              </Reveal>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function FeaturedProducts({ products }: { products: PublicProduct[] }) {
  const [featured, ...rest] = products;

  if (!featured) {
    return (
      <section className={styles.section} aria-labelledby="home-products-title">
        <SectionIntro
          id="home-products-title"
          eyebrow="گزیدهٔ بازار"
          title="کالاهایی که ارزش مقایسه دارند"
          action={<Link href="/products" className={`${buttonClasses("ghost", "sm")} ${styles.sectionAction}`}>همه کالاها</Link>}
        />
        <div className={styles.infoPanel}>هنوز کالای فعالی با پیشنهاد فروش منتشر نشده است. فروشندگان پس از تأیید کالا در این بخش نمایش داده می‌شوند.</div>
      </section>
    );
  }

  const tiers = [...featured.offer.priceTiers].sort((a, b) => Number(a.minimumQuantity) - Number(b.minimumQuantity));
  const bestTier = tiers[tiers.length - 1];
  const price = bestTier ? toToman(bestTier.unitPrice) : toToman(featured.offer.unitPrice);
  const minQty = bestTier ? Number(bestTier.minimumQuantity) : Number(featured.offer.minimumQuantity);

  return (
    <section className={styles.section} aria-labelledby="home-products-title">
      <SectionIntro
        id="home-products-title"
        eyebrow="گزیدهٔ بازار"
        title="کالاهایی که ارزش مقایسه دارند"
        subtitle="کالاهای فعال با قیمت پله‌ای و شرایط روشن؛ برای اینکه پیش از سفارش، تصویر کاملی داشته باشید"
        action={<Link href="/products" className={`${buttonClasses("ghost", "sm")} ${styles.sectionAction}`}>همه کالاها</Link>}
      />
      <div className={styles.featuredLayout} style={{ marginBlockStart: "var(--space-5)" }}>
        <Reveal variant="scale" delay={80}>
          <article className={styles.featuredLot} data-dark-surface="true">
            <div>
              <span className={styles.featuredEyebrow}>گزیدهٔ این فصل</span>
              <h3 className={styles.featuredTitle} style={{ marginBlockStart: "var(--space-3)" }}>
                <Link href={`/products/${featured.slug}`}>{featured.name}</Link>
              </h3>
              <p className={styles.featuredDesc} style={{ marginBlockStart: "var(--space-2)" }}>
                {featured.shortDescription ?? featured.description ?? "توضیحاتی برای این کالا ثبت نشده است."}
              </p>
            </div>
            <div className={styles.featuredSpecs}>
              <div className={styles.featuredSpecRow}>
                <span>تأمین‌کننده</span>
                <strong>{featured.offer.store.name}</strong>
              </div>
              <div className={styles.featuredSpecRow}>
                <span>حداقل سفارش</span>
                <strong>{toPersianDigits(Number(featured.offer.minimumQuantity))} {unitLabel(featured.baseUnit)}</strong>
              </div>
              <div className={styles.featuredSpecRow}>
                <span>پلهٔ پیشنهادی</span>
                <strong>از {toPersianDigits(minQty)} {unitLabel(featured.baseUnit)}</strong>
              </div>
            </div>
            <div className={styles.featuredFooter}>
              <div className={styles.featuredPrice}>
                <span>قیمت هر {unitLabel(featured.baseUnit)} در این پله</span>
                <strong>{featured.offer.unitPrice ? formatToman(price) : "استعلام قیمت"}</strong>
              </div>
              <Link href={`/products/${featured.slug}`} className={`${buttonClasses("primary", "sm")} ${styles.heroPrimaryAction}`}>
                دیدن جزئیات و پله‌ها
              </Link>
            </div>
          </article>
        </Reveal>

        <div className={styles.productGrid}>
          {rest.slice(0, 3).map((product, index) => (
            <Reveal key={product.slug} className="motionItem" delay={120 + index * 70}>
              <ProductCard product={product} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function SupplierSpotlight({ suppliers }: { suppliers: PublicSupplier[] }) {
  return (
    <section className={styles.section} aria-labelledby="home-suppliers-title">
      <SectionIntro
        id="home-suppliers-title"
        eyebrow="تأمین‌کننده‌ها"
        title="پشت هر کالای خوب، تأمین‌کننده‌ای قابل اعتماد است"
        subtitle="پیشینه، شهر فعالیت و حوزه تخصصی را ببینید؛ بعد با شناخت انتخاب کنید"
        action={<Link href="/suppliers" className={`${buttonClasses("ghost", "sm")} ${styles.sectionAction}`}>همه تأمین‌کننده‌ها</Link>}
      />
      {suppliers.length === 0 ? (
        <div className={styles.infoPanel}>هنوز تأمین‌کننده فعالی در بازارگاه وجود ندارد.</div>
      ) : (
        <div className={styles.supplierGrid}>
          {suppliers.slice(0, 3).map((supplier, index) => (
            <Reveal key={supplier.slug} className="motionItem" delay={index * 70}>
              <SupplierCard supplier={supplier} />
            </Reveal>
          ))}
        </div>
      )}
    </section>
  );
}

export function AssuranceSection() {
  const assurances = [
    { index: "۰۱", title: "انتخاب، با اطلاعات کامل", body: "مشخصات، حداقل سفارش و پله‌های قیمت کنار هم دیده می‌شوند؛ نه بعد از تماس، نه بعد از حدس." },
    { index: "۰۲", title: "تأمین‌کننده، نه فقط یک نام", body: "پشت هر کالا یک عرضه‌کننده مشخص است با پیشینه و حوزه فعالیت؛ تا بدانید از چه کسی می‌خرید." },
    { index: "۰۳", title: "مناسب ریتم کار حرفه‌ای", body: "از تأمین روزمره یک قنادی تا خرید حجیم تولید؛ مسیر خرید طوری طراحی شده که وقت شما را بگیرد، نه انرژی‌تان را." },
  ];

  return (
    <section className={styles.assuranceSection} aria-labelledby="home-assurance-title">
      <div className={styles.assuranceGrid}>
        <Reveal variant="start" className={styles.assuranceLead}>
          <div className={styles.assuranceLeadInner}>
            <span className={styles.eyebrow}>روش قنادچی</span>
            <h2 className={styles.assuranceTitle} id="home-assurance-title">
              خرید عمده،<br />وقتی شفاف باشد، ساده می‌شود
            </h2>
            <p className={styles.assuranceLeadText}>
              ما بازار را شلوغ‌تر نکرده‌ایم. فقط شرایط انتخاب را روشن کرده‌ایم؛ تا تصمیم‌گیری برای تأمین مواد اولیه، حرفه‌ای و آرام باشد.
            </p>
            <div className={styles.assuranceSignature} aria-hidden="true">
              <span className={styles.assuranceSignatureLine} />
              <span className={styles.assuranceSignatureText}>استانداردِ تأمین</span>
            </div>
          </div>
        </Reveal>

        <div className={styles.valueBand}>
          {assurances.map((item, index) => (
            <Reveal key={item.index} className="motionItem" delay={80 + index * 70}>
              <div className={styles.benefitItem}>
                <span aria-hidden="true" className={styles.benefitIcon}>{item.index}</span>
                <strong>{item.title}</strong>
                <p>{item.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function CtaBand() {
  return (
    <section className={styles.section}>
      <Reveal variant="scale">
        <div className={styles.ctaBand} data-dark-surface="true">
          <div className={styles.ctaContent}>
            <span className={styles.ctaEyebrow}>آغاز همکاری</span>
            <h2 className={styles.ctaTitle}>تأمین خوب، پشتِ کار خوب دیده می‌شود</h2>
            <p className={styles.ctaText}>
              اگر مواد اولیه می‌خرید یا عرضه می‌کنید، قنادچی جای مشخصی برای شروع یک همکاری جدی است
            </p>
          </div>
          <div className={styles.ctaActions}>
            <Link href="/register" className={`${buttonClasses("primary", "lg")} ${styles.ctaPrimary}`}>ایجاد حساب</Link>
            <Link href="/contact" className={`${buttonClasses("secondary", "lg")} ${styles.ctaSecondary}`}>گفت‌وگو با قنادچی</Link>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
