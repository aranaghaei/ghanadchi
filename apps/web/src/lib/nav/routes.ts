export interface NavItem {
  label: string;
  href: string;
  icon?: string;
  /** Platform permission required for UI visibility (API still enforces). */
  permission?: string;
}

export const PUBLIC_MAIN_NAV: NavItem[] = [
  { label: "دسته‌بندی کالاها", href: "/categories" },
  { label: "همه محصولات", href: "/products" },
  { label: "برندها", href: "/brands" },
  { label: "تأمین‌کنندگان", href: "/suppliers" },
  { label: "جست‌وجوی پیشرفته", href: "/advanced-search" },
  { label: "مقایسه کالا", href: "/compare" },
];

export const PUBLIC_SECONDARY_NAV: NavItem[] = [
  { label: "درباره قنادچی", href: "/about" },
  { label: "مرکز راهنمایی", href: "/help" },
  { label: "سؤالات متداول", href: "/faq" },
  { label: "تماس با ما", href: "/contact" },
  { label: "فروش در قنادچی", href: "/seller/register" },
];

export const PUBLIC_FOOTER_NAV: Array<{ title: string; items: NavItem[] }> = [
  {
    title: "بازار",
    items: [
      { label: "محصولات عمده", href: "/products" },
      { label: "دسته‌بندی‌ها", href: "/categories" },
      { label: "برندها", href: "/brands" },
      { label: "تأمین‌کنندگان", href: "/suppliers" },
    ],
  },
  {
    title: "حساب‌ها",
    items: [
      { label: "ورود به حساب", href: "/login" },
      { label: "پنل خریدار", href: "/buyer" },
      { label: "پنل تأمین‌کننده", href: "/seller" },
      { label: "پنل مدیریت", href: "/admin" },
    ],
  },
  {
    title: "اطلاعات",
    items: [
      { label: "درباره ما", href: "/about" },
      { label: "قوانین و شرایط", href: "/terms" },
      { label: "حریم خصوصی", href: "/privacy" },
      { label: "پرسش‌های متداول", href: "/faq" },
    ],
  },
];

export interface WorkspaceNavSection {
  title: string;
  items: NavItem[];
}

export const BUYER_NAV: WorkspaceNavSection[] = [
  {
    title: "خرید",
    items: [
      { label: "داشبورد خریدار", href: "/buyer", icon: "◈" },
      { label: "سبد خرید", href: "/cart", icon: "▣" },
      { label: "علاقه‌مندی‌ها", href: "/buyer/favorites", icon: "♡" },
      { label: "مقایسه کالا", href: "/buyer/compare", icon: "⇄" },
      { label: "جست‌وجو در بازار", href: "/products", icon: "⌕" },
    ],
  },
  {
    title: "سفارش‌ها و مالی",
    items: [
      { label: "تاریخچه سفارش‌ها", href: "/buyer/orders", icon: "▤" },
      { label: "پرداخت‌ها", href: "/buyer/payments", icon: "◉" },
      { label: "فاکتورها", href: "/buyer/invoices", icon: "▧" },
    ],
  },
  {
    title: "حساب و ارتباطات",
    items: [
      { label: "پروفایل خریدار", href: "/buyer/profile", icon: "☺" },
      { label: "اطلاعات شخصی", href: "/buyer/profile/personal", icon: "✎" },
      { label: "اطلاعات کسب‌وکار", href: "/buyer/profile/business", icon: "▥" },
      { label: "سازمان‌ها", href: "/buyer/organizations", icon: "⌂" },
      { label: "نشانی‌ها", href: "/buyer/addresses", icon: "⌖" },
      { label: "پیام‌ها", href: "/buyer/messages", icon: "✉" },
      { label: "اعلان‌ها", href: "/buyer/notifications", icon: "◌" },
      { label: "تیکت‌های پشتیبانی", href: "/buyer/support", icon: "?" },
      { label: "امنیت حساب", href: "/buyer/security", icon: "⚿" },
      { label: "تنظیمات", href: "/buyer/settings", icon: "⚙" },
    ],
  },
];

