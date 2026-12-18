import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Check, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext.jsx';
import { ProductGrid, SectionHeading } from '../components/ProductCard.jsx';
import { searchProducts } from '../lib/search.js';
import { formatPKR } from '../lib/api.js';
import { organicCompare, sponsoredProduct } from '../lib/promo.js';

const SORTS = [
  ['featured', 'Recommended'],
  ['price-asc', 'Price: Low to High'],
  ['price-desc', 'Price: High to Low'],
  ['rating', 'Top Rated'],
  ['name', 'Name A–Z'],
];

export function useFiltered({ initialCategory = '', query = '' } = {}) {
  const { products, stockOf, settings } = useStore();
  const [params, setParams] = useSearchParams();
  const category = params.get('category') || initialCategory;
  const brands = params.getAll('brand');
  const maxPrice = Math.min(70000, Math.max(1000, Number(params.get('max')) || 70000));
  const inStockOnly = params.get('stock') === '1';
  const sort = params.get('sort') || 'featured';
  const update = changes => {
    const next = new URLSearchParams(params);
    if (!Object.hasOwn(changes, 'page')) next.delete('page');
    for (const [key, value] of Object.entries(changes)) {
      next.delete(key);
      for (const item of [value].flat()) if (item) next.append(key, item);
    }
    setParams(next, { replace: true, preventScrollReset: true });
  };
  const setCategory = value => update({ category: value, brand: [] });
  const setBrands = brand => update({ brand });
  const setMaxPrice = value => update({ max: value < 70000 ? value : null });
  const setInStockOnly = value => update({ stock: value ? '1' : null });
  const setSort = value => update({ sort: value === 'featured' ? null : value });
  const scoped = products.filter(product => !category || product.category === category);
  const scope = query ? searchProducts(scoped, query) : scoped;
  const allBrands = [...new Set(scope.map(p => p.brand))].sort();
  const facet = skip => scope.filter(p =>
    (skip === 'brand' || !brands.length || brands.includes(p.brand)) &&
    (skip === 'price' || maxPrice === 70000 || p.price <= maxPrice) &&
    (skip === 'stock' || !inStockOnly || stockOf(p) > 0));
  const results = (() => {
    const list = facet();
    const by = {
      'price-asc': (a, b) => a.price - b.price,
      'price-desc': (a, b) => b.price - a.price,
      rating: (a, b) => b.rating - a.rating,
      name: (a, b) => a.name.localeCompare(b.name),
      featured: query ? (a, b) => Number(stockOf(a) <= 0) - Number(stockOf(b) <= 0) : organicCompare(stockOf),
    };
    return [...list].sort(by[sort] || by.featured);
  })();

  const sponsored = sort === "featured" ? sponsoredProduct(results, stockOf, settings?.minPromoPercent) : null;
  const ordered = sponsored ? [sponsored, ...results.filter((product) => product.slug !== sponsored.slug)] : results;
  const pageSize = 24;
  const pageCount = Math.max(1, Math.ceil(ordered.length / pageSize));
  const requestedPage = Number(params.get('page'));
  const page = Number.isSafeInteger(requestedPage) ? Math.max(1, Math.min(requestedPage, pageCount)) : 1;
  const setPage = value => {
    update({ page: value > 1 ? value : null });
    document.getElementById('catalog-results')?.focus();
  };
  return {
    results: ordered, pageProducts: ordered.slice((page - 1) * pageSize, page * pageSize), page, pageCount, setPage,
    sponsoredSlug: sponsored?.slug, facet, allBrands, category, setCategory, brands, setBrands,
    maxPrice, setMaxPrice, inStockOnly, setInStockOnly, sort, setSort,
    clear: () => update({ category: null, brand: [], max: null, stock: null, sort: null }),
  };
}

const PRICE_PRESETS = [
  [2000, 'Under Rs. 2,000'],
  [5000, 'Under Rs. 5,000'],
  [10000, 'Under Rs. 10,000'],
  [25000, 'Under Rs. 25,000'],
  [70000, 'All prices'],
];

function SectionTitle({ children, right }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-emerald">
        <span aria-hidden="true" className="h-3.5 w-1 rounded-full bg-brass" /> {children}
      </h3>
      {right}
    </div>
  );
}

