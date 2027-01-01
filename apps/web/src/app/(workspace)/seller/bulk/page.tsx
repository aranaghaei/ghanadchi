import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { BulkImportClient } from "../_components/SellerOperations";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای تأمین‌کننده · عملیات گروهی",
  title: "ورود گروهی کالا",
  description: "چند کالا را با فایل CSV یا متن جدولی به‌صورت پیش‌نویس در پایگاه داده ثبت کنید.",
  demoNotice: false,
  action: { label: "مدیریت محصولات", href: "/seller/products" },
  panels: [
    {
      kind: "detail",
      title: "ستون‌های فایل گروهی",
      rows: [
        { label: "name", value: "نام کالا (الزامی، حداقل ۳ نویسه)" },
        { label: "categorySlug", value: "نامک دسته‌بندی فعال (الزامی)" },
        { label: "unit", value: "KILOGRAM, GRAM, PIECE, SET, LITER, CARTON, BOX, PACK (الزامی)" },
        { label: "priceToman", value: "قیمت پایه به تومان (الزامی)" },
        { label: "minimumQuantity / stockQuantity", value: "حداقل سفارش و موجودی اولیه (اختیاری، پیش‌فرض ۱ و ۰)" },
        { label: "brandSlug / sku / shortDescription", value: "نامک برند، کد کالا و توضیح کوتاه (اختیاری)" },
      ],
    },
  ],
  sidebar: [
    {
      kind: "guide",
      title: "نکات ورود گروهی",
      items: [
        "کالاها در وضعیت پیش‌نویس ثبت می‌شوند و پس از بارگذاری تصویر می‌توانید درخواست تأیید ارسال کنید.",
        "برای هر بار ورود حداکثر ۱۰۰ ردیف مجاز است.",
        "اگر یکی از ردیف‌ها خطا داشته باشد، هیچ رکوردی ثبت نمی‌شود و شماره ردیف خطا نمایش داده می‌شود.",
      ],
      links: [
        { label: "مدیریت محصولات", href: "/seller/products" },
        { label: "دسته‌بندی کالاها", href: "/seller/categories" },
      ],
    },
  ],
};

export default function SellerBulkPage() {
  return <WorkspacePage blueprint={blueprint}><BulkImportClient /></WorkspacePage>;
}
