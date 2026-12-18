import { useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useMatch, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Heart, LayoutDashboard, LogOut, MapPin, Package, RotateCcw, ShoppingBag, Store, Truck, UserRound, XCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext.jsx';
import ProductCard, { SectionHeading } from '../components/ProductCard.jsx';
import { formatPKR, isApiMode } from '../lib/api.js';
import {
  CANCEL_REASONS, ORDER_STATUSES, RETURN_REASONS, STATUS_LABEL, TRACK_STEPS,
  estimatedDeliveryDate, formatDate,
} from '../lib/orders.js';
import { isSupabaseConfigured, recoverySession, supabase } from '../lib/supabase.js';
import {
  SAME_PASSWORD_MESSAGE, applyLinkedResponse, clearLinkedSessions, cleanEmail,
  demoBuyerAccount, demoSellerAccount, openSellerSideFor, rememberDemoBuyerAccount,
} from '../lib/linkedSession.js';

function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="mx-auto max-w-[28rem] px-4 py-6 sm:py-10">
      <Link to="/" className="mb-3 inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-semibold text-emerald hover:underline"><ArrowLeft className="h-4 w-4" /> Back to store</Link>
      <div className="rounded-2xl border border-emerald/15 bg-white p-5 shadow-card sm:p-6">
        <h1 className="font-display text-3xl font-semibold text-emerald">{title}</h1>
        <p className="mt-2 text-sm text-charcoal/65">{subtitle}</p>
        {children}
        <div className="mt-6 border-t border-charcoal/10 pt-5 text-center text-sm text-charcoal/65">{footer}</div>
      </div>
      {!isSupabaseConfigured && !isApiMode && (
        <p className="mt-4 rounded-2xl bg-sage px-4 py-3 text-center text-xs font-medium text-emerald">
          Demo mode — accounts are saved on this device only. Connect Supabase for real accounts.
        </p>
      )}
    </div>
  );
}

