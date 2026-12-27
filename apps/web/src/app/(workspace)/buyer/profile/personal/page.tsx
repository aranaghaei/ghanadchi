import type { Metadata } from "next";
import { PageTitle } from "@/components/ui/Surface";
import { PersonalInfoForm } from "../../_components/ProfileForms";
import styles from "@/components/workspace/workspace.module.css";

export const metadata: Metadata = { title: "اطلاعات شخصی" };
export const instant = false;

export default function BuyerPersonalInfoPage() {
  return (
    <div className={styles.stack}>
      <PageTitle
        eyebrow="پروفایل · هویت"
        title="اطلاعات شخصی"
        description="ویرایش نام و نام نمایشی حساب کاربری. تغییرات مستقیماً در سرور احراز هویت ذخیره می‌شوند."
      />
      <PersonalInfoForm />
    </div>
  );
}
