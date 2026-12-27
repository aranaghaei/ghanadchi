# Ghanadchi Frontend Implementation

Frontend architecture, route inventory, reusable components, backend integration boundary, and remaining work for `apps/web` (Next.js 16 App Router, TypeScript strict mode).

## 1. Scope and principles

- Persian-only user-facing interface: `lang="fa"`, `dir="rtl"`, Vazirmatn variable font (`public/fonts/Vazirmatn-Variable.woff2`), Iranian Toman currency, Jalali calendar via `Intl.DateTimeFormat("fa-IR-u-ca-persian")`, Iranian mobile and postal code formats.
- Brand tokens preserved from the original UI in `apps/web/src/app/globals.css`: `--brand: #6d28d9`, `--brand-dark: #4c1d95`, `--brand-light: #ede9fe`.
- Page-first structure: every route has its own `page.tsx` entry plus page-level `_components` where interaction is needed; shared primitives live in `components/ui`, `components/layout`, `components/marketplace`, and `components/workspace`.
- Styling is split into scoped CSS Modules (no single global mega-stylesheet); `globals.css` contains tokens, resets, base typography, and utility helpers only.
- Server Components by default; `"use client"` is used only for interactive forms, filters, local demo state, and accessible disclosure widgets.
- No backend endpoint is invented or called unless implemented. Only `/health` exists in `apps/api` today. All catalogue, metric, order, and account data shown in the UI is explicitly disclosed demo data.

## 2. Directory layout

| Path | Purpose |
| --- | --- |
| `apps/web/src/app/layout.tsx` | Root HTML (`fa`, `rtl`), Vazirmatn font, metadata, `DemoStoreProvider` |
| `apps/web/src/app/(public)/` | Public marketplace, catalogue, information, and supplier registration pages |
| `apps/web/src/app/(commerce)/` | Cart, checkout, order confirmation |
| `apps/web/src/app/(auth)/` | Login, registration, OTP verification, password recovery/reset |
| `apps/web/src/app/(workspace)/buyer/` | Buyer workspace (16 routes) |
| `apps/web/src/app/(workspace)/seller/` | Supplier workspace (23 routes) |
| `apps/web/src/app/(workspace)/admin/` | Administration workspace (25 routes) |
| `apps/web/src/app/not-found.tsx`, `error.tsx` | Root Persian 404 and error boundaries |
| `apps/web/src/components/ui/` | Shared UI primitives + `ui.module.css` |
| `apps/web/src/components/layout/` | Public/commerce/auth/workspace shells, header, footer + `layout.module.css` |
| `apps/web/src/components/marketplace/` | Catalogue cards, tables, product parts + `marketplace.module.css` |
| `apps/web/src/components/workspace/` | `WorkspacePage` blueprint renderer + `workspace.module.css` |
| `apps/web/src/lib/api/` | `contracts.ts`, `client.ts`, `endpoints.ts` (integration boundary) |
| `apps/web/src/lib/format/persian.ts` | Digits, Toman, Jalali dates, Iranian phone/postal formatting, `DEMO_NOTICE` |
| `apps/web/src/lib/validation/iranian.ts` | Iranian mobile, postal code, and national ID validation |
| `apps/web/src/lib/mock/` | Isolated demo catalog (`catalog.ts`) and workspace records (`workspace.ts`) |
| `apps/web/src/lib/nav/routes.ts` | Single source of truth for public, buyer, seller, and admin navigation |
| `apps/web/src/lib/state/demo-store.tsx` | Browser-local (`localStorage`) cart, favorites, and compare state |

## 3. Complete route inventory

93 static `page.tsx` entries plus 4 dynamic `[slug]` templates (31 generated demo detail pages) produce 127 prerendered pages in `next build`.

### Public — `(public)` (21 entries)

