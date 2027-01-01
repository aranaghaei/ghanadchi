import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { SellerProfileForm } from "../_components/SellerOperations";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای تأمین‌کننده · فروشگاه",
  title: "پروفایل فروشگاه",
  description: "اطلاعات نمایشی فروشگاه را ویرایش کنید؛ تغییرات در پایگاه داده ذخیره می‌شود.",
  demoNotice: false,
  action: { label: "اطلاعات شرکت", href: "/seller/company" },
  panels: [],
  sidebar: [
    {
      kind: "guide",
      title: "تکمیل پروفایل رسمی",
      items: [
        "اطلاعات حقوقی و مدارک احراز هویت در بخش شرکت و احراز هویت پیگیری می‌شود.",
        "نام و توضیح فروشگاه در صفحه عمومی تأمین‌کننده نمایش داده می‌شود.",
      ],
      links: [
        { label: "پیشرفت پذیرش", href: "/seller/verification" },
        { label: "تنظیمات فروشگاه", href: "/seller/settings/store" },
      ],
    },
  ],
};

export default function SellerProfilePage() {
  return <WorkspacePage blueprint={blueprint}><SellerProfileForm mode="profile" /></WorkspacePage>;
}
