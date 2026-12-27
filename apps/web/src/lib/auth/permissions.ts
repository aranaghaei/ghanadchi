import type { PlatformPermission, PlatformRoleName } from "@/lib/api/contracts";

export const PLATFORM_ROLES: readonly PlatformRoleName[] = [
  "USER",
  "SUPPORT",
  "ADMIN",
  "SUPER_ADMIN",
  "FINANCE",
  "OPERATIONS",
  "CONTENT_MANAGER",
];

/** Mirrors backend PRIVILEGED_PLATFORM_ROLES (mandatory TOTP, no public SMS OTP). */
export const PRIVILEGED_PLATFORM_ROLES: ReadonlySet<string> = new Set([
  "SUPPORT",
  "ADMIN",
  "SUPER_ADMIN",
  "FINANCE",
  "OPERATIONS",
  "CONTENT_MANAGER",
]);

export const ALL_PLATFORM_PERMISSIONS: readonly PlatformPermission[] = [
  "admin:access",
  "admin:dashboard",
  "admin:users:read",
  "admin:users:manage",
  "admin:roles:manage",
  "admin:mfa:reset",
  "admin:audit:read",
  "finance:read",
  "finance:refund:request",
  "finance:refund:approve",
  "finance:reconcile",
  "support:read",
  "operations:manage",
  "content:manage",
];

/** Mirrors backend platform-permissions.ts for display only; API enforces on every request. */
export const ROLE_PERMISSIONS: Record<PlatformRoleName, readonly PlatformPermission[]> = {
  USER: [],
  SUPPORT: ["admin:access", "admin:dashboard", "admin:users:read", "support:read"],
  FINANCE: [
    "admin:access",
    "admin:dashboard",
    "finance:read",
    "finance:refund:request",
    "finance:refund:approve",
    "finance:reconcile",
  ],
  OPERATIONS: ["admin:access", "admin:dashboard", "operations:manage", "support:read"],
  CONTENT_MANAGER: ["admin:access", "admin:dashboard", "content:manage"],
  ADMIN: [
    "admin:access",
    "admin:dashboard",
    "admin:users:read",
    "admin:users:manage",
    "admin:mfa:reset",
    "admin:audit:read",
    "finance:read",
    "finance:refund:request",
    "finance:refund:approve",
    "finance:reconcile",
    "support:read",
    "operations:manage",
    "content:manage",
  ],
  SUPER_ADMIN: ALL_PLATFORM_PERMISSIONS,
};

export const PLATFORM_ROLE_LABELS: Record<string, string> = {
  USER: "کاربر عادی",
  SUPPORT: "پشتیبانی",
  ADMIN: "مدیر پلتفرم",
  SUPER_ADMIN: "مدیر ارشد",
  FINANCE: "واحد مالی",
  OPERATIONS: "عملیات",
  CONTENT_MANAGER: "مدیریت محتوا",
};

export const PERMISSION_LABELS: Record<string, { label: string; description: string }> = {
  "admin:access": { label: "ورود به فضای مدیریت", description: "دسترسی پایه به داشبورد مدیریت پلتفرم" },
  "admin:dashboard": { label: "مشاهده داشبورد", description: "مشاهده خلاصه شاخص‌های مدیریتی" },
  "admin:users:read": { label: "مشاهده کاربران", description: "جست‌وجو و مشاهده فهرست کاربران" },
  "admin:users:manage": { label: "مدیریت وضعیت کاربران", description: "تعلیق یا فعال‌سازی حساب کاربران (نیازمند تأیید تازه)" },
  "admin:roles:manage": { label: "مدیریت نقش‌های پلتفرم", description: "تغییر نقش سیستمی کاربران (فقط مدیر ارشد، نیازمند تأیید تازه)" },
  "admin:mfa:reset": { label: "بازنشانی MFA کاربران", description: "بازنشانی احراز هویت دو مرحله‌ای کاربر با ثبت دلیل (نیازمند تأیید تازه)" },
  "admin:audit:read": { label: "مشاهده گزارش فعالیت‌ها", description: "مطالعه لاگ‌های امنیتی تغییرناپذیر" },
  "finance:read": { label: "مشاهده اطلاعات مالی", description: "مشاهده پرداخت‌ها و درخواست‌های بازگشت وجه" },
  "finance:refund:request": { label: "ثبت درخواست بازگشت وجه", description: "ایجاد درخواست بازگشت وجه (نیازمند تأیید تازه)" },
  "finance:refund:approve": { label: "تأیید بازگشت وجه", description: "تأیید یا رد درخواست بازگشت وجه دیگران با تفکیک وظایف (نیازمند تأیید تازه)" },
  "finance:reconcile": { label: "تطبیق مالی", description: "عملیات تطبیق تراکنش‌ها و رسیدگی به مغایرت‌ها" },
  "support:read": { label: "دسترسی اطلاعات پشتیبانی", description: "مشاهده اطلاعات موردنیاز پشتیبانی مشتریان" },
  "operations:manage": { label: "مدیریت عملیات", description: "مدیریت عملیات سازمانی و اجرایی پلتفرم" },
  "content:manage": { label: "مدیریت محتوا", description: "مدیریت محتوا و بازبینی کاتالوگ" },
};

export function roleLabel(role: string): string {
  return PLATFORM_ROLE_LABELS[role] ?? role;
}

export const USER_STATUS_LABELS: Record<string, { label: string; tone: "success" | "warning" | "danger" | "neutral" }> = {
  ACTIVE: { label: "فعال", tone: "success" },
  SUSPENDED: { label: "تعلیق‌شده", tone: "danger" },
  PENDING: { label: "در انتظار", tone: "warning" },
  DELETED: { label: "حذف‌شده", tone: "neutral" },
};