| Route | File |
| --- | --- |
| `/` | `(public)/page.tsx` |
| `/marketplace` | `(public)/marketplace/page.tsx` |
| `/products` | `(public)/products/page.tsx` |
| `/products/[slug]` | `(public)/products/[slug]/page.tsx` |
| `/search` | `(public)/search/page.tsx` |
| `/advanced-search` | `(public)/advanced-search/page.tsx` |
| `/categories` | `(public)/categories/page.tsx` |
| `/categories/[slug]` | `(public)/categories/[slug]/page.tsx` |
| `/brands` | `(public)/brands/page.tsx` |
| `/brands/[slug]` | `(public)/brands/[slug]/page.tsx` |
| `/suppliers` | `(public)/suppliers/page.tsx` |
| `/suppliers/[slug]` | `(public)/suppliers/[slug]/page.tsx` |
| `/compare` | `(public)/compare/page.tsx` |
| `/how-it-works` | `(public)/how-it-works/page.tsx` |
| `/about` | `(public)/about/page.tsx` |
| `/contact` | `(public)/contact/page.tsx` |
| `/faq` | `(public)/faq/page.tsx` |
| `/help` | `(public)/help/page.tsx` |
| `/terms` | `(public)/terms/page.tsx` |
| `/privacy` | `(public)/privacy/page.tsx` |
| `/seller/register` | `(public)/seller/register/page.tsx` |

Interactive public helpers: `(public)/_components/HomeSections.tsx`, `(public)/marketplace/_components/MarketplaceFlow.tsx`, `(public)/products/_components/ProductCatalogClient.tsx`, `(public)/products/[slug]/_components/ProductPurchasePanel.tsx`, `(public)/products/[slug]/_components/ProductDetailTabs.tsx`, `(public)/search/_components/SearchResultsClient.tsx`, `(public)/advanced-search/_components/AdvancedSearchClient.tsx`, `(public)/categories/[slug]/_components/CategoryProducts.tsx`, `(public)/suppliers/_components/SupplierDirectory.tsx`, `(public)/compare/_components/CompareClient.tsx`, `(public)/contact/_components/ContactForm.tsx`, `(public)/seller/register/_components/SellerRegisterForm.tsx`, `(public)/faq/_components/FaqAccordion.tsx`.

### Commerce — `(commerce)` (3 entries)

| Route | File |
| --- | --- |
| `/cart` | `(commerce)/cart/page.tsx` |
| `/checkout` | `(commerce)/checkout/page.tsx` |
| `/order-confirmation` | `(commerce)/order-confirmation/page.tsx` |

Scoped styles: `(commerce)/commerce.module.css`; interactive helpers: `(commerce)/cart/_components/CartClient.tsx`, `(commerce)/checkout/_components/CheckoutClient.tsx`. Checkout validates Iranian inputs locally and explicitly states that no order is placed or payment is taken.

### Authentication — `(auth)` (5 entries)

| Route | File |
| --- | --- |
| `/login` | `(auth)/login/page.tsx` |
| `/register` | `(auth)/register/page.tsx` |
| `/verify-otp` | `(auth)/verify-otp/page.tsx` |
| `/forgot-password` | `(auth)/forgot-password/page.tsx` |
| `/reset-password` | `(auth)/reset-password/page.tsx` |

Shared client forms and local-only validation: `(auth)/_components/AuthForms.tsx` with `(auth)/auth.module.css` and `components/layout/AuthShell.tsx`. OTP and recovery forms do not claim a real code was sent.

### Buyer workspace — `(workspace)/buyer` (16 entries)

`/buyer`, `/buyer/orders`, `/buyer/payments`, `/buyer/invoices`, `/buyer/favorites`, `/buyer/compare`, `/buyer/profile`, `/buyer/profile/personal`, `/buyer/profile/business`, `/buyer/organizations`, `/buyer/addresses`, `/buyer/messages`, `/buyer/notifications`, `/buyer/support`, `/buyer/security`, `/buyer/settings` — each under `(workspace)/buyer/<route>/page.tsx`.

Interactive helpers: `_components/FavoritesClient.tsx`, `_components/ProfileForms.tsx` (personal, business, address, security, settings forms with local-only validation).

### Supplier workspace — `(workspace)/seller` (23 entries)

