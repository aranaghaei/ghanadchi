# ماتریس یکپارچه‌سازی Design System قنادچی

این ماتریس وضعیت واقعی ۱۰۵ صفحه `apps/web/src/app` را ثبت می‌کند.

## راهنمای وضعیت‌ها

- **زیرساخت**: صفحه از Layout، پوسته و کامپوننت‌های مشترک ارتقایافته استفاده می‌کند.
- **بررسی بصری**: صفحه واقعاً در مرورگر باز و دیده شده است.
- **تکمیل**: فقط وقتی «بله» است که هم زیرساخت اعمال شده و هم نتیجه واقعی صفحه بررسی شده باشد.
- بررسی بصری صفحات نیازمند ورود (خریدار، فروشنده، مدیریت) انجام نشده است؛ چون حساب آزمایشی در دسترس نبود.
- تحویل نهایی به معنای «بررسی واقعی همه صفحات» نیست؛ ستون آخر این را نشان می‌دهد.

ستون‌ها: مسیر | Layout | زیرساخت مشترک | انطباق DS | Responsive | Loading/Empty | بررسی بصری | تکمیل

## ۱. عمومی (۲۱ صفحه) — PublicShell

همه از `layout.module.css` (نور محیطی، pageEnter، هدر/فوتر)، `motion.css` و کامپوننت‌های `ui` استفاده می‌کنند. `loading.tsx` و `error.tsx` گروه عمومی فعال است.

| مسیر | Layout | زیرساخت مشترک | انطباق DS | Responsive | Loading/Empty | بررسی بصری | تکمیل |
|---|---|---|---|---|---|---|---|
| `/` | PublicShell | layout + home-page + Reveal + motion | بله | تست شد (۳۹۰/۱۲۸۰) | loading + Skeleton | بله | بله |
| `/products` | PublicShell | layout + product-list + ui + ProductCard | بله | تست شد (۳۹۰) | loading + EmptyState | بله | بله |
| `/products/[slug]` | PublicShell | layout + product-details + ProductGallery/ui | بله | مشترک | loading + ErrorState | خیر | خیر |
| `/categories` | PublicShell | layout + public-pages + ui | بله | مشترک | loading + EmptyState | خیر | خیر |
| `/categories/[slug]` | PublicShell | layout + public-pages + ProductCard | بله | مشترک | loading + EmptyState | خیر | خیر |
| `/suppliers` | PublicShell | layout + public-pages + EntityCards | بله | مشترک | loading + EmptyState | خیر | خیر |
| `/suppliers/[slug]` | PublicShell | layout + public-pages + ui | بله | مشترک | loading + ErrorState | خیر | خیر |
| `/brands` | PublicShell | layout + public-pages + ui | بله | مشترک | loading + EmptyState | خیر | خیر |
| `/brands/[slug]` | PublicShell | layout + public-pages + ui | بله | مشترک | loading + ErrorState | خیر | خیر |
| `/search` | PublicShell | layout + search-results + SearchField | بله | مشترک | loading + EmptyState | خیر | خیر |
| `/advanced-search` | PublicShell | layout + public-pages + Form | بله | مشترک | loading + EmptyState | خیر | خیر |
| `/marketplace` | PublicShell | layout + marketplace-page + ui | بله | مشترک | loading | خیر | خیر |
| `/compare` | PublicShell | layout + public-pages + ui | بله | مشترک | loading + EmptyState | خیر | خیر |
| `/about` | PublicShell | layout + public-pages | بله | مشترک | loading | خیر | خیر |
| `/contact` | PublicShell | layout + public-pages + Form | بله | مشترک | loading | خیر | خیر |
| `/faq` | PublicShell | layout + public-pages + Disclosure | بله | مشترک | loading | خیر | خیر |
| `/help` | PublicShell | layout + public-pages + ui | بله | مشترک | loading | خیر | خیر |
| `/how-it-works` | PublicShell | layout + public-pages + ui | بله | مشترک | loading | خیر | خیر |
| `/privacy` | PublicShell | layout + public-pages | بله | مشترک | loading | خیر | خیر |
| `/terms` | PublicShell | layout + public-pages | بله | مشترک | loading | خیر | خیر |
| `/seller/register` | PublicShell | layout + public-pages (sellerHero) | بله | مشترک | loading | خیر | خیر |

## ۲. احراز هویت (۱۴ صفحه) — AuthShell

همه از `AuthShell` (پس‌زمینه `--ambient-auth`، ورود کارت با pageEnter)، `auth.module.css` و کنترل‌های `ui` استفاده می‌کنند. `(auth)/loading.tsx` اضافه شد.

