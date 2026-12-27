import type { Address, NotificationItem, Order, Ticket } from "@/lib/api/contracts";

type DemoOrderLine = Omit<Order["lines"][number], "productId"> & { productSlug: string };
type DemoOrder = Omit<Order, "lines"> & { lines: DemoOrderLine[] };

/**
 * Demonstration workspace records — isolated from production API integration.
 */

export const DEMO_ADDRESSES: Address[] = [
  {
    id: "addr-1",
    title: "کارگاه اصلی",
    recipient: "قنادی نگار",
    phone: "09123456789",
    province: "تهران",
    city: "تهران",
    line: "خیابان ولیعصر، پلاک ۱۴۲۰، طبقه همکف",
    postalCode: "1513912345",
    isDefault: true,
  },
  {
    id: "addr-2",
    title: "انبار شمال",
    recipient: "انبار قنادی نگار",
    phone: "09129876543",
    province: "البرز",
    city: "کرج",
    line: "جاده کرج، کیلومتر ۶، واحد ۱۲",
    postalCode: "3198712345",
    isDefault: false,
  },
];

export const DEMO_ORDERS: DemoOrder[] = [
  {
    id: "ord-1042",
    code: "قنادچی-۱۴۰۴-۱۰۴۲",
    createdAt: "2026-12-21T10:30:00Z",
    status: "shipped",
    buyerName: "قنادی نگار",
    supplierName: "خانه کاکائو تهران",
    lines: [
      { productSlug: "couverture-dark-chocolate-70", title: "شکلات کوپرتور تلخ ۷۰٪", quantity: 10, unit: "کیلوگرم", unitPrice: 609650 },
      { productSlug: "professional-cocoa-powder", title: "پودر کاکائو حرفه‌ای", quantity: 5, unit: "کیلوگرم", unitPrice: 435600 },
    ],
    total: 8274500,
    shippingCity: "تهران",
    paymentStatus: "paid",
    trackingEvents: [
      { at: "2026-12-21T10:30:00Z", title: "ثبت سفارش", description: "سفارش در بازار ثبت و به تأمین‌کننده ارسال شد." },
      { at: "2026-12-21T14:00:00Z", title: "تأیید و آماده‌سازی", description: "موجودی بررسی و بسته‌بندی آغاز شد." },
      { at: "2026-12-22T09:15:00Z", title: "تحویل به حمل‌ونقل", description: "محموله تحویل واحد حمل شد." },
    ],
  },
  {
    id: "ord-1039",
    code: "قنادچی-۱۴۰۴-۱۰۳۹",
    createdAt: "2026-12-17T08:10:00Z",
    status: "delivered",
    buyerName: "قنادی نگار",
    supplierName: "انبار شیرینی‌سازی شیراز",
    lines: [
      { productSlug: "silicone-pastry-mold-set", title: "قالب سیلیکونی شیرینی ۲۴ خانه", quantity: 20, unit: "عدد", unitPrice: 164650 },
    ],
    total: 3293000,
    shippingCity: "تهران",
    paymentStatus: "paid",
    trackingEvents: [
      { at: "2026-12-17T08:10:00Z", title: "ثبت سفارش", description: "سفارش ثبت شد." },
      { at: "2026-12-19T16:40:00Z", title: "تحویل به خریدار", description: "محموله تحویل خریدار شد." },
    ],
  },
  {
    id: "ord-1045",
    code: "قنادچی-۱۴۰۴-۱۰۴۵",
    createdAt: "2026-12-26T12:00:00Z",
    status: "pending_payment",
    buyerName: "قنادی نگار",
    supplierName: "آزمایشگاه طعم اصفهان",
    lines: [
      { productSlug: "concentrated-food-colors", title: "مجموعه رنگ خوراکی غلیظ ۱۲ رنگ", quantity: 2, unit: "مجموعه", unitPrice: 845500 },
    ],
    total: 1691000,
    shippingCity: "تهران",
    paymentStatus: "unpaid",
    trackingEvents: [
      { at: "2026-12-26T12:00:00Z", title: "ایجاد پیش‌فاکتور", description: "در انتظار تکمیل پرداخت برای تأیید سفارش." },
    ],
  },
];