`/seller`, `/seller/profile`, `/seller/company`, `/seller/verification`, `/seller/products`, `/seller/categories`, `/seller/inventory`, `/seller/stock`, `/seller/pricing`, `/seller/wholesale-pricing`, `/seller/moq`, `/seller/bulk`, `/seller/orders`, `/seller/shipping`, `/seller/payments`, `/seller/reports/sales`, `/seller/reports/revenue`, `/seller/customers`, `/seller/messages`, `/seller/notifications`, `/seller/support`, `/seller/settings/store`, `/seller/settings/account` — each under `(workspace)/seller/<route>/page.tsx`.

Interactive helpers: `_components/SellerTools.tsx` (product editor with wholesale tiers, tier calculator, stock adjustment, bulk CSV template preview, store settings form). `/seller/register` is a public route; `/seller` is the workspace dashboard.

### Administration workspace — `(workspace)/admin` (25 entries)

`/admin`, `/admin/analytics`, `/admin/audit-logs`, `/admin/users`, `/admin/users/buyers`, `/admin/users/sellers`, `/admin/sellers/verification`, `/admin/organizations`, `/admin/products/moderation`, `/admin/categories`, `/admin/brands`, `/admin/orders`, `/admin/payments`, `/admin/transactions`, `/admin/refunds`, `/admin/shipping`, `/admin/promotions`, `/admin/coupons`, `/admin/support`, `/admin/disputes`, `/admin/reviews`, `/admin/notifications`, `/admin/settings`, `/admin/access-control`, `/admin/roles` — each under `(workspace)/admin/<route>/page.tsx`.

Interactive helpers: `_components/AdminTools.tsx` (local-only verification queue preview, platform settings form).

## 4. Reusable components

- `components/ui/Button.tsx`: `Button`, `LinkButton`, `buttonClasses` (variants: primary, secondary, accent, ghost; sizes: sm, md, lg).
- `components/ui/Surface.tsx`: `Card`, `SectionHeading`, `PageTitle`, `StatTile`, `Alert`, `DemoNotice`.
- `components/ui/Feedback.tsx`: `Badge`, `StatusBadge`, `EmptyState`, `ErrorState`, `LoadingState`, `PriceDisplay`.
- `components/ui/Form.tsx`: `Field`, `Input`, `Select`, `Textarea`, `SearchField`.
- `components/ui/Navigation.tsx`: `Breadcrumbs`, `Pagination`, `Tabs`.
- `components/ui/Overlay.tsx`: accessible `Modal` and `Drawer` (Escape key, ARIA roles, backdrop close).
- `components/layout/`: `PublicShell`, `CommerceShell`, `AuthShell`, `WorkspaceShell`, `PublicHeader`, `PublicFooter`.
- `components/marketplace/`: `ProductCard`, `CategoryCard`, `BrandCard`, `SupplierCard`, `WholesaleTierTable`, `SpecificationList`, `ProductGallery`, `DataTable`, `FilterableTable`.
- `components/workspace/WorkspacePage.tsx`: typed `WorkspaceBlueprint` renderer supporting `table`, `detail`, `list`, `guide`, `chart`, and `steps` panels; used by all 64 workspace routes so each route has distinct Persian content without duplicated markup.

Scoped CSS Modules: `components/ui/ui.module.css`, `components/layout/layout.module.css`, `components/marketplace/marketplace.module.css`, `components/workspace/workspace.module.css`, `(public)/home-page.module.css`, `(public)/public-pages.module.css`, `(public)/marketplace/marketplace-page.module.css`, `(public)/products/product-list-page.module.css`, `(public)/products/[slug]/product-details-page.module.css`, `(public)/search/search-results-page.module.css`, `(auth)/auth.module.css`, `(commerce)/commerce.module.css`.

## 5. Demo boundary and data flow

