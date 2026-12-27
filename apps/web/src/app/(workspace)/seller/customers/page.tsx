import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای تأمین‌کننده · ارتباط با خریداران",
  title: "مشتریان",
  description: "نمونه فهرست کسب‌وکارهای خریدار و سابقه همکاری پیش از اتصال سرویس سفارش.",
  metrics: [
    { label: "خریداران نمونه", value: "۳ مورد", detail: "داده نمایشی" },
    { label: "خریدار تکرارکننده", value: "۲ مورد", detail: "بیش از یک سفارش" },
    { label: "شهرهای تحت پوشش", value: "۲ مورد", detail: "تهران و شیراز" },
    { label: "دسترسی به جزئیات", value: "غیرفعال", detail: "پس از اتصال سرویس" },
  ],
  panels: [
    {
      kind: "table",
      title: "فهرست خریداران نمونه",
      columns: ["کسب‌وکار", "شهر", "تعداد سفارش نمونه", "آخرین سفارش", "وضعیت همکاری"],
      rows: [
        ["قنادی نگار", "تهران", "۳", "۱۴۰۴/۰۹/۳۰", { status: "approved", label: "فعال (نمونه)" }],
        ["کارگاه شیرینی آفتاب", "شیراز", "۲", "۱۴۰۴/۰۹/۲۴", { status: "approved", label: "فعال (نمونه)" }],
        ["نانوایی سنتی کوثر", "کرج", "۱", "۱۴۰۴/۰۹/۱۰", { status: "pending", label: "جدید" }],
      ],
    },
    {
      kind: "guide",
      title: "حریم خصوصی اطلاعات خریدار",
      items: [
        "اطلاعات تماس و نشانی خریداران تنها پس از تأیید سفارش و اتصال سرویس مجاز در دسترس قرار می‌گیرد.",
        "هیچ فهرستی از مشتریان واقعی در پیش‌نمایش وجود ندارد.",
      ],
      links: [
        { label: "پیام‌ها", href: "/seller/messages" },
        { label: "سفارش‌ها", href: "/seller/orders" },
      ],
    },
  ],
};

export default function SellerCustomersPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
