export function sizesFor(product) {
  if (/(sneakers?|shoes?|boots?)\b/i.test(product.name)) return ['EU 38', 'EU 39', 'EU 40', 'EU 41', 'EU 42', 'EU 43', 'EU 44', 'EU 45'];
  if (/(jackets?|hoodies?|shirts?)\b/i.test(product.name)) return ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
  return [];
}

export function unitsInCart(cart, slug, except) {
  return Object.entries(cart).reduce((sum, [key, qty]) =>
    key !== except && key.split('|')[0] === slug ? sum + qty : sum, 0);
}

export function planReorder(cart, items, bySlug, stockOf) {
  const next = { ...cart };
  let added = 0;
  let skipped = 0;
  for (const item of items) {
    const product = Object.hasOwn(bySlug, item.slug) ? bySlug[item.slug] : null;
    const size = item.size || '';
    const sizes = product ? sizesFor(product) : [];
    if (!product || !Number.isSafeInteger(item.qty) || item.qty < 1
      || (sizes.length ? !sizes.includes(size) : Boolean(size))
      || !(item.qty <= stockOf(product) - unitsInCart(next, item.slug))) {
      skipped++;
      continue;
    }
    const key = size ? item.slug + '|' + size : item.slug;
    next[key] = (next[key] || 0) + item.qty;
    added++;
  }
  return { cart: next, added, skipped };
}

export function groupCartItems(lines) {
  const groups = new Map();
  for (const line of lines) {
    const { shopSlug, shopName } = line.product;
    const key = shopSlug || '';
    if (!groups.has(key)) groups.set(key, { key, name: shopName || 'JAYVA', items: [] });
    groups.get(key).items.push(line);
  }
  return [...groups.values()];
}

export function stockLevel(product) {
  if (product.unlimited) return 'unlimited';
  const quantity = Number(product.stock);
  if (!Number.isFinite(quantity) || quantity <= 0) return 'out';
  return quantity <= 5 ? 'low' : 'in';
}
