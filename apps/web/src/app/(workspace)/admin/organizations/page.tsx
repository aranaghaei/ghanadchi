import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "مدیریت پلتفرم · ساختار کسب‌وکارها",
  title: "سازمان‌ها",
  description: "نظارت بر سازمان‌های چندواحدی خریداران و وضعیت نمونه تأیید آن‌ها.",
  action: { label: "سازمان‌های خریدار", href: "/buyer/organizations" },
  panels: [
    {
      kind: "table",
      title: "سازمان‌های نمونه",
      columns: ["نام سازمان", "واحدها", "شهر مرکزی", "نوع فعالیت", "وضعیت"],
      rows: [
        ["قنادی نگار", "۲", "تهران", "قنادی و شیرینی‌پزی", { status: "pending", label: "تأیید نشده" }],
        ["گروه کسب‌وکار آفتاب", "۳", "شیراز", "تولیدی و پخش", { status: "approved", label: "تأییدشده (نمونه)" }],
        ["نانوایی‌های کوثر", "۲", "کرج", "نانوایی", { status: "pending", label: "در بررسی" }],
      ],
    },
    {
      kind: "guide",
      title: "قواعد تأیید سازمان",
      items: [
        "بررسی ارتباط حقوقی سرپرستان واحدها با سازمان مرکزی",
        "تعیین سقف سفارش و مسئول تأیید مالی برای هر واحد",
        "ثبت تصمیم نهایی در گزارش فعالیت‌ها پس از اتصال سرویس",
      ],
      links: [
        { label: "مدیریت کاربران", href: "/admin/users" },
        { label: "نقش‌ها و مجوزها", href: "/admin/roles" },
      ],
    },
  ],
};

export default function AdminOrganizationsPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
