import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { BulkCsvPreview } from "../_components/SellerTools";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای تأمین‌کننده · عملیات گروهی",
  title: "ورود گروهی کالا",
  description: "آماده‌سازی و بررسی قالب فهرست کالاها پیش از بارگذاری گروهی در سرویس رسمی.",
  action: { label: "مدیریت محصولات", href: "/seller/products" },
  panels: [
    {
      kind: "detail",
      title: "ستون‌های موردانتظار فایل گروهی",
      rows: [
        { label: "ستون ۱", value: "نام کالا (حداقل ۳ کاراکتر)" },
        { label: "ستون ۲", value: "واحد اندازه‌گیری (کیلوگرم، عدد، مجموعه...)" },
        { label: "ستون ۳", value: "قیمت پایه به تومان (عدد مثبت)" },
        { label: "ستون ۴", value: "حداقل سفارش (عدد صحیح مثبت)" },
        { label: "ستون‌های تکمیلی آینده", value: "گارانتی، شرایط نگهداری، کد کالا" },
      ],
    },
  ],
  sidebar: [
    {
      kind: "guide",
      title: "محدودیت‌های فعلی",
      items: [
        "هیچ فایلی از دستگاه شما بارگذاری یا به سرور ارسال نمی‌شود.",
        "پیش‌نمایش فوق صرفاً تجزیه محلی متن جدولی را نشان می‌دهد.",
        "پس از اتصال سرویس، اعتبارسنجی کامل شامل تکراریابی و بررسی دسته‌بندی انجام می‌شود.",
      ],
      links: [
        { label: "تعریف تکی کالا", href: "/seller/products" },
        { label: "دسته‌بندی کالاها", href: "/seller/categories" },
      ],
    },
  ],
};

export default function SellerBulkPage() {
  return <WorkspacePage blueprint={blueprint}><BulkCsvPreview /></WorkspacePage>;
}
