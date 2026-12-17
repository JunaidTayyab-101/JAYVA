import { Link, useNavigate } from 'react-router-dom';
import { Heart, ShoppingBag, Star, Store } from 'lucide-react';
import { useStore, sizesFor } from '../context/StoreContext.jsx';
import { salePct, formatPKR } from '../lib/api.js';
import { promoOf, DEFAULT_MIN_PROMO } from '../lib/promo.js';

export function Stars({ rating }) {
  return (
    <span className="flex items-center gap-1 text-sm">
      <Star className="h-4 w-4 fill-brass text-brass" />
      <span className="font-semibold">{Number(rating).toFixed(1)}</span>
    </span>
  );
}

/**
 * Equal-height card contract:
 * - h-full flex column, fixed aspect image, 2-line clamped title with min-height,
 * - rating + price rows fixed height, Add button pushed to one baseline via mt-auto.
 */
export default function ProductCard({ product }) {
  const navigate = useNavigate();
  const needsSize = sizesFor(product).length > 0;
  const { addToCart, wishlist, toggleWishlist, stockOf, settings } = useStore();
  const stock = stockOf(product);
  const soldOut = stock <= 0;
  const pct = salePct(product);
  const wished = wishlist.includes(product.slug);
  const promoted = !soldOut && promoOf(product) > Number(settings?.minPromoPercent ?? DEFAULT_MIN_PROMO);
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-lift">
      <div className="relative aspect-[4/3] shrink-0 overflow-hidden bg-sage">
        <Link to={`/product/${product.slug}`} aria-label={product.name}>
          <img
            src={product.image}
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
            onError={(e) => { e.currentTarget.src = `https://picsum.photos/seed/${product.slug}/900/675`; }}
          />
        </Link>
        {pct > 0 && !soldOut && (
          <span className="absolute left-3 top-3 rounded-full bg-terracotta px-2.5 py-1 text-xs font-bold text-white">-{pct}%</span>
        )}
        {soldOut && (
          <span className="absolute left-3 top-3 rounded-full bg-charcoal px-2.5 py-1 text-xs font-bold text-white">Sold out</span>
        )}
        {promoted && (
          <span className="absolute bottom-3 left-3 rounded-full bg-emerald/90 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-brass" title="Seller promoted this listing">
            Promoted
          </span>
        )}
        <button
          onClick={() => toggleWishlist(product.slug)}
          aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
          className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/95 shadow-card transition hover:scale-105"
        >
          <Heart className={`h-4.5 w-4.5 h-[18px] w-[18px] ${wished ? 'fill-terracotta text-terracotta' : 'text-charcoal/60'}`} />
        </button>
      </div>
      <div className="flex min-w-0 flex-1 flex-col p-3 sm:p-4">
        <p className="truncate text-[11px] font-bold uppercase tracking-[0.14em] text-brass">{product.brand}</p>
        <Link to={`/product/${product.slug}`} className="mt-1 block">
          <h3 className="line-clamp-2 min-h-[2.75rem] break-words text-sm sm:text-[15px] font-semibold leading-snug text-charcoal transition group-hover:text-emerald">
            {product.name}
          </h3>
        </Link>
        <div className="mt-1.5 flex h-5 min-w-0 items-center gap-1.5 text-charcoal/55 sm:gap-2">
          <span className={`ml-auto min-w-0 truncate text-right text-[11px] font-medium sm:text-xs ${soldOut ? 'text-terracotta' : stock <= 5 ? 'text-terracotta' : 'text-emerald'}`}>
            {soldOut ? 'Out of stock' : stock === Infinity ? 'In stock' : stock <= 5 ? `Only ${stock} left` : 'In stock'}
          </span>
        </div>
        <div className="mt-1 flex h-5 items-center gap-1.5 text-xs text-charcoal/55">
          <Store className="h-3.5 w-3.5 shrink-0 text-brass" />
          {product.shopSlug ? (
            <Link to={`/shop/${product.shopSlug}`} className="min-w-0 truncate font-medium transition hover:text-emerald">
              Sold by <span className="font-semibold text-emerald">{product.shopName}</span>
            </Link>
          ) : <span className="truncate">Sold by JAYVA</span>}
        </div>
        <div className="mt-2 flex h-7 min-w-0 items-baseline gap-1.5 sm:gap-2">
          <span className="whitespace-nowrap text-base font-extrabold text-emerald sm:text-lg">{formatPKR(product.price)}</span>
          {product.oldPrice > product.price && (
            <span className="hidden whitespace-nowrap text-sm text-charcoal/45 line-through min-[420px]:inline">{formatPKR(product.oldPrice)}</span>
          )}
        </div>
        <div className="mt-auto pt-4">
          <button
            onClick={() => needsSize ? navigate('/product/' + product.slug) : addToCart(product, 1)}
            disabled={soldOut}
            className="flex w-full items-center justify-center gap-1.5 rounded-full bg-emerald px-2 py-2.5 text-xs sm:gap-2 sm:text-sm font-semibold text-ivory transition hover:bg-emerald-soft disabled:cursor-not-allowed disabled:bg-charcoal/25"
          >
            <ShoppingBag className="h-4 w-4 shrink-0" /> <span className="truncate">{soldOut ? 'Sold Out' : needsSize ? 'Choose size' : 'Add to Cart'}</span>
          </button>
        </div>
      </div>
    </article>
  );
}

export function ProductGrid({ products, emptyMessage = 'No products found.' }) {
  if (!products.length) {
    return (
      <div className="rounded-3xl border border-dashed border-emerald/25 bg-white px-6 py-16 text-center">
        <p className="font-display text-2xl font-semibold text-emerald">{emptyMessage}</p>
        <p className="mt-2 text-sm text-charcoal/60">Try a different search or clear the filters.</p>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
      {products.map((p) => (
        <div key={p.slug} className="h-full min-w-0"><ProductCard product={p} /></div>
      ))}
    </div>
  );
}

export function SectionHeading({ eyebrow, title, action }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <p className="text-xs font-bold uppercase tracking-[0.2em] text-brass">{eyebrow}</p>}
        <h2 className="mt-1.5 break-words font-display text-[26px] font-semibold leading-tight text-emerald sm:text-4xl">{title}</h2>
      </div>
      {action}
    </div>
  );
}
