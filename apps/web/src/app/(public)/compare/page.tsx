import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { DemoNotice, PageTitle } from "@/components/ui/Surface";
import { CompareClient } from "./_components/CompareClient";
import styles from "../public-pages.module.css";

export const metadata: Metadata = { title: "مقایسه کالاها" };

export default function ComparePage() {
  return (
    <div className={styles.pageWrap}>
      <div style={{ paddingBlockStart: "var(--space-3)" }}>
        <Breadcrumbs items={[{ label: "خانه", href: "/" }, { label: "مقایسه کالا" }]} />
        <PageTitle
          eyebrow="تصمیم آگاهانه"
          title="مقایسه کالاهای عمده"
          description="قیمت پله‌ای، حداقل سفارش، موجودی و مشخصات فنی کالاها را کنار هم ببینید."
          action={<DemoNotice />}
        />
      </div>
      <CompareClient />
    </div>
  );
}
