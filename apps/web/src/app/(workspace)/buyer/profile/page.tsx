"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LoadingState } from "@/components/ui/Feedback";
import { Alert, PageTitle, StatTile } from "@/components/ui/Surface";
import { ApiError, apiRequest } from "@/lib/api/client";
import { toPersianDigits } from "@/lib/format/persian";
import styles from "@/components/workspace/workspace.module.css";

type BuyerProfile = {
  user: { id: string; email: string | null; phone: string | null; firstName: string | null; lastName: string | null; displayName: string | null; status: string; createdAt: string; lastLoginAt: string | null };
  organization: { id: string; name: string; legalName: string | null; slug: string; type: string; status: string; nationalId: string | null; economicCode: string | null; registrationNo: string | null; email: string | null; phone: string | null; website: string | null };
  membership: { role: string };
  stats: { unreadNotifications: number; orders: number; addresses: number; openTickets: number };
};

const ORG_STATUS_LABELS: Record<string, string> = { PENDING: "در انتظار تأیید", ACTIVE: "فعال", SUSPENDED: "تعلیق‌شده", REJECTED: "ردشده", ARCHIVED: "بایگانی" };
const ORG_TYPE_LABELS: Record<string, string> = { INDIVIDUAL: "فردی", COMPANY: "شرکت", FACTORY: "کارخانه", DISTRIBUTOR: "پخش‌کننده", WHOLESALER: "عمده‌فروش", RETAILER: "خرده‌فروش", OTHER: "سایر" };

export default function BuyerProfilePage() {
  const [profile, setProfile] = useState<BuyerProfile | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiRequest<BuyerProfile>("/buyer/profile")
      .then((result) => { if (active) setProfile(result); })
      .catch((cause: unknown) => { if (active) setError(cause instanceof ApiError ? cause.message : "دریافت پروفایل ناموفق بود."); });
    return () => { active = false; };
  }, []);

  if (error) return <Alert tone="danger">{error}</Alert>;
  if (!profile) return <LoadingState label="در حال دریافت پروفایل..." />;

  const { user, organization, stats } = profile;
  const displayName = user.displayName || [user.firstName, user.lastName].filter(Boolean).join(" ") || user.phone || user.email || "کاربر";

  return (
    <div className={styles.stack}>
      <PageTitle
        eyebrow="فضای خریدار · حساب"
        title="پروفایل خریدار"
        description="اطلاعات شخصی، اطلاعات سازمان و خلاصه وضعیت حساب شما."
        action={<Link href="/buyer/profile/personal" className={styles.cellLink}>ویرایش اطلاعات شخصی</Link>}
      />
      <div className={styles.metrics}>
        <StatTile label="سفارش‌ها" value={toPersianDigits(stats.orders)} />
        <StatTile label="نشانی‌ها" value={toPersianDigits(stats.addresses)} />
        <StatTile label="اعلان‌های خوانده‌نشده" value={toPersianDigits(stats.unreadNotifications)} />
        <StatTile label="تیکت‌های باز" value={toPersianDigits(stats.openTickets)} />
      </div>
      <div className={styles.panel}>
        <div className={styles.panelHeader}><h2 className={styles.panelTitle}>اطلاعات شخصی</h2></div>
        <div className={styles.detailList}>
          <div className={styles.detailRow}><span className={styles.detailLabel}>نام نمایشی</span><span>{displayName}</span></div>
          <div className={styles.detailRow}><span className={styles.detailLabel}>نام و نام خانوادگی</span><span>{[user.firstName, user.lastName].filter(Boolean).join(" ") || "—"}</span></div>
          <div className={styles.detailRow}><span className={styles.detailLabel}>شماره همراه</span><span dir="ltr">{user.phone ?? "—"}</span></div>
          <div className={styles.detailRow}><span className={styles.detailLabel}>ایمیل</span><span dir="ltr">{user.email ?? "—"}</span></div>
          <div className={styles.detailRow}><span className={styles.detailLabel}>وضعیت حساب</span><span>{user.status === "ACTIVE" ? "فعال" : user.status}</span></div>
        </div>
        <div className={styles.actionRow}>
          <Link href="/buyer/security" className={styles.cellLink}>امنیت حساب</Link>
          <Link href="/buyer/notifications" className={styles.cellLink}>اعلان‌ها</Link>
        </div>
      </div>
      <div className={styles.panel}>
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>اطلاعات سازمان و کسب‌وکار</h2>
            <p className={styles.panelSubtitle}>نقش شما در سازمان: {profile.membership.role}</p>
          </div>
          <Link href="/buyer/profile/business" className={styles.cellLink}>ویرایش اطلاعات کسب‌وکار</Link>
        </div>
        <div className={styles.detailList}>
          <div className={styles.detailRow}><span className={styles.detailLabel}>نام سازمان</span><span>{organization.name}</span></div>
          <div className={styles.detailRow}><span className={styles.detailLabel}>نام حقوقی</span><span>{organization.legalName ?? "—"}</span></div>
          <div className={styles.detailRow}><span className={styles.detailLabel}>نوع فعالیت</span><span>{ORG_TYPE_LABELS[organization.type] ?? organization.type}</span></div>
          <div className={styles.detailRow}><span className={styles.detailLabel}>وضعیت سازمان</span><span>{ORG_STATUS_LABELS[organization.status] ?? organization.status}</span></div>
          <div className={styles.detailRow}><span className={styles.detailLabel}>شناسه ملی</span><span dir="ltr">{organization.nationalId ?? "—"}</span></div>
          <div className={styles.detailRow}><span className={styles.detailLabel}>کد اقتصادی</span><span dir="ltr">{organization.economicCode ?? "—"}</span></div>
          <div className={styles.detailRow}><span className={styles.detailLabel}>تلفن</span><span dir="ltr">{organization.phone ?? "—"}</span></div>
          <div className={styles.detailRow}><span className={styles.detailLabel}>ایمیل</span><span dir="ltr">{organization.email ?? "—"}</span></div>
        </div>
      </div>
      <div className={styles.panel}>
        <div className={styles.panelHeader}><h2 className={styles.panelTitle}>بخش‌های حساب</h2></div>
        <div className={styles.quickLinks}>
          <Link href="/buyer/orders" className={styles.cellLink}>تاریخچه سفارش‌ها</Link>
          <Link href="/buyer/addresses" className={styles.cellLink}>مدیریت نشانی‌ها</Link>
          <Link href="/buyer/payments" className={styles.cellLink}>پرداخت‌ها</Link>
          <Link href="/buyer/invoices" className={styles.cellLink}>فاکتورها</Link>
          <Link href="/buyer/support" className={styles.cellLink}>تیکت‌های پشتیبانی</Link>
          <Link href="/buyer/organizations" className={styles.cellLink}>سازمان‌ها</Link>
        </div>
      </div>
    </div>
  );
}
