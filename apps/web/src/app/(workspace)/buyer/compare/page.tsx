import { CompareClient } from "@/app/(public)/compare/_components/CompareClient";
import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای خریدار · تصمیم‌گیری",
  title: "مقایسه کالاها",
  description: "تا ۴ کالا را از کاتالوگ واقعی کنار هم قرار دهید و پله‌های قیمتی، حداقل سفارش و مشخصات را بسنجید.",
  action: { label: "جست‌وجوی پیشرفته", href: "/advanced-search" },
  demoNotice: false,
  panels: [],
  sidebar: [
    {
      kind: "guide",
      title: "راهنمای مقایسه",
      items: [
        "کالاها را می‌توانید هم از کاتالوگ و هم از صفحه جزئیات به مقایسه اضافه کنید.",
        "مقایسه شامل قیمت پایه، پله‌های عمده، حداقل سفارش، موجودی و ویژگی‌های محصول است.",
        "برای کاربران واردشده، فهرست مقایسه در حساب شما ذخیره می‌شود و پس از ورود مجدد باقی می‌ماند.",
      ],
      links: [
        { label: "علاقه‌مندی‌ها", href: "/buyer/favorites" },
        { label: "همه کالاها", href: "/products" },
      ],
    },
  ],
};

export default function BuyerComparePage() {
  return <WorkspacePage blueprint={blueprint}><CompareClient /></WorkspacePage>;
}
