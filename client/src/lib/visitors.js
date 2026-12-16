// Per-shop visitor counts (anonymous). API mode mein server counts
// authoritative hain; demo mode mein clearly-demo numbers + is device ke
// asal local shop/product page views jod kar dikhate hain.

const day = 86400000;
const keyOf = (d) => new Date(d).toISOString().slice(0, 10);

function hashSlug(slug) {
  let h = 0;
  for (const ch of String(slug || '')) h = (h * 31 + ch.charCodeAt(0)) % 997;
  return h;
}

// Demo seed: har shop ke roz ke visitors slug se deterministic, taake
// Admin aur Seller dono jagah ek hi numbers dikhein.
function demoShopDayCount(slug, daysAgo) {
  const h = hashSlug(slug);
  return 6 + ((h + (29 - daysAgo) * 7) % 22) + (daysAgo === 0 ? 4 : 0);
}

export function loadLocalVisits() {
  try { return JSON.parse(localStorage.getItem('jayva:visits:v1') || '[]'); } catch { return []; }
}

export function demoShopVisitors(slug, localVisits = [], products = []) {
  const mine = localVisits.filter((v) => v.shopSlug === slug);
  const mineProducts = mine.filter((v) => v.productSlug);
  const todayKey = keyOf(Date.now());
  const last7Start = new Date(keyOf(Date.now() - 6 * day)).getTime();
  const localCount = (rows, from) => rows.filter((v) => new Date(v.at).getTime() >= from).length;

  let demoToday = 0; let demo7 = 0; let demoTotal = 0;
  for (let daysAgo = 29; daysAgo >= 0; daysAgo -= 1) {
    const c = demoShopDayCount(slug, daysAgo);
    demoTotal += c;
    if (daysAgo < 7) demo7 += c;
    if (daysAgo === 0) demoToday = c;
  }
  // Demo product views shop visitors ka takreeban 55% hain.
  const pv = (n) => Math.round(n * 0.55);
  const byProduct = new Map();
  for (const v of mineProducts) byProduct.set(v.productSlug, (byProduct.get(v.productSlug) || 0) + 1);
  const topProducts = products
    .map((p, i) => ({
      slug: p.slug, name: p.name, image: p.image,
      views: Math.max(1, Math.round(pv(demoTotal) / Math.max(1, products.length) * (1 - i * 0.08)))
        + (byProduct.get(p.slug) || 0),
    }))
    .sort((a, b) => b.views - a.views).slice(0, 5);

  return {
    today: demoToday + mine.filter((v) => keyOf(v.at) === todayKey).length,
    last7Days: demo7 + localCount(mine, last7Start),
    total: demoTotal + mine.length,
    shopPageViews: {
      today: Math.round(demoToday * 0.45), last7Days: Math.round(demo7 * 0.45), total: Math.round(demoTotal * 0.45),
    },
    productViews: {
      today: pv(demoToday) + mineProducts.filter((v) => keyOf(v.at) === todayKey).length,
      last7Days: pv(demo7) + localCount(mineProducts, last7Start),
      total: pv(demoTotal) + mineProducts.length,
    },
    topProducts,
    demo: true,
  };
}
