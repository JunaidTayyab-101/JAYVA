import { Fragment, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle, ArrowRight, BadgeCheck, Banknote, Banknote as PayoutIcon, Boxes,
  CheckCircle2, ClipboardList, CreditCard, Eye, Landmark, LayoutDashboard, LayoutGrid, LogOut, Menu,
  Package, Pencil, Percent, Plus, RotateCcw, Search, Settings as SettingsIcon, ShieldCheck,
  ShoppingBag, Store, Timer, Trash2, TrendingUp, Truck, Users, X,
} from 'lucide-react';
import { AdminProvider, ORDER_STATUSES, isMainAdminEmail, useAdmin } from '../admin/adminStore.jsx';
import { Logo } from '../components/Layout.jsx';
import { formatPKR } from '../lib/api.js';
import { payoutScheduleLabel } from '../lib/promo.js';
import { CANCEL_REASONS, STATUS_LABEL, formatDate } from '../lib/orders.js';

/* ================= Shared helpers ================= */

// One status vocabulary across the whole platform (orders, returns, payouts).
export function statusBadge(status) {
  const map = {
    Pending: 'bg-brass/20 text-emerald',
    Confirmed: 'bg-sage text-emerald',
    'On the way': 'bg-emerald text-ivory',
    Delivered: 'bg-emerald text-ivory',
    Cancelled: 'bg-terracotta/15 text-terracotta',
    Approved: 'bg-sage text-emerald',
    Rejected: 'bg-terracotta/15 text-terracotta',
    'Refund paid': 'bg-emerald text-ivory',
    Paid: 'bg-emerald text-ivory',
    Available: 'bg-sage text-emerald',
    approved: 'bg-sage text-emerald',
    pending: 'bg-brass/20 text-emerald',
    suspended: 'bg-terracotta/15 text-terracotta',
  };
  return `inline-flex shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${map[status] || 'bg-sage text-emerald'}`;
}

function PageHead({ title, sub, action }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0 text-left">
        <h1 className="break-words font-display text-[26px] font-semibold leading-tight text-emerald sm:text-4xl">{title}</h1>
        {sub && <p className="mt-1.5 break-words text-sm text-charcoal/60">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

function StatCard({ icon: Icon, label, value, sub, alert = false }) {
  return (
    <div className="min-w-0 rounded-3xl bg-white p-4 text-left shadow-card sm:p-5">
      <span className={`grid h-11 w-11 place-items-center rounded-2xl ${alert ? 'bg-terracotta/10 text-terracotta' : 'bg-sage text-emerald'}`}>
        <Icon className="h-5 w-5" />
      </span>
      <p className="mt-4 break-words font-display text-2xl font-semibold text-emerald sm:text-3xl">{value}</p>
      <p className="mt-1 text-sm font-semibold text-charcoal/70">{label}</p>
      {sub && <p className="mt-0.5 break-words text-xs text-charcoal/50">{sub}</p>}
    </div>
  );
}

function Toggle({ label, checked, onChange, hint }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl bg-ivory px-4 py-3 text-left">
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-charcoal">{label}</span>
        {hint && <span className="block text-xs text-charcoal/50">{hint}</span>}
      </span>
      <button
        type="button" role="switch" aria-checked={checked} aria-label={label}
        onClick={(e) => { e.preventDefault(); onChange(!checked); }}
        className={`relative h-7 w-12 shrink-0 rounded-full transition ${checked ? 'bg-emerald' : 'bg-charcoal/20'}`}
      >
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-6' : 'left-1'}`} />
      </button>
    </label>
  );
}

function Modal({ title, onClose, children, wide = false }) {
  return (
    <div className="fixed inset-0 z-[65] flex items-end justify-center sm:items-center sm:p-4">
      <button aria-label="Close" className="drawer-backdrop absolute inset-0 bg-emerald-deep/60 backdrop-blur-sm" onClick={onClose} />
      <div className={`relative max-h-[92vh] w-full overflow-y-auto rounded-t-[2rem] bg-white shadow-lift sm:rounded-[2rem] ${wide ? 'max-w-3xl' : 'max-w-xl'}`}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-emerald/10 bg-white px-6 py-4">
          <h2 className="min-w-0 truncate font-display text-2xl font-semibold text-emerald">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-emerald hover:bg-sage"><X className="h-5 w-5" /></button>
        </div>
        <div className="px-6 py-6">{children}</div>
      </div>
    </div>
  );
}

function AdminToast() {
  const { toast } = useAdmin();
  if (!toast) return null;
  return (
    <div className="fixed bottom-6 left-1/2 z-[70] w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-2xl bg-emerald px-5 py-3.5 text-center text-sm font-medium text-ivory shadow-lift" role="status">
      {toast}
    </div>
  );
}

// Admin sidebar: only the areas the platform Admin controls.
const NAV = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/shops', label: 'Shops / Sellers', icon: Store },
  { to: '/admin/products', label: 'Products', icon: Package },
  { to: '/admin/categories', label: 'Categories', icon: LayoutGrid },
  { to: '/admin/orders', label: 'Orders', icon: ClipboardList },
  { to: '/admin/customers', label: 'Customers', icon: Users },
  { to: '/admin/payouts', label: 'Payouts', icon: Banknote },
  { to: '/admin/payment-method', label: 'Payment Method', icon: Landmark },
  { to: '/admin/settings', label: 'Settings', icon: SettingsIcon },
];

/* ================= Admin login ================= */

export function AdminLoginPage() {
  return <AdminProvider><AdminLoginInner /></AdminProvider>;
}

