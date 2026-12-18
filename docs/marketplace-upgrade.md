# JAYVA marketplace upgrade checklist

The local branch preserves the existing React/Vite storefront, Express API, Supabase data model, role-specific workspaces, seller commission policy, and cash-on-delivery order flow. Deployment and production database changes are deferred.

## Audit baseline

| Area | Current implementation | Findings |
|---|---|---|
| Storefront | Home, categories, catalog, search, product, cart and checkout | Oversized account screens and hero; packed navigation; promoted results repeated across home; search options were pointer-oriented; API mode initially displayed demo catalog |
| Authentication | Separate buyer and seller pages, admin login, shared Supabase identity and session | Checkout sign-in returned to account page; reset emails lacked a password-entry destination; verify live email settings in staging |
| Customer | Order history, status timeline, wishlist, profiles, cancellations and returns | Saved delivery addresses, preferences, support and reorder are pending |
| Seller | Registration and approval, products, orders, returns, earnings, settings and public store | Per-variant inventory, import/export, review handling and expanded analytics are pending |
| Admin | Products, categories, buyers, shops, returns, orders, payments, payouts and settings | Moderation workflows, audit history, fine-grained roles and campaign tools need a focused review |
| Express API | Role middleware, storefront reads and buyer/seller/admin routes | Checkout needs strict input validation and safe replay; use staging authorization tests to review all role boundaries |
| Supabase | Profiles, catalog, shops, orders/items, returns, wishlist, payouts, settings and policies | Existing order RPC locks stock and recalculates totals. Retry wrapper adds an explicit request key. No production policy changes applied |

## Phase 1 · Responsive foundation

- [x] Compact account chooser, buyer/seller authentication, hero, section headings, category tiles and product cards.
- [x] Darker accent and alert text on light backgrounds, visible focus, and reduced-motion-safe catalog hover.
- [x] Remove duplicate mobile search and simplify the promotion band.
- [ ] Review remaining admin, seller and customer screens for compact layouts, contrast and keyboard behavior.
- [ ] Complete logo, footer, mobile drawer, navigation menus and keyboard focus trapping audit.

## Phase 2 · Storefront and checkout

- [x] Keyboard search suggestions, recent searches, typo tolerance and relevance ordering.
- [x] Twenty-four item result pages and one labeled sponsored placement on default catalog/search ordering.
- [x] Checkout sign-in return, password visibility and a reset-password screen.
- [x] Separate catalog loading, empty, failure and demo states. Keep checkout unavailable in demo mode.
- [x] Validate checkout input in Express and implement a transaction-scoped checkout retry key in the local migration.
- [ ] Verify real buyer, seller and admin sessions, Google login if configured, email verification and recovery with staging credentials.
- [ ] Add server-side catalog pagination and filtering across the full inventory. This pass pages the bounded catalog returned by the existing API.
- [ ] Add quick view, comparison, expanded filters and measured newest/popularity/best-selling sorting.
- [ ] Add variant records and SKU stock, actual specifications, video support, verified reviews, Q&A and stock notifications.
- [x] Group cart lines by seller, show free-delivery progress and move items to an existing wishlist.
- [x] Reorder from order details using current prices, stock and size requirements. Unavailable lines are skipped and reported.
- [ ] Add guest-cart merging, address book, shipping zones, invoices and customer support.

## Phase 3 · Seller, admin and database

- [x] Add low-stock and sold-out counts and filters. Seller listing changes wait for server acknowledgment and use the returned listing in API mode.
- [ ] Add CSV import/export, SKU-level inventory, seller analytics, payout requests, product/media moderation and approval history.
- [ ] Add permissions matrix, audit logs, CMS banner management, coupon administration and financial reporting.
- [ ] Test RLS by role, storage policies, policy performance and migration rollback on staging data before applying changes.

## Phase 4 · Orders, logistics and marketing

- [ ] Add real shipping events, multi-seller shipments, shipping charges by zone, courier callbacks, documents and notification preferences.
- [x] Add admin-controlled homepage Flash Deals with stored start/end times in Pakistan time. The timer changes promotional placement and does not modify item prices.
- [ ] Add time-limited pricing, coupons, bundles and loyalty services.
- [ ] Add customer retention campaigns and configure authorized email, SMS or WhatsApp providers.

## Phase 5 · AI, accessibility, SEO, PWA and performance

- [x] Lazy-load account, seller and admin route modules through a shared Suspense boundary.
- [ ] Add server-backed AI assistant, seller content assistance, recommendation pipeline and image search when configured. Keep unfinished AI controls out of the UI.
- [ ] Add canonical URLs, validated structured data and a sitemap based on published catalog records.
- [ ] Add an installable manifest and offline fallback with private pages and checkout kept outside offline caches.
- [ ] Measure LCP, INP, CLS and Lighthouse on staging before claiming performance targets.

## Phase 6 · Verification and release readiness

- [x] Add search and checkout validation tests, a local PostgreSQL retry test and a build/test CI workflow.
- [x] Defer Supabase session restoration until the auth callback releases its lock and ignore obsolete session reads. Verify in staging with real role accounts.
- [x] Prepare and test a profile identity migration that protects email and account capability flags while allowing ordinary profile name edits.
- [ ] Add browser regression automation for account roles, catalog filters, cart, checkout and responsive breakpoints.
- [ ] Complete dependency and role audit, monitors, logging and deployment rollback rehearsal.

## Checkout migration and staging order

1. Back up staging and verify that its current schema contains the existing COD order RPC.
2. Apply `supabase/migrations/20261218000001_checkout_retry.sql` before switching staging API and client to this version. The wrapper adds a private request table and delegates all stock and price calculations to the existing RPC. No existing order rows are rewritten.
   Apply `supabase/migrations/20261218000002_guard_profile_identity.sql` next. It adds a profile update trigger without rewriting existing records.
3. Add the exact staging reset-password URL to Supabase Auth redirect settings. Verify signup, recovery, roles and a complete COD order with test accounts. Verify that a replay returns the same order number.
4. Use `CORS_ORIGIN`, `VITE_API_URL` and the existing Supabase variables for staging. Keep service-role secrets server-side. Leave online payments disabled until an actual provider integration is verified.
5. For rollback, revert the client and API first. The previous order RPC still works. Preserve the retry table until the rollback is verified and a separate cleanup is approved.

Unit checks run with `node --test client/test/*.test.js server/test/*.test.js`. The database test accepts an absolute path to a local PGlite entry point through `JAYVA_PGLITE_MODULE`. CI installs it outside the app. The database test runs without production credentials.
