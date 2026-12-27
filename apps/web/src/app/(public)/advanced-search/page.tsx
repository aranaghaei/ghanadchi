import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { DemoNotice, PageTitle } from "@/components/ui/Surface";
import { AdvancedSearchClient } from "./_components/AdvancedSearchClient";
import styles from "../public-pages.module.css";

export const metadata: Metadata = { title: "جست‌وجوی پیشرفته" };

export default function AdvancedSearchPage() {
  return (
    <div className={styles.pageWrap}>
      <div style={{ paddingBlockStart: "var(--space-3)" }}>
        <Breadcrumbs items={[{ label: "خانه", href: "/" }, { label: "جست‌وجوی پیشرفته" }]} />
        <PageTitle
          eyebrow="فیلتر دقیق کاتالوگ"
          title="جست‌وجوی پیشرفته کالاها"
          description="با ترکیب دسته، برند، تأمین‌کننده، بازه قیمت، حداقل سفارش، موجودی و امتیاز، کالای مناسب کسب‌وکار خود را بیابید."
          action={<DemoNotice />}
        />
      </div>
      <AdvancedSearchClient />
    </div>
  );
}