export function LoginPage() {
  const { user, authReady, setUser, showToast } = useStore();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const destination = params.get('next') === 'checkout' ? '/checkout' : '/account';
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // Already signed in on this device: never ask for login again.
  if (authReady && user && !busy) return <Navigate to={destination} replace />;
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setError('');
    const clean = cleanEmail(email);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean) || !password) {
      setError('Enter your email address and password.');
      return;
    }
    // Buyer and seller accounts are separate records, but the SAME email may
    // hold both — one sign-in then opens both sides (linked session).
    setBusy(true);
    try {
      if (isSupabaseConfigured) {
        const { data, error: err } = await supabase.auth.signInWithPassword({ email: clean, password });
        if (err) throw err;
        const { data: profile, error: profileError } = await supabase.from('profiles').select('*').eq('id', data.user.id).maybeSingle();
        if (profileError) {
          await supabase.auth.signOut();
          throw new Error('We could not load your buyer account. Please try again.');
        }
        if (!(profile?.role === 'customer' || profile?.is_buyer)) {
          await supabase.auth.signOut();
          throw new Error('No buyer account for this email yet. Create a buyer account with the same email — one sign-in will open both.');
        }
        // Linked: same identity may also be a seller; SellerProvider restores
        // that side from this session, no second password.
      } else if (isApiMode) {
        const res = await fetch(`${(import.meta.env.VITE_API_URL || '').replace(/\/$/, '')}/api/buyer/login`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: clean, password }),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error || 'Invalid buyer email or password.');
        setUser({ id: 'demo', email: clean, name: body.buyer?.name || clean.split('@')[0], token: body.token });
        applyLinkedResponse(body, clean, body.token); // seller side opens too
      } else {
        const buyer = demoBuyerAccount(clean);
        const seller = demoSellerAccount(clean);
        if (buyer && buyer.password !== password) throw new Error('Invalid buyer email or password.');
        if (!buyer && seller) {
          throw new Error('No buyer account for this email yet. Create a buyer account with the same email — one sign-in will open both.');
        }
        if (!buyer && clean === 'buyer@jayva.pk' && password !== 'buyer123') {
          throw new Error('Invalid buyer email or password.');
        }
        const name = buyer?.name || clean.split('@')[0].replace(/[._-]/g, ' ');
        rememberDemoBuyerAccount({ email: clean, password, name });
        setUser({ id: 'demo', email: clean, name });
        openSellerSideFor(clean); // linked: seller dashboard without re-login
      }
      showToast('Welcome back to JAYVA.');
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally { setBusy(false); }
  };
  return (
    <AuthShell title="Sign In" subtitle={destination === '/checkout' ? 'Sign in to continue to checkout.' : 'Sign in to track orders and manage your wishlist.'}
      footer={<>New to JAYVA? <Link to="/join" className="font-semibold text-emerald hover:underline">Create an account — Buyer or Seller</Link><span className="mt-2 block">Seller account? <Link to="/seller/login" className="font-semibold text-emerald hover:underline">Seller Sign In</Link></span></>}>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <div><label className="label" htmlFor="li-email">Email</label><input id="li-email" name="email" autoComplete="email" type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></div>
        <div>
          <div className="flex items-baseline justify-between gap-2">
            <label className="label" htmlFor="li-pass">Password</label>
            <Link to="/forgot-password" className="mb-1.5 text-sm font-medium text-emerald hover:underline">Forgot password?</Link>
          </div>
          <div className="relative">
            <input id="li-pass" name="pass" autoComplete="current-password" type={showPassword ? 'text' : 'password'} required className="input !pr-16" value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="button" aria-controls="li-pass" className="absolute inset-y-0 right-0 rounded-r-xl px-3 text-sm font-semibold text-emerald" onClick={() => setShowPassword((value) => !value)}>{showPassword ? 'Hide' : 'Show'}</button>
          </div>
        </div>
        {error && <p className="rounded-xl bg-terracotta/10 px-4 py-3 text-sm font-medium text-rust" role="alert">{error}</p>}
        <button disabled={busy} className="btn-primary w-full !py-3.5">{busy ? 'Signing in…' : 'Sign In'}</button>
      </form>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { setUser, showToast } = useStore();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 6) {
      setError('Enter your name, a valid email and a password of at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      const clean = cleanEmail(email);
      if (!isSupabaseConfigured && !isApiMode) {
        if (demoBuyerAccount(clean)) throw new Error('A buyer account with this email already exists. Please sign in.');
        const seller = demoSellerAccount(clean);
        if (seller?.account?.password && seller.account.password !== password) {
          throw new Error(SAME_PASSWORD_MESSAGE);
        }
      }
      if (isSupabaseConfigured) {
        const { error: err } = await supabase.auth.signUp({ email, password, options: { data: { name, role: 'customer' } } });
        if (err) throw err;
        showToast('Account created — please check your email to confirm, then sign in.');
        navigate('/login');
        return;
      }
      if (isApiMode) {
        const res = await fetch(`${(import.meta.env.VITE_API_URL || '').replace(/\/$/, '')}/api/buyer/register`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, email, password }),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error || 'Could not create your account.');
        setUser({ id: 'demo', email: clean, name, token: body.token });
        applyLinkedResponse(body, clean, body.token);
      } else {
        rememberDemoBuyerAccount({ email: clean, password, name });
        setUser({ id: 'demo', email: clean, name });
        openSellerSideFor(clean);
      }
      showToast('Welcome to JAYVA — your account is ready.');
      navigate('/account');
    } catch (err) {
      setError(err.message);
    } finally { setBusy(false); }
  };
  return (
    <AuthShell title="Create your buyer account" subtitle="Faster checkout, order tracking and a wishlist that follows you. Already sell with this email? Use the same password — one sign-in opens both accounts."
      footer={<>Already have a buyer account? <Link to="/login" className="font-semibold text-emerald hover:underline">Sign In</Link><span className="mt-2 block">Want to sell instead? <Link to="/seller/register" className="font-semibold text-emerald hover:underline">Open a seller shop</Link> · <Link to="/join" className="font-semibold text-emerald hover:underline">Choose account type</Link></span></>}>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <div><label className="label" htmlFor="rg-name">Full name</label><input id="rg-name" name="name" autoComplete="name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" /></div>
        <div><label className="label" htmlFor="rg-email">Email</label><input id="rg-email" name="email" autoComplete="email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></div>
        <div><label className="label" htmlFor="rg-pass">Password</label><input id="rg-pass" name="pass" autoComplete="new-password" type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" /></div>
        {error && <p className="rounded-xl bg-terracotta/10 px-4 py-3 text-sm font-medium text-rust" role="alert">{error}</p>}
        <button disabled={busy} className="btn-primary w-full !py-3.5">{busy ? 'Creating account…' : 'Create Account'}</button>
      </form>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [params] = useSearchParams();
  const seller = params.get('role') === 'seller';
  const submit = async (e) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setMsg('Please enter a valid email address.'); return; }
    if (!isSupabaseConfigured) {
      setMsg('Password reset email is unavailable in this storefront configuration.');
      return;
    }
    setBusy(true);
    try {
      const redirectTo = new URL('/reset-password', window.location.origin);
      if (seller) redirectTo.searchParams.set('role', 'seller');
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail(email), { redirectTo: redirectTo.href });
      if (error) throw error;
      setMsg('If an account exists, check your inbox for a reset link.');
    } catch {
      setMsg('We could not send a reset link. Please try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <AuthShell title="Forgot password" subtitle="Enter your email and we will send a reset link."
      footer={<>Remembered it? <Link to={seller ? "/seller/login" : "/login"} className="font-semibold text-emerald hover:underline">Sign in</Link></>}>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <div><label className="label" htmlFor="fp-email">Email</label><input id="fp-email" name="email" autoComplete="email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></div>
        {msg && <p className="rounded-xl bg-sage px-4 py-3 text-sm font-medium text-emerald" role="status">{msg}</p>}
        <button disabled={busy} className="btn-primary w-full !py-3.5">{busy ? "Sending…" : "Send reset link"}</button>
      </form>
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const seller = params.get('role') === 'seller';
  const [ready, setReady] = useState(Boolean(recoverySession()));
  const [checking, setChecking] = useState(Boolean(supabase));
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!supabase) return undefined;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || event === 'INITIAL_SESSION' || event === 'SIGNED_OUT') {
        setReady(Boolean(session && recoverySession()?.user.id === session.user.id));
        setChecking(false);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (password.length < 6 || password !== confirmation) {
      setError('Enter at least six characters and make sure the passwords match.');
      return;
    }
    if (!recoverySession() || busy) return;
    setBusy(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      setDone(true);
      await supabase.auth.signOut({ scope: 'local' });
    } catch (updateError) {
      setError(updateError.message || 'Could not update your password.');
    } finally {
      setBusy(false);
    }
  };

  const loginTo = seller ? '/seller/login' : '/login';
  const forgotTo = seller ? '/forgot-password?role=seller' : '/forgot-password';
  return (
    <AuthShell title="Set a new password" subtitle="Choose a new password for your JAYVA account."
      footer={<Link to={loginTo} className="font-semibold text-emerald hover:underline">Back to sign in</Link>}>
      {done ? <p className="mt-4 text-sm font-semibold text-emerald" role="status">Password updated. You can sign in with your new password.</p>
        : checking ? <p className="mt-4 text-sm" role="status">Checking your reset link…</p>
        : !ready ? <p className="mt-4 text-sm">This reset link is unavailable or expired. <Link to={forgotTo} className="font-semibold text-emerald underline">Request a new link</Link>.</p>
        : <form className="mt-5 space-y-4" onSubmit={submit}>
          <div><label htmlFor="reset-new" className="label">New password</label><input id="reset-new" className="input" type="password" autoComplete="new-password" minLength={6} required value={password} onChange={(event) => setPassword(event.target.value)} /></div>
          <div><label htmlFor="reset-confirm" className="label">Confirm password</label><input id="reset-confirm" className="input" type="password" autoComplete="new-password" required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></div>
          {error && <p role="alert" className="text-sm text-rust">{error}</p>}
          <button className="btn-primary w-full" disabled={busy}>{busy ? 'Updating…' : 'Update password'}</button>
        </form>}
    </AuthShell>
  );
}

