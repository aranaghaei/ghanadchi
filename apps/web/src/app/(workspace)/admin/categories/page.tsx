import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { CategoryManager } from "./_components/CategoryManager";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "مدیریت پلتفرم · طبقه‌بندی",
  title: "مدیریت دسته‌بندی‌ها",
  description: "مدیریت ساختار درختی دسته‌ها، افزودن زیر‌دسته و کنترل وضعیت انتشار از طریق API و پایگاه داده.",
  action: { label: "مشاهده دسته‌بندی‌ها", href: "/categories" },
  panels: [],
  demoNotice: false,
};

export default function AdminCategoriesPage() {
  return <><WorkspacePage blueprint={blueprint} /><div style={{ padding: "1.5rem" }}><CategoryManager /></div></>;
}
