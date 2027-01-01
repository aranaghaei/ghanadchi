# ممیزی وضعیت داده و اتصال صفحات (Page Data Status Audit)

**تاریخ:** ۱۴۰۵/۱۰/۱۱ (2027-01-01)
**دامنه:** تمام ۱۰۵ صفحه `page.tsx` در `apps/web/src/app`
**روش:** بررسی مستقیم کد صفحه و کامپوننت‌های وابسته، تطبیق endpointهای فراخوانی‌شده با کنترلرهای `apps/api/src/modules`، و بررسی وجود تست‌های سرتاسری در مخزن.

## ۱. تعریف سطوح

| سطح | عنوان | معیار |
| --- | --- | --- |
| ۱ | فقط رابط کاربری (UI_ONLY) | داده ثابت/نمونه/محلی؛ یا فرمی که فقط اعتبارسنجی محلی دارد و چیزی ذخیره نمی‌کند؛ یا صفحه اطلاع‌رسانی/حقوقی. |
| ۲ | متصل به API (API_CONNECTED) | داده واقعی از API خوانده می‌شود، اما صفحه عملیات نوشتن (ایجاد/تغییر/حذف) روی پایگاه داده ندارد. |
| ۳ | متصل به پایگاه داده و دارای عملیات واقعی | خواندن از API + حداقل یک عملیات واقعی ثبت/تغییر/حذف که در پایگاه داده ذخیره می‌شود. |
| ۴ | تست‌شده در یک فرایند واقعی کسب‌وکار | شواهد اجرای سرتاسری یک سناریوی کسب‌وکار (سفارش، پرداخت، ارسال و…) روی صفحه و پایگاه داده. |

## ۲. خلاصه نتیجه

| سطح | تعداد صفحه | سهم |
| --- | ---: | ---: |
| ۱ — فقط رابط کاربری | ۴۱ | ۳۹٪ |
| ۲ — متصل به API (فقط خواندن) | ۲۱ | ۲۰٪ |
| ۳ — متصل به پایگاه داده با عملیات واقعی | ۴۲ | ۴۰٪ |
| ریدایرکت (بدون صفحه مستقل) | ۱ | ۱٪ |
| ۴ — تست‌شده در فرایند واقعی کسب‌وکار | ۰ | ۰٪ |
| **جمع** | **۱۰۵** | **۱۰۰٪** |

**نکته مهم درباره سطح ۴:** پوشه `tests/` خالی است و در مخزن هیچ تست سرتاسری یا شواهد اجرای یک فرایند کامل کسب‌وکار روی رابط کاربری وجود ندارد. تست‌های موجود فقط unit test سرویس‌های API هستند. بنابراین هیچ صفحه‌ای در سطح ۴ قرار نمی‌گیرد و نباید هیچ بخشی از پروژه «تکمیل‌شده در فرایند واقعی» گزارش شود.

**هشدار درباره مستند قدیمی:** فایل `docs/frontend-implementation.md` هنوز می‌گوید فقط `/health` در API وجود دارد و همه داده‌ها نمایشی است. این نوشته با کد فعلی هم‌خوان نیست؛ این ممیزی مبنای به‌روز وضعیت است.

## ۳. صفحات دارای داده نمایشی یا محلی (سطح ۱) — اولویت تبدیل

این ۳۰ صفحه داده نمایشی/محلی واقعی نشان می‌دهند (نه صفحه اطلاع‌رسانی ساده) و باید به API واقعی وصل شوند:

