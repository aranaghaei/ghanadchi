import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { SettingsForm } from "../_components/ProfileForms";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای خریدار · ترجیح‌ها",
  title: "تنظیمات",
  description: "تنظیمات شخصی حساب و تنظیمات سازمانی را مدیریت کنید؛ تغییرات در پایگاه داده ذخیره می‌شوند.",
  action: { label: "اعلان‌ها", href: "/buyer/notifications" },
  demoNotice: false,
  panels: [],
};

export default function BuyerSettingsPage() {
  return <WorkspacePage blueprint={blueprint}><SettingsForm /></WorkspacePage>;
}
