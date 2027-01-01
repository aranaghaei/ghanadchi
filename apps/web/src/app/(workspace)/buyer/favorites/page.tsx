import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { FavoritesClient } from "../_components/FavoritesClient";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای خریدار · انتخاب‌ها",
  title: "علاقه‌مندی‌ها",
  description: "کالاهایی که با دکمه علاقه‌مندی نشان کرده‌اید در حساب شما ذخیره می‌شوند و در همه دستگاه‌ها قابل دسترسی هستند.",
  action: { label: "بازگشت به کاتالوگ", href: "/products" },
  demoNotice: false,
  panels: [],
  sidebar: [
    {
      kind: "guide",
      title: "نحوه ذخیره‌سازی",
      items: [
        "علاقه‌مندی‌ها برای کاربران واردشده در پایگاه داده و حساب کاربری ذخیره می‌شوند.",
        "برای کاربران مهمان، فهرست به‌صورت موقت در مرورگر نگه داشته می‌شود و پس از ورود به حساب، همگام‌سازی می‌گردد.",
        "برای حذف یک کالا، دوباره دکمه قلب روی کارت آن را بزنید.",
      ],
      links: [
        { label: "مقایسه کالا", href: "/buyer/compare" },
        { label: "سبد خرید", href: "/cart" },
      ],
    },
  ],
};

export default function BuyerFavoritesPage() {
  return <WorkspacePage blueprint={blueprint}><FavoritesClient /></WorkspacePage>;
}
