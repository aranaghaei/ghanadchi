import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { FavoritesClient } from "../_components/FavoritesClient";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای خریدار · انتخاب‌ها",
  title: "علاقه‌مندی‌ها",
  description: "کالاهایی که با دکمه علاقه‌مندی نشان کرده‌اید در این فهرست محلی نمایش داده می‌شوند.",
  action: { label: "بازگشت به کاتالوگ", href: "/products" },
  panels: [],
  sidebar: [
    {
      kind: "guide",
      title: "نحوه ذخیره‌سازی",
      items: [
        "فهرست علاقه‌مندی‌ها تنها در حافظه مرورگر این دستگاه ذخیره می‌شود.",
        "تا زمان اتصال سرویس حساب‌ها، امکان همگام‌سازی میان دستگاه‌ها وجود ندارد.",
        "برای حذف یک کالا، دوباره دکمه قلب روی کارت آن را بزنید.",
      ],
      links: [
        { label: "مقایسه کالا", href: "/buyer/compare" },
        { label: "سبد خرید", href: "/cart" },
      ],
    },
  ],
  demoText: "علاقه‌مندی‌ها بخشی از وضعیت محلی پیش‌نمایش هستند و به سرور ارسال نمی‌شوند.",
};

export default function BuyerFavoritesPage() {
  return <WorkspacePage blueprint={blueprint}><FavoritesClient /></WorkspacePage>;
}