| مسیر | منبع داده فعلی | توضیح |
| --- | --- | --- |
| `/` | `DEMO_CATEGORIES`، `DEMO_PRODUCTS`، `DEMO_SUPPLIERS` | صفحه اصلی و محصولات ویژه |
| `/marketplace` | متن و آمار ثابت | آمار «۸ دسته، ۱۲ کالا، ۵ تأمین‌کننده» نمایشی |
| `/search` | `DEMO_*` | جست‌وجوی محصولات در حافظه مرورگر |
| `/advanced-search` | `DEMO_*` | جست‌وجوی پیشرفته نمایشی |
| `/brands` | `DEMO_BRANDS` | فهرست برندها |
| `/brands/[slug]` | `DEMO_BRANDS`، `DEMO_PRODUCTS` | جزئیات برند |
| `/suppliers` | `DEMO_SUPPLIERS` | فهرست تأمین‌کنندگان |
| `/suppliers/[slug]` | `DEMO_SUPPLIERS`، `DEMO_PRODUCTS` | جزئیات تأمین‌کننده |
| `/categories/[slug]` | `DEMO_CATEGORIES`، `DEMO_PRODUCTS` | محصولات دسته (فهرست دسته‌ها `/categories` واقعی است) |
| `/compare` | `DEMO_PRODUCTS` + `localStorage` | مقایسه محصولات |
| `/buyer/compare` | همان `CompareClient` | مقایسه در فضای خریدار |
| `/buyer/favorites` | `localStorage` (demo-store) | علاقه‌مندی‌ها روی سرور ذخیره نمی‌شود |
| `/buyer/settings` | فرم محلی `SettingsForm` | تنظیمات ذخیره نمی‌شود |
| `/seller/customers` | فهرست نمونه ثابت | به سفارش‌ها/خریداران واقعی وصل نیست |
| `/seller/moq` | `DEMO_PRODUCTS` | حداقل سفارش نمایشی |
| `/seller/wholesale-pricing` | `DEMO_PRODUCTS` + محاسبه‌گر محلی | قیمت‌گذاری عمده نمایشی |
| `/seller/profile` | داده نمونه + فرم محلی | پروفایل فروشگاه ذخیره نمی‌شود |
| `/seller/company` | داده نمونه ثابت | اطلاعات شرکت نمایشی |
| `/seller/verification` | داده نمونه ثابت | وضعیت پذیرش نمایشی |
| `/seller/settings/store` | فرم محلی | تنظیمات فروشگاه ذخیره نمی‌شود |
| `/seller/bulk` | تجزیه CSV محلی | هیچ فایلی ارسال نمی‌شود |
| `/seller/reports/sales` | اعداد نمونه ثابت | گزارش فروش نمایشی |
| `/seller/reports/revenue` | اعداد نمونه ثابت | تحلیل درآمد نمایشی |
| `/admin/analytics` | گردش مالی/کاربران نمونه | تحلیل مدیریتی نمایشی |
| `/admin/brands` | `DEMO_BRANDS`، `DEMO_PRODUCTS` | مدیریت برندها نمایشی |
| `/admin/coupons` | نمونه ثابت | کوپن‌ها غیرفعال و نمایشی |
| `/admin/disputes` | پرونده‌های نمونه ثابت | اختلافات نمایشی |
| `/admin/promotions` | کمپین‌های نمونه ثابت | کمپین‌ها نمایشی |
| `/admin/reviews` | نظرات نمونه ثابت | بازبینی نظرات نمایشی |
| `/admin/settings` | فرم محلی `PlatformSettingsForm` | تنظیمات پلتفرم ذخیره نمی‌شود |

> ۱۱ صفحه دیگر سطح ۱، صفحات اطلاع‌رسانی/حقوقی/خطا هستند: `/about`، `/contact`، `/faq`، `/help`، `/how-it-works`، `/privacy`، `/terms`، `/seller/register`، `/access-denied`، `/session-expired`، `/suspended`.

## ۴. فهرست کامل صفحات

### ۴.۱ عمومی — ۲۱ صفحه

