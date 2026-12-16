# JAYVA — Premium Marketplace

**Shop Smart. Live Better.**

JAYVA is a large-scale e-commerce marketplace for Pakistan: electronics, fashion, home & living, beauty, sports, mobile accessories, toys and automotive — quality-checked products, honest PKR prices, card payment only (test mode for now, no real charge).

> Complete three-role marketplace: **Buyers** shop, **Sellers** open and run their own shops, **Admin** — Main Admin `myjaanjunaidtayyab756@gmail.com` (protected, kabhi delete/demote nahi ho sakta) plus Admins he appoints — controls the platform (shop approval/suspension, minimum promoted percent, payout schedule). Roles are enforced strictly in the UI, the API and Supabase RLS — a seller can only ever access their own shop, products, orders and earnings.

## Stack

| Layer | Technology |
| --- | --- |
| Frontend | React + Vite + Tailwind CSS + React Router DOM + Lucide icons |
| Backend | Node.js + Express.js REST API |
| Database / Auth | Supabase (Postgres + Row Level Security + Auth) |
| Hosting | Vercel (two projects: client + server) |

Design: Warm Ivory `#FAF6EF`, Deep Emerald `#073B2E`, Warm Brass `#C6A15B`, Terracotta `#D96C47` (deals only), Sage `#E3EBE0`, Charcoal `#1C1A17`. Big JAYVA logo on the **left** everywhere. Serif display headings (Fraunces) + Inter body.

## Structure

```
jayva/
├── client/            React frontend (Vite)
│   ├── src/pages/     Home, Shop, ProductDetail, CartCheckout, Account, Admin, Seller
│   ├── src/admin/     Admin data layer (demo localStorage / API sync)
│   ├── src/seller/    Seller data layer (demo localStorage / API sync)
│   ├── src/components Layout (header/footer), ProductCard (equal-height)
│   ├── src/context/   StoreContext — cart, wishlist, orders, stock cap
│   └── src/data/      Built-in 32-product demo catalog + 6 demo shops
├── server/            Express API
│   ├── src/app.js     All REST endpoints
│   ├── src/stock.js   Exact stock-rule validation (+ tests)
│   └── api/index.js   Vercel serverless entry
└── supabase/
    ├── schema.sql     Tables, RLS, place_order / cancel_order RPCs
    └── seed.sql       9 categories (incl. Other), 32 products, 6 demo shops (idempotent)
```

## Run locally (demo mode — no accounts needed)

```bash
# Terminal 1 — API (demo catalog in memory)
cd server && npm install && npm run dev        # http://localhost:4000/api/health

# Terminal 2 — Frontend
cd client && npm install && npm run dev        # http://localhost:5173
```

With no env vars the frontend uses its built-in demo catalog and demo accounts (saved on-device). **Persistent login:** buyer, seller and Admin stay signed in across refresh and browser reopen (demo sessions in localStorage; Supabase sessions persisted with auto token refresh) — only Sign out ends a session, and route guards wait for session restore instead of bouncing to login. **Linked accounts:** one email may hold a buyer account AND a seller account (separate records, same password) — a single sign-in opens both sides, switching between My Account and the Seller Dashboard never asks for the password again, and Sign out ends both. Login/register responses carry `roles` + the linked side; `POST /api/auth/logout` kills the linked session. To make the frontend call the API, set `VITE_API_URL=http://localhost:4000` in `client/.env.local`.

### Frontend ↔ backend wiring (API mode)

With `VITE_API_URL` set, the storefront and Admin Panel run on the Express API; without it they use the built-in demo data / localStorage (demo fallback is explicit in code, never a silent mix):

