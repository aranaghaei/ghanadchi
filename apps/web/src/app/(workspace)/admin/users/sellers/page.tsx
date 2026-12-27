import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { formatJalaliDate } from "@/lib/format/persian";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "مدیریت پلتفرم · تأمین‌کنندگان",
  title: "تأمین‌کنندگان",
  description: "فهرست نمونه تأمین‌کنندگان، شهر فعالیت و وضعیت پذیرش صنفی.",
  action: { label: "صف احراز هویت", href: "/admin/sellers/verification" },
  panels: [
    {
      kind: "table",
      title: "فهرست تأمین‌کنندگان نمونه",
      columns: ["نام کسب‌وکار", "شهر", "عضویت", "تخصص", "وضعیت"],
      rows: [
        ["خانه کاکائو تهران", "تهران", formatJalaliDate("2026-09-03T00:00:00Z"), "شکلات و کاکائو", { status: "pending", label: "در بررسی مدارک" }],
        ["کارگاه شیرینی ستاره", "تبریز", formatJalaliDate("2026-12-27T00:00:00Z"), "شیرینی و خامه", { status: "pending", label: "در انتظار" }],
        ["انبار شیرینی‌سازی شیراز", "شیراز", formatJalaliDate("2026-08-19T00:00:00Z"), "قالب و ابزار", { status: "approved", label: "تأییدشده (نمونه)" }],
        ["آزمایشگاه طعم اصفهان", "اصفهان", formatJalaliDate("2026-10-22T00:00:00Z"), "رنگ و طعم", { status: "approved", label: "تأییدشده (نمونه)" }],
      ],
    },
  ],
  sidebar: [
    {
      kind: "guide",
      title: "نظارت بر پذیرش",
      items: [
        "بررسی مدارک صنفی تنها پس از اتصال سرویس بارگذاری سند امکان‌پذیر است.",
        "تأیید یا رد در صف بازبینی فعلاً شبیه‌سازی محلی است و اثر رسمی ندارد.",
      ],
      links: [
        { label: "بررسی احراز هویت", href: "/admin/sellers/verification" },
        { label: "بازبینی محصولات", href: "/admin/products/moderation" },
      ],
    },
  ],
};

export default function AdminSellersPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