| مسیر | Layout | زیرساخت مشترک | انطباق DS | Responsive | Loading/Empty | بررسی بصری | تکمیل |
|---|---|---|---|---|---|---|---|
| `/login` | AuthShell | auth + ui + Form | بله | تست شد (۳۹۰) | loading + Alert | بله | بله |
| `/register` | AuthShell | auth + ui + Form | بله | مشترک | loading | خیر | خیر |
| `/forgot-password` | AuthShell | auth + ui + Form | بله | مشترک | loading | خیر | خیر |
| `/reset-password` | AuthShell | auth + ui + Form | بله | مشترک | loading | خیر | خیر |
| `/verify-otp` | AuthShell | auth (OTP) + ui | بله | مشترک | loading | خیر | خیر |
| `/mfa/challenge` | AuthShell | auth + ui | بله | مشترک | loading | خیر | خیر |
| `/mfa/enroll` | AuthShell | auth + ui | بله | مشترک | loading | خیر | خیر |
| `/mfa/recovery` | AuthShell | auth + ui | بله | مشترک | loading | خیر | خیر |
| `/access-denied` | AuthShell | ui stateBox + pageEnter | بله | مشترک | loading | خیر | خیر |
| `/session-expired` | AuthShell | ui stateBox + pageEnter | بله | مشترک | loading | خیر | خیر |
| `/suspended` | AuthShell | ui stateBox + pageEnter | بله | مشترک | loading | خیر | خیر |
| `/select-workspace` | AuthShell | auth + ui | بله | مشترک | loading | خیر | خیر |
| `/admin/login` | AuthShell | auth + ui + Form | بله | مشترک | loading | خیر | خیر |
| `/admin/mfa` | AuthShell | auth + ui + OTP | بله | مشترک | loading | خیر | خیر |

## ۳. خرید (۳ صفحه) — CommerceShell

همه از `CommerceShell` (pageEnter، نور محیطی)، `commerce.module.css`، `ui` استفاده می‌کنند. `(commerce)/loading.tsx` اضافه شد.

| مسیر | Layout | زیرساخت مشترک | انطباق DS | Responsive | Loading/Empty | بررسی بصری | تکمیل |
|---|---|---|---|---|---|---|---|
| `/cart` | CommerceShell | commerce + ui + EmptyState | بله | تست شد (۳۹۰) | loading + EmptyState | بله | بله |
| `/checkout` | CommerceShell | commerce + Form + ui | بله | مشترک | loading + Alert | خیر | خیر |
| `/order-confirmation` | CommerceShell | commerce + ui | بله | مشترک | loading | خیر | خیر |

## ۴. پنل خریدار (۱۷ صفحه) — WorkspaceShell (buyer)

همه از `WorkspaceShell` (سایدبار تیره با نور، topbar شیشه‌ای، `WorkspaceLoading`) و `WorkspacePage` + `workspace.module.css` با داده `data-role="buyer"` استفاده می‌کنند.

| مسیر | Layout | زیرساخت مشترک | انطباق DS | Responsive | Loading/Empty | بررسی بصری | تکمیل |
|---|---|---|---|---|---|---|---|
| `/buyer` | Workspace | WorkspacePage + workspace.module | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/buyer/orders` | Workspace | WorkspacePage + orders.module | بله | مشترک | loading + EmptyState | خیر (نیاز به ورود) | خیر |
| `/buyer/orders/[id]` | Workspace | WorkspacePage + ui | بله | مشترک | loading + ErrorState | خیر (نیاز به ورود) | خیر |
| `/buyer/compare` | Workspace | WorkspacePage + ui | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/buyer/favorites` | Workspace | WorkspacePage + ProductCard | بله | مشترک | loading + EmptyState | خیر (نیاز به ورود) | خیر |
| `/buyer/invoices` | Workspace | WorkspacePage + DataTable | بله | مشترک | loading + EmptyState | خیر (نیاز به ورود) | خیر |
| `/buyer/messages` | Workspace | WorkspacePage + ui | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/buyer/notifications` | Workspace | WorkspacePage + ui | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/buyer/organizations` | Workspace | WorkspacePage + ui | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/buyer/payments` | Workspace | WorkspacePage + DataTable | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/buyer/profile` | Workspace | WorkspacePage + Form | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/buyer/profile/business` | Workspace | WorkspacePage + Form | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/buyer/profile/personal` | Workspace | WorkspacePage + Form | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/buyer/security` | Workspace | WorkspacePage + panels | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/buyer/settings` | Workspace | WorkspacePage + Form | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/buyer/addresses` | Workspace | WorkspacePage + Form | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/buyer/support` | Workspace | WorkspacePage + TicketInbox | بله | مشترک | loading + EmptyState | خیر (نیاز به ورود) | خیر |

## ۵. پنل فروشنده (۲۳ صفحه) — WorkspaceShell (seller)

همه از `WorkspaceShell` + `WorkspacePage` + `workspace.module.css` با داده `data-role="seller"` استفاده می‌کنند. صفحات سفارشی (`seller.module.css`، `seller-orders.module.css`) هم به توکن‌های نوری مشترک متصل شدند.