| Feature | API mode | Demo mode (no `VITE_API_URL`) |
| --- | --- | --- |
| Products, categories, search, product detail | `GET /api/products`, `/api/categories`, `/api/settings` loaded into the store; search/filters run over that live catalog | Built-in 32-product catalog |
| Announcement bar + delivery pricing | From `GET /api/settings` (admin-editable fee / free-delivery threshold); order pricing on the server uses the same settings | Defaults: Rs. 250 fee, free over Rs. 5,000 |
| Place order | `POST /api/orders` — server enforces the exact stock rule (duplicate lines are aggregated first), totals are subtotal + delivery, catalog is refreshed after ordering so stock is never deducted twice | Local exact-stock check + session deduction |
| Newsletter | `POST /api/newsletter` | Saved on-device only |
| Wishlist + My Orders | `GET/POST/DELETE /api/wishlist`; buyer orders `GET /api/orders` (+ `?status=`/History), `GET /api/orders/:orderNumber`, `POST /api/orders/:orderNumber/cancel`, `GET/POST /api/returns` with buyer token/JWT (dusre buyer ka order = 403, buyer ko percent hisab nahi bheja jata) | localStorage + demo buyer seed orders/returns |
| Admin login / data | `POST /api/admin/login`, then `/api/admin/products`, `/orders`, `/customers`, `/settings`, `/stats`, `/categories`, `/shops` load; every mutation syncs back to the API with the admin token | Demo admin + localStorage |
| Seller centre | `POST /api/seller/register` + `/login`, then `/api/seller/stats`, `/products`, `/orders`, `/earnings`, `/shop` load; every mutation syncs with the seller token (bound to one shop) | Demo seller + localStorage; seller products merge into the storefront on-device |
| Public shops | `GET /api/shops`, `GET /api/shops/:slug`; suspended/vacation shops' products are hidden from the catalog | 6 built-in demo shops |