- `lib/mock/catalog.ts`: 12 products, 8 categories, 6 brands, 5 suppliers, plus `demoCatalogSlugs()` used by `generateStaticParams` on the 4 dynamic public routes.
- `lib/mock/workspace.ts`: demo addresses, orders, notifications, tickets, and role metrics.
- `lib/state/demo-store.tsx`: browser-local cart, favorites, and compare lists persisted to `localStorage` under a single namespaced key; no network calls.
- `DemoNotice` is rendered on every data-driven page and form that relies on demo data. Checkout, OTP, seller verification, support tickets, and moderation tools never simulate successful transactions or backend state changes.
- `lib/api/client.ts` provides `apiFetch` and typed request helpers for when endpoints become available; `lib/api/endpoints.ts` marks every capability except `/health` as `implemented: false`.

## 6. Missing backend integrations

`apps/api/src/app.module.ts` currently registers only the health module. The following capabilities in `lib/api/endpoints.ts` must be implemented server-side before wiring real data:

1. Authentication: `/auth/otp/request`, `/auth/otp/verify`, `/auth/recovery`, `/auth/session` (plus JWT/session storage, role guards, and route protection).
2. Catalogue: `/catalog/products`, `/catalog/products/:slug`, `/catalog/categories`, `/catalog/brands`, `/catalog/suppliers`, `/catalog/search` (filters, sort, comparison, pricing tiers).
3. Buyer: `/buyer/profile`, `/buyer/addresses`, `/buyer/cart`, `/buyer/orders`, `/buyer/payments`, `/buyer/favorites`, `/buyer/tickets`.
4. Supplier: `/seller/onboarding`, `/seller/products`, `/seller/inventory`, `/seller/pricing`, `/seller/orders`, `/seller/reports`.
5. Administration: `/admin/users`, `/admin/verification`, `/admin/moderation`, `/admin/orders`, `/admin/finance`, `/admin/settings`.
6. Supporting infrastructure: payment gateway and settlement, shipping carriers and Jalali-aware logistics, file/image upload and CSV import, notifications (SMS/email), audit logging, and role/permission management.

Once implemented, replace demo imports with typed `apiFetch` calls, add loading/error boundaries and authentication guards on `(workspace)` layouts, and remove `DemoNotice` from connected pages.

## 7. Verification and QA

Commands (PowerShell requires `pnpm.cmd`):

```powershell
pnpm.cmd --filter web exec next typegen
pnpm.cmd --filter web exec tsc --noEmit
pnpm.cmd --filter web lint
pnpm.cmd --filter web build
```

All four pass on the current tree; `next build` prerenders 127 static pages with zero type or lint errors.

QA checks completed:

- Every static `href` in `apps/web/src` resolves to an existing route or one of the 4 dynamic `[slug]` templates (0 broken internal links).
- Route inventory in `lib/nav/routes.ts` matches the built route set.
- No CJK characters and no stray Latin words in Persian UI copy (developer metadata title template and CSV delimiter syntax excluded).
- Responsive system spans small mobile (≤383px), mobile (≤639px), phablet/tablet (640–1023px), desktop (1024–1439px), and wide desktop (≥1440px): fluid type and spacing tokens, safe-area gutters (`--gutter`), viewport overflow guards, touch-friendly controls (`font-size: 1rem` to prevent iOS zoom, ≥2.5rem targets on coarse pointers), scrollable toolbars/tables, single-column action rows and stacked bar-chart rows on small screens, and sticky panels only on desktop.
- Header navigation collapses into an accessible mobile menu; secondary header CTAs move into the drawer on mobile, and workspace topbar links move into the workspace drawer.
- Layout geometry verified in a real browser at 320, 360, 375, 414, 768, 1024, 1440, and 1920px across public, auth, commerce, and workspace routes: no document-level horizontal overflow or clipping.
- Semantic landmarks (`header`, `nav`, `main`, `footer`), labelled form fields, `aria-current`, `aria-expanded`, `aria-live`, and visible focus styles.

## 8. Remaining tasks

- Wire real API endpoints listed in section 6 once `apps/api` exposes them, starting with authentication and session guards for all workspace routes.
- Add end-to-end tests for checkout, OTP, and role-based access after backend availability.
- Replace demo images/placeholders with supplier-provided assets and an approved media pipeline.
- Add localization infrastructure only if non-Persian locales become a product requirement (current scope is Persian RTL only).
