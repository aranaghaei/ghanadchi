import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { formatJalaliDateTime } from "@/lib/format/persian";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای خریدار · ارتباطات",
  title: "پیام‌ها",
  description: "محل مکالمات میان خریدار و تأمین‌کنندگان پس از اتصال سرویس پیام‌رسانی.",
  action: { label: "تیکت‌های پشتیبانی", href: "/buyer/support" },
  metrics: [
    { label: "گفت‌وگوهای نمونه", value: "۲ مورد", detail: "پیش‌نمایش چیدمان" },
    { label: "پیام خوانده‌نشده", value: "۰ مورد", detail: "سرویس پیام متصل نیست" },
    { label: "ارسال پیام جدید", value: "غیرفعال", detail: "در انتظار بک‌اند" },
    { label: "پیوست اسناد", value: "غیرفعال", detail: "در انتظار بک‌اند" },
  ],
  panels: [
    {
      kind: "list",
      title: "نمونه رشته‌های پیام",
      subtitle: "محتوای نمونه برای نمایش ساختار صفحه پیام‌ها",
      items: [
        {
          title: "خانه کاکائو تهران · استعلام پله قیمتی شکلات ۷۰٪",
          meta: `آخرین بروزرسانی: ${formatJalaliDateTime("2026-12-21T12:20:00Z")}`,
          description: "پس از اتصال سرویس، محتوای پیام‌ها و اسناد مرتبط با سفارش در این رشته نمایش داده می‌شود.",
          badge: { status: "in_progress", label: "در انتظار پاسخ" },
        },
        {
          title: "انبار شیرینی‌سازی شیراز · هماهنگی ارسال قالب",
          meta: `آخرین بروزرسانی: ${formatJalaliDateTime("2026-12-19T15:10:00Z")}`,
          description: "نمونه رشته مربوط به هماهنگی بسته‌بندی و زمان تحویل به حمل‌ونقل.",
          badge: { status: "resolved", label: "بسته‌شده" },
        },
      ],
    },
    {
      kind: "steps",
      title: "فرایند ارتباط پیش از سفارش",
      items: [
        { title: "استعلام شرایط", description: "پرسش درباره موجودی زنده، تاریخ تولید و حداقل بسته‌بندی." },
        { title: "توافق بر سر پیش‌فاکتور", description: "تأیید پله قیمتی، وزن و هزینه ارسال پیش از پرداخت." },
        { title: "پیگیری در طول ارسال", description: "اطلاع‌رسانی تغییر وضعیت محموله تا تحویل نهایی." },
      ],
    },
  ],
  sidebar: [
    {
      kind: "guide",
      title: "محدودیت فعلی",
      items: [
        "هیچ پیامی ارسال، ذخیره یا به تأمین‌کننده‌ای تحویل داده نمی‌شود.",
        "برای طرح پرسش عمومی می‌توانید از فرم تماس با ما استفاده کنید.",
      ],
      links: [
        { label: "تماس با ما", href: "/contact" },
        { label: "اعلان‌ها", href: "/buyer/notifications" },
      ],
    },
  ],
};

export default function BuyerMessagesPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
