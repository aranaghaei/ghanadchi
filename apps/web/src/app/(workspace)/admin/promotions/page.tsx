import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "مدیریت پلتفرم · بازاریابی",
  title: "تخفیف‌ها و کمپین‌ها",
  description: "ساختار تعریف کمپین‌های عمده و بررسی محدودیت‌های اعمال تخفیف پیش از اتصال سرویس بازاریابی.",
  action: { label: "کوپن‌ها", href: "/admin/coupons" },
  metrics: [
    { label: "کمپین فعال", value: "۰ مورد", detail: "سرویس کمپین متصل نیست" },
    { label: "تخفیف پله‌ای نمونه", value: "۶ تا ۱۸٪", detail: "در کاتالوگ نمونه" },
    { label: "کمپین پیش‌نویس", value: "۰ مورد", detail: "ذخیره نمی‌شود" },
    { label: "تأثیر بر سفارش واقعی", value: "ندارد", detail: "پیش‌نمایش رابط" },
  ],
  panels: [
    {
      kind: "table",
      title: "انواع کمپین قابل پشتیبانی",
      columns: ["نوع کمپین", "مخاطب", "مبنای اعمال", "وضعیت"],
      rows: [
        ["تخفیف حجم خرید", "خریداران عمده", "تعداد یا مبلغ سفارش", { status: "pending", label: "پیش‌بینی‌شده" }],
        ["کمپین دسته کالا", "کارگاه‌ها و قنادی‌ها", "دسته‌بندی مشخص", { status: "pending", label: "پیش‌بینی‌شده" }],
        ["پیشنهاد تأمین‌کننده", "خریداران بازگشتی", "پله قیمتی ویژه", { status: "pending", label: "پیش‌بینی‌شده" }],
      ],
    },
    {
      kind: "guide",
      title: "قواعد پیشنهادی",
      items: [
        "هم‌زمانی بیش از یک تخفیف با پله قیمتی تنها پس از تأیید مالی مجاز است.",
        "بازه فعالیت و سقف بهره‌مندی هر کمپین با تقویم جلالی ثبت می‌شود.",
        "تخفیف‌ها باید پیش از صدور پیش‌فاکتور نهایی محاسبه شوند.",
      ],
      links: [
        { label: "قیمت پله‌ای تأمین‌کننده", href: "/seller/wholesale-pricing" },
        { label: "کوپن‌ها", href: "/admin/coupons" },
      ],
    },
  ],
};

export default function AdminPromotionsPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
