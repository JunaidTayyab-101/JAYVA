import { useEffect, useId, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Car, ChevronRight, Dumbbell, Gamepad2, Heart, History, Home,
  LayoutGrid, Menu, Package, RotateCcw, Search, Shirt, ShoppingBag, Smartphone,
  Sofa, Sparkles, Tv, Truck, User, X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.jsx';
import { searchProducts } from '../lib/search.js';
import { signedInSellerShop } from '../seller/sellerStore.jsx';

/* The Seller Dashboard link belongs only to a signed-in seller account.
   A signed-in buyer or Admin must never see it, even if an old seller
   session is still saved in the same browser. */
function canSeeSellerDashboard(buyerUser) {
  const seller = signedInSellerShop();
  if (!seller) return false;
  // In Supabase mode the signed-in seller also appears as the store user;
  // that same email is the seller, not a buyer. Any other signed-in
  // account (buyer or Admin) hides the link.
  const currentEmail = String(buyerUser?.email || '').trim().toLowerCase();
  if (currentEmail) return currentEmail === seller.email;
  try {
    const adminSession = JSON.parse(localStorage.getItem('jayva:adminSession:v1') || 'null');
    if (adminSession?.role === 'admin' && adminSession?.token) return false;
  } catch { /* ignore */ }
  return true;
}

export function Logo({ light = false, big = false }) {
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2.5" aria-label="JAYVA home">
      <span className={`grid shrink-0 place-items-center rounded-xl ${big ? 'h-11 w-11 sm:h-12 sm:w-12' : 'h-10 w-10 sm:h-11 sm:w-11'} ${light ? 'bg-ivory text-emerald' : 'bg-emerald text-ivory'}`}>
        <svg viewBox="0 0 64 64" className="h-7 w-7" aria-hidden="true">
          <path d="M40 12v26c0 8-5 13-13 13-5 0-9-2-11-6l7-4c1 2 2 3 4 3 3 0 5-2 5-6V12h8z" fill="currentColor" />
          <circle cx="48" cy="15" r="4.5" fill="#C6A15B" />
        </svg>
      </span>
      <span className="min-w-0 leading-none">
        <span className={`block font-display font-bold tracking-wide ${big ? 'text-3xl sm:text-4xl' : 'text-[26px] sm:text-[32px]'} ${light ? 'text-ivory' : 'text-emerald'}`}>
          JAY<span className="text-brass">VA</span>
        </span>
        <span className={`mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.12em] sm:tracking-[0.18em] ${light ? 'text-ivory/60' : 'text-charcoal/50'}`}>
          Shop Smart. Live Better.
        </span>
      </span>
    </Link>
  );
}

const SEARCH_HISTORY = 'jayva:recent-searches';

function recentSearches() {
  try {
    const values = JSON.parse(localStorage.getItem(SEARCH_HISTORY) || '[]');
    return Array.isArray(values) ? values.filter(value => typeof value === 'string').slice(0, 5) : [];
  } catch { return []; }
}