function AdminLoginInner() {
  const { session, login, demoLogin, isDemoMode } = useAdmin();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (session) return <Navigate to="/admin" replace />;

  const submit = async (fn) => {
    setBusy(true); setError('');
    try { await fn(); navigate('/admin'); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  return (
    <div className="grid min-h-screen bg-ivory lg:grid-cols-2">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-emerald p-10 text-ivory lg:flex">
        <Logo light big />
        <div className="max-w-lg text-left">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-ivory/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-brass">
            <ShieldCheck className="h-3.5 w-3.5" /> Platform Admin
          </p>
          <h1 className="mt-5 font-display text-5xl font-semibold leading-tight">Run the whole marketplace from one place.</h1>
          <p className="mt-4 text-ivory/70">Products, orders, sellers, payouts and settings — full control for the Main Admin.</p>
          <ul className="mt-8 space-y-3 text-sm text-ivory/80">
            <li className="flex items-center gap-3"><CreditCard className="h-5 w-5 shrink-0 text-brass" /> Cash on delivery · payment due at delivery</li>
            <li className="flex items-center gap-3"><Store className="h-5 w-5 shrink-0 text-brass" /> Approve, suspend or delete seller shops</li>
            <li className="flex items-center gap-3"><Truck className="h-5 w-5 shrink-0 text-brass" /> Nationwide delivery across Pakistan</li>
          </ul>
        </div>
        <p className="text-left text-xs text-ivory/50">JAYVA · Shop Smart. Live Better.</p>
      </section>

      <section className="flex items-center justify-center px-4 py-14 sm:px-8">
        <div className="w-full max-w-md">
          <div className="flex justify-start lg:hidden"><Logo big /></div>
          <div className="mt-8 rounded-[2rem] bg-white p-6 shadow-card sm:p-8 lg:mt-0">
            <h2 className="text-left font-display text-3xl font-semibold text-emerald">Admin Sign In</h2>
            <p className="mt-2 text-left text-sm text-charcoal/65">Sign in with an Admin account. The Main Admin manages all Admin access.</p>
            <form className="mt-6 space-y-4" onSubmit={(e) => { e.preventDefault(); submit(() => login(email, password)); }}>
              <div className="text-left">
                <label className="label" htmlFor="admin-email">Admin email</label>
                <input id="admin-email" name="email" type="email" autoComplete="email" required value={email}
                  onChange={(e) => setEmail(e.target.value)} placeholder="admin@jayva.pk" className="input" />
              </div>
              <div className="text-left">
                <label className="label" htmlFor="admin-password">Password</label>
                <input id="admin-password" name="password" type="password" autoComplete="current-password" required value={password}
                  onChange={(e) => setPassword(e.target.value)} placeholder="Your admin password" className="input" />
              </div>
              {error && <p role="alert" className="rounded-2xl bg-terracotta/10 px-4 py-3 text-left text-sm font-medium text-terracotta">{error}</p>}
              <button type="submit" disabled={busy} className="btn-primary w-full !py-3.5">
                {busy ? 'Signing in…' : <>Sign in to Admin <ArrowRight className="h-4 w-4" /></>}
              </button>
            </form>
            {isDemoMode && (
              <div className="mt-6 rounded-2xl bg-sage/70 px-4 py-4 text-left">
                <p className="text-sm font-semibold text-emerald">Demo Admin</p>
                <p className="mt-0.5 break-words text-xs text-charcoal/60">admin@jayva.pk / admin123 — saved on this device only.</p>
                <button disabled={busy} onClick={() => submit(demoLogin)} className="btn-brass mt-3 w-full">Enter Demo Admin</button>
              </div>
            )}
            <p className="mt-5 text-center text-sm text-charcoal/60">
              Shopping instead? <Link to="/login" className="font-semibold text-emerald hover:underline">Sign In</Link>
              {' · '}<Link to="/seller/login" className="font-semibold text-emerald hover:underline">Seller Sign In</Link>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

/* ================= Admin layout (premium emerald sidebar) ================= */

function AdminSidebarContent({ onClose }) {
  const { session, logout, stats } = useAdmin();
  const navigate = useNavigate();
  const pendingShops = stats.shopsByStatus?.pending || 0;
  const badgeFor = (label) => {
    if (label === 'Orders') return stats.pendingOrders;
    if (label === 'Shops / Sellers') return pendingShops;
    return 0;
  };
  return (
    <div className="flex h-full min-w-0 flex-col overflow-hidden bg-emerald text-ivory">
      <div className="border-b border-ivory/10 px-5 py-6 text-left">
        <Logo light big />
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-ivory/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-brass">
          <ShieldCheck className="h-3.5 w-3.5" /> Admin
        </p>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <span className="rounded-2xl bg-ivory/10 px-2 py-2.5 ring-1 ring-ivory/15">
            <span className="block font-display text-lg font-semibold text-brass">{stats.totalOrders}</span>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-ivory/55">Orders</span>
          </span>
          <span className="rounded-2xl bg-ivory/10 px-2 py-2.5 ring-1 ring-ivory/15">
            <span className="block font-display text-lg font-semibold text-brass">{stats.totalShops}</span>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-ivory/55">Shops</span>
          </span>
          <span className="rounded-2xl bg-ivory/10 px-2 py-2.5 ring-1 ring-ivory/15">
            <span className="block font-display text-lg font-semibold text-brass">{stats.pendingOrders}</span>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-ivory/55">Pending</span>
          </span>
        </div>
      </div>
      <nav className="sidebar-scroll flex-1 space-y-1 overflow-y-auto px-3 py-5" aria-label="Admin">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onClose}
            className={({ isActive }) => `relative flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium transition ${isActive ? 'bg-ivory/10 font-semibold text-ivory' : 'text-ivory/65 hover:bg-ivory/5 hover:text-ivory'}`}
          >
            {({ isActive }) => (
              <>
                {isActive && <span className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r-full bg-brass" />}
                <item.icon className={`h-5 w-5 shrink-0 ${isActive ? 'text-brass' : ''}`} />
                <span className="min-w-0 flex-1 truncate text-left">{item.label}</span>
                {badgeFor(item.label) > 0 && (
                  <span className="shrink-0 whitespace-nowrap rounded-full bg-terracotta px-2 py-0.5 text-[11px] font-bold text-white">{badgeFor(item.label)}</span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-ivory/10 p-4">
        <div className="flex items-center gap-3 px-1 text-left">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brass font-display text-lg font-bold text-emerald-deep">
            {(session?.name || 'A').charAt(0).toUpperCase()}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{session?.name || 'JAYVA Admin'}</span>
            <span className="block truncate text-xs text-ivory/55">{session?.email}</span>
          </span>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Link to="/" onClick={onClose} className="inline-flex items-center justify-center gap-1.5 rounded-full border border-ivory/25 px-3 py-2.5 text-xs font-semibold transition hover:border-brass hover:text-brass">
            <Eye className="h-4 w-4" /> View Store
          </Link>
          <button
            onClick={async () => { await logout(); navigate('/admin/login'); }}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-ivory px-3 py-2.5 text-xs font-bold text-emerald transition hover:bg-brass hover:text-emerald-deep"
          >
            <LogOut className="h-4 w-4" /> Logout
          </button>
        </div>
      </div>
    </div>
  );
}

export function AdminLayout() {
  return <AdminProvider><AdminShell /></AdminProvider>;
}

function AdminShell() {
  const { session, authReady, source } = useAdmin();
  const [drawer, setDrawer] = useState(false);
  const location = useLocation();
  if (!authReady) return <div className="grid min-h-screen place-items-center bg-ivory text-sm font-medium text-charcoal/60">Restoring your session…</div>;
  if (!session) return <Navigate to="/admin/login" replace />;
  const title = NAV.find((n) => (n.end ? location.pathname === n.to : location.pathname.startsWith(n.to)))?.label || 'Admin';

  return (
    <div className="min-h-screen bg-ivory lg:grid lg:grid-cols-[280px_1fr]">
      <aside className="sticky top-0 hidden h-screen lg:block"><AdminSidebarContent /></aside>
      {drawer && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <button aria-label="Close admin menu" className="drawer-backdrop absolute inset-0 bg-emerald-deep/60 backdrop-blur-sm" onClick={() => setDrawer(false)} />
          <aside className="drawer-slide absolute inset-y-0 left-0 w-[88%] max-w-[320px] overflow-hidden shadow-lift">
            <button aria-label="Close" onClick={() => setDrawer(false)} className="absolute right-3 top-3 z-10 grid h-10 w-10 place-items-center rounded-full bg-ivory/10 text-ivory"><X className="h-5 w-5" /></button>
            <AdminSidebarContent onClose={() => setDrawer(false)} />
          </aside>
        </div>
      )}
      <div className="min-w-0">
        <header className="sticky top-0 z-40 border-b border-emerald/10 bg-ivory/95 backdrop-blur">
          <div className="flex items-center gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
            <button className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-emerald hover:bg-sage lg:hidden" onClick={() => setDrawer(true)} aria-label="Open admin menu">
              <Menu className="h-6 w-6" />
            </button>
            <p className="min-w-0 truncate font-display text-xl font-semibold text-emerald">{title}</p>
            <span className={`ml-auto shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider ${source === 'api' ? 'bg-sage text-emerald' : 'bg-brass/20 text-emerald'}`}>
              {source === 'api' ? 'Live API' : 'Demo data'}
            </span>
            <Link to="/" className="btn-ghost hidden !px-4 !py-2 sm:inline-flex"><Eye className="h-4 w-4" /> View Store</Link>
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
      <AdminToast />
    </div>
  );
}

/* ================= Dashboard ================= */

export function AdminDashboardPage() {
  const { db, stats } = useAdmin();
  const days = stats.salesLast14Days || [];
  const maxVisitors = Math.max(1, ...days.map((d) => d.visitors || 0));
  const maxOrders = Math.max(1, ...days.map((d) => d.orders || 0));
  const maxRevenue = Math.max(1, ...days.map((d) => d.revenue || 0));
  const maxCategory = Math.max(1, ...(stats.categoryPerformance || []).map((c) => c.revenue || 0));
  const stockAlerts = [...(stats.soldOutProducts || []), ...(stats.lowStockProducts || [])].slice(0, 7);
  const demoNote = stats.visitors?.demo ? ' (demo)' : '';

  return (
    <div className="space-y-8">
      <PageHead
        title="Dashboard"
        sub="Platform report — visitors, shops, accounts, orders, sales, platform income and payouts."
        action={<Link to="/admin/products" className="btn-brass !px-7 !py-3.5 !text-base"><Plus className="h-5 w-5" /> Add product</Link>}
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard icon={Eye} label="Visitors — today" value={(stats.visitors?.today || 0).toLocaleString('en-PK')}
          sub={`Last 7 days: ${(stats.visitors?.last7Days || 0).toLocaleString('en-PK')} · Total: ${(stats.visitors?.total || 0).toLocaleString('en-PK')}${demoNote}`} />
        <StatCard icon={Store} label="Shops" value={stats.totalShops}
          sub={`${stats.shopsByStatus.approved} approved · ${stats.shopsByStatus.pending} pending · ${stats.shopsByStatus.suspended} suspended`}
          alert={stats.shopsByStatus.pending > 0} />
        <StatCard icon={Users} label="Buyer accounts" value={stats.buyerAccounts} sub="Registered buyers" />
        <StatCard icon={Store} label="Seller accounts" value={stats.sellerAccounts} sub="Registered shop owners" />
        <StatCard icon={ClipboardList} label="Total orders" value={stats.totalOrders} sub={`${stats.pendingOrders} pending`} alert={stats.pendingOrders > 0} />
        <StatCard icon={Banknote} label="Total sales" value={formatPKR(stats.totalSales)} sub="Excluding cancelled orders" />
        <StatCard icon={Percent} label="Platform percent income" value={formatPKR(stats.platformIncome)}
          sub={`From delivered sales · pending ${formatPKR(stats.platformIncomePending)}`} />
        <StatCard icon={PayoutIcon} label="Pending payouts" value={formatPKR(stats.pendingPayouts)}
          sub={`${formatPKR(stats.availablePayouts)} due now`} alert={stats.availablePayouts > 0} />
        <StatCard icon={Package} label="Products" value={stats.totalProducts} sub="Across all shops" />
        <StatCard icon={AlertTriangle} label="Low stock" value={(stats.lowStockProducts || []).length} sub="5 or fewer left" alert={(stats.lowStockProducts || []).length > 0} />
        <StatCard icon={Boxes} label="Sold out" value={(stats.soldOutProducts || []).length} sub="Stock at zero" alert={(stats.soldOutProducts || []).length > 0} />
        <StatCard icon={Users} label="Customers" value={stats.totalCustomers} sub="Buyers + sellers (one Admin)" />
      </div>

      <section className="rounded-3xl bg-white p-5 text-left shadow-card sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-semibold text-emerald">Visitors + Orders — last 14 days</h2>
          <p className="flex items-center gap-4 text-xs font-semibold text-charcoal/55">
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald" /> Visitors{stats.visitors?.demo ? ' (demo)' : ''}</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-brass" /> Orders</span>
          </p>
        </div>
        <div className="mt-6 flex h-44 items-end gap-1.5 sm:gap-2.5" role="img" aria-label="Bar chart of daily visitors and orders for the last 14 days">
          {days.map((d) => (
            <div key={d.date} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
              title={`${d.label}: ${d.visitors || 0} visitors · ${d.orders} orders`}>
              <div className="flex h-full w-full items-end justify-center gap-0.5">
                <div className="w-1/2 max-w-4 rounded-t-lg bg-emerald transition group-hover:bg-emerald-soft"
                  style={{ height: `${Math.max(3, ((d.visitors || 0) / maxVisitors) * 78)}%` }} />
                <div className="w-1/2 max-w-4 rounded-t-lg bg-brass transition group-hover:brightness-110"
                  style={{ height: `${Math.max(3, ((d.orders || 0) / maxOrders) * 78)}%` }} />
              </div>
              <span className="w-full truncate text-center text-[10px] font-semibold text-charcoal/45">{d.label.split(' ')[0]}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="rounded-3xl bg-white p-5 text-left shadow-card sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-semibold text-emerald">Sales — last 14 days</h2>
            <span className="chip"><TrendingUp className="h-3.5 w-3.5" /> {formatPKR(days.reduce((n, d) => n + (d.revenue || 0), 0))}</span>
          </div>
          <div className="mt-6 flex h-40 items-end gap-1.5 sm:gap-2.5" role="img" aria-label="Bar chart of daily revenue for the last 14 days">
            {days.map((d) => (
              <div key={d.date} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
                title={`${d.label}: ${formatPKR(d.revenue)} · ${d.orders} orders`}>
                <div className="w-full max-w-7 rounded-t-lg bg-emerald transition group-hover:bg-brass"
                  style={{ height: `${Math.max(3, ((d.revenue || 0) / maxRevenue) * 82)}%` }} />
                <span className="w-full truncate text-center text-[10px] font-semibold text-charcoal/45">{d.label.split(' ')[0]}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-3xl bg-white p-5 text-left shadow-card sm:p-6">
          <h2 className="font-display text-2xl font-semibold text-emerald">Category performance</h2>
          <p className="mt-1 text-sm text-charcoal/55">Revenue by category, excluding cancelled orders.</p>
          <ul className="mt-5 space-y-4">
            {(stats.categoryPerformance || []).map((c) => (
              <li key={c.slug} className="min-w-0">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate text-sm font-semibold text-charcoal">{c.name}</span>
                  <span className="shrink-0 text-sm font-bold text-emerald">{formatPKR(c.revenue)}</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-sage">
                  <div className="h-full rounded-full bg-brass" style={{ width: `${Math.max(2, (c.revenue / maxCategory) * 100)}%` }} />
                </div>
                <p className="mt-1 text-xs text-charcoal/45">{c.products} products</p>
              </li>
            ))}
            {(stats.categoryPerformance || []).length === 0 && <li className="text-sm text-charcoal/50">No categories yet.</li>}
          </ul>
        </section>
      </div>

      <section className="min-w-0 overflow-hidden rounded-3xl bg-white shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-5">
          <div className="text-left">
            <h2 className="font-display text-2xl font-semibold text-emerald">Shops by sales — all shops</h2>
            <p className="mt-1 text-sm text-charcoal/55">
              Every shop, highest sales first — not only the top shops.
              {stats.shopsWithUndelivered > 0 && (
                <span className="font-semibold text-terracotta"> {stats.shopsWithUndelivered} shop(s) have orders not delivered yet.</span>
              )}
            </p>
          </div>
          <Link to="/admin/shops" className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald hover:underline">
            Manage shops <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="max-w-full overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead><tr className="border-y border-emerald/10 bg-ivory text-xs uppercase tracking-wider text-charcoal/50">
              <th className="px-6 py-3 font-bold">#</th><th className="px-4 py-3 font-bold">Shop</th>
              <th className="px-4 py-3 font-bold">Sales</th><th className="px-4 py-3 font-bold">Orders</th>
              <th className="px-4 py-3 font-bold">Products</th><th className="px-4 py-3 font-bold">Not delivered</th>
              <th className="px-6 py-3 font-bold">Status</th>
            </tr></thead>
            <tbody>
              {(stats.shopSales || []).map((s, idx) => (
                <tr key={s.slug} className="border-b border-charcoal/5 last:border-0 hover:bg-ivory/60">
                  <td className="px-6 py-3.5 font-semibold text-charcoal/45">{idx + 1}</td>
                  <td className="px-4 py-3.5">
                    <Link to={`/shop/${s.slug}`} className="font-semibold hover:text-emerald">{s.name}</Link>
                    <span className="block text-xs text-charcoal/45">{s.ownerName || ''}{s.city ? ` · ${s.city}` : ''}</span>
                  </td>
                  <td className="px-4 py-3.5 font-bold text-emerald">{formatPKR(s.sales)}</td>
                  <td className="px-4 py-3.5">{s.orders}</td>
                  <td className="px-4 py-3.5">{s.products}</td>
                  <td className="px-4 py-3.5">
                    {s.undeliveredOrders > 0 ? (
                      <span className="inline-flex rounded-full bg-terracotta/15 px-2.5 py-1 text-[11px] font-bold text-terracotta">
                        {s.undeliveredOrders} order(s) · {formatPKR(s.undeliveredAmount)}
                      </span>
                    ) : <span className="text-charcoal/45">None</span>}
                  </td>
                  <td className="px-6 py-3.5"><span className="inline-flex rounded-full bg-sage px-2.5 py-1 text-[11px] font-bold capitalize text-emerald">{s.status}</span></td>
                </tr>
              ))}
              {(stats.shopSales || []).length === 0 && (
                <tr><td colSpan="7" className="px-6 py-10 text-center text-charcoal/50">No shops yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <section className="min-w-0 overflow-hidden rounded-3xl bg-white shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-5">
            <h2 className="text-left font-display text-2xl font-semibold text-emerald">Recent orders</h2>
            <Link to="/admin/orders" className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald hover:underline">
              View all orders <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="max-w-full overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead><tr className="border-y border-emerald/10 bg-ivory text-xs uppercase tracking-wider text-charcoal/50">
                <th className="px-6 py-3 font-bold">Order</th><th className="px-4 py-3 font-bold">Customer</th>
                <th className="px-4 py-3 font-bold">Date</th><th className="px-4 py-3 font-bold">Total</th>
                <th className="px-6 py-3 font-bold">Status</th>
              </tr></thead>
              <tbody>
                {db.orders.slice(0, 6).map((o) => (
                  <tr key={o.orderNumber} className="border-b border-charcoal/5 last:border-0 hover:bg-ivory/60">
                    <td className="px-6 py-3.5 font-semibold text-emerald">{o.orderNumber}</td>
                    <td className="px-4 py-3.5">{o.customer.name}<span className="block text-xs text-charcoal/45">{o.customer.city}</span></td>
                    <td className="px-4 py-3.5 text-charcoal/60">{formatDate(o.date)}</td>
                    <td className="px-4 py-3.5 font-semibold">{formatPKR(o.total)}</td>
                    <td className="px-6 py-3.5"><span className={statusBadge(o.status)}>{STATUS_LABEL[o.status] || o.status}</span></td>
                  </tr>
                ))}
                {db.orders.length === 0 && (
                  <tr><td colSpan="5" className="px-6 py-10 text-center text-charcoal/50">No orders yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="min-w-0 rounded-3xl bg-white p-5 text-left shadow-card sm:p-6">
          <h2 className="font-display text-2xl font-semibold text-emerald">Stock alerts</h2>
          <p className="mt-1 text-sm text-charcoal/55">Sold out first, then low stock (5 or fewer).</p>
          <ul className="mt-5 space-y-3">
            {stockAlerts.map((p) => (
              <li key={p.slug} className="flex min-w-0 items-center gap-3 rounded-2xl bg-ivory px-3.5 py-3">
                {p.image && <img src={p.image} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-xl object-cover"
                  onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-charcoal">{p.name}</span>
                  <span className="block truncate text-xs text-charcoal/45">{p.brand}{p.shopName ? ` · ${p.shopName}` : ''}</span>
                </span>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${p.stock <= 0 ? 'bg-terracotta/15 text-terracotta' : 'bg-brass/20 text-emerald'}`}>
                  {p.stock <= 0 ? 'Sold out' : `${p.stock} left`}
                </span>
              </li>
            ))}
            {stockAlerts.length === 0 && (
              <li className="flex items-center gap-2.5 rounded-2xl bg-sage/70 px-4 py-3.5 text-sm font-medium text-emerald">
                <CheckCircle2 className="h-5 w-5 shrink-0" /> All stock levels look healthy.
              </li>
            )}
          </ul>
          <Link to="/admin/products" className="btn-ghost mt-5 w-full">Manage products</Link>
        </section>
      </div>
    </div>
  );
}

/* ================= Products ================= */

const EMPTY_PRODUCT = {
  name: '', brand: '', category: '', price: '', oldPrice: '', stock: 10, unlimited: false,
  image: '', description: '', featured: false, trending: false, deal: false, active: true, promoPercent: 3,
};

export function AdminProductsPage() {
  const { db, saveProduct, deleteProduct } = useAdmin();
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get('q') || '');
  const [category, setCategory] = useState('all');
  const [editing, setEditing] = useState(null); // null | 'new' | product
  const [form, setForm] = useState(EMPTY_PRODUCT);
  const [error, setError] = useState('');
  const minPromo = db.settings.minPromoPercent ?? 3;

  useEffect(() => { const v = params.get('q'); if (v !== null) setQ(v); }, [params]);

  const list = useMemo(() => db.products.filter((p) => {
    if (category !== 'all' && p.category !== category) return false;
    if (q && !`${p.name} ${p.brand || ''} ${p.slug} ${p.shopName || ''}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  }), [db.products, q, category]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const openNew = () => {
    setForm({ ...EMPTY_PRODUCT, category: db.categories[0]?.slug || '', promoPercent: minPromo });
    setError(''); setEditing('new');
  };
  const openEdit = (p) => {
    setForm({
      name: p.name, brand: p.brand || '', category: p.category, price: p.price,
      oldPrice: p.oldPrice ?? '', stock: p.stock ?? 0, unlimited: Boolean(p.unlimited),
      image: p.image || '', description: p.description || '',
      featured: Boolean(p.featured), trending: Boolean(p.trending), deal: Boolean(p.deal),
      active: p.active !== false, promoPercent: p.promoPercent ?? minPromo,
    });
    setError(''); setEditing(p);
  };

  const submit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return setError('Product name is required.');
    if (!form.brand.trim()) return setError('Brand is required.');
    if (!form.category) return setError('Please choose a category.');
    if (!(Number(form.price) > 0)) return setError('Price must be greater than zero.');
    if (form.oldPrice !== '' && Number(form.oldPrice) < Number(form.price)) return setError('Compare-at price cannot be lower than the price.');
    if (!form.unlimited && (!Number.isInteger(Number(form.stock)) || Number(form.stock) < 0)) return setError('Stock must be a whole number, 0 or more.');
    if (!form.image.trim()) return setError('Product image URL is required.');
    if (!(Number(form.promoPercent) >= minPromo)) return setError(`The promoted percent must be at least ${minPromo}%.`);
    saveProduct({
      name: form.name.trim(), brand: form.brand.trim(), category: form.category,
      price: Number(form.price), oldPrice: form.oldPrice === '' ? null : Number(form.oldPrice),
      stock: form.unlimited ? Number(form.stock) || 0 : Number(form.stock), unlimited: form.unlimited,
      image: form.image.trim(), description: form.description.trim(),
      featured: form.featured, trending: form.trending, deal: form.deal, active: form.active,
      promoPercent: Number(form.promoPercent),
    }, editing === 'new' ? null : editing.slug);
    setEditing(null);
  };

  return (
    <div className="space-y-6">
      <PageHead
        title="Products"
        sub={`${db.products.length} products across the marketplace · minimum promoted percent ${minPromo}%`}
        action={<button onClick={openNew} className="btn-brass !px-7 !py-3.5 !text-base"><Plus className="h-5 w-5" /> Add product</button>}
      />
      <div className="flex flex-wrap gap-3">
        <div className="relative min-w-56 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal/40" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, brand or slug…" className="input !pl-11" aria-label="Search products" />
        </div>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="input w-auto" aria-label="Filter by category">
          <option value="all">All categories</option>
          {db.categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
      </div>

      <section className="overflow-hidden rounded-3xl bg-white shadow-card">
        <div className="max-w-full overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead><tr className="border-b border-emerald/10 bg-ivory text-xs uppercase tracking-wider text-charcoal/50">
              <th className="px-6 py-3.5 font-bold">Product</th><th className="px-4 py-3.5 font-bold">Category</th>
              <th className="px-4 py-3.5 font-bold">Price</th><th className="px-4 py-3.5 font-bold">Stock</th>
              <th className="px-4 py-3.5 font-bold">Flags</th><th className="px-6 py-3.5 text-right font-bold">Actions</th>
            </tr></thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.slug} className="border-b border-charcoal/5 last:border-0 hover:bg-ivory/60">
                  <td className="px-6 py-3.5">
                    <span className="flex min-w-0 items-center gap-3">
                      {p.image && <img src={p.image} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-xl object-cover"
                        onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />}
                      <span className="min-w-0">
                        <span className="block max-w-72 truncate font-semibold text-charcoal">{p.name}</span>
                        <span className="block max-w-72 truncate text-xs text-charcoal/45">{p.brand} · {p.slug}{p.shopName ? ` · ${p.shopName}` : ''}</span>
                      </span>
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-charcoal/70">{db.categories.find((c) => c.slug === p.category)?.name || p.category}</td>
                  <td className="px-4 py-3.5">
                    <span className="font-semibold text-emerald">{formatPKR(p.price)}</span>
                    {p.oldPrice > p.price && <span className="block text-xs text-charcoal/40 line-through">{formatPKR(p.oldPrice)}</span>}
                  </td>
                  <td className="px-4 py-3.5">
                    {p.unlimited
                      ? <span className="chip">Unlimited</span>
                      : p.stock <= 0
                        ? <span className="inline-flex rounded-full bg-terracotta/15 px-2.5 py-1 text-[11px] font-bold text-terracotta">Sold out</span>
                        : <span className={p.stock <= 5 ? 'font-bold text-terracotta' : ''}>{p.stock} in stock</span>}
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="flex max-w-52 flex-wrap gap-1.5">
                      {p.featured && <span className="chip">Featured</span>}
                      {p.trending && <span className="chip">Trending</span>}
                      {p.deal && <span className="chip">Deal</span>}
                      <span className="chip !bg-brass/20">{p.promoPercent ?? minPromo}% promoted</span>
                      {p.active === false && <span className="inline-flex rounded-full bg-charcoal/10 px-2.5 py-1 text-[11px] font-bold text-charcoal/60">Hidden</span>}
                    </span>
                  </td>
                  <td className="px-6 py-3.5">
                    <span className="flex justify-end gap-2">
                      <button onClick={() => openEdit(p)} className="btn-ghost !px-4 !py-2"><Pencil className="h-4 w-4" /> Edit</button>
                      <button
                        onClick={() => { if (window.confirm(`Delete product "${p.name}"? This removes it from the marketplace.`)) deleteProduct(p.slug); }}
                        className="inline-flex items-center gap-1.5 rounded-full bg-terracotta px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
                      >
                        <Trash2 className="h-4 w-4" /> Delete
                      </button>
                    </span>
                  </td>
                </tr>
              ))}
              {list.length === 0 && <tr><td colSpan="6" className="px-6 py-12 text-center text-charcoal/50">No products match.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      {editing && (
        <Modal title={editing === 'new' ? 'Add product' : 'Edit product'} onClose={() => setEditing(null)} wide>
          <form onSubmit={submit} className="grid gap-4 text-left sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label" htmlFor="p-name">Product name *</label>
              <input id="p-name" name="name" required value={form.name} onChange={set('name')} placeholder="e.g. Aurora Wireless Headphones" className="input" />
            </div>
            <div>
              <label className="label" htmlFor="p-brand">Brand</label>
              <input id="p-brand" name="brand" value={form.brand} onChange={set('brand')} placeholder="Brand name" className="input" />
            </div>
            <div>
              <label className="label" htmlFor="p-category">Category *</label>
              <select id="p-category" name="category" value={form.category} onChange={set('category')} className="input">
                <option value="">Choose category…</option>
                {db.categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="p-price">Price (Rs.) *</label>
              <input id="p-price" type="number" min="1" required value={form.price} onChange={set('price')} placeholder="e.g. 4999" className="input" />
            </div>
            <div>
              <label className="label" htmlFor="p-old-price">Compare-at price (Rs.)</label>
              <input id="p-old-price" type="number" min="0" value={form.oldPrice} onChange={set('oldPrice')} placeholder="Optional" className="input" />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="p-image">Image URL *</label>
              <div className="flex items-center gap-3">
                {form.image
                  ? <img src={form.image} alt="" className="h-14 w-14 shrink-0 rounded-2xl object-cover" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
                  : <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-sage text-emerald"><Package className="h-6 w-6" /></span>}
                <input id="p-image" type="url" value={form.image} onChange={set('image')} placeholder="https://…" className="input" />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="p-description">Description</label>
              <textarea id="p-description" rows="3" value={form.description} onChange={set('description')} placeholder="Short product description shown to buyers" className="input" />
            </div>
            <div className="rounded-2xl bg-ivory px-4 py-3.5 sm:col-span-2">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="p-stock">Stock quantity</label>
                  <input id="p-stock" type="number" min="0" step="1" value={form.stock} disabled={form.unlimited} onChange={set('stock')} className="input disabled:opacity-50" />
                  <p className="mt-1.5 text-xs text-charcoal/50">
                    {form.unlimited ? 'Unlimited orders — no stock limit, no sold-out.' : 'Orders can never exceed this stock. 0 = sold out.'}
                  </p>
                </div>
                <div className="flex items-start pt-5">
                  <div className="w-full">
                    <Toggle label="Unlimited orders" hint="No stock limit, no sold-out" checked={form.unlimited}
                      onChange={(v) => setForm((f) => ({ ...f, unlimited: v }))} />
                  </div>
                </div>
              </div>
            </div>
            <div>
              <label className="label" htmlFor="ap-promo">Promoted percent (%)</label>
              <input id="ap-promo" name="promoPercent" type="number" min={minPromo} max="100" step="0.5" value={form.promoPercent} onChange={set('promoPercent')} className="input" />
              <p className="mt-1.5 text-xs text-charcoal/50">Minimum {minPromo}% — a higher percent places the product on top. Deducted only when it sells.</p>
            </div>
            <div className="grid content-start gap-2.5">
              <Toggle label="Featured" checked={form.featured} onChange={(v) => setForm((f) => ({ ...f, featured: v }))} />
              <Toggle label="Trending" checked={form.trending} onChange={(v) => setForm((f) => ({ ...f, trending: v }))} />
              <Toggle label="Deal" checked={form.deal} onChange={(v) => setForm((f) => ({ ...f, deal: v }))} />
              <Toggle label="Active (visible in store)" checked={form.active} onChange={(v) => setForm((f) => ({ ...f, active: v }))} />
            </div>
            {error && <p role="alert" className="rounded-2xl bg-terracotta/10 px-4 py-3 text-sm font-medium text-terracotta sm:col-span-2">{error}</p>}
            <div className="flex flex-wrap justify-end gap-3 sm:col-span-2">
              <button type="button" onClick={() => setEditing(null)} className="btn-ghost">Cancel</button>
              <button type="submit" className="btn-primary px-8">{editing === 'new' ? 'Add product' : 'Save changes'}</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

/* ================= Categories ================= */

export function AdminCategoriesPage() {
  const { db, saveCategory, deleteCategory } = useAdmin();
  const [editing, setEditing] = useState(null); // null | 'new' | category
  const [form, setForm] = useState({ name: '', tagline: '', image: '' });
  const [error, setError] = useState('');
  const countFor = (slug) => db.products.filter((p) => p.category === slug).length;
  const customRequests = [...new Map([
    ...(db.products || []).filter((p) => p.category === 'other' && p.customCategory).map((p) => [p.customCategory.toLowerCase(), { name: p.customCategory, source: `Product: ${p.name}` }]),
    ...(db.shops || []).filter((s) => s.category === 'other' && s.customCategory).map((s) => [s.customCategory.toLowerCase(), { name: s.customCategory, source: `Shop: ${s.name}` }]),
  ]).values()];
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const openNew = () => { setForm({ name: '', tagline: '', image: '' }); setError(''); setEditing('new'); };
  const openEdit = (c) => { setForm({ name: c.name, tagline: c.tagline || '', image: c.image || '' }); setError(''); setEditing(c); };
  const submit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return setError('Category name is required.');
    const saved = saveCategory(
      { name: form.name.trim(), tagline: form.tagline.trim(), image: form.image.trim() },
      editing === 'new' ? null : editing.slug,
    );
    if (saved) setEditing(null);
  };

  return (
    <div className="space-y-6">
      <PageHead
        title="Categories"
        sub={`${db.categories.length} categories across the marketplace`}
        action={<button onClick={openNew} className="btn-brass !px-7 !py-3.5 !text-base"><Plus className="h-5 w-5" /> Add category</button>}
      />
      {customRequests.length > 0 && (
        <section className="rounded-3xl bg-white p-5 shadow-card">
          <h2 className="font-display text-2xl font-semibold text-emerald">Custom categories from sellers</h2>
          <p className="mt-1 text-sm text-charcoal/55">Sellers chose Other and wrote these names. Create a category if it should exist on JAYVA.</p>
          <ul className="mt-4 space-y-2">
            {customRequests.map((r) => (
              <li key={r.name} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-ivory px-4 py-3">
                <span className="min-w-0"><span className="font-semibold text-emerald">{r.name}</span><span className="block truncate text-xs text-charcoal/50">{r.source}</span></span>
                <button onClick={() => { setForm({ name: r.name, tagline: '', image: '' }); setError(''); setEditing('new'); }} className="btn-ghost !px-4 !py-2">Create category</button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {db.categories.map((c) => (
          <article key={c.slug} className="min-w-0 overflow-hidden rounded-3xl bg-white text-left shadow-card">
            <div className="relative h-36 bg-sage">
              {c.image && <img src={c.image} alt="" loading="lazy" className="h-full w-full object-cover"
                onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />}
              <span className="absolute left-4 top-4 rounded-full bg-emerald/90 px-3 py-1 text-[11px] font-bold text-ivory">
                {countFor(c.slug)} products
              </span>
            </div>
            <div className="p-5">
              <h2 className="truncate font-display text-2xl font-semibold text-emerald">{c.name}</h2>
              <p className="mt-1 line-clamp-2 min-h-10 text-sm text-charcoal/60">{c.tagline || '—'}</p>
              <p className="mt-2 truncate text-xs text-charcoal/45">/categories · {c.slug}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button onClick={() => openEdit(c)} className="btn-ghost !px-4 !py-2"><Pencil className="h-4 w-4" /> Edit</button>
                <button
                  onClick={() => { if (window.confirm(`Delete category "${c.name}"? Categories with products cannot be deleted.`)) deleteCategory(c.slug); }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-terracotta px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
                >
                  <Trash2 className="h-4 w-4" /> Delete
                </button>
              </div>
            </div>
          </article>
        ))}
        {db.categories.length === 0 && (
          <p className="rounded-3xl bg-white px-6 py-12 text-center text-charcoal/50 shadow-card sm:col-span-2 xl:col-span-3">No categories yet.</p>
        )}
      </div>

      {editing && (
        <Modal title={editing === 'new' ? 'Add category' : 'Edit category'} onClose={() => setEditing(null)}>
          <form onSubmit={submit} className="space-y-4 text-left">
            <div>
              <label className="label" htmlFor="c-name">Category name *</label>
              <input id="c-name" required value={form.name} onChange={set('name')} placeholder="e.g. Electronics" className="input" />
            </div>
            <div>
              <label className="label" htmlFor="c-tagline">Tagline</label>
              <input id="c-tagline" value={form.tagline} onChange={set('tagline')} placeholder="Short line shown on the category card" className="input" />
            </div>
            <div>
              <label className="label" htmlFor="c-image">Image URL</label>
              <div className="flex items-center gap-3">
                {form.image
                  ? <img src={form.image} alt="" className="h-14 w-14 shrink-0 rounded-2xl object-cover" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
                  : <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-sage text-emerald"><LayoutGrid className="h-6 w-6" /></span>}
                <input id="c-image" type="url" value={form.image} onChange={set('image')} placeholder="https://…" className="input" />
              </div>
            </div>
            {error && <p role="alert" className="rounded-2xl bg-terracotta/10 px-4 py-3 text-sm font-medium text-terracotta">{error}</p>}
            <div className="flex flex-wrap justify-end gap-3">
              <button type="button" onClick={() => setEditing(null)} className="btn-ghost">Cancel</button>
              <button type="submit" className="btn-primary px-8">{editing === 'new' ? 'Add category' : 'Save changes'}</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

/* ================= Orders ================= */

export function AdminOrdersPage() {
  const { db, stats, updateOrder } = useAdmin();
  const [tab, setTab] = useState('All');
  const [open, setOpen] = useState(null);
  const [draft, setDraft] = useState({ status: 'Pending', estimatedDeliveryDays: '', customerMessage: '', cancelReason: '' });
  const tabs = ['All', ...ORDER_STATUSES];
  const countFor = (t) => (t === 'All' ? db.orders.length : db.orders.filter((o) => o.status === t).length);
  const list = tab === 'All' ? db.orders : db.orders.filter((o) => o.status === tab);

  const toggle = (order) => {
    if (open === order.orderNumber) { setOpen(null); return; }
    setOpen(order.orderNumber);
    setDraft({
      status: order.status,
      estimatedDeliveryDays: order.estimatedDeliveryDays ?? '',
      customerMessage: order.customerMessage || '',
      cancelReason: order.cancelReason || '',
    });
  };
  const save = async (order) => {
    const patch = {
      status: draft.status,
      estimatedDeliveryDays: draft.estimatedDeliveryDays === '' ? null : Number(draft.estimatedDeliveryDays),
      customerMessage: draft.customerMessage.trim(),
    };
    if (draft.status === 'Delivered' && draft.collected) patch.paymentStatus = 'Paid';
    if (draft.status === 'Cancelled') patch.cancelReason = draft.cancelReason || 'Other';
    if (await updateOrder(order.orderNumber, patch)) setOpen(null);
  };

  return (
    <div className="space-y-6">
      <PageHead title="Orders" sub={`${db.orders.length} orders · ${stats.pendingOrders} waiting for confirmation`} />
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${tab === t ? 'bg-emerald text-ivory' : 'bg-white text-charcoal/70 shadow-card hover:text-emerald'}`}>
            {t === 'All' ? 'All Orders' : `${STATUS_LABEL[t] || t}`} ({countFor(t)})
          </button>
        ))}
      </div>

      <section className="overflow-hidden rounded-3xl bg-white shadow-card">
        <div className="max-w-full overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead><tr className="border-b border-emerald/10 bg-ivory text-xs uppercase tracking-wider text-charcoal/50">
              <th className="px-6 py-3.5 font-bold">Order</th><th className="px-4 py-3.5 font-bold">Customer</th>
              <th className="px-4 py-3.5 font-bold">Items</th><th className="px-4 py-3.5 font-bold">Total</th>
              <th className="px-4 py-3.5 font-bold">Status</th><th className="px-6 py-3.5 text-right font-bold">Manage</th>
            </tr></thead>
            <tbody>
              {list.map((o) => (
                <Fragment key={o.orderNumber}>
                  <tr className="border-b border-charcoal/5 last:border-0 hover:bg-ivory/60">
                    <td className="px-6 py-3.5">
                      <span className="block font-semibold text-emerald">{o.orderNumber}</span>
                      <span className="block text-xs text-charcoal/45">{formatDate(o.date)}</span>
                    </td>
                    <td className="px-4 py-3.5">{o.customer.name}<span className="block text-xs text-charcoal/45">{o.customer.city}</span></td>
                    <td className="px-4 py-3.5 text-charcoal/70">{o.items.reduce((n, i) => n + i.qty, 0)} items</td>
                    <td className="px-4 py-3.5 font-semibold">{formatPKR(o.total)}</td>
                    <td className="px-4 py-3.5">
                      <span className={statusBadge(o.status)}>{STATUS_LABEL[o.status] || o.status}</span>
                      {o.cancelReason && <span className="mt-1 block max-w-44 text-xs text-terracotta">{o.cancelReason}</span>}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <button onClick={() => toggle(o)} className="btn-ghost !px-4 !py-2" aria-expanded={open === o.orderNumber}>
                        {open === o.orderNumber ? 'Close' : 'Manage'}
                      </button>
                    </td>
                  </tr>
                  {open === o.orderNumber && (
                    <tr key={`${o.orderNumber}-detail`} className="border-b border-charcoal/5 bg-ivory/70">
                      <td colSpan="6" className="px-6 py-6">
                        <div className="grid gap-6 text-left lg:grid-cols-[1.4fr_1fr]">
                          <div className="min-w-0">
                            <h3 className="font-display text-xl font-semibold text-emerald">Items</h3>
                            <ul className="mt-3 space-y-2.5">
                              {o.items.map((i, idx) => (
                                <li key={`${i.slug}-${idx}`} className="flex min-w-0 items-center gap-3 rounded-2xl bg-white px-3.5 py-3">
                                  {i.image && <img src={i.image} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-xl object-cover"
                                    onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />}
                                  <span className="min-w-0 flex-1">
                                    <span className="block truncate text-sm font-semibold text-charcoal">{i.name}</span>
                                    <span className="block truncate text-xs text-charcoal/50">
                                      {formatPKR(i.price)} × {i.qty}{i.shopName ? ` · ${i.shopName}` : ''}
                                      {i.itemStatus && i.itemStatus !== o.status ? ` · ${STATUS_LABEL[i.itemStatus] || i.itemStatus}` : ''}
                                    </span>
                                  </span>
                                  <span className="shrink-0 text-sm font-bold text-emerald">{formatPKR(i.price * i.qty)}</span>
                                </li>
                              ))}
                            </ul>
                            <dl className="mt-4 space-y-1.5 text-sm">
                              <div className="flex justify-between gap-4"><dt className="text-charcoal/55">Subtotal</dt><dd className="font-semibold">{formatPKR(o.subtotal)}</dd></div>
                              <div className="flex justify-between gap-4"><dt className="text-charcoal/55">Delivery</dt><dd className="font-semibold">{o.delivery === 0 ? 'Free' : formatPKR(o.delivery)}</dd></div>
                              <div className="flex justify-between gap-4 border-t border-charcoal/10 pt-2"><dt className="font-semibold text-charcoal">Total</dt><dd className="font-bold text-emerald">{formatPKR(o.total)}</dd></div>
                              {o.payment && <div className="flex justify-between gap-4"><dt className="text-charcoal/55">Payment</dt><dd className="text-right font-semibold">{o.payment}{o.paymentStatus ? ` · ${o.paymentStatus}` : ''}</dd></div>}
                            </dl>
                            <div className="mt-4 rounded-2xl bg-white px-4 py-3.5 text-sm">
                              <p className="font-semibold text-charcoal">Deliver to</p>
                              <p className="mt-1 break-words text-charcoal/65">
                                {o.customer.name} · {o.customer.phone}<br />
                                {o.customer.address}, {o.customer.city}
                                {o.customer.email && <><br />{o.customer.email}</>}
                              </p>
                              {o.status === 'Cancelled' && o.cancelReason && (
                                <p className="mt-2 text-terracotta">Cancelled{o.cancelledBy ? ` by ${o.cancelledBy}` : ''} — {o.cancelReason}</p>
                              )}
                            </div>
                          </div>

                          <div className="min-w-0 space-y-4">
                            <div>
                              <label className="label" htmlFor={`status-${o.orderNumber}`}>Order status</label>
                              <div className="flex flex-wrap gap-2" id={`status-${o.orderNumber}`}>
                                {ORDER_STATUSES.map((s) => (
                                  <button key={s} type="button" onClick={() => setDraft((d) => ({ ...d, status: s }))}
                                    className={`rounded-full px-3.5 py-2 text-xs font-bold transition ${draft.status === s
                                      ? (s === 'Cancelled' ? 'bg-terracotta text-white' : 'bg-emerald text-ivory')
                                      : 'bg-white text-charcoal/70 shadow-card hover:text-emerald'}`}>
                                    {STATUS_LABEL[s] || s}
                                  </button>
                                ))}
                              </div>
                              {draft.status === 'Delivered' && o.payment === 'Cash on delivery' && o.paymentStatus === 'Pending' && (
                                <label className="mt-4 flex items-center gap-2 text-sm font-semibold">
                                  <input type="checkbox" checked={Boolean(draft.collected)}
                                    onChange={e => setDraft({ ...draft, collected: e.target.checked })} />
                                  I verified cash collection of {formatPKR(o.total)}
                                </label>
                              )}
                              {draft.status === 'Cancelled' && o.status !== 'Cancelled' && o.status !== 'Delivered' && (
                                <div className="mt-3">
                                  <label className="label" htmlFor={`cancel-reason-${o.orderNumber}`}>Reason for cancellation</label>
                                  <select id={`cancel-reason-${o.orderNumber}`} value={draft.cancelReason}
                                    onChange={(e) => setDraft((d) => ({ ...d, cancelReason: e.target.value }))} className="input">
                                    <option value="">Choose a reason…</option>
                                    {CANCEL_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
                                  </select>
                                  <p className="mt-1.5 text-xs text-charcoal/50">Cancelling restores the ordered stock exactly once.</p>
                                </div>
                              )}
                            </div>
                            <div>
                              <label className="label" htmlFor={`days-${o.orderNumber}`}>Estimated delivery (days from order date)</label>
                              <input id={`days-${o.orderNumber}`} type="number" min="0" step="1" value={draft.estimatedDeliveryDays}
                                onChange={(e) => setDraft((d) => ({ ...d, estimatedDeliveryDays: e.target.value }))}
                                placeholder="e.g. 4" className="input" />
                              <div className="mt-2 flex flex-wrap gap-2">
                                {[3, 4, 6].map((d) => (
                                  <button key={d} type="button" onClick={() => setDraft((x) => ({ ...x, estimatedDeliveryDays: d }))}
                                    className="rounded-full bg-white px-3 py-1.5 text-xs font-bold text-emerald shadow-card hover:bg-sage">
                                    {d} days
                                  </button>
                                ))}
                              </div>
                            </div>
                            <div>
                              <label className="label" htmlFor={`msg-${o.orderNumber}`}>Message for the customer</label>
                              <textarea id={`msg-${o.orderNumber}`} rows="3" value={draft.customerMessage}
                                onChange={(e) => setDraft((d) => ({ ...d, customerMessage: e.target.value }))}
                                placeholder="e.g. Your parcel has been dispatched and is on its way." className="input" />
                            </div>
                            <button onClick={() => save(o)} className="btn-primary w-full">Save order update</button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
              {list.length === 0 && (
                <tr><td colSpan="6" className="px-6 py-12 text-center text-charcoal/50">
                  No {tab === 'All' ? '' : `${(STATUS_LABEL[tab] || tab).toLowerCase()} `}orders.
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/* ================= Returns ================= */

export function AdminReturnsPage() {
  const { db } = useAdmin();
  const [tab, setTab] = useState('All');
  const returns = db.returns || [];
  const tabs = ['All', 'Pending', 'Approved', 'Rejected', 'Refund paid'];
  const countFor = (t) => (t === 'All' ? returns.length : returns.filter((r) => r.status === t).length);
  const list = tab === 'All' ? returns : returns.filter((r) => r.status === tab);

  return (
    <div className="space-y-6">
      <PageHead
        title="Return / Refund Requests"
        sub="Record of requests from all shops — each seller approves, rejects and marks refunds as paid for their own shop. This page is view only."
      />
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${tab === t ? 'bg-emerald text-ivory' : 'bg-white text-charcoal/70 shadow-card hover:text-emerald'}`}>
            {t} ({countFor(t)})
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {list.map((r) => (
          <article key={r.id} className="min-w-0 rounded-3xl bg-white p-5 text-left shadow-card sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="break-words font-display text-2xl font-semibold text-emerald">{r.reference}</h2>
                <p className="mt-1 break-words text-sm text-charcoal/55">
                  Order {r.orderNumber} · {r.shopName} · {r.buyerName || r.buyerEmail} · {formatDate(r.createdAt)}
                </p>
              </div>
              <span className={statusBadge(r.status)}>{r.status}</span>
            </div>

            <ul className="mt-4 space-y-2.5">
              {(r.items || []).map((i, idx) => (
                <li key={`${i.slug}-${idx}`} className="flex min-w-0 items-center gap-3 rounded-2xl bg-ivory px-3.5 py-3">
                  {i.image && <img src={i.image} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-xl object-cover"
                    onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />}
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-charcoal">{i.name}</span>
                  <span className="shrink-0 text-sm text-charcoal/60">{formatPKR(i.price)} × {i.qty}</span>
                </li>
              ))}
            </ul>

            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm lg:grid-cols-4">
              <div className="rounded-2xl bg-ivory px-4 py-3"><dt className="text-xs font-bold uppercase tracking-wider text-charcoal/45">Reason</dt><dd className="mt-1 font-semibold text-charcoal">{r.reason}</dd></div>
              <div className="rounded-2xl bg-ivory px-4 py-3"><dt className="text-xs font-bold uppercase tracking-wider text-charcoal/45">Refund to buyer</dt><dd className="mt-1 font-bold text-emerald">{formatPKR(r.refundAmount)}</dd></div>
              <div className="rounded-2xl bg-ivory px-4 py-3"><dt className="text-xs font-bold uppercase tracking-wider text-charcoal/45">Percent reversal</dt><dd className="mt-1 font-semibold text-charcoal">{formatPKR(r.commissionReversal)}</dd></div>
              <div className="rounded-2xl bg-ivory px-4 py-3"><dt className="text-xs font-bold uppercase tracking-wider text-charcoal/45">Payout adjustment</dt><dd className="mt-1 font-bold text-terracotta">− {formatPKR(r.payoutAdjustment)}</dd></div>
            </dl>
            {r.note && <p className="mt-3 break-words text-sm text-charcoal/65"><strong className="text-charcoal">Buyer note:</strong> {r.note}</p>}
            {r.payoutAdjustmentNote && <p className="mt-2 break-words rounded-2xl bg-sage/70 px-4 py-3 text-sm font-medium text-emerald">{r.payoutAdjustmentNote}</p>}

            <p className="mt-5 text-sm text-charcoal/55">
              {r.status === 'Pending' && `Waiting for the ${r.shopName} seller to decide.`}
              {r.status === 'Approved' && `Approved by the seller — waiting for the seller to mark the refund as paid.`}
              {(r.status === 'Rejected' || r.status === 'Refund paid') && (
                <>
                  {r.status}{r.decidedBy ? ` by ${r.decidedBy}` : ''}{r.decidedAt ? ` · ${formatDate(r.decidedAt)}` : ''}
                  {r.decisionNote ? ` · ${r.decisionNote}` : ''}
                </>
              )}
            </p>
          </article>
        ))}
        {list.length === 0 && (
          <div className="rounded-3xl bg-white px-6 py-14 text-center shadow-card">
            <RotateCcw className="mx-auto h-8 w-8 text-emerald/40" />
            <p className="mt-3 font-display text-2xl font-semibold text-emerald">No return requests here</p>
            <p className="mt-1 text-sm text-charcoal/55">Buyer return requests on delivered orders will appear in this list.</p>
          </div>
        )}
      </div>
    </div>
  );
}

/* ================= Customers ================= */

export function AdminCustomersPage() {
  const { stats, session, setCustomerRole, grantAdminByEmail, deleteCustomer } = useAdmin();
  const [q, setQ] = useState('');
  const [grantEmail, setGrantEmail] = useState('');
  const [grantBusy, setGrantBusy] = useState(false);
  const [grantMessage, setGrantMessage] = useState(null);
  const iAmMainAdmin = Boolean(session?.isMainAdmin) || isMainAdminEmail(session?.email);
  const list = (stats.customers || []).filter((c) => !q
    || `${c.name} ${c.email} ${c.city || ''}`.toLowerCase().includes(q.toLowerCase()));

  const submitGrant = async (event) => {
    event.preventDefault();
    if (!iAmMainAdmin || grantBusy) return;
    const email = grantEmail.trim().toLowerCase();
    setGrantBusy(true);
    setGrantMessage(null);
    try {
      const result = await grantAdminByEmail(email);
      setGrantMessage({ text: result.alreadyAdmin
        ? `${email} already has Admin access.`
        : `Admin access granted to ${email}. They can sign in with their existing JAYVA password after verifying their email.` });
      setGrantEmail('');
      setQ(email);
    } catch (error) {
      setGrantMessage({ error: true, text: error.message || 'Could not grant Admin access.' });
    } finally {
      setGrantBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHead
        title="Customers"
        sub={`${stats.totalCustomers} customers · Only the Main Admin can make or remove Admins`}
      />
      {iAmMainAdmin && (
        <section className="rounded-xl border border-emerald/15 bg-white p-4 text-left shadow-card sm:p-5">
          <h2 className="font-display text-2xl font-semibold text-emerald">Grant Admin access</h2>
          <p className="mt-1 text-sm text-charcoal/75">Enter the email of an existing JAYVA account. Admins can manage the marketplace.</p>
          <form className="mt-3 flex max-w-xl flex-col items-start gap-2 sm:flex-row sm:items-end" onSubmit={submitGrant}>
            <div className="w-full min-w-0">
              <label className="label" htmlFor="grant-admin-email">Account email</label>
              <input className="input" type="email" id="grant-admin-email" autoComplete="off" required maxLength={254}
                value={grantEmail} onChange={event => setGrantEmail(event.target.value)} />
            </div>
            <button type="submit" className="btn-primary shrink-0" disabled={grantBusy}>{grantBusy ? 'Granting…' : 'Grant access'}</button>
          </form>
          {grantMessage && <p role={grantMessage.error ? 'alert' : 'status'} className={`mt-3 break-words text-sm ${grantMessage.error ? 'text-rust' : 'text-emerald'}`}>{grantMessage.text}</p>}
        </section>
      )}
      <div className="relative min-w-56 max-w-sm">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal/40" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, email or city…" className="input !pl-11" aria-label="Search customers" />
      </div>

      <section className="overflow-hidden rounded-3xl bg-white shadow-card">
        <div className="max-w-full overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead><tr className="border-b border-emerald/10 bg-ivory text-xs uppercase tracking-wider text-charcoal/50">
              <th className="px-6 py-3.5 font-bold">Customer</th><th className="px-4 py-3.5 font-bold">City</th>
              <th className="px-4 py-3.5 font-bold">Orders</th><th className="px-4 py-3.5 font-bold">Total spent</th>
              <th className="px-4 py-3.5 font-bold">Role</th><th className="px-6 py-3.5 font-bold">Action</th>
            </tr></thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id || c.email} className="border-b border-charcoal/5 last:border-0 hover:bg-ivory/60">
                  <td className="px-6 py-3.5">
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sage font-display text-base font-bold text-emerald">
                        {(c.name || '?').charAt(0).toUpperCase()}
                      </span>
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5 truncate font-semibold text-charcoal">
                          {c.name}
                          {c.role === 'admin' && <BadgeCheck className="h-4 w-4 shrink-0 text-brass" />}
                        </span>
                        <span className="block truncate text-xs text-charcoal/45">{c.email}{c.phone ? ` · ${c.phone}` : ''}</span>
                      </span>
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-charcoal/70">{c.city || '—'}</td>
                  <td className="px-4 py-3.5">{c.ordersCount}</td>
                  <td className="px-4 py-3.5 font-semibold text-emerald">{formatPKR(c.totalSpent)}</td>
                  <td className="px-4 py-3.5">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ${c.role === 'admin' ? 'bg-emerald text-ivory' : 'bg-sage text-emerald'}`}>
                      {isMainAdminEmail(c.email) ? 'Main Admin' : c.role === 'admin' ? 'Admin' : c.role === 'seller' ? 'Seller' : 'Customer'}
                    </span>
                  </td>
                  <td className="px-6 py-3.5">
                    {isMainAdminEmail(c.email) ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-emerald">
                        <ShieldCheck className="h-4 w-4 shrink-0 text-brass" /> Protected — cannot be deleted
                      </span>
                    ) : iAmMainAdmin ? (
                      <span className="flex flex-wrap gap-2">
                        {c.role === 'admin' ? (
                          <button type="button" onClick={() => { if (window.confirm(`Remove Admin access from ${c.name}?`)) setCustomerRole(c, 'customer'); }}
                            className="rounded-full bg-sage px-3 py-1.5 text-xs font-bold text-emerald transition hover:bg-sage/70">
                            Remove Admin
                          </button>
                        ) : (
                          <button type="button" onClick={() => { if (window.confirm(`Make ${c.name} an Admin?`)) setCustomerRole(c, 'admin'); }}
                            className="rounded-full bg-emerald px-3 py-1.5 text-xs font-bold text-ivory transition hover:bg-emerald/85">
                            Make Admin
                          </button>
                        )}
                        <button type="button" onClick={() => { if (window.confirm(`Delete ${c.name}'s account permanently?`)) deleteCustomer(c); }}
                          className="inline-flex items-center gap-1 rounded-full bg-terracotta/10 px-3 py-1.5 text-xs font-bold text-terracotta transition hover:bg-terracotta/20">
                          <Trash2 className="h-3.5 w-3.5" /> Delete
                        </button>
                      </span>
                    ) : (
                      <span className="text-charcoal/55">{c.role === 'admin' ? 'Admin' : 'Buyer'}{c.email && session?.email === c.email ? ' (you)' : ''}</span>
                    )}
                  </td>
                </tr>
              ))}
              {list.length === 0 && <tr><td colSpan="6" className="px-6 py-12 text-center text-charcoal/50">No customers match.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      <p className="flex items-start gap-2.5 rounded-3xl bg-sage/70 px-6 py-4 text-left text-sm font-medium text-emerald">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
        Main Admin rule: the Main Admin can make or remove Admins and delete accounts. Nobody can delete or demote the Main Admin.
      </p>
    </div>
  );
}

/* ================= Settings ================= */

export function AdminSettingsPage() {
  const { db, saveSettings } = useAdmin();
  const [form, setForm] = useState(() => ({ ...db.settings }));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => { setForm({ ...db.settings }); }, [db.settings]);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const pakistanTime = value => value ? new Date(value).toLocaleString('sv-SE', { timeZone: 'Asia/Karachi' }).replace(' ', 'T').slice(0, 16) : '';
  const saleFields = ['flashSaleStartsAt', 'flashSaleEndsAt'];
  const [saleTimes, setSaleTimes] = useState(null);
  const currentSaleTimes = saleTimes ?? saleFields.map(key => pakistanTime(form[key]));

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    if (!String(form.storeName || '').trim()) return setError('Store name is required.');
    if (Number(form.deliveryFee) < 0 || Number(form.freeDeliveryOver) < 0) return setError('Delivery amounts cannot be negative.');
    const minPromo = Number(form.minPromoPercent ?? 3);
    if (!(minPromo >= 0 && minPromo <= 100)) return setError('Minimum promoted percent must be between 0 and 100.');
    const [start, end] = currentSaleTimes;
    if ((start || end) && (!start || !end || start >= end)) return setError('Flash sale must end after its start.');
    setError('');
    setSaving(true);
    try {
      await saveSettings({
      storeName: String(form.storeName).trim(),
      tagline: String(form.tagline || '').trim(),
      announcement: String(form.announcement || '').trim(),
      contactEmail: String(form.contactEmail || '').trim(),
      contactPhone: String(form.contactPhone || '').trim(),
      deliveryFee: Number(form.deliveryFee) || 0,
      freeDeliveryOver: Number(form.freeDeliveryOver) || 0,
      minPromoPercent: minPromo,
      payoutSchedule: form.payoutSchedule || 'weekly',
      flashSaleStartsAt: start ? start + ':00+05:00' : '',
      flashSaleEndsAt: end ? end + ':00+05:00' : '',
      });
      setSaleTimes(null);
    } catch (failure) {
      setError(failure.message || 'Settings could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHead title="Settings" sub="Store identity, delivery and contact details shown to customers." />
      <form onSubmit={submit} className="grid items-start gap-4 lg:grid-cols-2">
        <section className="min-w-0 rounded-3xl bg-white p-5 text-left shadow-card sm:p-6">
          <h2 className="font-display text-2xl font-semibold text-emerald">Store identity</h2>
          <div className="mt-5 space-y-4">
            <div>
              <label className="label" htmlFor="s-name">Store name</label>
              <input id="s-name" name="storeName" required value={form.storeName || ''} onChange={set('storeName')} className="input" />
            </div>
            <div>
              <label className="label" htmlFor="s-tagline">Tagline</label>
              <input id="s-tagline" name="tagline" value={form.tagline || ''} onChange={set('tagline')} className="input" />
            </div>
            <div>
              <label className="label" htmlFor="s-announcement">Announcement bar</label>
              <input id="s-announcement" name="announcement" value={form.announcement || ''} onChange={set('announcement')} className="input" />
              <p className="mt-1.5 text-xs text-charcoal/50">Shown at the very top of the store</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="s-email">Contact email</label>
                <input id="s-email" name="contactEmail" type="email" autoComplete="email" value={form.contactEmail || ''} onChange={set('contactEmail')} placeholder="support@jayva.pk" className="input" />
              </div>
              <div>
                <label className="label" htmlFor="s-phone">Contact phone</label>
                <input id="s-phone" name="contactPhone" type="tel" autoComplete="tel" value={form.contactPhone || ''} onChange={set('contactPhone')} placeholder="03xx-xxxxxxx" className="input" />
              </div>
            </div>
          </div>
        </section>

        <section className="min-w-0 rounded-3xl bg-white p-5 text-left shadow-card sm:p-6">
          <h2 className="font-display text-2xl font-semibold text-emerald">Delivery &amp; payment</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="s-fee">Delivery fee (Rs.)</label>
              <input id="s-fee" type="number" min="0" step="1" value={form.deliveryFee ?? 250} onChange={set('deliveryFee')} className="input" />
            </div>
            <div>
              <label className="label" htmlFor="s-free-over">Free delivery over (Rs.)</label>
              <input id="s-free-over" type="number" min="0" step="1" value={form.freeDeliveryOver ?? 5000} onChange={set('freeDeliveryOver')} className="input" />
            </div>
          </div>
          <div className="mt-5 flex items-start gap-3.5 rounded-2xl bg-emerald px-5 py-4 text-ivory">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-ivory/10 text-brass">
              <CreditCard className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block font-semibold">Cash on delivery <span className="ml-1 rounded-full bg-brass px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-deep">COD</span></span>
              <span className="mt-0.5 block text-sm text-ivory/70">
                Buyers pay cash on delivery. Confirm collection before recording payment.
              </span>
            </span>
          </div>
          <p className="mt-3 flex items-start gap-2 text-xs text-charcoal/50">
            <ShoppingBag className="mt-0.5 h-4 w-4 shrink-0" />
            Delivery fee applies below the free-delivery threshold and is shown at checkout before payment.
          </p>
        </section>

        <section className="min-w-0 rounded-xl bg-white p-5 shadow-card lg:col-span-2">
          <h2 className="font-display text-2xl font-semibold text-emerald">Homepage flash sale</h2>
          <p className="mt-2 text-sm text-charcoal/75">Pakistan time. Scheduling changes homepage visibility for deal products. Product prices stay as configured on each listing.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {['Starts at', 'Ends at'].map((label, index) => (
              <label key={label} className="text-sm font-semibold text-emerald">{label}
                <input type="datetime-local" value={currentSaleTimes[index]} className="input mt-1"
                  onChange={event => setSaleTimes(currentSaleTimes.map((time, i) => i === index ? event.target.value : time))} />
              </label>
            ))}
          </div>
          <button type="button" className="btn-ghost mt-3" onClick={() => setSaleTimes(['', ''])}>Clear schedule</button>
        </section>

        <section className="min-w-0 rounded-3xl bg-white p-5 text-left shadow-card sm:p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-semibold text-emerald">Platform controls</h2>
            <span className="chip"><Percent className="h-3.5 w-3.5" /> Promoted percent + payout schedule</span>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="s-min-promo">Minimum promoted percent (%)</label>
              <input id="s-min-promo" type="number" min="0" max="100" step="0.5" value={form.minPromoPercent ?? 3} onChange={set('minPromoPercent')} className="input" />
              <p className="mt-1.5 text-xs text-charcoal/50">
                Every listing gives at least this percent. Sellers may choose more (5% / 10% / custom) to rank on top —
                deducted only when the product sells, never upfront.
              </p>
            </div>
            <div>
              <label className="label" htmlFor="s-payout-schedule">Payout schedule</label>
              <select id="s-payout-schedule" value={form.payoutSchedule || 'weekly'} onChange={set('payoutSchedule')} className="input">
                <option value="daily">{payoutScheduleLabel('daily')}</option>
                <option value="2days">{payoutScheduleLabel('2days')}</option>
                <option value="weekly">{payoutScheduleLabel('weekly')}</option>
              </select>
              <p className="mt-1.5 text-xs text-charcoal/50">When seller payouts become due after delivery. You decide — sellers see the same schedule in their earnings.</p>
            </div>
          </div>
          <p className="mt-4 rounded-2xl bg-ivory px-4 py-3.5 text-sm text-charcoal/70">
            Example: {formatPKR(10000)} sale at {form.minPromoPercent ?? 3}% = {formatPKR(Math.round(10000 * Number(form.minPromoPercent ?? 3) / 100))} platform,
            seller payout {formatPKR(10000 - Math.round(10000 * Number(form.minPromoPercent ?? 3) / 100))} — paid {payoutScheduleLabel(form.payoutSchedule || 'weekly').toLowerCase()}.
          </p>
          {error && <p role="alert" className="mt-4 rounded-2xl bg-terracotta/10 px-4 py-3 text-sm font-medium text-terracotta">{error}</p>}
        </section>

        <section className="min-w-0 overflow-hidden rounded-3xl bg-emerald text-left text-ivory shadow-card lg:col-span-2">
          <div className="flex flex-wrap items-center gap-4 px-6 py-6 sm:px-8">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-ivory/10 font-display text-2xl font-bold text-brass">
              {(form.storeName || 'J').charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-brass">Store preview</p>
              <p className="mt-1 truncate font-display text-3xl font-semibold">{form.storeName || 'JAYVA'}</p>
              <p className="truncate text-sm text-ivory/70">{form.tagline}</p>
              <p className="mt-2 break-words text-sm text-ivory/80">
                Delivery {formatPKR(form.deliveryFee)} · Free over {formatPKR(form.freeDeliveryOver)}
                {form.announcement ? ` · ${form.announcement}` : ''}
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm font-semibold text-brass">
                <CreditCard className="h-4 w-4 shrink-0" />
                Cash on delivery · Minimum {form.minPromoPercent ?? 3}% · Payout {payoutScheduleLabel(form.payoutSchedule || 'weekly')}
              </p>
            </div>
          </div>
        </section>

        <div className="flex justify-end lg:col-span-2">
          <button type="submit" disabled={saving} className="btn-primary px-8">{saving ? "Saving…" : "Save settings"}</button>
        </div>
      </form>
    </div>
  );
}


export function AdminShopsPage() {
  const { db, stats, setShopStatus, deleteShop } = useAdmin();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('All');
  const shops = db.shops || [];
  const productCount = (slug) => db.products.filter((p) => p.shopSlug === slug).length;
  const list = shops.filter((s) => {
    if (filter !== 'All' && s.status !== filter) return false;
    if (q && !`${s.name} ${s.ownerName || ''} ${s.city || ''} ${s.email || ''}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });
  const statusStyle = {
    approved: 'bg-sage text-emerald',
    pending: 'bg-brass/20 text-emerald',
    suspended: 'bg-terracotta/15 text-terracotta',
  };
  return (
    <div className="space-y-6">
      <PageHead
        title="Sellers / Shops"
        sub={`${shops.length} shops · approve new sellers, suspend or delete rule-breakers. Shops with orders not delivered yet are marked in red.`}
      />
      <div className="flex flex-wrap gap-3">
        <div className="relative min-w-56 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal/40" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search shop, owner or city…" className="input !pl-11" aria-label="Search shops" />
        </div>
        {['All', 'approved', 'pending', 'suspended'].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-full px-4 py-2 text-sm font-semibold capitalize transition ${filter === f ? 'bg-emerald text-ivory' : 'bg-white text-charcoal/70 shadow-card hover:text-emerald'}`}
          >
            {f} ({f === 'All' ? shops.length : shops.filter((s) => s.status === f).length})
          </button>
        ))}
      </div>
      <section className="overflow-hidden rounded-3xl bg-white shadow-card">
        <div className="max-w-full overflow-x-auto">
          <table className="w-full min-w-[1040px] text-left text-sm">
            <thead><tr className="border-b border-emerald/10 bg-ivory text-xs uppercase tracking-wider text-charcoal/50">
              <th className="px-6 py-3.5 font-bold">Shop</th><th className="px-4 py-3.5 font-bold">Owner</th>
              <th className="px-4 py-3.5 font-bold">City</th><th className="px-4 py-3.5 font-bold">Products</th>
              <th className="px-4 py-3.5 font-bold">Sales</th><th className="px-4 py-3.5 font-bold">Not delivered</th>
              <th className="px-4 py-3.5 font-bold">Visitors</th>
              <th className="px-4 py-3.5 font-bold">Rating</th><th className="px-4 py-3.5 font-bold">Status</th>
              <th className="px-6 py-3.5 text-right font-bold">Actions</th>
            </tr></thead>
            <tbody>
              {list.map((s) => (
                <tr key={s.slug} className="border-b border-charcoal/5 last:border-0 hover:bg-ivory/60">
                  <td className="px-6 py-3.5">
                    <span className="flex items-center gap-3">
                      {s.logo
                        ? <img src={s.logo} alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" />
                        : <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-emerald font-display text-lg font-bold text-brass">{s.name.charAt(0).toUpperCase()}</span>}
                      <span className="min-w-0">
                        <Link to={`/shop/${s.slug}`} className="flex items-center gap-1.5 truncate font-semibold hover:text-emerald">
                          {s.name} {s.verified && <ShieldCheck className="h-4 w-4 shrink-0 text-brass" />}
                        </Link>
                        <span className="block text-xs text-charcoal/45">/shop/{s.slug}{s.vacationMode ? ' · vacation mode' : ''}</span>
                        {(s.category || s.customCategory) && <span className="block text-xs font-semibold text-emerald">{s.category === 'other' && s.customCategory ? `Other: ${s.customCategory}` : s.category}</span>}
                      </span>
                    </span>
                  </td>
                  <td className="px-4 py-3.5">{s.ownerName || '—'}<span className="block text-xs text-charcoal/45">{s.email}</span></td>
                  <td className="px-4 py-3.5 text-charcoal/70">{s.city || '—'}</td>
                  <td className="px-4 py-3.5">{productCount(s.slug)}</td>
                  <td className="px-4 py-3.5 font-bold text-emerald">{formatPKR(s.sales ?? stats.shopSales?.find((x) => x.slug === s.slug)?.sales ?? 0)}</td>
                  <td className="px-4 py-3.5">
                    {(() => {
                      const u = s.undeliveredOrders ?? stats.shopSales?.find((x) => x.slug === s.slug)?.undeliveredOrders ?? 0;
                      const amt = s.undeliveredAmount ?? stats.shopSales?.find((x) => x.slug === s.slug)?.undeliveredAmount ?? 0;
                      return u > 0 ? (
                        <span className="inline-flex rounded-full bg-terracotta/15 px-2.5 py-1 text-[11px] font-bold text-terracotta">
                          {u} order(s) · {formatPKR(amt)}
                        </span>
                      ) : <span className="text-charcoal/45">None</span>;
                    })()}
                  </td>
                  <td className="px-4 py-3.5">
                    {(() => {
                      const v = s.visitors || stats.shopVisitors?.[s.slug];
                      if (!v) return '—';
                      return (<>
                        <span className="font-semibold text-emerald">{v.today.toLocaleString('en-PK')} today</span>
                        <span className="block text-xs text-charcoal/45">
                          Last 7 days {v.last7Days.toLocaleString('en-PK')} · Total {v.total.toLocaleString('en-PK')}
                          {' · '}Product views {(v.productViews?.total || 0).toLocaleString('en-PK')}
                          {v.demo ? ' (demo)' : ''}
                        </span>
                      </>);
                    })()}
                  </td>
                  <td className="px-4 py-3.5">{s.rating ? Number(s.rating).toFixed(1) : 'New'}</td>
                  <td className="px-4 py-3.5">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold capitalize ${statusStyle[s.status] || statusStyle.pending}`}>{s.status}</span>
                  </td>
                  <td className="px-6 py-3.5">
                    <span className="flex justify-end gap-2">
                      {s.status === 'pending' && (
                        <button onClick={() => setShopStatus(s.slug, 'approved')} className="btn-ghost !px-4 !py-2">Approve</button>
                      )}
                      {s.status === 'suspended' && (
                        <button onClick={() => setShopStatus(s.slug, 'approved')} className="btn-ghost !px-4 !py-2">
                          <RotateCcw className="h-4 w-4" /> Reactivate
                        </button>
                      )}
                      {s.status !== 'suspended' && (
                        <button
                          onClick={() => { if (window.confirm(`Suspend "${s.name}"? Its products will be hidden from the marketplace.`)) setShopStatus(s.slug, 'suspended'); }}
                          className="inline-flex items-center gap-1.5 rounded-full border border-terracotta/30 bg-white px-4 py-2 text-sm font-semibold text-terracotta transition hover:bg-terracotta/10"
                        >
                          Suspend
                        </button>
                      )}
                      <button
                        onClick={() => { if (window.confirm(`Delete the account of "${s.name}"? The shop and all ${productCount(s.slug)} listings will be deleted, any pending payout will be forfeited (JAYVA will not pay it), and on next login the seller will see: "You broke the platform rules, so JAYVA has deleted your account."`)) deleteShop(s.slug); }}
                        className="inline-flex items-center gap-1.5 rounded-full bg-terracotta px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
                      >
                        <Trash2 className="h-4 w-4" /> Delete
                      </button>
                    </span>
                  </td>
                </tr>
              ))}
              {list.length === 0 && <tr><td colSpan="10" className="px-6 py-12 text-center text-charcoal/50">No shops match.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      <p className="text-left text-sm text-charcoal/55">
        Suspended shops&rsquo; products disappear from the storefront immediately; reactivating brings them back. Deleting an account removes the shop and all its listings and forfeits any pending payout — use it for rule-breakers, including sellers who took orders and did not deliver them.
      </p>
    </div>
  );
}


export function AdminPayoutsPage() {
  const { db, payoutSellers, markSellerPaid } = useAdmin();
  const schedule = db.settings.payoutSchedule || 'weekly';
  const totals = {
    available: payoutSellers.reduce((sum, x) => sum + x.availableAmount, 0),
    pending: payoutSellers.reduce((sum, x) => sum + x.pendingAmount, 0),
    paidOut: payoutSellers.reduce((sum, x) => sum + x.paidOut, 0),
  };
  const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
  return (
    <div className="space-y-6">
      <PageHead
        title="Payouts"
        sub={`Sale proceeds are held by the platform first — the percent is deducted and the balance goes to the seller. Schedule: ${payoutScheduleLabel(schedule)} (change it in Settings).`}
      />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard icon={PayoutIcon} label="Due now (Available)" value={formatPKR(totals.available)} sub="Due date reached" alert={totals.available > 0} />
        <StatCard icon={Timer} label="Pending payout" value={formatPKR(totals.pending)} sub="Due date not reached yet" />
        <StatCard icon={CheckCircle2} label="Paid out" value={formatPKR(totals.paidOut)} sub="Already paid to sellers" />
        <StatCard icon={Percent} label="Minimum percent" value={`${db.settings.minPromoPercent ?? 3}%`} sub="Sellers may choose more" />
      </div>

      <section className="overflow-hidden rounded-3xl bg-white shadow-card">
        <h2 className="px-6 py-5 text-left font-display text-2xl font-semibold text-emerald">Seller payouts due</h2>
        <div className="max-w-full overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead><tr className="border-y border-emerald/10 bg-ivory text-xs uppercase tracking-wider text-charcoal/50">
              <th className="px-6 py-3 font-bold">Seller / Shop</th><th className="px-4 py-3 font-bold">Available (due)</th>
              <th className="px-4 py-3 font-bold">Due date</th><th className="px-4 py-3 font-bold">Pending</th>
              <th className="px-4 py-3 font-bold">Paid out</th><th className="px-6 py-3 text-right font-bold">Action</th>
            </tr></thead>
            <tbody>
              {payoutSellers.map((x) => (
                <tr key={x.shopSlug} className="border-b border-charcoal/5 last:border-0 hover:bg-ivory/60">
                  <td className="px-6 py-3.5">
                    <span className="block font-semibold text-emerald">{x.shopName}</span>
                    <span className="block text-xs text-charcoal/45">{x.ownerName} · {x.city}</span>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="font-bold text-emerald">{formatPKR(x.availableAmount)}</span>
                    {x.availableOrders.length > 0 && <span className="block text-xs text-charcoal/45">{x.availableOrders.length} order(s): {x.availableOrders.join(', ')}</span>}
                    {x.returnAdjustments > 0 && <span className="block text-xs font-semibold text-terracotta">Return adjustment − {formatPKR(x.returnAdjustments)} adjusted from the payout</span>}
                    {x.pendingReturns > 0 && <span className="block text-xs font-semibold text-terracotta">{x.pendingReturns} return request pending</span>}
                  </td>
                  <td className="px-4 py-3.5 text-charcoal/70">{fmtDate(x.earliestDueDate)}</td>
                  <td className="px-4 py-3.5">
                    {formatPKR(x.pendingAmount)}
                    {x.nextDueDate && <span className="block text-xs text-charcoal/45">next due {fmtDate(x.nextDueDate)}</span>}
                  </td>
                  <td className="px-4 py-3.5">{formatPKR(x.paidOut)}</td>
                  <td className="px-6 py-3.5 text-right">
                    <button
                      onClick={() => markSellerPaid(x.shopSlug)}
                      disabled={x.availableAmount <= 0}
                      className="btn-primary !px-5 !py-2.5 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Mark paid
                    </button>
                  </td>
                </tr>
              ))}
              {payoutSellers.length === 0 && (
                <tr><td colSpan="6" className="px-6 py-12 text-center text-charcoal/50">No sellers yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="px-6 py-4 text-left text-xs text-charcoal/45">
          Example: {formatPKR(10000)} sale, 3% = {formatPKR(300)} platform, seller payout {formatPKR(9700)}.
          Marking as paid updates the status to Paid in the seller's earnings. No real payment is made in demo mode.
        </p>
      </section>

      <section className="overflow-hidden rounded-3xl bg-white shadow-card">
        <h2 className="px-6 py-5 text-left font-display text-2xl font-semibold text-emerald">Payout history</h2>
        <div className="max-w-full overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead><tr className="border-y border-emerald/10 bg-ivory text-xs uppercase tracking-wider text-charcoal/50">
              <th className="px-6 py-3 font-bold">Reference</th><th className="px-4 py-3 font-bold">Seller</th>
              <th className="px-4 py-3 font-bold">Orders</th><th className="px-4 py-3 font-bold">Sale</th>
              <th className="px-4 py-3 font-bold">Deduction</th><th className="px-4 py-3 font-bold">Payout</th>
              <th className="px-4 py-3 font-bold">Paid date</th><th className="px-6 py-3 font-bold">Status</th>
            </tr></thead>
            <tbody>
              {(db.payouts || []).map((pay) => (
                <tr key={pay.id || pay.reference} className="border-b border-charcoal/5 last:border-0 hover:bg-ivory/60">
                  <td className="px-6 py-3.5 font-semibold text-emerald">{pay.reference}</td>
                  <td className="px-4 py-3.5">{pay.shopName || pay.shopSlug}</td>
                  <td className="px-4 py-3.5 text-charcoal/60">{(pay.orderNumbers || []).join(', ') || '—'}</td>
                  <td className="px-4 py-3.5">{pay.gross != null ? formatPKR(pay.gross) : '—'}</td>
                  <td className="px-4 py-3.5 font-semibold text-terracotta">{pay.commission != null ? `− ${formatPKR(pay.commission)}` : '—'}</td>
                  <td className="px-4 py-3.5 font-bold text-emerald">{formatPKR(pay.amount)}</td>
                  <td className="px-4 py-3.5 text-charcoal/60">{fmtDate(pay.paidAt || pay.date)}</td>
                  <td className="px-6 py-3.5"><span className={statusBadge(pay.status)}>{pay.status}</span></td>
                </tr>
              ))}
              {(db.payouts || []).length === 0 && (
                <tr><td colSpan="8" className="px-6 py-10 text-center text-charcoal/50">No payouts yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/* ================= Payment Method ================= */

export function AdminPaymentMethodPage() {
  const { db, savePaymentMethod } = useAdmin();
  const saved = db.paymentMethod || {};
  const [form, setForm] = useState(() => ({ ...saved }));
  const [error, setError] = useState('');
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => { setForm({ ...(db.paymentMethod || {}) }); }, [db.paymentMethod]);

  const set = (key) => (e) => {
    setJustSaved(false);
    setForm((f) => ({ ...f, [key]: e.target.value }));
  };

  const submit = (e) => {
    e.preventDefault();
    const accountTitle = String(form.accountTitle || '').trim();
    const bankName = String(form.bankName || '').trim();
    const ibanOrAccountNumber = String(form.ibanOrAccountNumber || '').replace(/\s+/g, '').toUpperCase();
    const merchantId = String(form.merchantId || '').trim();
    if (!accountTitle) return setError('Account title is required.');
    if (!bankName) return setError('Bank name is required.');
    if (!ibanOrAccountNumber) return setError('IBAN / account number is required.');
    if (ibanOrAccountNumber.startsWith('PK') && !/^PK\d{2}[A-Z]{4}[A-Z0-9]{16}$/.test(ibanOrAccountNumber)) {
      return setError('Please enter a valid Pakistani IBAN (24 characters, starting with PK).');
    }
    if (!/^[A-Z0-9-]{6,34}$/.test(ibanOrAccountNumber)) {
      return setError('IBAN / account number must be 6 to 34 letters, numbers or hyphens.');
    }
    if (merchantId && !/^[A-Za-z0-9._-]{2,64}$/.test(merchantId)) {
      return setError('Merchant ID can contain letters, numbers, dots, hyphens and underscores.');
    }
    setError('');
    savePaymentMethod({ accountTitle, bankName, ibanOrAccountNumber, merchantId });
    setJustSaved(true);
  };

  const maskedAccount = saved.ibanOrAccountNumber
    ? `•••• ${String(saved.ibanOrAccountNumber).slice(-4)}`
    : 'Not saved yet';

  return (
    <div className="space-y-6">
      <PageHead
        title="Payment Method"
        sub="Set the platform merchant / payment account. Only the Admin can see or change these details."
      />

      <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
        <StatCard icon={Landmark} label="Merchant account" value="Not connected"
          sub="Details can be saved now; the gateway will be connected later" alert />
        <StatCard icon={CreditCard} label="Checkout" value="COD"
          sub="Cash is collected on delivery" />
        <StatCard icon={ShieldCheck} label="Saved account" value={maskedAccount}
          sub={saved.bankName || 'No bank account saved yet'} />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <form onSubmit={submit} className="min-w-0 rounded-3xl bg-white p-5 text-left shadow-card sm:p-6">
          <h2 className="font-display text-2xl font-semibold text-emerald">Merchant / payment account</h2>
          <p className="mt-1.5 text-sm text-charcoal/60">
            Enter the account where platform sale proceeds will be received once the merchant gateway is connected.
          </p>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="pm-account-title">Account title *</label>
              <input id="pm-account-title" name="accountTitle" autoComplete="organization" required
                value={form.accountTitle || ''} onChange={set('accountTitle')}
                placeholder="e.g. JAYVA" className="input" />
            </div>
            <div>
              <label className="label" htmlFor="pm-bank-name">Bank name *</label>
              <input id="pm-bank-name" name="bankName" autoComplete="organization" required
                value={form.bankName || ''} onChange={set('bankName')}
                placeholder="e.g. Meezan Bank" className="input" />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="pm-iban">IBAN / account number *</label>
              <input id="pm-iban" name="ibanOrAccountNumber" autoComplete="off" required
                value={form.ibanOrAccountNumber || ''} onChange={set('ibanOrAccountNumber')}
                placeholder="PK00 BANK 0000 0000 0000 0000" className="input uppercase" />
              <p className="mt-1.5 text-xs text-charcoal/50">Spaces are removed when the details are saved.</p>
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="pm-merchant-id">Merchant ID</label>
              <input id="pm-merchant-id" name="merchantId" autoComplete="off"
                value={form.merchantId || ''} onChange={set('merchantId')}
                placeholder="Add it when the merchant account is issued" className="input" />
              <p className="mt-1.5 text-xs text-charcoal/50">Optional for now — you can add or update it later.</p>
            </div>
          </div>

          {error && <p role="alert" className="mt-5 rounded-2xl bg-terracotta/10 px-4 py-3 text-sm font-medium text-terracotta">{error}</p>}
          {justSaved && !error && (
            <p role="status" className="mt-5 flex items-start gap-2 rounded-2xl bg-sage px-4 py-3 text-sm font-semibold text-emerald">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              Payment method details saved. The merchant gateway is not connected yet.
            </p>
          )}

          <div className="mt-6 flex justify-end">
            <button type="submit" className="btn-primary px-8">Save payment method</button>
          </div>
        </form>

        <aside className="min-w-0 space-y-4">
          <section className="rounded-3xl bg-emerald p-5 text-left text-ivory shadow-card sm:p-6">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-ivory/10 text-brass">
              <CreditCard className="h-5 w-5" />
            </span>
            <h2 className="mt-4 font-display text-2xl font-semibold">Cash on delivery</h2>
            <p className="mt-2 text-sm leading-6 text-ivory/75">
              Checkout uses cash on delivery. Saved merchant details do not activate online payments.
            </p>
            <span className="mt-4 inline-flex rounded-full bg-brass px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-deep">
              Gateway not connected
            </span>
          </section>

          <section className="rounded-3xl bg-white p-5 text-left shadow-card sm:p-6">
            <h2 className="font-display text-xl font-semibold text-emerald">Saved details</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-4"><dt className="text-charcoal/55">Account title</dt><dd className="min-w-0 break-words text-right font-semibold">{saved.accountTitle || '—'}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-charcoal/55">Bank</dt><dd className="min-w-0 break-words text-right font-semibold">{saved.bankName || '—'}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-charcoal/55">IBAN / account</dt><dd className="shrink-0 font-semibold">{maskedAccount}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-charcoal/55">Merchant ID</dt><dd className="min-w-0 break-all text-right font-semibold">{saved.merchantId || 'Not added yet'}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-charcoal/55">Last updated</dt><dd className="shrink-0 font-semibold">{saved.updatedAt ? formatDate(saved.updatedAt) : '—'}</dd></div>
            </dl>
            <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-charcoal/50">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald" />
              These details are Admin-only and are never shown to buyers or sellers.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
