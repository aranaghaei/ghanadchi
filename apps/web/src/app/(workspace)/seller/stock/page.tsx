import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { StockAdjustmentTool } from "../_components/SellerTools";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای تأمین‌کننده · عملیات انبار",
  title: "کنترل موجودی",
  description: "بررسی محلی تغییرات مثبت و منفی موجودی، شامل ورود تولید، ارسال و اصلاح شمارش.",
  action: { label: "موجودی انبار", href: "/seller/inventory" },
  panels: [
    {
      kind: "table",
      title: "نمونه سابقه تغییرات موجودی",
      columns: ["تاریخ نمونه", "کالا", "تغییر", "علت", "وضعیت"],
      rows: [
        ["۱۴۰۴/۰۹/۲۸", "شکلات کوپرتور تلخ ۷۰٪", "+۲۵ کیلوگرم", "ورود کالا از تولید", { status: "approved", label: "نمونه" }],
        ["۱۴۰۴/۰۹/۲۶", "خامه قنادی فرم‌گیر", "−۱۲ کیلوگرم", "فروش و ارسال", { status: "approved", label: "نمونه" }],
        ["۱۴۰۴/۰۹/۲۴", "پودر کاکائو حرفه‌ای", "−۲ کیلوگرم", "کسر ضایعات و تاریخ مصرف", { status: "pending", label: "در انتظار تأیید" }],
      ],
    },
  ],
};

export default function SellerStockPage() {
  return <WorkspacePage blueprint={blueprint}><StockAdjustmentTool /></WorkspacePage>;
}
