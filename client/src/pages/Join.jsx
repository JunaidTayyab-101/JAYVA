import { Link } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, Banknote, Check, Heart, Package, ShieldCheck,
  ShoppingBag, Store, TrendingUp, Truck,
} from 'lucide-react';
import { Logo } from '../components/Layout.jsx';

/* Account-type chooser: JAYVA is ONE platform with two separate account
   types. Anyone coming to create an account first chooses Buyer or Seller;
   the accounts stay separate records, but one email may hold both — with
   the same password a single sign-in opens both sides (linked session). */
const OPTIONS = [
  {
    key: 'buyer',
    icon: ShoppingBag,
    eyebrow: 'I want to shop',
    title: 'Buyer Account',
    tagline: 'Shop thousands of products from trusted Pakistani sellers, with cash on delivery.',
    benefits: [
      { icon: ShoppingBag, text: 'Shop all categories — electronics, fashion, home & more' },
      { icon: Package, text: 'Track your orders from dispatch to delivery' },
      { icon: Heart, text: 'Wishlist that follows you on every device' },
      { icon: Truck, text: 'cash on delivery and seller-specific returns' },
    ],
    cta: 'Create Buyer Account',
    to: '/register',
    loginTo: '/login',
    loginLabel: 'Sign in',
    dark: false,
  },
  {
    key: 'seller',
    icon: Store,
    eyebrow: 'I want to sell',
    title: 'Seller Account',
    tagline: 'Open your own shop on JAYVA and reach buyers across Pakistan.',
    benefits: [
      { icon: Store, text: 'Your own shop page with your name and products' },
      { icon: TrendingUp, text: 'Seller dashboard with sales, orders and stock' },
      { icon: Banknote, text: 'Earnings and payouts you can track in your dashboard' },
      { icon: ShieldCheck, text: 'You manage your shop; JAYVA handles the platform' },
    ],
    cta: 'Open My Shop',
    to: '/seller/register',
    loginTo: '/seller/login',
    loginLabel: 'Seller login',
    dark: true,
  },
];

export default function AccountTypePage() {
  return (
    <div className="min-h-screen bg-ivory">
      {/* Top bar — big logo on the LEFT */}
      <header className="border-b border-emerald/10 bg-ivory">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Logo big />
          <Link to="/" className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-emerald transition hover:bg-sage">
            <ArrowLeft className="h-4 w-4" /> Back to store
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-20 pt-12 sm:px-6 sm:pt-16">
        <div className="max-w-2xl text-left">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-brass">Join JAYVA</p>
          <h1 className="mt-3 font-display text-4xl font-semibold leading-tight text-emerald sm:text-5xl">
            One platform. Which account do you want to create?
          </h1>
          <p className="mt-4 text-base leading-relaxed text-charcoal/65">
            Buyer and seller accounts are separate on JAYVA. Choose the one that fits you —
            Choose Buyer for shopping, or Seller to open your own shop.
          </p>
        </div>

        <div className="mt-10 grid items-stretch gap-6 md:grid-cols-2">
          {OPTIONS.map((opt) => (
            <section
              key={opt.key}
              aria-label={opt.title}
              className={`relative flex h-full flex-col overflow-hidden rounded-[2rem] p-8 shadow-card sm:p-10 ${
                opt.dark ? 'bg-emerald text-ivory' : 'bg-white text-charcoal ring-1 ring-emerald/10'
              }`}
            >
              {opt.dark && (
                <>
                  <span aria-hidden="true" className="absolute -right-12 -top-16 h-44 w-44 rounded-full border-[16px] border-brass/15" />
                  <span aria-hidden="true" className="absolute -bottom-20 right-20 h-32 w-32 rounded-full bg-emerald-soft/50" />
                </>
              )}
              <div className="relative flex h-full flex-col">
                <span className={`grid h-14 w-14 place-items-center rounded-2xl ${opt.dark ? 'bg-brass text-emerald-deep' : 'bg-sage text-emerald'}`}>
                  <opt.icon className="h-7 w-7" />
                </span>
                <p className={`mt-6 text-xs font-bold uppercase tracking-[0.2em] ${opt.dark ? 'text-brass' : 'text-brass'}`}>
                  {opt.eyebrow}
                </p>
                <h2 className={`mt-2 font-display text-3xl font-semibold ${opt.dark ? 'text-ivory' : 'text-emerald'}`}>
                  {opt.title}
                </h2>
                <p className={`mt-3 text-sm leading-relaxed ${opt.dark ? 'text-ivory/75' : 'text-charcoal/65'}`}>
                  {opt.tagline}
                </p>
                <ul className="mt-7 space-y-3.5">
                  {opt.benefits.map((b) => (
                    <li key={b.text} className="flex items-start gap-3 text-sm leading-relaxed">
                      <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full ${opt.dark ? 'bg-ivory/10 text-brass' : 'bg-sage text-emerald'}`}>
                        <Check className="h-3.5 w-3.5" />
                      </span>
                      <span className={opt.dark ? 'text-ivory/85' : 'text-charcoal/75'}>{b.text}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-auto pt-9">
                  <Link to={opt.to} className={`${opt.dark ? 'btn-brass' : 'btn-primary'} w-full !py-4 !text-base`}>
                    {opt.cta} <ArrowRight className="h-5 w-5" />
                  </Link>
                  <p className={`mt-4 text-center text-sm ${opt.dark ? 'text-ivory/65' : 'text-charcoal/60'}`}>
                    Already have one?{' '}
                    <Link to={opt.loginTo} className={`font-semibold hover:underline ${opt.dark ? 'text-brass' : 'text-emerald'}`}>
                      {opt.loginLabel}
                    </Link>
                  </p>
                </div>
              </div>
            </section>
          ))}
        </div>

        <div className="mt-10 rounded-[2rem] bg-sage/70 px-6 py-6 text-center sm:px-10">
          <p className="font-display text-xl font-semibold text-emerald">Already have an account?</p>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-charcoal/65">
            The two accounts are separate — buyers sign in with a buyer login, sellers with a seller login.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <Link to="/login" className="btn-ghost !bg-white">
              <ShoppingBag className="h-4 w-4" /> Sign In
            </Link>
            <Link to="/seller/login" className="btn-primary">
              <Store className="h-4 w-4" /> Seller Login
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