| مسیر | سطح | شاهد / توضیح |
| --- | :---: | --- |
| `/` | ۱ | `HomeSections` از `lib/mock/catalog` استفاده می‌کند (دسته‌ها، محصولات ویژه، تأمین‌کنندگان). |
| `/marketplace` | ۱ | متن ثابت و آمار نمایشی. |
| `/products` | ۲ | `GET /catalog/products`؛ فقط خواندن. |
| `/products/[slug]` | ۳ | `GET /catalog/products/:slug` + افزودن به سبد با `POST /buyer/cart/items`. |
| `/search` | ۱ | جست‌وجو روی `DEMO_*` در مرورگر. |
| `/advanced-search` | ۱ | فیلتر روی `DEMO_*`. |
| `/categories` | ۲ | `GET /catalog/categories` (کش ۶۰ ثانیه)؛ فقط خواندن. |
| `/categories/[slug]` | ۱ | `DEMO_CATEGORIES` و `DEMO_PRODUCTS`. |
| `/brands` | ۱ | `DEMO_BRANDS`. |
| `/brands/[slug]` | ۱ | `DEMO_BRANDS` و `DEMO_PRODUCTS`. |
| `/suppliers` | ۱ | `DEMO_SUPPLIERS`. |
| `/suppliers/[slug]` | ۱ | `DEMO_SUPPLIERS` و `DEMO_PRODUCTS`. |
| `/compare` | ۱ | `DEMO_PRODUCTS` + `localStorage`. |
| `/how-it-works` | ۱ | محتوای ثابت. |
| `/about` | ۱ | محتوای ثابت. |
| `/contact` | ۱ | فرم فقط اعتبارسنجی محلی؛ ارسالی به سرور ندارد. |
| `/faq` | ۱ | محتوای ثابت. |
| `/help` | ۱ | محتوای ثابت. |
| `/terms` | ۱ | محتوای ثابت. |
| `/privacy` | ۱ | محتوای ثابت. |
| `/seller/register` | ۱ | `SellerRegisterForm` فقط اعتبارسنجی محلی؛ داده ذخیره نمی‌شود. |

### ۴.۲ خرید و پرداخت (Commerce) — ۳ صفحه

| مسیر | سطح | شاهد / توضیح |
| --- | :---: | --- |
| `/cart` | ۳ | `GET/PATCH/DELETE /buyer/cart` و آیتم‌ها. |
| `/checkout` | ۳ | پیش‌نمایش، ایجاد سفارش `POST /buyer/checkout` و شروع پرداخت `POST /payments/orders/:orderId/checkout`. |
| `/order-confirmation` | ۲ | `GET /buyer/orders/:id`؛ فقط خواندن. |

### ۴.۳ احراز هویت — ۱۲ صفحه (+ دو صفحه ورود مدیریت)

| مسیر | سطح | شاهد / توضیح |
| --- | :---: | --- |
| `/login` | ۳ | `POST /auth/login` و نشست واقعی. |
| `/register` | ۳ | `POST /auth/register` و OTP. |
| `/verify-otp` | ۳ | `POST /auth/otp/verify`. |
| `/forgot-password` | ۳ | `POST /auth/password/forgot`. |
| `/reset-password` | ۳ | `POST /auth/password/reset`. |
| `/mfa/challenge` | ۳ | `POST /auth/mfa/challenge`. |
| `/mfa/enroll` | ۳ | `POST /auth/mfa/enroll` و تأیید. |
| `/mfa/recovery` | ۳ | `POST /auth/mfa/challenge` با کد بازیابی. |
| `/select-workspace` | ۲ | `GET /auth/me`؛ انتخاب فضا فقط مسیردهی است. |
| `/access-denied` | ۱ | صفحه ثابت با لینک. |
| `/session-expired` | ۱ | صفحه ثابت با لینک. |
| `/suspended` | ۱ | صفحه ثابت با لینک. |
| `/admin/login` | ۳ | همان فرم ورود با `POST /auth/login`. |
| `/admin/mfa` | ۳ | `POST /auth/mfa/challenge`. |

### ۴.۴ فضای خریدار — ۱۷ صفحه

| مسیر | سطح | شاهد / توضیح |
| --- | :---: | --- |
| `/buyer` | ۲ | `GET /buyer/profile`، `/buyer/orders`، `/buyer/support/tickets`، `/notifications`. |
| `/buyer/orders` | ۳ | `GET /buyer/orders` + لغو `POST /orders/:id/cancel`. |
| `/buyer/orders/[id]` | ۳ | `GET /buyer/orders/:id` + لغو سفارش. |
| `/buyer/payments` | ۲ | `GET /buyer/payments`. |
| `/buyer/invoices` | ۲ | `GET /buyer/invoices` و `/buyer/invoices/:orderId`. |
| `/buyer/profile` | ۲ | `GET /buyer/profile`. |
| `/buyer/profile/personal` | ۳ | `PATCH /auth/me/profile`. |
| `/buyer/profile/business` | ۳ | `PATCH /buyer/profile/business`. |
| `/buyer/organizations` | ۲ | `GET /organizations`. |
| `/buyer/addresses` | ۳ | `GET/POST/DELETE /buyer/addresses`. |
| `/buyer/messages` | ۲ | `TicketInbox`؛ `GET /buyer/support/tickets`. |
| `/buyer/notifications` | ۳ | `GET /notifications` + `POST /notifications/:id/read` و `read-all`. |
| `/buyer/support` | ۳ | `SupportCenter`؛ ایجاد تیکت، پاسخ، پیوست و بستن (`/buyer/support/tickets`). |
| `/buyer/security` | ۳ | `AccountSecurityPanel`؛ MFA، نشست‌ها، تغییر گذرواژه (`/auth/*`). |
| `/buyer/favorites` | ۱ | `localStorage` (demo-store)؛ ارسال به سرور ندارد. |
| `/buyer/compare` | ۱ | `DEMO_PRODUCTS` + `localStorage`. |
| `/buyer/settings` | ۱ | `SettingsForm` فقط محلی؛ ذخیره نمی‌شود. |

