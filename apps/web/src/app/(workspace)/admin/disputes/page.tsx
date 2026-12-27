import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "مدیریت پلتفرم · داوری معاملات",
  title: "اختلافات",
  description: "ساختار پیگیری اختلاف میان خریدار و تأمین‌کننده و ارتباط آن با بازگشت وجه.",
  action: { label: "بازگشت وجه", href: "/admin/refunds" },
  panels: [
    {
      kind: "table",
      title: "پرونده‌های نمونه اختلاف",
      columns: ["شناسه", "سفارش", "موضوع", "طرفین", "وضعیت"],
      rows: [
        ["اختلاف-نمونه-۱", "قنادچی-۱۴۰۴-۱۰۴۲", "اختلاف دمای ارسال خامه", "قنادی نگار / خانه کاکائو تهران", { status: "in_progress", label: "در حال بررسی" }],
        ["اختلاف-نمونه-۲", "قنادچی-۱۴۰۴-۱۰۳۹", "تأخیر در تحویل قالب", "قنادی نگار / انبار شیرینی‌سازی شیراز", { status: "resolved", label: "حل‌شده (نمونه)" }],
      ],
    },
    {
      kind: "steps",
      title: "روند رسیدگی به اختلاف",
      items: [
        { title: "ثبت مستندات طرفین", description: "عکس بسته‌بندی، رسید حمل و شرح اختلاف در بازه مقرر." },
        { title: "بررسی کارشناسی", description: "تطابق شرایط توافق‌شده با مستندات ارسال و تحویل." },
        { title: "صدور تصمیم", description: "تعیین مسئولیت، بازگشت جزئی یا کامل و ثبت دلیل تصمیم." },
        { title: "بستن پرونده", description: "اطلاع‌رسانی به طرفین و پیگیری اجرای تصمیم در بخش مالی." },
      ],
    },
  ],
  sidebar: [
    {
      kind: "guide",
      title: "یادآوری",
      items: [
        "پرونده‌های فوق نمونه هستند و هیچ تصمیم رسمی برای طرفین صادر نشده است.",
        "سرویس داوری و بارگذاری مستندات هنوز متصل نیست.",
      ],
      links: [
        { label: "تیکت‌های پشتیبانی", href: "/admin/support" },
        { label: "سفارش‌ها", href: "/admin/orders" },
      ],
    },
  ],
};

export default function AdminDisputesPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
