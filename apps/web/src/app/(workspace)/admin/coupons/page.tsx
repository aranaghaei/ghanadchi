import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "مدیریت پلتفرم · کدهای تخفیف",
  title: "کوپن‌ها",
  description: "ساختار مدیریت کدهای تخفیف، سقف مصرف و تاریخ انقضا با تقویم جلالی.",
  action: { label: "تخفیف‌ها و کمپین‌ها", href: "/admin/promotions" },
  panels: [
    {
      kind: "table",
      title: "نمونه ساختار کوپن (غیرفعال)",
      columns: ["کد", "نوع تخفیف", "سقف مصرف", "انقضا", "وضعیت"],
      rows: [
        ["قنادچی-نمونه-۰۱", "درصدی (نمونه)", "۵۰ استفاده", "۱۴۰۴/۱۲/۲۹", { status: "pending", label: "غیرفعال" }],
        ["قنادچی-نمونه-۰۲", "مبلغ ثابت (نمونه)", "۲۰ استفاده", "۱۴۰۵/۰۱/۱۵", { status: "pending", label: "غیرفعال" }],
      ],
    },
    {
      kind: "detail",
      title: "فیلدهای تعریف کوپن پس از اتصال",
      rows: [
        { label: "کد یکتا و نام کمپین", value: "الزامی" },
        { label: "درصد یا مبلغ تخفیف", value: "الزامی · با سقف مشخص" },
        { label: "حداقل مبلغ سفارش", value: "اختیاری · به تومان" },
        { label: "تاریخ شروع و انقضا", value: "تقویم جلالی" },
        { label: "محدودیت نقش یا شهر", value: "اختیاری" },
      ],
    },
  ],
  sidebar: [
    {
      kind: "guide",
      title: "وضعیت فعلی",
      items: [
        "کدهای بالا صرفاً نمونه هستند و در سبد یا تسویه قابل اعمال نیستند.",
        "اعتبارسنجی و مصرف واقعی کوپن پس از اتصال سرویس سفارش فعال می‌شود.",
      ],
      links: [
        { label: "سبد خرید", href: "/cart" },
        { label: "تسویه", href: "/checkout" },
      ],
    },
  ],
};

export default function AdminCouponsPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