export const SELLER_NAV: WorkspaceNavSection[] = [
  {
    title: "فضای کاری",
    items: [
      { label: "داشبورد تأمین‌کننده", href: "/seller", icon: "◈" },
      { label: "پروفایل فروشگاه", href: "/seller/profile", icon: "▥" },
      { label: "اطلاعات شرکت", href: "/seller/company", icon: "⌂" },
      { label: "پیشرفت پذیرش", href: "/seller/verification", icon: "✓" },
    ],
  },
  {
    title: "کالا و موجودی",
    items: [
      { label: "مدیریت محصولات", href: "/seller/products", icon: "▣" },
      { label: "دسته‌بندی کالاها", href: "/seller/categories", icon: "☰" },
      { label: "موجودی انبار", href: "/seller/inventory", icon: "▤" },
      { label: "کنترل موجودی", href: "/seller/stock", icon: "↻" },
      { label: "قیمت‌گذاری", href: "/seller/pricing", icon: "◉" },
      { label: "قیمت پله‌ای عمده", href: "/seller/wholesale-pricing", icon: "≋" },
      { label: "حداقل سفارش", href: "/seller/moq", icon: "≥" },
      { label: "ورود گروهی کالا", href: "/seller/bulk", icon: "⇪" },
    ],
  },
  {
    title: "فروش و عملیات",
    items: [
      { label: "سفارش‌ها", href: "/seller/orders", icon: "▧" },
      { label: "آماده‌سازی و ارسال", href: "/seller/shipping", icon: "➤" },
      { label: "پرداخت‌ها", href: "/seller/payments", icon: "◉" },
      { label: "گزارش فروش", href: "/seller/reports/sales", icon: "▥" },
      { label: "تحلیل درآمد", href: "/seller/reports/revenue", icon: "◈" },
      { label: "مشتریان", href: "/seller/customers", icon: "☺" },
      { label: "پیام‌ها", href: "/seller/messages", icon: "✉" },
      { label: "اعلان‌ها", href: "/seller/notifications", icon: "◌" },
      { label: "پشتیبانی", href: "/seller/support", icon: "?" },
      { label: "تنظیمات فروشگاه", href: "/seller/settings/store", icon: "⚙" },
      { label: "تنظیمات حساب", href: "/seller/settings/account", icon: "⚿" },
    ],
  },
];

export const ADMIN_NAV: WorkspaceNavSection[] = [
  {
    title: "نظارت کلی",
    items: [
      { label: "داشبورد مدیریت", href: "/admin", icon: "◈", permission: "admin:dashboard" },
      { label: "تحلیل و گزارش‌ها", href: "/admin/analytics", icon: "▥", permission: "admin:dashboard" },
      { label: "گزارش فعالیت‌ها", href: "/admin/audit-logs", icon: "▤", permission: "admin:audit:read" },
    ],
  },
  {
    title: "کاربران و کاتالوگ",
    items: [
      { label: "مدیریت کاربران", href: "/admin/users", icon: "☺", permission: "admin:users:read" },
      { label: "خریداران", href: "/admin/users/buyers", icon: "◉", permission: "admin:users:read" },
      { label: "تأمین‌کنندگان", href: "/admin/users/sellers", icon: "▣", permission: "admin:users:read" },
      { label: "بررسی احراز هویت", href: "/admin/sellers/verification", icon: "✓" },
      { label: "سازمان‌ها", href: "/admin/organizations", icon: "⌂" },
      { label: "بازبینی محصولات", href: "/admin/products/moderation", icon: "◎" },
      { label: "دسته‌بندی‌ها", href: "/admin/categories", icon: "☰" },
      { label: "برندها", href: "/admin/brands", icon: "◆" },
    ],
  },
  {
    title: "عملیات و مالی",
    items: [
      { label: "سفارش‌ها", href: "/admin/orders", icon: "▧" },
      { label: "نظارت پرداخت‌ها", href: "/admin/payments", icon: "◉" },
      { label: "تسویه فروشندگان", href: "/admin/finance/seller-settlements", icon: "⇢", permission: "finance:read" },
      { label: "تراکنش‌ها", href: "/admin/transactions", icon: "⇄" },
      { label: "بازگشت وجه", href: "/admin/refunds", icon: "↩", permission: "finance:read" },
      { label: "حمل‌ونقل", href: "/admin/shipping", icon: "➤" },
      { label: "تخفیف‌ها و کمپین‌ها", href: "/admin/promotions", icon: "★" },
      { label: "کوپن‌ها", href: "/admin/coupons", icon: "⌗" },
    ],
  },
  {
    title: "پشتیبانی و تنظیمات",
    items: [
      { label: "تیکت‌های پشتیبانی", href: "/admin/support", icon: "?" },
      { label: "اختلافات", href: "/admin/disputes", icon: "⚖" },
      { label: "بازبینی نظرات", href: "/admin/reviews", icon: "☆" },
      { label: "اعلان‌ها", href: "/admin/notifications", icon: "◌" },
      { label: "تنظیمات پلتفرم", href: "/admin/settings", icon: "⚙" },
      { label: "امنیت حساب و نشست‌ها", href: "/admin/security", icon: "⚿", permission: "admin:access" },
      { label: "گزارش فعالیت‌های امنیتی", href: "/admin/audit-logs", icon: "☷", permission: "admin:audit:read" },
      { label: "کنترل دسترسی", href: "/admin/access-control", icon: "⚿", permission: "admin:access" },
      { label: "نقش‌ها و مجوزها", href: "/admin/roles", icon: "▦", permission: "admin:access" },
    ],
  },
];
