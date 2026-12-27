import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingState } from "@/components/ui/Feedback";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { PageTitle } from "@/components/ui/Surface";
import { SearchResultsClient } from "./_components/SearchResultsClient";

export const metadata: Metadata = { title: "جست‌وجو" };

export default function SearchPage() {
  return (
    <div
      style={{ maxWidth: "var(--container-max)", marginInline: "auto", paddingInline: "var(--space-4)" }}
    >
      <div style={{ paddingBlockStart: "var(--space-5)" }}>
        <Breadcrumbs items={[{ label: "خانه", href: "/" }, { label: "جست‌وجو" }]} />
        <PageTitle title="جست‌وجو در بازار" description="کالا، دسته‌بندی، برند و تأمین‌کننده را در یک جست‌وجو پیدا کنید." />
      </div>
      <Suspense fallback={<LoadingState label="در حال آماده‌سازی جست‌وجو..." />}>
        <SearchResultsClient />
      </Suspense>
    </div>
  );
}