### ۴.۵ فضای تأمین‌کننده — ۲۳ صفحه

| مسیر | سطح | شاهد / توضیح |
| --- | :---: | --- |
| `/seller` | ۲ | `GET /seller/products`، `/seller/orders`، `/seller/payments`. |
| `/seller/products` | ۳ | `SellerProductManager`؛ ایجاد/ویرایش کالا، تصویر، ویژگی، انتشار و توقف (`/seller/products`). |
| `/seller/categories` | ۲ | `GET /catalog/categories` (فقط خواندن). |
| `/seller/inventory` | ۳ | `GET /seller/inventory` + `POST /seller/inventory/adjustments`. |
| `/seller/stock` | ۳ | همان `SellerInventoryManager` در حالت فشرده؛ اصلاح موجودی. |
| `/seller/orders` | ۳ | `GET /seller/orders`، تغییر وضعیت، ثبت مرسوله و رهگیری. |
| `/seller/shipping` | ۳ | `GET /seller/shipments` + `POST /seller/shipments/:id/status`. |
| `/seller/payments` | ۳ | `GET /seller/payments` + `POST /seller/payments/payout-requests`. |
| `/seller/notifications` | ۳ | خواندن و علامت‌گذاری اعلان‌ها (`POST /notifications/...`). |
| `/seller/support` | ۳ | `SupportCenter` با `scope="seller"`. |
| `/seller/messages` | ۲ | `TicketInbox`؛ `GET /seller/support/tickets`. |
| `/seller/settings/account` | ۳ | `AccountSecurityPanel`؛ MFA و نشست‌های واقعی. |
| `/seller/customers` | ۱ | فهرست خریداران نمونه ثابت؛ به سفارش‌های واقعی وصل نیست. |
| `/seller/moq` | ۱ | `DEMO_PRODUCTS`. |
| `/seller/wholesale-pricing` | ۱ | `DEMO_PRODUCTS` + محاسبه‌گر محلی. |
| `/seller/profile` | ۱ | داده نمونه + `StoreSettingsForm` محلی. |
| `/seller/company` | ۱ | اطلاعات نمونه ثابت. |
| `/seller/verification` | ۱ | وضعیت و تاریخچه نمونه ثابت. |
| `/seller/settings/store` | ۱ | `StoreSettingsForm` محلی؛ ذخیره نمی‌شود. |
| `/seller/bulk` | ۱ | `BulkCsvPreview` محلی؛ هیچ فایلی ارسال نمی‌شود. |
| `/seller/reports/sales` | ۱ | اعداد نمونه ثابت. |
| `/seller/reports/revenue` | ۱ | اعداد نمونه ثابت. |
| `/seller/pricing` | ریدایرکت | `redirect("/seller/products")`؛ به صفحه سطح ۳ می‌رود. |

### ۴.۶ فضای مدیریت — ۲۷ صفحه

