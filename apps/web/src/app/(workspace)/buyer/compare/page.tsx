import { CompareClient } from "@/app/(public)/compare/_components/CompareClient";
import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای خریدار · تصمیم‌گیری",
  title: "مقایسه کالاها",
  description: "تا ۴ کالا را از کاتالوگ نمونه کنار هم قرار دهید و پله‌های قیمتی، حداقل سفارش و مشخصات را بسنجید.",
  action: { label: "جست‌وجوی پیشرفته", href: "/advanced-search" },
  panels: [],
  sidebar: [
    {
      kind: "guide",
      title: "راهنمای مقایسه",
      items: [
        "کالاها را می‌توانید هم از کاتالوگ و هم از صفحه جزئیات به مقایسه اضافه کنید.",
        "مقایسه شامل قیمت پایه، پله عمده، حداقل سفارش، موجودی و مشخصات کلیدی است.",
        "فهرست مقایسه در مرورگر شما باقی می‌ماند ولی به‌عنوان استعلام رسمی معتبر نیست.",
      ],
      links: [
        { label: "علاقه‌مندی‌ها", href: "/buyer/favorites" },
        { label: "همه کالاها", href: "/products" },
      ],
    },
  ],
  demoText: "مقایسه فقط بر اساس داده‌های نمایشی کاتالوگ فعلی انجام می‌شود.",
};

export default function BuyerComparePage() {
  return <WorkspacePage blueprint={blueprint}><CompareClient /></WorkspacePage>;
}
