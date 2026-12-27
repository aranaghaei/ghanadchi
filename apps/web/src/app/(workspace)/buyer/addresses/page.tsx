import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { AddressForm } from "../_components/ProfileForms";
import { DEMO_ADDRESSES } from "@/lib/mock/workspace";
import { formatIranianPhone, formatIranianPostalCode } from "@/lib/format/persian";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای خریدار · تحویل",
  title: "نشانی‌ها",
  description: "نشانی‌های تحویل و انبار با قالب استان، شهر، کد پستی و شماره همراه ایرانی.",
  action: { label: "نشانی در تسویه", href: "/checkout" },
  panels: [
    {
      kind: "list",
      title: "نشانی‌های نمونه",
      subtitle: "این رکوردها در صفحه تسویه برای نمایش ساختار استفاده می‌شوند.",
      items: DEMO_ADDRESSES.map((address) => ({
        title: address.title,
        meta: `${address.recipient} · ${formatIranianPhone(address.phone)}`,
        description: `${address.province}، ${address.city} — ${address.line} · کد پستی ${formatIranianPostalCode(address.postalCode)}`,
        badge: address.isDefault ? { status: "approved", label: "پیش‌فرض" } : undefined,
      })),
    },
    {
      kind: "guide",
      title: "نکات نشانی تحویل",
      items: [
        "برای کالاهای حساس به دما، ساعات پذیرش و تجهیزات انبار را در توضیحات تحویل قید کنید.",
        "پس از اتصال سرویس نشانی، امکان تعیین پیش‌فرض، ویرایش و حذف فراهم می‌شود.",
      ],
      links: [
        { label: "سبد خرید", href: "/cart" },
        { label: "اطلاعات کسب‌وکار", href: "/buyer/profile/business" },
      ],
    },
  ],
};

export default function BuyerAddressesPage() {
  return <WorkspacePage blueprint={blueprint}><AddressForm /></WorkspacePage>;
}
