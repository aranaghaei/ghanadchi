import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "مدیریت پلتفرم · بازخوردها",
  title: "بازبینی نظرات",
  description: "نمونه نظرات خریداران درباره کالا و تأمین‌کنندگان و معیارهای تأیید نمایش آن‌ها.",
  action: { label: "بازبینی محصولات", href: "/admin/products/moderation" },
  panels: [
    {
      kind: "table",
      title: "نظرات نمونه",
      columns: ["شناسه", "کالا", "خریدار نمونه", "امتیاز", "خلاصه", "وضعیت"],
      rows: [
        ["نظر-نمونه-۱", "شکلات کوپرتور تلخ ۷۰٪", "قنادی نگار", "⭐ ۴٫۹", "کیفیت یکنواخت و بسته‌بندی مناسب", { status: "approved", label: "نمایش‌شده (نمونه)" }],
        ["نظر-نمونه-۲", "خامه قنادی فرم‌گیر", "کارگاه شیرینی آفتاب", "⭐ ۴٫۶", "ارسال زنجیره سرد رعایت شد", { status: "pending", label: "در انتظار بازبینی" }],
        ["نظر-نمونه-۳", "قالب سیلیکونی ۲۴ خانه", "نانوایی کوثر", "⭐ ۳٫۸", "نیاز به توضیح ابعاد دقیق‌تر", { status: "rejected", label: "نیاز به اصلاح" }],
      ],
    },
    {
      kind: "guide",
      title: "معیارهای انتشار نظر",
      items: [
        "نظر تنها پس از تحویل سفارش تأییدشده و اتصال سرویس بازخورد ثبت می‌شود.",
        "گزارش محتوای نامناسب یا تبلیغاتی پیش از نمایش بازبینی می‌گردد.",
        "پاسخ تأمین‌کننده به نظر در صفحه کالا نمایش داده خواهد شد.",
      ],
      links: [
        { label: "نظرات در کاتالوگ", href: "/products" },
        { label: "گزارش فعالیت‌ها", href: "/admin/audit-logs" },
      ],
    },
  ],
};

export default function AdminReviewsPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