| مسیر | سطح | شاهد / توضیح |
| --- | :---: | --- |
| `/admin` | ۲ | `GET /admin/dashboard`؛ آمار واقعی، فقط خواندن. |
| `/admin/orders` | ۲ | `GET /admin/orders` و `/admin/orders/:id`. |
| `/admin/payments` | ۲ | `GET /admin/payments/reconciliation`. |
| `/admin/transactions` | ۲ | `GET /admin/finance/transactions` و `/commissions`. |
| `/admin/shipping` | ۲ | `GET /admin/shipments`. |
| `/admin/access-control` | ۲ | `GET /admin/context`؛ نمای مجوزها. |
| `/admin/audit-logs` | ۲ | `GET /admin/audit-events`. |
| `/admin/users/buyers` | ۲ | `GET /admin/buyers`. |
| `/admin/organizations` | ۳ | `GET /admin/organizations` + `PATCH /admin/organizations/:id/status`. |
| `/admin/categories` | ۳ | `CategoryManager`؛ `POST/PATCH/DELETE /admin/categories`. |
| `/admin/products/moderation` | ۳ | `GET /admin/products` + `POST /admin/products/:id/review`. |
| `/admin/sellers/verification` | ۳ | `GET /admin/sellers/verifications` + `POST .../:id/review` و دانلود مدارک. |
| `/admin/users/sellers` | ۳ | `GET /admin/sellers` + `POST /admin/sellers/:storeId/status`. |
| `/admin/users` | ۳ | `UsersAdminPanel`؛ تغییر وضعیت، نقش و بازنشانی MFA. |
| `/admin/roles` | ۳ | `RolesAdminPanel`؛ `PATCH /admin/users/:id/role`. |
| `/admin/refunds` | ۳ | `RefundsAdminPanel`؛ ثبت/تأیید/رد بازگشت وجه با TOTP. |
| `/admin/finance/seller-settlements` | ۳ | ساخت تسویه آماده، علامت پرداخت و بررسی درخواست‌های تسویه. |
| `/admin/notifications` | ۳ | `NotificationsPanel`؛ علامت‌گذاری خوانده‌شده. |
| `/admin/support` | ۳ | `SupportCenter` با `scope="admin"`؛ پاسخ، یادداشت داخلی و تغییر وضعیت. |
| `/admin/security` | ۳ | `AccountSecurityPanel`؛ MFA و نشست‌ها. |
| `/admin/analytics` | ۱ | گردش مالی، کاربران و نمودارها همه نمونه ثابت‌اند. |
| `/admin/brands` | ۱ | `DEMO_BRANDS` و `DEMO_PRODUCTS`. |
| `/admin/coupons` | ۱ | جدول نمونه غیرفعال. |
| `/admin/disputes` | ۱ | پرونده‌های نمونه. |
| `/admin/promotions` | ۱ | کمپین‌های نمونه. |
| `/admin/reviews` | ۱ | نظرات نمونه. |
| `/admin/settings` | ۱ | `PlatformSettingsForm` محلی؛ ذخیره نمی‌شود. |

## ۵. جمع‌بندی برای جلوگیری از تصور اشتباه

- **۴۲ صفحه (۴۰٪)** عملیات واقعی روی پایگاه داده دارند، اما **هیچ‌کدام در یک فرایند کسب‌وکار سرتاسری تست نشده‌اند**.
- **۴۱ صفحه (۳۹٪)** هنوز فقط رابط کاربری هستند؛ از این میان ۳۰ صفحه داده نمایشی یا فرم محلی واقعی نشان می‌دهند.
- یک صفحه (`/seller/pricing`) فقط ریدایرکت است.
- صفحاتی که در درخواست به‌عنوان نمونه ذکر شدند، همگی در سطح ۱ هستند: صفحه اصلی و محصولات ویژه، جست‌وجوی محصولات، جست‌وجوی پیشرفته، فهرست برندها، فهرست تأمین‌کنندگان، مقایسه محصولات، مشتریان فروشنده، حداقل سفارش، قیمت‌گذاری عمده، گزارش‌های مدیریتی و تحلیل مدیریتی.
- عملیات مالی حساس مانند بازگشت وجه، تسویه فروشنده و تغییر وضعیت کاربران در سطح ۳ هستند (کد و API واقعی دارند)، ولی تا اجرای یک سناریوی کامل و تست‌شده نباید «تأییدشده» علامت بخورند.
- برای رسیدن به سطح ۴، باید حداقل یک سناریوی سرتاسری واقعی (ثبت‌نام/ورود → کاتالوگ → سبد → تسویه → پرداخت → سفارش فروشنده → ارسال → فاکتور → تسویه) با تست خودکار یا مستند اجرا شود.