export function AccountLayout() {
  const { user, authReady, setUser, showToast } = useStore();
  const navigate = useNavigate();
  const guestWishlist = useMatch('/account/wishlist');
  // Wait for the saved session to restore before deciding — a signed-in
  // buyer refreshing the page must not be sent back to login.
  if (!authReady) return <div className="mx-auto max-w-md px-4 py-20 text-center text-sm font-medium text-charcoal/60">Restoring your session…</div>;
  if (!user && guestWishlist) return (
    <main className="mx-auto max-w-7xl px-4 py-10">
      <p className="mb-4 text-sm">Guest wishlist · Saved in this browser. Signing in opens your account wishlist.</p>
      <Outlet />
    </main>
  );
  if (!user) return <Navigate to="/login" replace />;
  const links = [
    ['/account', LayoutDashboard, 'Dashboard', true],
    ['/account/orders', Package, 'My Orders', false],
    ['/account/returns', RotateCcw, 'Return / Refund', false],
    ['/account/wishlist', Heart, 'Wishlist', false],
    ['/account/profile', UserRound, 'Profile Settings', false],
  ];
  const signOut = async () => {
    if (isSupabaseConfigured) await supabase.auth.signOut();
    clearLinkedSessions(user?.email); // linked seller side ends too
    setUser(null);
    showToast('Signed out. See you soon.');
    navigate('/');
  };
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="grid items-start gap-8 lg:grid-cols-[260px_1fr]">
        <aside className="rounded-3xl bg-white p-5 shadow-card">
          <div className="flex items-center gap-3.5 px-2 pb-5">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-emerald font-display text-xl font-bold text-ivory">{user.name.charAt(0).toUpperCase()}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold capitalize">{user.name}</p>
              <p className="truncate text-sm text-charcoal/55">{user.email}</p>
            </div>
          </div>
          <nav className="grid gap-1" aria-label="Account">
            {links.map(([to, Icon, label, end]) => (
              <NavLink key={to} to={to} end={end} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${isActive ? 'bg-emerald text-ivory' : 'text-charcoal/75 hover:bg-sage'}`}>
                <Icon className="h-4.5 w-4.5 h-[18px] w-[18px]" /> {label}
              </NavLink>
            ))}
            {(() => {
              // Linked session: same email also has a seller account — switch
              // to the Seller Dashboard with no second sign-in.
              try {
                const seller = JSON.parse(localStorage.getItem('jayva:sellerSession:v1') || 'null');
                if (seller?.shopSlug && cleanEmail(seller.email) === cleanEmail(user.email)) {
                  return (
                    <NavLink to="/seller" className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-charcoal/75 transition hover:bg-sage">
                      <Store className="h-[18px] w-[18px]" /> Seller Dashboard
                    </NavLink>
                  );
                }
              } catch { /* ignore */ }
              return null;
            })()}
            <button onClick={signOut} className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium text-terracotta transition hover:bg-terracotta/10">
              <LogOut className="h-[18px] w-[18px]" /> Sign Out
            </button>
          </nav>
        </aside>
        <div className="min-w-0"><Outlet /></div>
      </div>
    </div>
  );
}

export function DashboardPage() {
  const { user, orders, wishlist, cartCount } = useStore();
  const spent = orders.filter((o) => o.status !== 'Cancelled').reduce((n, o) => n + o.total, 0);
  const cards = [
    [Package, 'Total orders', orders.length, '/account/orders'],
    [Heart, 'Wishlist items', wishlist.length, '/account/wishlist'],
    [ShoppingBag, 'Items in cart', cartCount, '/cart'],
  ];
  return (
    <div>
      <SectionHeading eyebrow="Your account" title={`Welcome, ${user.name.split(' ')[0]}`} />
      <div className="grid gap-4 sm:grid-cols-3 sm:gap-5">
        {cards.map(([Icon, label, value, to]) => (
          <Link key={label} to={to} className="flex h-full flex-col rounded-3xl bg-white p-6 shadow-card transition hover:-translate-y-1 hover:shadow-lift">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-sage text-emerald"><Icon className="h-6 w-6" /></span>
            <p className="mt-4 font-display text-4xl font-semibold text-emerald">{value}</p>
            <p className="mt-1 text-sm text-charcoal/60">{label}</p>
          </Link>
        ))}
      </div>
      <div className="mt-6 rounded-3xl bg-emerald p-7 text-ivory">
        <p className="text-sm text-ivory/70">Lifetime shopping with JAYVA</p>
        <p className="mt-1 font-display text-4xl font-semibold">{formatPKR(spent)}</p>
        <Link to="/products" className="btn-brass mt-5">Continue shopping</Link>
      </div>
      <div className="mt-8">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-semibold text-emerald">Recent orders</h2>
          {orders.length > 0 && <Link to="/account/orders" className="text-sm font-semibold text-emerald hover:text-brass">View all orders</Link>}
        </div>
        {orders.length > 0 ? (
          <div className="space-y-4">{orders.slice(0, 3).map((o) => <OrderCard key={o.orderNumber} order={o} />)}</div>
        ) : (
          <p className="mt-4 rounded-3xl bg-white px-6 py-8 text-center text-sm text-charcoal/60 shadow-card">No orders yet. When you place an order, it will appear here with live tracking.</p>
        )}
      </div>
    </div>
  );
}


export function orderStatusBadge(status) {
  const map = {
    Pending: 'bg-brass/20 text-emerald',
    Confirmed: 'bg-sage text-emerald',
    'On the way': 'bg-emerald text-ivory',
    Delivered: 'bg-emerald text-ivory',
    Cancelled: 'bg-terracotta/15 text-terracotta',
    Approved: 'bg-sage text-emerald',
    Rejected: 'bg-terracotta/15 text-terracotta',
    'Refund paid': 'bg-emerald text-ivory',
  };
  return `inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ${map[status] || 'bg-sage text-emerald'}`;
}

function TrackTimeline({ order }) {
  if (order.status === 'Cancelled') {
    return (
      <p className="flex items-start gap-2.5 rounded-2xl bg-terracotta/10 px-4 py-3.5 text-sm font-medium text-terracotta">
        <XCircle className="mt-0.5 h-5 w-5 shrink-0" />
        <span>
          Order cancelled{order.cancelledAt ? ` on ${formatDate(order.cancelledAt)}` : ''}
          {order.cancelReason ? <> — reason: <strong>{order.cancelReason}</strong></> : ''}
          {order.cancelledBy ? ` (${order.cancelledBy === 'buyer' ? 'you' : order.cancelledBy} cancelled it)` : ''}.
          Stock has been restored.
        </span>
      </p>
    );
  }
  const idx = Math.max(0, TRACK_STEPS.findIndex(([status]) => status === order.status));
  return (
    <div>
      <div className="flex items-start" aria-label={`Track order: ${STATUS_LABEL[order.status] || order.status}`}>
        {TRACK_STEPS.map(([status, label], i) => (
          <div key={status} className="flex flex-1 items-start last:flex-none">
            <div className="flex w-16 flex-col items-center text-center sm:w-24">
              <span className={`grid h-9 w-9 place-items-center rounded-full border-2 ${i <= idx ? 'border-emerald bg-emerald text-ivory' : 'border-charcoal/20 bg-white text-charcoal/35'}`}>
                {i < idx || order.status === 'Delivered' && i === idx
                  ? <CheckCircle2 className="h-5 w-5" />
                  : <span className="text-xs font-bold">{i + 1}</span>}
              </span>
              <span className={`mt-2 text-[11px] font-semibold leading-tight sm:text-xs ${i <= idx ? 'text-emerald' : 'text-charcoal/45'}`}>{label}</span>
            </div>
            {i < TRACK_STEPS.length - 1 && (
              <span className={`mt-[18px] h-1 min-w-3 flex-1 rounded-full ${i < idx ? 'bg-emerald' : 'bg-charcoal/12'}`} />
            )}
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1.5 text-sm text-charcoal/65">
        <span className="inline-flex items-center gap-1.5">
          <Truck className="h-4 w-4 text-brass" />
          {order.status === 'Delivered'
            ? <>Delivered on <strong className="text-emerald">{formatDate(order.deliveredAt || order.date)}</strong></>
            : <>Estimated delivery: <strong className="text-emerald">{formatDate(estimatedDeliveryDate(order))}</strong></>}
        </span>
        {order.customerMessage && <span>Message: <strong className="text-emerald">{order.customerMessage}</strong></span>}
      </div>
    </div>
  );
}

function CancelOrderForm({ order, onDone }) {
  const { cancelOrder } = useStore();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(CANCEL_REASONS[0]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (order.status !== 'Pending') return null;
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn-ghost !px-4 !py-2 text-terracotta">
        <XCircle className="h-4 w-4" /> Cancel Order
      </button>
    );
  }
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await cancelOrder(order.orderNumber, reason);
      setOpen(false);
      onDone?.();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="w-full rounded-2xl bg-ivory p-4">
      <label className="label" htmlFor={`cancel-${order.orderNumber}`}>Reason for cancellation</label>
      <select id={`cancel-${order.orderNumber}`} className="input" value={reason} onChange={(e) => setReason(e.target.value)}>
        {CANCEL_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
      </select>
      <p className="mt-2 text-xs text-charcoal/60">Only a New order can be cancelled. Cancelled cash on delivery orders require no payment.</p>
      {error && <p className="mt-2 text-sm font-medium text-rust" role="alert">{error}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button disabled={busy} className="rounded-full bg-terracotta px-5 py-2.5 text-sm font-bold text-white transition hover:opacity-90 disabled:opacity-50">
          {busy ? 'Cancelling…' : 'Confirm Cancel'}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="btn-ghost !px-4 !py-2">Keep order</button>
      </div>
    </form>
  );
}

function ReturnRequestForm({ order }) {
  const { requestReturn, returns } = useStore();
  const shops = [...new Map(order.items
    .filter((i) => (i.itemStatus || order.status) === 'Delivered' && i.shopSlug)
    .map((i) => [i.shopSlug, i.shopName || i.shopSlug])).entries()];
  const [open, setOpen] = useState(false);
  const [shopSlug, setShopSlug] = useState(shops[0]?.[0] || '');
  const [reason, setReason] = useState(RETURN_REASONS[0]);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (order.status !== 'Delivered' || shops.length === 0) return null;
  const existing = returns.filter((r) => r.orderNumber === order.orderNumber);
  const refundPreview = order.items
    .filter((i) => i.shopSlug === shopSlug)
    .reduce((sum, i) => sum + i.price * i.qty, 0);
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn-ghost !px-4 !py-2">
        <RotateCcw className="h-4 w-4" /> Return / Refund Request
      </button>
    );
  }
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await requestReturn(order, shopSlug, reason, note);
      setOpen(false);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="w-full rounded-2xl bg-ivory p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {shops.length > 1 && (
          <div>
            <label className="label" htmlFor={`ret-shop-${order.orderNumber}`}>Shop</label>
            <select id={`ret-shop-${order.orderNumber}`} className="input" value={shopSlug} onChange={(e) => setShopSlug(e.target.value)}>
              {shops.map(([slug, name]) => <option key={slug} value={slug}>{name}</option>)}
            </select>
          </div>
        )}
        <div>
          <label className="label" htmlFor={`ret-reason-${order.orderNumber}`}>Reason for return</label>
          <select id={`ret-reason-${order.orderNumber}`} className="input" value={reason} onChange={(e) => setReason(e.target.value)}>
            {RETURN_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor={`ret-note-${order.orderNumber}`}>Note (optional)</label>
          <textarea id={`ret-note-${order.orderNumber}`} rows="2" className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Describe the issue in detail…" />
        </div>
      </div>
      <p className="mt-2 text-xs text-charcoal/60">
        Refund amount (items): <strong className="text-emerald">{formatPKR(refundPreview)}</strong>.
        The seller will approve it, then mark the refund as paid.
        {existing.length > 0 && <> This order already has {existing.length} request(s).</>}
      </p>
      {error && <p className="mt-2 text-sm font-medium text-rust" role="alert">{error}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button disabled={busy} className="btn-primary !px-5 !py-2.5">{busy ? 'Sending…' : 'Send Return Request'}</button>
        <button type="button" onClick={() => setOpen(false)} className="btn-ghost !px-4 !py-2">Close</button>
      </div>
    </form>
  );
}

function OrderItemsList({ order, showShop = true }) {
  return (
    <div className="space-y-2.5">
      {order.items.map((i) => (
        <div key={`${i.slug}-${i.size || ''}-${i.shopSlug || ''}`} className="flex items-center gap-3">
          <img src={i.image} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{i.name}</p>
            <p className="text-xs text-charcoal/55">
              {formatPKR(i.price)} × {i.qty}
              {showShop && i.shopName && <> · Sold by {i.shopSlug
                ? <Link to={`/shop/${i.shopSlug}`} className="font-semibold text-emerald hover:underline">{i.shopName}</Link>
                : i.shopName}</>}
              {i.itemStatus && i.itemStatus !== order.status && <> · <span className="font-semibold text-emerald">{STATUS_LABEL[i.itemStatus] || i.itemStatus}</span></>}
            </p>
          </div>
          <strong className="text-sm">{formatPKR(i.price * i.qty)}</strong>
        </div>
      ))}
    </div>
  );
}

function OrderCard({ order }) {
  return (
    <article className="mt-4 rounded-3xl bg-white p-6 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to={`/account/orders/${order.orderNumber}`} className="font-bold text-emerald hover:underline">{order.orderNumber}</Link>
          <p className="text-sm text-charcoal/55">{formatDate(order.date)} · {order.payment} · {order.paymentStatus || 'Pending'}</p>
        </div>
        <span className={orderStatusBadge(order.status)}>{STATUS_LABEL[order.status] || order.status}</span>
        <strong className="text-emerald">{formatPKR(order.total)}</strong>
      </div>
      <div className="mt-5"><TrackTimeline order={order} /></div>
      <div className="mt-4 border-t border-charcoal/10 pt-4"><OrderItemsList order={order} /></div>
      <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-charcoal/10 pt-4">
        <Link to={`/account/orders/${order.orderNumber}`} className="btn-primary !px-4 !py-2">Order Details / Track</Link>
        <CancelOrderForm order={order} />
        <ReturnRequestForm order={order} />
      </div>
    </article>
  );
}

const ORDER_FILTERS = [
  ['All', 'All Orders'],
  ['Pending', 'New'],
  ['Confirmed', 'Processing'],
  ['On the way', 'Shipped'],
  ['Delivered', 'Delivered'],
  ['Cancelled', 'Cancelled'],
  ['History', 'Order History'],
];

export function MyOrdersPage() {
  const { orders } = useStore();
  const [searchParams] = useSearchParams();
  const urlFilter = searchParams.get('filter');
  const [filter, setFilter] = useState(() => (ORDER_FILTERS.some(([v]) => v === urlFilter) ? urlFilter : 'All'));
  useEffect(() => {
    if (ORDER_FILTERS.some(([v]) => v === urlFilter)) setFilter(urlFilter);
  }, [urlFilter]);
  const countFor = (f) => (f === 'All' ? orders.length
    : f === 'History' ? orders.filter((o) => ['Delivered', 'Cancelled'].includes(o.status)).length
    : orders.filter((o) => o.status === f).length);
  const list = filter === 'All' ? orders
    : filter === 'History' ? orders.filter((o) => ['Delivered', 'Cancelled'].includes(o.status))
    : orders.filter((o) => o.status === filter);
  return (
    <div>
      <SectionHeading eyebrow="Track, cancel, return" title="My Orders" />
      <div className="flex flex-wrap items-center justify-center gap-2 text-center" role="tablist" aria-label="Order status filter">
        {ORDER_FILTERS.map(([value, label]) => (
          <button
            key={value} type="button" role="tab" aria-selected={filter === value}
            onClick={() => setFilter(value)}
            className={`max-w-full whitespace-nowrap rounded-full px-4 py-2 text-center text-sm font-semibold transition ${filter === value ? 'bg-emerald text-ivory' : 'bg-white text-charcoal/70 shadow-card hover:text-emerald'}`}
          >
            {label} <span className={filter === value ? 'text-brass' : 'text-charcoal/40'}>({countFor(value)})</span>
          </button>
        ))}
      </div>
      {filter === 'History' && (
        <p className="mt-3 text-sm text-charcoal/60">Order History — your past delivered and cancelled orders.</p>
      )}
      {list.length === 0 ? (
        <div className="mt-4 rounded-3xl border border-dashed border-emerald/25 bg-white px-6 py-16 text-center">
          <p className="font-display text-2xl font-semibold text-emerald">No {filter === 'All' ? '' : `${ORDER_FILTERS.find(([v]) => v === filter)?.[1].toLowerCase()} `}orders</p>
          <p className="mt-2 text-sm text-charcoal/60">When you place an order, it will appear here with live tracking.</p>
          <Link to="/products" className="btn-primary mt-6">Browse products</Link>
        </div>
      ) : list.map((o) => <OrderCard key={o.orderNumber} order={o} />)}
    </div>
  );
}

export function OrderDetailsPage() {
  const { orderNumber } = useParams();
  const { orders, returns, reorder } = useStore();
  const navigate = useNavigate();
  const order = orders.find((o) => o.orderNumber === orderNumber);
  if (!order) {
    return (
      <div className="rounded-3xl border border-dashed border-emerald/25 bg-white px-6 py-16 text-center">
        <p className="font-display text-2xl font-semibold text-emerald">Order not found</p>
        <p className="mt-2 text-sm text-charcoal/60">This order does not belong to your buyer account.</p>
        <Link to="/account/orders" className="btn-primary mt-6">Back to My Orders</Link>
      </div>
    );
  }
  const orderReturns = returns.filter((r) => r.orderNumber === order.orderNumber);
  return (
    <div className="space-y-5">
      <Link to="/account/orders" className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald hover:text-brass">
        <ArrowLeft className="h-4 w-4" /> My Orders
      </Link>
      <div className="rounded-3xl bg-white p-6 shadow-card sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-brass">Order Details</p>
            <h1 className="mt-1 font-display text-3xl font-semibold text-emerald">{order.orderNumber}</h1>
            <p className="mt-1 text-sm text-charcoal/55">Placed {formatDate(order.date)} · {order.payment} · {order.paymentStatus || 'Pending'}</p>
          </div>
          <span className={orderStatusBadge(order.status)}>{STATUS_LABEL[order.status] || order.status}</span>
        </div>
        <h2 className="mt-7 font-display text-xl font-semibold text-emerald">Track Order</h2>
        <div className="mt-4"><TrackTimeline order={order} /></div>
        <h2 className="mt-7 border-t border-charcoal/10 pt-6 font-display text-xl font-semibold text-emerald">Items</h2>
        <div className="mt-4"><OrderItemsList order={order} /></div>
        <dl className="mt-5 space-y-1.5 border-t border-charcoal/10 pt-4 text-sm">
          <div className="flex justify-between"><dt className="text-charcoal/60">Subtotal</dt><dd className="font-semibold">{formatPKR(order.subtotal)}</dd></div>
          <div className="flex justify-between"><dt className="text-charcoal/60">Delivery</dt><dd className="font-semibold">{order.delivery === 0 ? 'FREE' : formatPKR(order.delivery)}</dd></div>
          <div className="flex justify-between border-t border-charcoal/10 pt-2 text-base">
            <dt className="font-semibold text-emerald">Order total</dt><dd className="font-bold text-emerald">{formatPKR(order.total)}</dd>
          </div>
        </dl>
        <p className="mt-5 flex items-start gap-2.5 rounded-2xl bg-ivory p-4 text-sm leading-relaxed text-charcoal/70">
          <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-brass" />
          <span>
            <strong className="text-emerald">Delivery address:</strong> {order.customer.name}, {order.customer.address}, {order.customer.city}
            <span className="block">{order.customer.phone}{order.customer.email ? ` · ${order.customer.email}` : ''}</span>
          </span>
        </p>
        <div className="mt-5 flex flex-wrap gap-2.5">
          <button type="button" className="btn-ghost" onClick={() => {
            if (reorder(order.items || []).added) navigate('/cart');
          }}><ShoppingBag className="h-4 w-4" /> Buy again</button>
          <CancelOrderForm order={order} />
          <ReturnRequestForm order={order} />
        </div>
      </div>
      {orderReturns.length > 0 && (
        <section className="rounded-3xl bg-white p-6 shadow-card">
          <h2 className="font-display text-xl font-semibold text-emerald">Return / Refund requests</h2>
          <div className="mt-4 space-y-3">
            {orderReturns.map((r) => <ReturnCard key={r.id} request={r} />)}
          </div>
        </section>
      )}
    </div>
  );
}

export function ReturnCard({ request }) {
  return (
    <article className="rounded-2xl border border-emerald/10 bg-ivory/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold text-emerald">{request.reference} · {request.shopName}</p>
        <span className={orderStatusBadge(request.status)}>{request.status}</span>
      </div>
      <p className="mt-1.5 text-sm text-charcoal/65">
        Order <Link to={`/account/orders/${request.orderNumber}`} className="font-semibold text-emerald hover:underline">{request.orderNumber}</Link>
        {' '}· {request.reason} · Refund <strong className="text-emerald">{formatPKR(request.refundAmount)}</strong>
        {' '}· {formatDate(request.createdAt)}
      </p>
      {request.note && <p className="mt-1 text-sm text-charcoal/60">Note: {request.note}</p>}
      {request.decisionNote && <p className="mt-1 text-sm text-charcoal/60">Decision: {request.decisionNote}</p>}
      <p className="mt-1 text-xs text-charcoal/50">
        {request.status === 'Pending' && 'The seller is reviewing your request.'}
        {request.status === 'Approved' && 'Approved — your refund will be marked as paid soon.'}
        {request.status === 'Rejected' && 'Your request was rejected.'}
        {request.status === 'Refund paid' && `Refund paid${request.refundPaidAt ? ` on ${formatDate(request.refundPaidAt)}` : ''}.`}
      </p>
    </article>
  );
}

export function MyReturnsPage() {
  const { returns } = useStore();
  const [filter, setFilter] = useState('All');
  const filters = ['All', 'Pending', 'Approved', 'Rejected', 'Refund paid'];
  const list = filter === 'All' ? returns : returns.filter((r) => r.status === filter);
  return (
    <div>
      <SectionHeading eyebrow="Delivered orders" title="Return / Refund Requests" />
      <div className="flex flex-wrap gap-2">
        {filters.map((f) => (
          <button
            key={f} type="button" onClick={() => setFilter(f)}
            className={`max-w-full whitespace-nowrap rounded-full px-4 py-2 text-center text-sm font-semibold transition ${filter === f ? 'bg-emerald text-ivory' : 'bg-white text-charcoal/70 shadow-card hover:text-emerald'}`}
          >
            {f} <span className={filter === f ? 'text-brass' : 'text-charcoal/40'}>
              ({f === 'All' ? returns.length : returns.filter((r) => r.status === f).length})
            </span>
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <div className="mt-4 rounded-3xl border border-dashed border-emerald/25 bg-white px-6 py-16 text-center">
          <p className="font-display text-2xl font-semibold text-emerald">No return requests</p>
          <p className="mt-2 text-sm text-charcoal/60">Open a delivered order to send a Return / Refund Request.</p>
          <Link to="/account/orders" className="btn-primary mt-6">My Orders</Link>
        </div>
      ) : (
        <div className="mt-4 space-y-3 rounded-3xl bg-white p-5 shadow-card">
          {list.map((r) => <ReturnCard key={r.id} request={r} />)}
        </div>
      )}
    </div>
  );
}

export function WishlistPage() {
  const { wishlist, bySlug } = useStore();
  const items = wishlist.map((s) => bySlug[s]).filter(Boolean);
  return (
    <div>
      <SectionHeading eyebrow="Saved for later" title="My Wishlist" />
      {items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-emerald/25 bg-white px-6 py-16 text-center">
          <p className="font-display text-2xl font-semibold text-emerald">Your wishlist is empty</p>
          <p className="mt-2 text-sm text-charcoal/60">Tap the heart on any product to save it here.</p>
          <Link to="/products" className="btn-primary mt-6">Discover products</Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:gap-5 xl:grid-cols-3">
          {items.map((p) => (
            <div key={p.slug} className="h-full"><ProductCard product={p} /></div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ProfilePage() {
  const { user, setUser, showToast } = useStore();
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone || '');
  const [city, setCity] = useState(user.city || '');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (isSupabaseConfigured) {
        const { error } = await supabase.auth.updateUser({ data: { name, phone, city } });
        if (error) throw error;
      }
      setUser({ ...user, name, phone, city });
      showToast('Profile updated.');
    } catch (err) {
      showToast(err.message);
    } finally { setBusy(false); }
  };
  return (
    <div>
      <SectionHeading eyebrow="Settings" title="Profile Settings" />
      <form onSubmit={submit} className="max-w-xl rounded-3xl bg-white p-7 shadow-card">
        <div className="space-y-4">
          <div><label className="label" htmlFor="pf-name">Full name</label><input id="pf-name" name="name" autoComplete="name" className="input" value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div><label className="label" htmlFor="pf-email">Email</label><input id="pf-email" name="email" autoComplete="email" className="input bg-ivory" value={user.email} disabled /></div>
          <div><label className="label" htmlFor="pf-phone">Phone / WhatsApp</label><input id="pf-phone" name="phone" autoComplete="tel" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="03xx xxxxxxx" /></div>
          <div><label className="label" htmlFor="pf-city">City</label><input id="pf-city" name="city" autoComplete="address-level2" className="input" value={city} onChange={(e) => setCity(e.target.value)} placeholder="Lahore" /></div>
        </div>
        <button disabled={busy} className="btn-primary mt-6 !px-8">{busy ? 'Saving…' : 'Save Changes'}</button>
      </form>
    </div>
  );
}