| مسیر | Layout | زیرساخت مشترک | انطباق DS | Responsive | Loading/Empty | بررسی بصری | تکمیل |
|---|---|---|---|---|---|---|---|
| `/seller` | Workspace | WorkspacePage + performanceCard | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/seller/products` | Workspace | seller.module + ui | بله | مشترک | loading + EmptyState | خیر (نیاز به ورود) | خیر |
| `/seller/inventory` | Workspace | WorkspacePage + DataTable | بله | مشترک | loading + EmptyState | خیر (نیاز به ورود) | خیر |
| `/seller/stock` | Workspace | WorkspacePage + DataTable | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/seller/pricing` | Workspace | WorkspacePage + Form | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/seller/wholesale-pricing` | Workspace | WorkspacePage + Form | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/seller/moq` | Workspace | WorkspacePage + Form | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/seller/bulk` | Workspace | WorkspacePage + Form | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/seller/categories` | Workspace | WorkspacePage + ui | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/seller/orders` | Workspace | seller-orders.module + ui | بله | مشترک | loading + EmptyState | خیر (نیاز به ورود) | خیر |
| `/seller/shipping` | Workspace | WorkspacePage + Form | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/seller/customers` | Workspace | WorkspacePage + DataTable | بله | مشترک | loading + EmptyState | خیر (نیاز به ورود) | خیر |
| `/seller/payments` | Workspace | WorkspacePage + DataTable | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/seller/reports/revenue` | Workspace | WorkspacePage + BarChart | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/seller/reports/sales` | Workspace | WorkspacePage + BarChart | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/seller/messages` | Workspace | WorkspacePage + ui | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/seller/notifications` | Workspace | WorkspacePage + ui | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/seller/support` | Workspace | WorkspacePage + TicketInbox | بله | مشترک | loading + EmptyState | خیر (نیاز به ورود) | خیر |
| `/seller/profile` | Workspace | WorkspacePage + Form | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/seller/company` | Workspace | WorkspacePage + Form | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/seller/verification` | Workspace | WorkspacePage + ui | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/seller/settings/account` | Workspace | WorkspacePage + Form | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/seller/settings/store` | Workspace | WorkspacePage + Form | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |

## ۶. پنل مدیریت (۲۷ صفحه) — WorkspaceShell (admin)

همه از `WorkspaceShell` + `WorkspacePage` + `workspace.module.css` با داده `data-role="admin"` (تراکم بالا، hover غیرفعال روی پنل‌ها، سطوح آرام) استفاده می‌کنند.

| مسیر | Layout | زیرساخت مشترک | انطباق DS | Responsive | Loading/Empty | بررسی بصری | تکمیل |
|---|---|---|---|---|---|---|---|
| `/admin` | Workspace | WorkspacePage + controlStrip | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/admin/access-control` | Workspace | WorkspacePage + DataTable | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/admin/analytics` | Workspace | WorkspacePage + BarChart | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/admin/audit-logs` | Workspace | WorkspacePage + DataTable | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/admin/brands` | Workspace | WorkspacePage + DataTable | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/admin/categories` | Workspace | WorkspacePage + CategoryManager | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/admin/coupons` | Workspace | WorkspacePage + DataTable | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/admin/disputes` | Workspace | WorkspacePage + DataTable | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/admin/finance/seller-settlements` | Workspace | WorkspacePage + DataTable | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/admin/notifications` | Workspace | WorkspacePage + ui | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/admin/orders` | Workspace | WorkspacePage + DataTable | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/admin/organizations` | Workspace | WorkspacePage + DataTable | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/admin/payments` | Workspace | WorkspacePage + DataTable | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/admin/products/moderation` | Workspace | WorkspacePage + DataTable | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/admin/promotions` | Workspace | WorkspacePage + DataTable | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/admin/refunds` | Workspace | WorkspacePage + DataTable | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/admin/reviews` | Workspace | WorkspacePage + DataTable | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/admin/roles` | Workspace | WorkspacePage + DataTable | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/admin/security` | Workspace | WorkspacePage + panels | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/admin/sellers/verification` | Workspace | WorkspacePage + DataTable | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/admin/settings` | Workspace | WorkspacePage + Form | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/admin/shipping` | Workspace | WorkspacePage + Form | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/admin/support` | Workspace | WorkspacePage + TicketInbox | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/admin/transactions` | Workspace | WorkspacePage + DataTable | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/admin/users` | Workspace | WorkspacePage + DataTable | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/admin/users/buyers` | Workspace | WorkspacePage + DataTable | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |
| `/admin/users/sellers` | Workspace | WorkspacePage + DataTable | بله | مشترک | loading | خیر (نیاز به ورود) | خیر |

## جمع‌بندی

- کل صفحات ثبت‌شده: ۱۰۵
- صفحاتی که Layout و توکن‌های مشترک روی آن‌ها اعمال است: ۱۰۵
- صفحاتی که واقعاً در مرورگر بررسی شدند: ۵ (`/`، `/products`، `/login`، `/cart`، `/not-found`/404)
- صفحات باقی‌مانده برای بررسی بصری: ۱۰۰ صفحه (به‌ویژه داشبوردهای نیازمند ورود)
- مسیرهای تست‌شده با HTTP: ۲۹ مسیر (شامل ریدایرکت‌های دسترسی و ۴۰۴)
