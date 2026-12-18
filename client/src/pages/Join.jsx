import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ShoppingBag, Store } from 'lucide-react';
import { Logo } from '../components/Layout.jsx';

const accounts = [
  { title: 'Buyer account', icon: ShoppingBag, description: 'Shop with cash on delivery, save favourites and track your orders.', create: '/register', action: 'Create account', login: '/login' },
  { title: 'Seller account', icon: Store, description: 'Open a shop, manage products and follow your orders and payouts.', create: '/seller/register', action: 'Open a shop', login: '/seller/login' },
];

export default function AccountTypePage() {
  return (
    <div className="min-h-screen bg-ivory">
      <header className="border-b border-emerald/10">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Logo />
          <Link to="/" className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-1 text-sm font-semibold text-emerald hover:underline">
            <ArrowLeft className="h-4 w-4" /> Store
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 pb-10 pt-6 sm:px-6 sm:pt-10">
        <h1 className="font-display text-3xl font-semibold leading-tight text-emerald sm:text-4xl">Choose your account</h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-charcoal/75">Create an account or sign in as a buyer or seller.</p>
        <div className="mt-5 grid gap-3 sm:mt-7 sm:grid-cols-2 sm:gap-5">
          {accounts.map(({ title, icon: Icon, description, create, action, login }) => (
            <section key={title} className="flex min-w-0 flex-col rounded-2xl border border-emerald/15 bg-white p-4 shadow-card sm:p-6">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sage text-emerald"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                <h2 className="font-display text-xl font-semibold text-emerald sm:text-2xl">{title}</h2>
              </div>
              <p className="mt-2.5 flex-1 text-sm leading-relaxed text-charcoal/75">{description}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Link to={create} aria-label={"Create " + title} className="btn-primary min-h-11 !px-3.5 !py-2.5">{action}<ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" /></Link>
                <Link to={login} aria-label={title + ' sign in'} className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold text-emerald hover:underline">Sign in</Link>
              </div>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