Server env (`server/.env`, see `server/.env.example`): `PORT=4000`, `CORS_ORIGIN=http://localhost:5173`, plus `SUPABASE_URL` / `SUPABASE_ANON_KEY` for real-database mode (leave empty for in-memory demo mode). Client env (`client/.env.local`, see `client/.env.example`): `VITE_API_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.

Verified locally in demo-API mode: stock unit tests, plus an end-to-end probe (health, 8 categories, 32 products, filters/search, sold-out and duplicate-line orders refused 409, valid order totals + exact stock deduction, newsletter, 401s without auth, admin login/stats/product+category CRUD/order status/cancel-restore-once/customers/settings, admin delivery fee reflected in order pricing). Supabase-mode behaviour (RLS policies, `place_order`/`cancel_order` RPCs under real auth, admin role checks) can only be proven against a live Supabase project after `schema.sql` + `seed.sql` are run there.

## Admin Panel

Open **`/admin/login`** (also linked as "Admin Panel" in the store footer). There is no public admin registration.

- **Demo mode** (no Supabase env): clearly-marked demo admin — email `admin@jayva.pk`, password `admin123`, or the one-tap "Enter Demo Admin" button. Changes persist in this browser's localStorage.
- **Supabase mode**: sign in with a real account whose `profiles.role = 'admin'` (see step 2.5 under Go live). Customer accounts are refused. The API re-checks the admin role on every `/api/admin/*` request; RLS enforces it in the database too. The `service_role` key is never used.

Admin sidebar (9): Dashboard / Platform Report, Shops / Sellers, Products, Categories, Orders, Customers, Payouts, **Payment Method**, Settings. Admin pages also include Login and Dashboard (**visitors aaj/7-din/total, total shops approved/pending/suspended, buyer accounts, seller accounts, total orders, total sales, platform percent income, pending payouts**, 14-day visitors+orders chart, 14-day sales chart, category performance, recent orders, stock alerts), Products (search/filter, add/edit/delete, stock quantity + Unlimited orders toggle, featured/trending/deal flags), Categories (add/edit/delete with product counts), Orders (status filter New/Processing/Shipped/Delivered/Cancelled counts ke saath, detail, status update, cancel par stock exactly once wapas + wajah, delivered cancel refuse, estimated delivery days, customer message), **Returns** (saari return/refund requests ka sirf record — view only; approve/reject/**Mark Refund Paid** sirf seller karta hai), Customers (orders, total spent — **Main Admin** Make Admin / Remove Admin / Delete kar sakta hai; Main Admin khud protected hai, koi usay delete/demote nahi kar sakta; dusre Admins admin roles/accounts nahi chhu sakte), **Sellers / Shops** (shop list with product counts + **per-shop visitors aaj/7-din/total aur product views**, approve / suspend / **reactivate / delete** — suspended shops' products hide immediately, delete se seller ka account + shop + saari listings khatam, pending payout forfeit (JAYVA payout nahi dega), login par English message: "You broke the platform rules, so JAYVA has deleted your account."), **Payouts** (kis seller ko kitna dena hai, due date, mark paid, payout history), **Payment Method** (Admin apna merchant/payment account set karta hai — account title, bank name, IBAN/account number, merchant ID; details save hoti hain lekin merchant gateway abhi connect nahi, card payment test mode status saaf dikhta hai; IBAN public settings mein kabhi nahi jata, sirf Admin-only table/API), Settings (store name, announcement, delivery fee, free-delivery threshold, card payment (test mode), contact info, **platform controls: minimum promoted percent default 3% + payout schedule daily/2days/weekly default weekly (one week after delivery)**).

## Seller Centre (shops)

Sellers open and run their own shops. **Buyer and seller accounts are separate records** — different registration, separate data — but the **same email may hold both** (same password): one sign-in opens both sides (linked session), role switching needs no second login, and Sign out ends both. A buyer-only email has no seller access until it opens a shop, and vice versa.

- **`/join`** (alias `/account-type`) — account-type chooser: one platform, two separate account types. Anyone creating an account first chooses **Buyer Account** (→ `/register`) or **Seller Account** (→ `/seller/register`), each card listing its benefits, with Sign in / Seller login links below. Header account link, mobile drawer, footer and mobile bottom-nav Account all lead here when signed out.
- **`/sell`** — premium Sell on JAYVA landing: benefits, 3 steps, promoted-percent example (Rs. 10,000 sale, 3% = Rs. 300 platform, Rs. 9,700 seller payout), platform rules (original products, accurate stock, on-time dispatch, fraud = suspension), FAQs.
- **`/seller/register`** — open a shop (shop name, owner, email, phone, city, category, description, rules agreement). Every new shop starts as `pending` (demo mode included) and the seller cannot add listings until Admin approves it — enforced in the UI, the API (403 `SHOP_NOT_APPROVED`) and Supabase RLS. Supabase mode creates a seller account (`profiles.role = 'seller'` / `is_seller` flag). A signed-in buyer may open a shop with the same email — the seller side is added to the same identity, so one sign-in opens both.
- **`/seller/login`** — seller sign-in. Demo mode: clearly-marked demo seller (TechBazaar PK) — email `seller@jayva.pk`, password `seller123`, or one-tap "Enter Demo Seller".
- **Seller pages (6)**: Dashboard (sales/orders/products/pending/low-stock, 14-day chart, recent orders, top products, shop health + verification), Products (own products only — CRUD, image preview, stock + Unlimited toggle, visible toggle, **promoted percent selector 3%/5%/10%/custom + listing rules agreement**; new products appear on the storefront and shop page, higher percent ranks on top with a Promoted label), Orders (tabs counts ke saath: **New / Processing / Shipped / Delivered / Cancelled**, only own items, status sirf aage New → Processing → Shipped → Delivered, New/Processing cancel wajah ke saath + stock wapas), **Returns** (apni shop ki return requests approve/reject + **Mark Refund Paid**, payout adjustment saaf), Earnings (available/pending/total earned/paid out, **per-order sale/katauti/net/payout date/status Pending → Available → Paid**, payout history, bank payout method — no real payment in demo), Shop Settings (identity, logo/banner, policies, vacation mode).
- **Public shop page `/shop/:slug`** — banner, logo, verified badge, rating, followers, follow button, equal-height product grid, delivery/returns policies. Product cards and detail pages show "Sold by <shop>" linking there. The 32 catalogue products belong to 6 demo shops (TechBazaar PK, Style Street, Ghar Decor, Glow & Grace, FitPak Sports, Bazaar Junction).
- **Strict roles everywhere**: no shop = no seller dashboard (UI gate); API seller token is bound to one shop — another seller's product edit/delete returns **403**, buyer/admin tokens on seller endpoints return **403**, no token **401**; Supabase RLS mirrors this (seller writes only own-shop products, reads only own order items/payouts, cannot change own shop status). Admin alone approves/suspends shops, sets the minimum promoted percent (default **3%**) and the payout schedule (default **2 din**). Sirf Main Admin (`myjaanjunaidtayyab756@gmail.com`) kisi ko Admin bana sakta hai, Admin se hata sakta hai aur account delete kar sakta hai; Main Admin ko koi delete/demote nahi kar sakta (UI + API 403 `MAIN_ADMIN_ONLY`/`MAIN_ADMIN_PROTECTED` + DB trigger/RLS).
- **Promoted percent model (eBay-style)**: har listing par seller khud percent select karta hai — platform minimum **3%** (Admin setting), seller 5%/10%/zyada de sakta hai. Zyada percent = product search/category/homepage mein top par (sold-out kabhi top par nahi), card par saaf **Promoted** label. Percent sirf sale par katega, upfront koi fee nahi. Example: Rs. 10,000 sale, 3% = Rs. 300 platform, Rs. 9,700 seller payout — schedule (daily/2days/weekly, default weekly — one week after delivery) par.


## Orders system (buyer / seller / admin)

Ek hi status vocabulary: **Pending (New) → Confirmed (Processing) → On the way (Shipped) → Delivered**, ya **Cancelled**.

- **Buyer** (`buyer@jayva.pk` / `buyer123` demo): My Orders status filters + counts, Order Details (`/account/orders/:orderNumber`) items/shop/totals/delivery address ke saath (**percent wala hisab buyer ko kabhi nahi dikhta**), Track Order timeline (Order placed → Confirmed/Processing → Shipped/On the way → Delivered, estimated delivery date, admin/seller message), Cancel Order sirf New/Pending par wajah select karke (stock wapas), delivered order par Return/Refund Request wajah + note ke saath (status Pending/Approved/Rejected/Refund paid), Order History (delivered + cancelled) alag filter, Return/Refund page (`/account/returns`).
- **Seller**: Orders tabs counts ke saath (New, Processing, Shipped, Delivered, Cancelled), status sirf aage barhta hai, New/Processing cancel wajah ke saath (apni items ka stock wapas), Returns page par apni shop ki requests approve/reject + refund paid mark — refund approval sirf seller ke paas jati hai, Admin ke paas nahi.
- **Admin**: saare orders; return/refund requests Admin Panel mein sirf record ke tor par dikhti hain (view only, koi approve/reject/mark-paid button nahi, server bhi admin action 403 refuse karta hai). Approved refund seller payout se net amount adjust hota hai (refund − percent reversal) aur note earnings/payouts mein saaf dikhta hai.
- Demo buyer ke seed orders har status mein hain (JV-DEMO011–016) aur ek pending return (JV-RET-1001) taake poora flow pehle din check ho sake.

## Go live

### 1. GitHub
Create a repo named `JAYVA`, then from this folder:

```bash
git init && git add . && git commit -m "JAYVA marketplace Phase 1"
git branch -M main
git remote add origin https://github.com/<your-username>/JAYVA.git
git push -u origin main
```

### 2. Supabase
1. Create a new Supabase project (e.g. `JAYVA`).
2. SQL Editor → paste and run `supabase/schema.sql`, then `supabase/seed.sql`.
3. Authentication → Providers → Email: keep enabled. For instant signups during testing, turn **Confirm email** OFF (turn it back ON for real launch).
4. Project Settings → API: copy the **Project URL** and **anon public key** (never the `service_role` key — it is not used anywhere in this codebase).
5. Make the Main Admin: sign up on the site once with
   `myjaanjunaidtayyab756@gmail.com`, then in SQL Editor run
   `set local jayva.allow_admin_grant = 'on'; update public.profiles set role = 'admin' where email = 'myjaanjunaidtayyab756@gmail.com';`
   After that the Main Admin appoints/removes/deletes other Admins from
   Admin Panel → Customers; nobody can delete or demote the Main Admin.

### 3. Vercel — server project
1. Import the GitHub repo as a new Vercel project, **Root Directory: `server`**.
2. Environment variables:
   - `SUPABASE_URL` = your Supabase Project URL
   - `SUPABASE_ANON_KEY` = anon public key
   - `CORS_ORIGIN` = your client URL (add after step 4, then redeploy)
3. Deploy. Check `https://<server>.vercel.app/api/health` → `"mode":"supabase"`.

### 4. Vercel — client project
1. Import the same repo again, **Root Directory: `client`** (Vite preset).
2. Environment variables:
   - `VITE_API_URL` = `https://<server>.vercel.app`
   - `VITE_SUPABASE_URL` = Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY` = anon public key
3. Deploy, then set the server project's `CORS_ORIGIN` to this client URL and redeploy the server.
4. Supabase → Authentication → URL Configuration: set **Site URL** to the client URL.

## Business rules (enforced everywhere)

- **Exact stock rule** — quantity can never exceed stock (card, product page, cart, Buy Now, checkout, API and the atomic `place_order` database RPC with row locks). Stock 0 = sold out. `unlimited_orders` products are exempt.
- **Card payment only** — debit/credit card at checkout; no other payment option. Test mode is on for now: orders are placed without a real charge and marked **Paid (test)**; connect a real card gateway before taking live payments.
- Order total is always subtotal + delivery. Free delivery on orders of Rs. 5,000+, otherwise Rs. 250.
- Equal-height product/category cards with price and Add button on one baseline, on every screen size.
- **Orders** — Buyer sirf New order cancel kar sakta hai (wajah lazmi, stock exactly once wapas); Processing/Shipped/Delivered cancel refuse (409). Return sirf delivered order par, ek order+shop par ek hi open request. Seller status skip nahi kar sakta. Dusre buyer ka order access 403 hai.
- **Strict roles** — Buyers only buy. Sellers manage only their own shop/products/orders/earnings (another seller's data is 403 in the API and invisible under RLS; a buyer token on seller endpoints is 403). Admins approve/suspend shops; sirf Main Admin admin roles/accounts manage karta hai aur Main Admin protected hai. Admin and sets the minimum promoted percent + payout schedule. Sale money platform ke paas aata hai, percent kaat kar baqi seller ko schedule par payout milta hai. Suspended or vacation-mode shops' products are hidden from the storefront and cannot be ordered.

## API

| Method | Endpoint | Notes |
| --- | --- | --- |
| GET | `/api/health` | Mode: `demo` or `supabase` |
| GET | `/api/categories` | 9 categories (incl. Other) |
| GET | `/api/products` | `category, brand, search, minPrice, maxPrice, inStock, sort, page, limit` |
| GET | `/api/products/:slug` | Product + related |
| POST | `/api/orders` | Exact stock validation; atomic RPC in Supabase mode |
| GET | `/api/orders` | Buyer ke orders + status counts (`?status=Pending/Confirmed/On the way/Delivered/Cancelled/History`); percent hisab buyer ko nahi bheja jata |
| GET | `/api/orders/:orderNumber` | Buyer order details + track data + us order ki returns — dusre buyer ka = 403 |
| POST | `/api/orders/:orderNumber/cancel` | Buyer cancel sirf New/Pending, wajah lazmi, stock wapas; warna 409 |
| GET/POST | `/api/returns` | Buyer ki return/refund requests / delivered order par nayi request |
| GET/POST/DELETE | `/api/wishlist` | Signed-in user's wishlist |
| POST | `/api/newsletter` | `{ email }` |
| GET | `/api/settings` | Store settings |
| POST | `/api/admin/login` | Admin sign-in (demo token / Supabase role check) |
| GET | `/api/admin/stats` | Dashboard analytics: visitors (today/7d/total), shops by status, buyer/seller accounts, orders, sales, platform income, pending payouts, 14-day visitors+orders+sales, category performance |
| POST | `/api/track` | Anonymous visitor beacon `{ path, shopSlug?, productSlug? }` — path + time + shop/product slug, koi personal data nahi; product se shop server resolve karta hai, ghalat shop/product = 400 |
| GET/POST | `/api/admin/products` | List (incl. hidden) / create product |
| PUT/DELETE | `/api/admin/products/:slug` | Update / delete product |
| GET/POST | `/api/admin/categories` | List with counts / create category |
| PUT/DELETE | `/api/admin/categories/:slug` | Update / delete category |
| GET | `/api/admin/orders` | All orders (`?status=`) |
| PUT | `/api/admin/orders/:orderNumber` | Status, delivery estimate, customer message |
| GET | `/api/admin/customers` | Customers with orders + total spent |
| PUT | `/api/admin/customers/:id` | Main Admin only: Make Admin / Remove Admin (`{role:'admin'|'customer'}`); Main Admin target = 403 protected |
| DELETE | `/api/admin/customers/:id` | Main Admin only: delete account; Main Admin target = 403 protected |
| GET/PUT | `/api/admin/settings` | Read / update store settings (incl. minimum promoted percent + payout schedule) |
| GET/PUT | `/api/admin/payment-method` | Admin-only merchant/payment account details (account title, bank, IBAN/account number, merchant ID); gateway not connected, card test mode |
| GET | `/api/admin/payouts` | Kis seller ko kitna dena hai, due dates, totals, history |
| POST | `/api/admin/payouts` | Mark a seller's due payout Paid (exact net, order-linked) |
| GET | `/api/shops` | Approved public shops |
| GET | `/api/shops/:slug` | Public shop + its products (suspended = 404) |
| POST | `/api/buyer/register` | Buyer account (separate record; same email as a seller account allowed with the same password — linked session) |
| POST | `/api/buyer/login` | Buyer sign-in — linked token also opens the seller side when the same email has a seller account; seller-only email = 403 (create buyer account with same email) |
| POST | `/api/seller/register` | Open a shop (demo instant approval / Supabase pending + role=seller) |
| POST | `/api/seller/login` | Seller sign-in (linked token bound to one shop, also opens the buyer side when the same email has a buyer account / Supabase shop check) |
| POST | `/api/auth/logout` | Sign out — ends both sides of a linked session |
| GET | `/api/seller/stats` | Own-shop stats, 14-day sales, top products |
| GET/POST | `/api/seller/products` | Own products only / create (always own shop) |
| PUT/DELETE | `/api/seller/products/:slug` | Update / delete own product — another seller's = 403 |
| GET | `/api/seller/orders` | Orders containing own items, own-item totals |
| PUT | `/api/seller/orders/:orderNumber` | Own items status aage barhao (New → Processing → Shipped → Delivered) ya New/Processing cancel wajah ke saath |
| GET | `/api/seller/returns` | Apni shop ki return requests + counts |
| PUT | `/api/seller/returns/:id` | Apni return request approve/reject ya Refund paid mark |
| GET | `/api/seller/earnings` | Earned/pending/available/paid out + per-order katauti, payout due date/status + payouts |
| GET/PUT | `/api/seller/shop` | Read / update own shop (never status or platform percent) |
| GET | `/api/admin/shops` | All shops with product counts |
| PUT | `/api/admin/shops/:slug` | Approve / suspend / reactivate a shop |
| DELETE | `/api/admin/shops/:slug` | Delete seller account + shop + all listings, pending payout forfeited; seller login par rules message |
| GET | `/api/admin/returns` | Saari return/refund requests + counts |
| PUT | `/api/admin/returns/:id` | Hamesha 403 — refund decision sirf seller karta hai, Admin sirf record dekhta hai |

Endpoints total: **60** (20 public/buyer incl. buyer auth, orders, returns + visitor track, 14 seller, 26 admin). Database tables total: **13** (profiles, categories, shops, products, orders, order_items, wishlist, newsletter_subscribers, payouts, settings, admin_payment_method, visits, returns), RLS on all. Visitor tracking anonymous hai (path + time + shop/product slug only, koi personal data nahi); har shop ke visitors (shop page + us ke product views) seller dashboard par **Shop Visitors aaj/7-din/total + product views + most-viewed products** aur Admin shops list mein har shop ke saath dikhte hain; demo mode mein visitor numbers clearly demo hain. Suspended shop ke baad seller dobara register karke nayi shop bana sakta hai (ek waqt mein ek hi active shop); Admin-deleted account dobara register/login nahi kar sakta. Dashboard par **Shops by sales — all shops** (sirf top nahi, saari shops sales order mein) aur har shop ke **not-delivered orders** laal badge mein dikhte hain; order le kar deliver na karne wale seller ka account delete ho sakta hai aur payout forfeit ho jata hai. Payout default **one week** (7 days after delivery), Admin Settings se badal sakta hai; merchant account abhi nahi, card payment test mode hai.

## Tests

```bash
cd server && npm test     # exact stock-rule tests
cd client && npm run build
```
