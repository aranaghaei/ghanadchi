import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای تأمین‌کننده · پشتیبانی",
  title: "پشتیبانی تأمین‌کننده",
  description: "مسیرهای رفع اختلاف سفارش، پرسش درباره پذیرش و راهنمایی تعریف کالا و موجودی.",
  action: { label: "تماس با ما", href: "/contact" },
  panels: [
    {
      kind: "table",
      title: "دسته‌های درخواست پشتیبانی",
      columns: ["دسته", "موضوعات معمول", "وضعیت سرویس"],
      rows: [
        ["پذیرش و مدارک", "نقص مدارک صنفی، اصلاح اطلاعات شرکت", { status: "pending", label: "متصل نیست" }],
        ["کالا و کاتالوگ", "رد یا اصلاح مشخصات کالا، پله قیمتی و حداقل سفارش", { status: "pending", label: "متصل نیست" }],
        ["سفارش و ارسال", "اختلاف موجودی، هماهنگی حمل و زنجیره سرد", { status: "pending", label: "متصل نیست" }],
        ["مالی و تسویه", "پیش‌فاکتور، فاکتور و اختلاف مبلغ", { status: "pending", label: "متصل نیست" }],
      ],
    },
    {
      kind: "guide",
      title: "پیش از ثبت درخواست",
      items: [
        "شماره سفارش یا نام کالا و توضیح دقیق اختلاف را آماده کنید.",
        "برای پرسش‌های کلی، مرکز راهنمایی و سؤالات متداول را ببینید.",
        "در نسخه فعلی هیچ تیکتی ایجاد یا پیگیری واقعی نمی‌شود.",
      ],
      links: [
        { label: "مرکز راهنمایی", href: "/help" },
        { label: "سؤالات متداول", href: "/faq" },
        { label: "فرم تماس", href: "/contact" },
      ],
    },
  ],
};

export default function SellerSupportPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