function RadioRow({ name, checked, onChange, label, count }) {
  return (
    <label className={`premium-row ${checked ? 'premium-row-active' : ''}`}>
      <input type="radio" name={name} checked={checked} onChange={onChange} className="peer sr-only" />
      <span aria-hidden="true" className="premium-radio"><span /></span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {count !== undefined && <span className="premium-count">{count}</span>}
    </label>
  );
}

function CheckRow({ checked, onChange, label, count }) {
  return (
    <label className={`premium-row ${checked ? 'premium-row-active' : ''}`}>
      <input type="checkbox" checked={checked} onChange={onChange} className="peer sr-only" />
      <span aria-hidden="true" className="premium-check"><Check className="h-3.5 w-3.5" strokeWidth={3.5} /></span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {count !== undefined && <span className="premium-count">{count}</span>}
    </label>
  );
}

export function activeFilterCount(f) {
  return (f.category ? 1 : 0) + f.brands.length + (f.maxPrice < 70000 ? 1 : 0) + (f.inStockOnly ? 1 : 0);
}

export function SelectedChips({ f, className = '' }) {
  const { categories } = useStore();
  const activeCat = categories.find((c) => c.slug === f.category);
  const chips = [
    ...(activeCat ? [{ key: 'cat', label: activeCat.name, clear: () => f.setCategory('') }] : []),
    ...f.brands.map((b) => ({ key: `brand-${b}`, label: b, clear: () => f.setBrands(f.brands.filter((x) => x !== b)) })),
    ...(f.maxPrice < 70000 ? [{ key: 'price', label: `Up to ${formatPKR(f.maxPrice)}`, clear: () => f.setMaxPrice(70000) }] : []),
    ...(f.inStockOnly ? [{ key: 'stock', label: 'In stock only', clear: () => f.setInStockOnly(false) }] : []),
  ];
  if (!chips.length) return null;
  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${className}`}>
      {chips.map((chip) => (
        <button key={chip.key} onClick={chip.clear} className="chip ring-1 ring-emerald/15 transition hover:bg-sage/70" aria-label={`Remove filter ${chip.label}`}>
          <span className="min-w-0 truncate">{chip.label}</span> <X className="h-3.5 w-3.5 shrink-0" />
        </button>
      ))}
      <button onClick={f.clear} className="text-xs font-bold text-terracotta underline-offset-2 hover:underline">Clear all</button>
    </div>
  );
}

/* Premium pro filter sidebar: sticky white/ivory panel, brass section
   markers, custom emerald/brass checkbox + radio rows with option counts,
   selected chips, clear-all and live result count. Same panel powers the
   mobile filter drawer. */
function FilterPanel({ f }) {
  const { categories, stockOf } = useStore();
  const products = f.facet('stock');
  const brandScope = f.facet('brand');
  const priceScope = f.facet('price');
  const brandCount = (b) => brandScope.filter((p) => p.brand === b).length;
  const inStockCount = products.filter((p) => stockOf(p) > 0).length;
  const active = activeFilterCount(f);
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <p className="flex min-w-0 items-center gap-2 font-display text-lg font-semibold text-emerald">
          <SlidersHorizontal className="h-5 w-5 text-brass" /> Filters
          {active > 0 && <span className="count-badge h-5 min-w-5 leading-none rounded-full bg-terracotta px-1.5 text-[11px] font-bold text-white">{active}</span>}
        </p>
        <p className="shrink-0 text-xs font-medium text-charcoal/55"><strong className="text-emerald">{f.results.length}</strong> results</p>
      </div>
      <SelectedChips f={f} className="mt-3" />

      <div className="mt-6 space-y-7">
        <section aria-label="Category filter">
          <SectionTitle>Category</SectionTitle>
          <div className="mt-3 grid gap-0.5">
            <RadioRow name="filter-category" checked={!f.category} onChange={() => f.setCategory('')} label="All Products" />
            {categories.map((c) => (
              <RadioRow key={c.slug} name="filter-category" checked={f.category === c.slug} onChange={() => f.setCategory(c.slug)} label={c.name} />
            ))}
          </div>
        </section>

        <div className="border-t border-emerald/10" />
        <section aria-label="Price filter">
          <SectionTitle right={<span className="text-xs font-semibold text-emerald">{f.maxPrice === 70000 ? 'All prices' : formatPKR(f.maxPrice)}</span>}>Price</SectionTitle>
          <input
            type="range" min="1000" max="70000" step="1000" value={f.maxPrice}
            onChange={(e) => f.setMaxPrice(Number(e.target.value))}
            className="premium-range mt-4 w-full" aria-label="Maximum price"
          />
          <div className="mt-1 flex justify-between text-[11px] font-medium text-charcoal/45">
            <span>{formatPKR(1000)}</span><span>{formatPKR(70000)}+</span>
          </div>
          <div className="mt-3 grid gap-0.5">
            {PRICE_PRESETS.map(([value, label]) => (
              <RadioRow
                key={value} name="filter-price" checked={f.maxPrice === value}
                onChange={() => f.setMaxPrice(value)} label={label}
                count={priceScope.filter(p => value === 70000 || p.price <= value).length}
              />
            ))}
          </div>
        </section>

        <div className="border-t border-emerald/10" />
        <section aria-label="Brand filter">
          <SectionTitle right={f.brands.length > 0 ? <span className="text-xs font-semibold text-brass">{f.brands.length} selected</span> : null}>Brand</SectionTitle>
          <div className="sidebar-scroll mt-3 grid max-h-56 gap-0.5 overflow-y-auto pr-1">
            {f.allBrands.map((b) => (
              <CheckRow
                key={b} checked={f.brands.includes(b)} label={b} count={brandCount(b)}
                onChange={(e) => f.setBrands(e.target.checked ? [...f.brands, b] : f.brands.filter((x) => x !== b))}
              />
            ))}
          </div>
        </section>

        <div className="border-t border-emerald/10" />
        <section aria-label="Availability filter">
          <SectionTitle>Availability</SectionTitle>
          <div className="mt-3 grid gap-0.5">
            <RadioRow name="filter-availability" checked={!f.inStockOnly} onChange={() => f.setInStockOnly(false)} label="All items" count={products.length} />
            <RadioRow name="filter-availability" checked={f.inStockOnly} onChange={() => f.setInStockOnly(true)} label="In stock only" count={inStockCount} />
          </div>
        </section>
      </div>

      <button onClick={f.clear} disabled={active === 0} className="btn-ghost mt-7 w-full !py-2.5 disabled:cursor-not-allowed disabled:opacity-45">
        <RotateCcw className="h-4 w-4" /> Clear all filters{active > 0 ? ` (${active})` : ''}
      </button>
    </div>
  );
}

function CatalogResults({ filters, emptyMessage }) {
  const { page, pageCount, setPage, pageProducts, sponsoredSlug } = filters;
  return (
    <section id="catalog-results" tabIndex={-1} aria-label="Product results" className="scroll-mt-40">
      <ProductGrid products={pageProducts} sponsoredSlug={sponsoredSlug} emptyMessage={emptyMessage} />
      {pageCount > 1 && (
        <nav aria-label="Result pages" className="mt-5 flex flex-wrap items-center justify-center gap-3 text-sm">
          <button type="button" className="btn-ghost" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span role="status">Page {page} of {pageCount}</span>
          <button type="button" className="btn-ghost" disabled={page === pageCount} onClick={() => setPage(page + 1)}>Next</button>
        </nav>
      )}
    </section>
  );
}

export function ProductsPage() {
  const [params] = useSearchParams();
  const { categories } = useStore();
  const [drawer, setDrawer] = useState(false);
  const f = useFiltered({ initialCategory: params.get('category') || '' });
  useEffect(() => {
    if (!drawer) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') setDrawer(false); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); };
  }, [drawer]);
  const activeCat = categories.find((c) => c.slug === f.category);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <SectionHeading
        eyebrow="Marketplace"
        title={activeCat ? activeCat.name : 'All Products'}
      />
      <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
        <aside className="sidebar-scroll sticky top-[158px] hidden max-h-[calc(100vh-178px)] overflow-y-auto rounded-3xl border border-emerald/10 bg-white p-6 shadow-card lg:block" aria-label="Product filters">
          <FilterPanel f={f} />
        </aside>
        <div className="min-w-0">
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <button onClick={() => setDrawer(true)} className="btn-ghost relative !px-4 !py-2.5 lg:hidden">
              <SlidersHorizontal className="h-4 w-4" /> Filters
              {activeFilterCount(f) > 0 && (
                <span className="count-badge h-5 min-w-5 leading-none rounded-full bg-terracotta px-1.5 text-[11px] font-bold text-white">{activeFilterCount(f)}</span>
              )}
            </button>
            <p className="text-sm text-charcoal/65"><strong className="text-emerald">{f.results.length}</strong> product{f.results.length === 1 ? '' : 's'} found</p>
            <SelectedChips f={f} />
            <label className="ml-auto flex min-w-0 flex-wrap items-center gap-2 text-sm text-charcoal/65">
              Sort
              <select value={f.sort} onChange={(e) => f.setSort(e.target.value)} className="min-w-0 max-w-[200px] rounded-full border border-charcoal/15 bg-white px-3 py-2 text-sm font-medium outline-none focus:border-emerald" aria-label="Sort products">
                {SORTS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
              </select>
            </label>
          </div>
          <CatalogResults filters={f} emptyMessage="No products match these filters" />
        </div>
      </div>

      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
          <button type="button" aria-label="Close filters" className="drawer-backdrop absolute inset-0 bg-emerald-deep/55 backdrop-blur-sm" onClick={() => setDrawer(false)} />
          <div className="drawer-slide absolute inset-y-0 left-0 flex w-[88%] max-w-[340px] flex-col bg-ivory shadow-lift">
            <div className="relative shrink-0 overflow-hidden bg-emerald px-5 py-5">
              <span aria-hidden="true" className="absolute -right-10 -top-14 h-32 w-32 rounded-full border-[12px] border-brass/15" />
              <div className="relative flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-brass">JAYVA Marketplace</p>
                  <h2 className="mt-0.5 font-display text-2xl font-semibold text-ivory">Filters</h2>
                  <p className="mt-0.5 text-xs text-ivory/65">{f.results.length} product{f.results.length === 1 ? '' : 's'} match</p>
                </div>
                <button onClick={() => setDrawer(false)} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ivory/10 text-ivory transition hover:bg-ivory/20" aria-label="Close filters"><X className="h-5 w-5" /></button>
              </div>
            </div>
            <div className="sidebar-scroll min-h-0 flex-1 overflow-y-auto px-5 py-5">
              <FilterPanel f={f} />
            </div>
            <div className="shrink-0 border-t border-emerald/10 bg-white px-5 py-4">
              <button onClick={() => setDrawer(false)} className="btn-primary w-full">Show {f.results.length} products</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function CategoriesPage() {
  const { categories } = useStore();
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <SectionHeading eyebrow="Browse the marketplace" title="All Categories" />
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {categories.map((c) => {
          return (
            <Link key={c.slug} to={`/products?category=${c.slug}`} className="group flex h-full flex-col overflow-hidden rounded-3xl bg-white shadow-card transition hover:-translate-y-1 hover:shadow-lift">
              <div className="aspect-[16/10] shrink-0 overflow-hidden bg-sage">
                <img src={c.image} alt={c.name} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" onError={(e) => { e.currentTarget.src = `https://picsum.photos/seed/${c.slug}/800/500`; }} />
              </div>
              <div className="flex flex-1 flex-col p-5">
                <h2 className="line-clamp-1 font-display text-xl font-semibold text-emerald">{c.name}</h2>
                <p className="mt-1.5 line-clamp-2 min-h-[2.5rem] text-sm text-charcoal/60">{c.tagline}</p>
                <span className="mt-auto flex items-center gap-1.5 pt-4 text-sm font-semibold text-brass">
                  Shop now <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export function SearchPage() {
  const [params] = useSearchParams();
  const q = params.get('q') || '';
  const f = useFiltered({ query: q });
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <SectionHeading eyebrow="Search results" title={q ? `“${q}”` : 'Search'} />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <p className="text-sm text-charcoal/65"><strong className="text-emerald">{f.results.length}</strong> result{f.results.length === 1 ? '' : 's'} for “{q}”</p>
        <label className="ml-auto flex min-w-0 flex-wrap items-center gap-2 text-sm text-charcoal/65">
          Sort
          <select value={f.sort} onChange={(e) => f.setSort(e.target.value)} className="min-w-0 max-w-[200px] rounded-full border border-charcoal/15 bg-white px-3 py-2 text-sm font-medium outline-none focus:border-emerald" aria-label="Sort results">
            {SORTS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
          </select>
        </label>
      </div>
      <CatalogResults filters={f} emptyMessage={`Nothing found for “${q}”`} />
      {f.results.length === 0 && (
        <div className="mt-8 text-center">
          <Link to="/products" className="btn-primary">Browse all products <ArrowRight className="h-4 w-4" /></Link>
        </div>
      )}
    </div>
  );
}
