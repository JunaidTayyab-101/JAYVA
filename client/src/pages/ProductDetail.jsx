import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BadgeCheck, ChevronRight, Heart, Store, Minus, Plus, RotateCcw, ShieldCheck, ShoppingBag, Truck, Zap } from 'lucide-react';
import { useStore, sizesFor, unitsInCart } from '../context/StoreContext.jsx';
import { ProductGrid, SectionHeading } from '../components/ProductCard.jsx';
import { salePct, formatPKR } from '../lib/api.js';
import { organicCompare } from '../lib/promo.js';

export default function ProductDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { bySlug, shops, products, categories, addToCart, cart, stockOf, wishlist, toggleWishlist, markViewed, showToast } = useStore();
  const product = bySlug[slug];
  const [imgIdx, setImgIdx] = useState(0);
  const [size, setSize] = useState('');
  useEffect(() => {
    if (!product) return;
    const oldTitle = document.title;
    const current = document.querySelector('meta[name="description"]');
    const meta = current || document.createElement('meta');
    const previous = meta.content;
    meta.name = 'description';
    document.title = product.name + ' | ' + formatPKR(product.price) + ' | JAYVA';
    meta.content = ('Shop ' + product.name + ' in Pakistan for ' + formatPKR(product.price) +
      '. Cash on delivery. ' + (product.description || '')).slice(0, 160);
    if (!current) document.head.appendChild(meta);
    return () => {
      document.title = oldTitle;
      if (current) meta.content = previous;
      else meta.remove();
    };
  }, [product]);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    setImgIdx(0);
    setQty(1);
    setSize('');
    if (product) markViewed(product.slug);
    window.scrollTo({ top: 0 });
  }, [slug]); // eslint-disable-line react-hooks/exhaustive-deps

  const related = useMemo(
    () => (product ? products.filter((p) => p.category === product.category && p.slug !== product.slug).sort(organicCompare(stockOf)) : []),
    [products, product, stockOf],
  );

  if (!product) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="font-display text-4xl font-semibold text-emerald">Product not found</h1>
        <p className="mt-3 text-charcoal/65">This product may have been removed from the marketplace.</p>
        <Link to="/products" className="btn-primary mt-7">Browse all products</Link>
      </div>
    );
  }

  const stock = stockOf(product);
  const inCart = unitsInCart(cart, product.slug);
  const maxQty = Math.max(0, stock - inCart);
  const soldOut = stock <= 0;
  const pct = salePct(product);
  const category = categories.find((c) => c.slug === product.category);
  const shop = shops.find(s => s.slug === product.shopSlug);
  const delivery = shop?.deliveryPolicy || 'No delivery estimate listed';
  const returns = shop?.returnsPolicy || 'No return terms listed';
  const sizes = sizesFor(product);
  const needsSize = sizes.length > 0 && !sizes.includes(size);
  const gallery = [product.image, ...(product.gallery || [])].filter(Boolean)
    .filter((url, i, all) => all.findIndex(other => other.split('?')[0] === url.split('?')[0]) === i);
  const wished = wishlist.includes(product.slug);

  const changeQty = (next) => {
    if (next > maxQty) { showToast(maxQty <= 0 ? 'Maximum stock already in your cart.' : `Only ${stock} in stock.`); setQty(Math.max(1, maxQty)); return; }
    setQty(Math.max(1, next));
  };

  const buyNow = () => {
    if (soldOut) return;
    if (needsSize || maxQty <= 0 || !addToCart(product, Math.min(qty, maxQty), size)) return;
    navigate('/checkout');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <nav className="mb-6 flex flex-wrap items-center gap-1.5 text-sm text-charcoal/55" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-emerald">Home</Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link to="/products" className="hover:text-emerald">Products</Link>
        {category && (<><ChevronRight className="h-3.5 w-3.5" /><Link to={`/products?category=${category.slug}`} className="hover:text-emerald">{category.name}</Link></>)}
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="line-clamp-1 font-medium text-emerald">{product.name}</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-2">
        <div>
          <div className="relative overflow-hidden rounded-[2rem] bg-sage shadow-card">
            <img src={gallery[imgIdx]} alt={product.name} className="aspect-[4/3] w-full object-cover" onError={(e) => { e.currentTarget.src = `https://picsum.photos/seed/${product.slug}/900/675`; }} />
            {pct > 0 && !soldOut && <span className="absolute left-4 top-4 rounded-full bg-rust px-3 py-1.5 text-sm font-bold text-white">-{pct}% OFF</span>}
            {soldOut && <span className="absolute left-4 top-4 rounded-full bg-charcoal px-3 py-1.5 text-sm font-bold text-white">Sold out</span>}
          </div>
          {gallery.length > 1 && <div className="mt-4 flex gap-3">
            {gallery.map((src, i) => (
              <button key={i} onClick={() => setImgIdx(i)} aria-label={`View image ${i + 1}`} className={`overflow-hidden rounded-2xl border-2 transition ${i === imgIdx ? 'border-emerald' : 'border-transparent opacity-70 hover:opacity-100'}`}>
                <img src={src} alt="" className="h-20 w-24 object-cover" loading="lazy" />
              </button>
            ))}
          </div>}
        </div>

        <div className="text-left">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-brass">{product.brand}{category ? ` · ${category.name}` : ''}</p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-semibold leading-tight text-emerald">{product.name}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-charcoal/60">
            <span className={`font-semibold ${soldOut ? 'text-terracotta' : 'text-emerald'}`}>
              {soldOut ? 'Out of stock' : stock === Infinity ? 'In stock' : stock <= 5 ? `Hurry — only ${stock} left` : `${stock} in stock`}
            </span>
          </div>
          <div className="mt-5 flex flex-wrap items-baseline gap-3">
            <span className="text-4xl font-extrabold text-emerald">{formatPKR(product.price)}</span>
            {product.oldPrice > product.price && (
              <>
                <span className="text-lg text-charcoal/45 line-through">{formatPKR(product.oldPrice)}</span>
                <span className="rounded-full bg-terracotta/10 px-3 py-1 text-sm font-bold text-terracotta">Save {formatPKR(product.oldPrice - product.price)}</span>
              </>
            )}
          </div>
          <p className="mt-5 leading-relaxed text-charcoal/70">{product.description?.replace(' and backed by easy returns across Pakistan', '')}</p>

          {product.shopSlug && (
            <Link to={`/shop/${product.shopSlug}`} className="mt-5 flex items-center gap-3 rounded-2xl bg-white p-4 shadow-card transition hover:shadow-lift">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-emerald text-ivory"><Store className="h-5 w-5" /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-semibold uppercase tracking-wider text-charcoal/50">Sold by</span>
                <span className="block truncate font-display text-lg font-semibold text-emerald">{product.shopName}</span>
              </span>
              <span className="shrink-0 text-sm font-semibold text-brass">Visit shop</span>
            </Link>
          )}

          {sizes.length > 0 && <fieldset className="mt-6">
            <legend className="font-semibold">Choose a size (required)</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {sizes.map(option => <button key={option} type="button" aria-pressed={size === option}
                onClick={() => setSize(option)} className={size === option ? 'btn-primary' : 'btn-ghost'}>{option}</button>)}
            </div>
            <details className="mt-3 rounded-xl bg-white p-3 text-sm">
              <summary className="cursor-pointer font-semibold text-emerald">Size guide</summary>
              <p className="my-2">{sizes[0].startsWith('EU')
                ? 'Measure from heel to longest toe while standing. Use the longer foot.'
                : 'Measure around the fullest part of your chest with the tape level.'}</p>
              <table className="w-full text-left">
                <caption className="mb-2 text-left text-xs">Approximate measurements. Fit varies by brand.</caption>
                <thead><tr><th scope="col">Size</th><th scope="col">{sizes[0].startsWith('EU') ? 'Foot length (cm)' : 'Chest (inches)'}</th></tr></thead>
                <tbody>{sizes.map((option, i) => (
                  <tr key={option} className="border-t border-emerald/10">
                    <th scope="row" className="py-1">{option}</th>
                    <td>{option.startsWith('EU') ? [24, 24.5, 25, 26, 26.5, 27.5, 28, 29][i]
                      : ['32–34', '35–37', '38–40', '41–43', '44–46', '47–49'][i]}</td>
                  </tr>
                ))}</tbody>
              </table>
            </details>
            <p className="mt-2 text-xs">Stock covers all sizes. Confirm fit and availability with the seller.</p>
          </fieldset>}
          <div className="mt-7 flex flex-wrap items-center gap-4">
            <div className="flex items-center rounded-full border border-emerald/25 bg-white">
              <button onClick={() => changeQty(qty - 1)} disabled={soldOut || qty <= 1} className="grid h-12 w-12 place-items-center rounded-l-full text-emerald transition hover:bg-sage disabled:opacity-40" aria-label="Decrease quantity"><Minus className="h-4 w-4" /></button>
              <span className="w-10 text-center font-bold tabular-nums">{qty}</span>
              <button onClick={() => changeQty(qty + 1)} disabled={soldOut} className="grid h-12 w-12 place-items-center rounded-r-full text-emerald transition hover:bg-sage disabled:opacity-40" aria-label="Increase quantity"><Plus className="h-4 w-4" /></button>
            </div>
            <button onClick={() => toggleWishlist(product.slug)} className="btn-ghost !px-5" aria-label="Toggle wishlist">
              <Heart className={`h-5 w-5 ${wished ? 'fill-terracotta text-terracotta' : ''}`} /> {wished ? 'Saved' : 'Wishlist'}
            </button>
          </div>
          {inCart > 0 && <p className="mt-3 text-sm font-medium text-emerald">{inCart} already in your cart{maxQty > 0 ? ` — you can add ${maxQty} more.` : ' — maximum stock reached.'}</p>}

          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <button onClick={() => addToCart(product, Math.min(qty, Math.max(maxQty, 0)), size)} disabled={needsSize || soldOut || maxQty <= 0} className="btn-primary flex-1 !py-3.5">
              <ShoppingBag className="h-5 w-5" /> {soldOut ? 'Sold Out' : 'Add to Cart'}
            </button>
            <button onClick={buyNow} disabled={needsSize || soldOut || maxQty <= 0} className="btn-brass flex-1 !py-3.5">
              <Zap className="h-5 w-5" /> Buy Now
            </button>
          </div>

          <div className="mt-8 grid gap-3 rounded-3xl bg-white p-5 shadow-card sm:grid-cols-3">
            {[[Truck, 'Delivery', delivery], [ShieldCheck, 'Payment', 'Cash on delivery'], [RotateCcw, 'Returns', returns]].map(([Icon, label, text]) => (
              <div key={label} className="flex items-start gap-2.5 text-sm text-charcoal/75">
                <Icon className="h-5 w-5 shrink-0 text-emerald" /> <div><p className="font-semibold text-emerald">{label}</p><p className="mt-1 break-words">{text}</p></div>
              </div>
            ))}
          </div>

          <div className="mt-8">
            <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-emerald"><BadgeCheck className="h-5 w-5 text-brass" /> Specifications</h2>
            <dl className="mt-4 overflow-hidden rounded-3xl bg-white shadow-card">
              {Object.entries({ ...product.specs, Delivery: delivery, Returns: returns }).map(([k, v], i) => (
                <div key={k} className={`grid grid-cols-[140px_1fr] gap-4 px-5 py-3.5 text-sm ${i % 2 ? 'bg-ivory/70' : ''}`}>
                  <dt className="font-semibold text-charcoal/60">{k}</dt>
                  <dd className="text-charcoal/85">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-16">
          <SectionHeading eyebrow="More like this" title="Related Products" />
          <ProductGrid products={related} />
        </section>
      )}
    </div>
  );
}