export function SearchBar({ className = '', onDone }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [recent, setRecent] = useState(recentSearches);
  const listId = useId();
  const navigate = useNavigate();
  const { products, categories } = useStore();
  const term = query.trim();
  const searchUrl = value => '/search?q=' + encodeURIComponent(value);
  const suggestions = term.length >= 2 ? [
    ...searchProducts(products, term).slice(0, 5).map(product => ({ label: product.name, hint: product.brand, image: product.image, to: '/product/' + product.slug })),
    ...categories.filter(category => category.name.toLowerCase().includes(term.toLowerCase())).slice(0, 2)
      .map(category => ({ label: category.name, hint: 'Category', to: '/products?category=' + category.slug })),
  ] : !term ? recent.map(value => ({ label: value, hint: 'Recent search', to: searchUrl(value) })) : [];
  const expanded = open && suggestions.length > 0;
  const close = () => { setOpen(false); setActive(-1); };
  const go = to => {
    const savedTerm = term || new URL(to, window.location.origin).searchParams.get('q');
    if (savedTerm) {
      const values = [savedTerm, ...recentSearches().filter(value => value.toLowerCase() !== savedTerm.toLowerCase())].slice(0, 5);
      try { localStorage.setItem(SEARCH_HISTORY, JSON.stringify(values)); } catch { /* storage unavailable */ }
      setRecent(values);
    }
    close();
    setQuery('');
    navigate(to);
    onDone?.();
  };
  const onKey = event => {
    if (event.key === 'Escape') { close(); return; }
    if (!suggestions.length || !['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    setOpen(true);
    setActive(index => event.key === 'ArrowDown'
      ? (index + 1) % suggestions.length
      : index <= 0 ? suggestions.length - 1 : index - 1);
  };
  return (
    <form className={`relative ${className}`} role="search"
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) close(); }}
      onSubmit={event => {
        event.preventDefault();
        if (expanded && suggestions[active]) go(suggestions[active].to);
        else if (term) go(searchUrl(term));
      }}>
      <div className="flex overflow-hidden rounded-lg border border-emerald/20 bg-white focus-within:border-emerald focus-within:ring-2 focus-within:ring-emerald/15">
        <input value={query} name="q" autoComplete="off" maxLength={120} role="combobox" aria-autocomplete="list"
          aria-expanded={expanded} aria-controls={expanded ? listId : undefined}
          aria-activedescendant={expanded && active >= 0 ? `${listId}-${active}` : undefined}
          onChange={event => { setQuery(event.target.value); setOpen(true); setActive(-1); }}
          onFocus={() => { setRecent(recentSearches()); setOpen(true); }} onKeyDown={onKey}
          placeholder="Search products or brands" aria-label="Search products"
          className="min-h-11 w-full min-w-0 bg-transparent px-3 text-base outline-none placeholder:text-charcoal/65 sm:text-sm" />
        <button type="submit" aria-label="Search" className="shrink-0 bg-emerald px-4 text-ivory hover:bg-emerald-soft"><Search className="h-4 w-4" /></button>
      </div>
      {expanded && (
        <ul id={listId} role="listbox" aria-label="Search suggestions" className="absolute inset-x-0 top-full z-50 mt-1 max-h-72 overflow-auto rounded-xl border border-emerald/15 bg-white py-1 shadow-lift">
          {suggestions.map((item, index) => (
            <li key={item.to} id={`${listId}-${index}`} role="option" aria-selected={active === index}>
              <button type="button" tabIndex={-1} onPointerDown={event => event.preventDefault()} onClick={() => go(item.to)}
                className={`flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left hover:bg-sage ${active === index ? 'bg-sage' : ''}`}>
                {item.image && <img src={item.image} alt="" className="h-8 w-8 shrink-0 rounded-md object-cover" loading="lazy" />}
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{item.label}</span>
                  {item.hint && <span className="block truncate text-xs text-charcoal/75">{item.hint}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}

const CATEGORY_ICONS = {
  electronics: Tv,
  fashion: Shirt,
  'home-living': Sofa,
  beauty: Sparkles,
  sports: Dumbbell,
  'mobile-accessories': Smartphone,
  'toys-games': Gamepad2,
  automotive: Car,
};

/* Clean mobile sidebar: emerald header panel, account row, then only
   My Account / My Orders / Order History / Return-Refund / Wishlist / Cart
   with icons + counts, and Shop by Category given full clean space.
   No trust strip (delivery/payment/returns badges) in the sidebar. */
function MobileDrawer({ open, onClose }) {
  const { cartCount, wishlist, categories, user, orders, returns } = useStore();
  const location = useLocation();
  const activeCategory = new URLSearchParams(location.search).get('category');

  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); };
  }, [open, onClose]);

  const historyCount = orders.filter((o) => ['Delivered', 'Cancelled'].includes(o.status)).length;
  const navItems = [
    { to: user ? '/account' : '/join', label: 'My Account', icon: User, active: location.pathname === '/account' || location.pathname === '/join' || location.pathname === '/login' },
    { to: '/account/orders', label: 'My Orders', icon: Package, active: location.pathname === '/account/orders' && !location.search.includes('filter=History'), badge: orders.length },
    { to: '/account/orders?filter=History', label: 'Order History', icon: History, active: location.pathname === '/account/orders' && location.search.includes('filter=History'), badge: historyCount },
    { to: '/account/returns', label: 'Return / Refund', icon: RotateCcw, active: location.pathname === '/account/returns', badge: returns.length },
    { to: '/account/wishlist', label: 'Wishlist', icon: Heart, active: location.pathname === '/account/wishlist', badge: wishlist.length },
    { to: '/cart', label: 'Cart', icon: ShoppingBag, active: location.pathname === '/cart', badge: cartCount },
  ];

  const rowClass = (active) =>
    `group relative flex items-center gap-3 rounded-xl px-3.5 py-3 text-[15px] transition ${
      active ? 'bg-sage font-semibold text-emerald' : 'font-medium text-charcoal/80 hover:bg-sage/60 hover:text-emerald'
    }`;
  const indicator = (active) => (
    <span aria-hidden="true" className={`absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-brass transition-opacity ${active ? 'opacity-100' : 'opacity-0'}`} />
  );

  return (
    <div className={`fixed inset-0 z-50 lg:hidden ${open ? '' : 'pointer-events-none'}`} aria-hidden={!open}>
      <button
        type="button"
        aria-label="Close menu"
        tabIndex={open ? 0 : -1}
        onClick={onClose}
        className={`absolute inset-0 bg-emerald-deep/55 backdrop-blur-sm transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0'}`}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        className={`absolute inset-y-0 left-0 flex w-[88%] max-w-[340px] flex-col bg-ivory shadow-lift transition-transform duration-300 ease-out ${open ? 'translate-x-0' : '-translate-x-full'}`}
      >
        {/* Emerald header panel — big logo on the LEFT */}
        <div className="relative shrink-0 overflow-hidden bg-emerald px-5 pb-5 pt-5">
          <span aria-hidden="true" className="absolute -right-10 -top-14 h-36 w-36 rounded-full border-[14px] border-brass/15" />
          <span aria-hidden="true" className="absolute -bottom-16 right-16 h-28 w-28 rounded-full bg-emerald-soft/60" />
          <div className="relative flex items-start justify-between gap-3">
            <div onClick={onClose}><Logo light big /></div>
            <button onClick={onClose} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ivory/10 text-ivory transition hover:bg-ivory/20" aria-label="Close menu">
              <X className="h-5 w-5" />
            </button>
          </div>
          <Link
            to={user ? '/account' : '/join'}
            onClick={onClose}
            className="relative mt-5 flex items-center gap-3 rounded-2xl bg-ivory/10 px-3.5 py-3 ring-1 ring-ivory/15 transition hover:bg-ivory/15"
          >
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brass font-display text-lg font-bold text-emerald-deep">
              {user ? user.name.trim().charAt(0).toUpperCase() : <User className="h-5 w-5" />}
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block text-xs font-medium uppercase tracking-wider text-ivory/60">
                {user ? 'Welcome' : 'Welcome to JAYVA'}
              </span>
              <span className="block truncate font-semibold text-ivory">
                {user ? user.name : 'Create a Buyer or Seller account'}
              </span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-brass" />
          </Link>
        </div>

        {/* Scrollable body */}
        <div className="sidebar-scroll min-h-0 flex-1 overflow-y-auto px-4 py-5">
          <nav className="grid gap-1" aria-label="My account">
            {navItems.map((item) => (
              <Link key={item.label} to={item.to} onClick={onClose} className={rowClass(item.active)} aria-current={item.active ? 'page' : undefined}>
                {indicator(item.active)}
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${item.active ? 'bg-emerald text-ivory' : 'bg-sage text-emerald'}`}>
                  <item.icon className="h-[18px] w-[18px]" />
                </span>
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                {item.badge != null && (
                  <span className={`count-badge h-5 min-w-5 leading-none rounded-full px-1.5 text-[11px] font-bold ${item.badge > 0 ? 'bg-terracotta text-white' : 'bg-sage text-emerald'}`}>{item.badge}</span>
                )}
                <ChevronRight className="h-4 w-4 shrink-0 text-charcoal/30 transition group-hover:translate-x-0.5 group-hover:text-brass" />
              </Link>
            ))}
          </nav>

          <div className="my-6 border-t border-emerald/10" />
          <p className="sidebar-heading">Shop by Category</p>
          <nav className="mt-3 grid gap-1.5 pb-2" aria-label="Categories">
            {categories.map((c) => {
              const Icon = CATEGORY_ICONS[c.slug] || LayoutGrid;
              const active = location.pathname === '/products' && activeCategory === c.slug;
              return (
                <Link key={c.slug} to={`/products?category=${c.slug}`} onClick={onClose} className={`${rowClass(active)} !py-3.5`} aria-current={active ? 'page' : undefined}>
                  {indicator(active)}
                  <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-sage ring-1 ring-emerald/10">
                    <img
                      src={c.image}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover"
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    />
                    <span className="absolute inset-0 grid place-items-center bg-emerald/25 text-ivory">
                      <Icon className="h-4 w-4 drop-shadow" />
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{c.name}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-charcoal/30 transition group-hover:translate-x-0.5 group-hover:text-brass" />
                </Link>
              );
            })}
          </nav>
        </div>

      </aside>
    </div>
  );
}

export function Header() {
  const { cartCount, wishlist, categories, user, settings } = useStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  useEffect(() => { setMenuOpen(false); }, [location.pathname, location.search]);
  const iconBtn = 'relative grid h-10 w-10 shrink-0 sm:h-11 sm:w-11 place-items-center rounded-full text-emerald transition hover:bg-sage';
  const badge = 'absolute -right-0.5 -top-0.5 count-badge h-5 min-w-5 leading-none rounded-full bg-terracotta px-1 text-[11px] font-bold text-white';
  return (
    <header className="sticky top-0 z-40">
      <div className="bg-emerald text-ivory">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2 text-xs font-medium sm:px-6">
          <span className="flex min-w-0 items-center gap-2"><Truck className="h-3.5 w-3.5 shrink-0 text-brass" /><span className="min-w-0 truncate"> {settings?.announcement || 'Free delivery across Pakistan on orders over Rs. 5,000'}</span></span>
          <span className="hidden shrink-0 sm:block">Cash on delivery · See product return terms</span>
        </div>
      </div>
      <div className="border-b border-emerald/10 bg-ivory/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-3 py-2 min-[400px]:px-4 sm:px-6 md:gap-4 xl:gap-8">
          <button className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-emerald hover:bg-sage sm:h-11 sm:w-11 lg:hidden" onClick={() => setMenuOpen(true)} aria-label="Open menu" aria-expanded={menuOpen}>
            <Menu className="h-6 w-6" />
          </button>
          {/* Logo: big, always on the LEFT */}
          <Logo />
          <SearchBar className="hidden min-w-0 flex-1 md:block" />
          <nav className="ml-auto flex items-center gap-1 sm:gap-2" aria-label="Account">
            <Link to={user ? '/account' : '/login'} className="hidden items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-emerald transition hover:bg-sage sm:flex">
              <User className="h-5 w-5" />
              <span className="hidden xl:block">{user ? user.name.split(' ')[0] : 'Join / Sign in'}</span>
            </Link>
            <Link to="/account/wishlist" className={iconBtn} aria-label="Wishlist">
              <Heart className="h-5 w-5" />
              {wishlist.length > 0 && <span className={badge}>{wishlist.length}</span>}
            </Link>
            <Link to="/cart" className={iconBtn} aria-label="Cart">
              <ShoppingBag className="h-5 w-5" />
              {cartCount > 0 && <span className={badge}>{cartCount}</span>}
            </Link>
          </nav>
        </div>
        <div className="mx-auto max-w-7xl px-4 pb-2 sm:px-6 md:hidden">
          <SearchBar />
        </div>
        {!location.pathname.startsWith('/sell') && !location.pathname.startsWith('/seller') && !location.pathname.startsWith('/admin') && (
        <nav className="hidden border-t border-emerald/10 lg:block" aria-label="Categories">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-1.5 px-6 py-2 xl:gap-x-5">
            <NavLink to="/products" className={({ isActive }) => `nav-link whitespace-nowrap font-semibold ${isActive ? 'text-emerald' : ''}`}>All Products</NavLink>
            {categories.map((c) => (
              <NavLink key={c.slug} to={`/products?category=${c.slug}`} className="nav-link whitespace-nowrap">{c.name}</NavLink>
            ))}
            <NavLink to="/categories" className="nav-link whitespace-nowrap">Categories</NavLink>
            {canSeeSellerDashboard(user) && (
              <NavLink to="/seller" className="nav-link ml-auto whitespace-nowrap font-semibold text-emerald">
                Seller Dashboard
              </NavLink>
            )}
          </div>
        </nav>
        )}
      </div>
      <MobileDrawer open={menuOpen} onClose={() => setMenuOpen(false)} />
    </header>
  );
}

export function Footer() {
  const { categories, subscribeNewsletter, user } = useStore();
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  return (
    <footer className="mt-20 bg-emerald text-ivory">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 py-14 sm:px-6 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.minmax(0,3fr)]">
        <div className="text-left">
          <Logo light big />
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-ivory/70">
            JAYVA is a premium marketplace for Pakistan — electronics, fashion, home, beauty, sports and more, quality-checked and delivered to your door. Pay in cash when your order arrives.
          </p>
        </div>
        <nav aria-label="Shop">
          <h3 className="font-display text-lg font-semibold">Shop</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-ivory/75">
            <li><Link className="hover:text-brass" to="/products">All Products</Link></li>
            {categories.slice(0, 5).map((c) => (
              <li key={c.slug}><Link className="hover:text-brass" to={`/products?category=${c.slug}`}>{c.name}</Link></li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Account">
          <h3 className="font-display text-lg font-semibold">Your Account</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-ivory/75">
            <li><Link className="hover:text-brass" to="/join">Create Account — Buyer or Seller</Link></li>
            <li><Link className="hover:text-brass" to="/login">Sign In</Link></li>
            <li><Link className="hover:text-brass" to="/account">Dashboard</Link></li>
            <li><Link className="hover:text-brass" to="/account/orders">My Orders</Link></li>
            <li><Link className="hover:text-brass" to="/account/wishlist">Wishlist</Link></li>
            <li><Link className="hover:text-brass" to="/cart">Cart</Link></li>
            <li><Link className="hover:text-brass" to="/checkout">Checkout</Link></li>
            {canSeeSellerDashboard(user) && <li><Link className="hover:text-brass" to="/seller">Seller Dashboard</Link></li>}
            <li><Link className="hover:text-brass" to="/seller/login">Seller Sign In</Link></li>
            <li><Link className="hover:text-brass" to="/admin/login">Admin Panel</Link></li>
          </ul>
        </nav>
        <div>
          <h3 className="font-display text-lg font-semibold">Stay in the loop</h3>
          <p className="mt-4 text-sm text-ivory/70">New arrivals and member-only deals, once a week. No spam.</p>
          <form
            className="mt-4 flex overflow-hidden rounded-full bg-white p-1"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                setMsg(await subscribeNewsletter(email));
                setEmail('');
              } catch (err) {
                setMsg(err.message || 'Please enter a valid email address.');
              }
            }}
          >
            <input type="email" name="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email address" className="w-full min-w-0 bg-transparent px-4 text-sm text-charcoal outline-none" aria-label="Email for newsletter" />
            <button className="shrink-0 rounded-full bg-brass px-5 py-2.5 text-sm font-semibold text-emerald-deep transition hover:brightness-105">Join</button>
          </form>
          {msg && <p className="mt-3 text-sm text-brass">{msg}</p>}
        </div>
      </div>
      <div className="border-t border-ivory/15">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-5 text-xs text-ivory/60 sm:px-6">
          <span>© {new Date().getFullYear()} JAYVA. Shop Smart. Live Better.</span>
          <span>Cash on delivery · See product return terms · Nationwide delivery</span>
        </div>
      </div>
    </footer>
  );
}

export function MobileNav() {
  const { cartCount, user } = useStore();
  const item = 'flex min-w-0 flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium text-charcoal/70';
  const active = 'flex min-w-0 flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-semibold text-emerald';
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-emerald/10 bg-white/95 backdrop-blur lg:hidden" aria-label="Mobile">
      <div className="mx-auto flex max-w-md">
        <NavLink to="/" end className={({ isActive }) => (isActive ? active : item)}><Home className="h-5 w-5" />Home</NavLink>
        <NavLink to="/categories" className={({ isActive }) => (isActive ? active : item)}><LayoutGrid className="h-5 w-5" />Categories</NavLink>
        <NavLink to="/cart" className={({ isActive }) => `relative ${isActive ? active : item}`}>
          <ShoppingBag className="h-5 w-5" />Cart
          {cartCount > 0 && <span className="absolute right-1/2 top-1 translate-x-5 count-badge rounded-full bg-terracotta px-1.5 text-[10px] font-bold text-white">{cartCount}</span>}
        </NavLink>
        <NavLink to={user ? '/account' : '/join'} className={({ isActive }) => (isActive ? active : item)}><User className="h-5 w-5" />Account</NavLink>
      </div>
    </nav>
  );
}

export function Toast() {
  const { toast } = useStore();
  if (!toast) return null;
  return (
    <div className="fixed bottom-20 left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-2xl bg-emerald px-5 py-3.5 text-center text-sm font-medium text-ivory shadow-lift lg:bottom-8" role="status">
      {toast}
    </div>
  );
}

export default function Layout() {
  const { catalogSource, retryCatalog } = useStore();
  const { pathname } = useLocation();
  const needsCatalog = pathname === '/' || /^\/(products|product|categories|search|cart|checkout|shop)(\/|$)/.test(pathname);
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1 pb-16 lg:pb-0">
        {catalogSource === 'demo' && <p className="bg-sage px-4 py-2 text-center text-xs font-semibold text-emerald">Demo catalog · Checkout is unavailable</p>}
        {needsCatalog && catalogSource === 'loading' ? (
          <p className="mx-auto max-w-7xl px-4 py-10 text-sm text-emerald" role="status">Loading catalog…</p>
        ) : needsCatalog && catalogSource === 'error' ? (
          <section className="mx-auto max-w-7xl px-4 py-10">
            <h1 className="font-display text-2xl font-semibold text-emerald">The catalog is unavailable</h1>
            <button type="button" className="btn-primary mt-4" onClick={retryCatalog}>Try again</button>
          </section>
        ) : <Outlet />}
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
}