export const DEMO_NOTIFICATIONS: NotificationItem[] = [
  { id: "n-1", title: "سفارش شما در حال ارسال است", body: "سفارش قنادچی-۱۴۰۴-۱۰۴۲ تحویل واحد حمل‌ونقل شد.", at: "2026-12-22T09:15:00Z", read: false, tone: "info" },
  { id: "n-2", title: "پیش‌فاکتور جدید", body: "پیش‌فاکتور سفارش قنادچی-۱۴۰۴-۱۰۴۵ آماده پرداخت است.", at: "2026-12-26T12:00:00Z", read: false, tone: "warning" },
  { id: "n-3", title: "به‌روزرسانی موجودی", body: "خامه قنادی فرم‌گیر مجدداً موجود شد.", at: "2026-12-20T07:45:00Z", read: true, tone: "success" },
];

export const DEMO_TICKETS: Ticket[] = [
  { id: "t-301", subject: "استعلام شرایط ارسال زنجیره سرد", category: "حمل‌ونقل", status: "in_progress", updatedAt: "2026-12-24T11:00:00Z" },
  { id: "t-298", subject: "درخواست فاکتور رسمی برای خرید عمده", category: "مالی", status: "resolved", updatedAt: "2026-12-14T15:30:00Z" },
];

export const DEMO_SELLER_ORDERS = DEMO_ORDERS.map((order) => ({
  ...order,
  buyerName: "قنادی نگار",
  supplierName: "خانه کاکائو تهران",
}));

export const SELLER_METRICS = [
  { label: "فروش هفتگی", value: "۴۸٬۲۰۰٬۰۰۰ تومان", trend: "+۱۲٪", tone: "success" as const },
  { label: "سفارش‌های فعال", value: "۱۴ سفارش", trend: "+۳", tone: "info" as const },
  { label: "محصولات کم‌موجود", value: "۵ کالا", trend: "نیاز به بررسی", tone: "warning" as const },
  { label: "درآمد تخمینی ماه", value: "۱۸۶٬۰۰۰٬۰۰۰ تومان", trend: "+۸٪", tone: "success" as const },
];

export const ADMIN_METRICS = [
  { label: "کاربران فعال", value: "۲٬۴۸۰", detail: "۱٬۹۲۰ خریدار · ۵۶۰ تأمین‌کننده" },
  { label: "سفارش‌های امروز", value: "۸۷", detail: "۱۲ سفارش در انتظار تأیید" },
  { label: "درخواست احراز هویت", value: "۹", detail: "۴ درخواست جدید امروز" },
  { label: "گردش مالی نمایشی", value: "۴۱۲ میلیون تومان", detail: "۲ مورد نیاز به بررسی مالی" },
];

export const ADMIN_VERIFICATION_QUEUE = [
  { id: "v-01", name: "کارگاه شیرینی ستاره", city: "تبریز", submittedAt: "2026-12-27", documents: 4 },
  { id: "v-02", name: "تولیدی کیک و کاپ‌کیک پارس", city: "شیراز", submittedAt: "2026-12-26", documents: 3 },
  { id: "v-03", name: "پخش مواد قنادی البرز", city: "کرج", submittedAt: "2026-12-25", documents: 5 },
];

export const PERSIAN_PROVINCES = [
  "تهران", "البرز", "اصفهان", "فارس", "خراسان رضوی", "آذربایجان شرقی", "آذربایجان غربی",
  "خوزستان", "مازندران", "گیلان", "کرمان", "سمنان", "قم", "مرکزی", "همدان", "کردستان",
  "زنجان", "قزوین", "خراسان جنوبی", "خراسان شمالی", "سیستان و بلوچستان", "هرمزگان", "بوشهر", "چهارمحال و بختیاری",
] as const;

export const ORDER_STATUS_LABELS: Record<string, string> = {
  draft: "پیش‌نویس",
  pending_payment: "در انتظار پرداخت",
  confirmed: "تأیید شده",
  preparing: "در حال آماده‌سازی",
  shipped: "ارسال شده",
  delivered: "تحویل شده",
  cancelled: "لغو شده",
  refunded: "بازگشت وجه",
};
