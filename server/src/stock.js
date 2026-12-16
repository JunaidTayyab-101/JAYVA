// Exact stock rule (Juanid's rule): an order may never exceed available stock.
// Stock 5, order 3 -> OK, 2 left. Next order of 3 -> refused. Order of 2 -> OK, 0 left.
// Stock 0 -> no orders. Unlimited products are exempt.
function validateOrderItems(items, catalog) {
  const bySlug = new Map(catalog.map((p) => [p.slug, p]));
  // Aggregate duplicate slugs first, so splitting one product across two
  // lines can never bypass the stock cap.
  const wanted = new Map();
  for (const item of items) {
    const qty = Number(item.qty);
    wanted.set(item.slug, (wanted.get(item.slug) || 0) + qty);
  }
  const lines = [];
  for (const [slug, qty] of wanted) {
    const item = { slug, qty };
    const product = bySlug.get(item.slug);
    if (!product) return { ok: false, error: `Product not found: ${item.slug}` };
    if (!Number.isInteger(qty) || qty < 1) return { ok: false, error: `Invalid quantity for ${product.name}.` };
    if (!product.unlimited && qty > product.stock) {
      return {
        ok: false,
        error: product.stock <= 0
          ? `"${product.name}" is sold out.`
          : `Only ${product.stock} of "${product.name}" left in stock.`,
        code: 'INSUFFICIENT_STOCK',
        available: product.stock,
        slug: product.slug,
      };
    }
    lines.push({ product, qty, lineTotal: product.price * qty });
  }
  return { ok: true, lines };
}

function priceOrder(lines, settings = {}) {
  const subtotal = lines.reduce((n, l) => n + l.lineTotal, 0);
  const freeOver = Number(settings.freeDeliveryOver ?? 5000);
  const fee = Number(settings.deliveryFee ?? 250);
  const delivery = subtotal >= freeOver ? 0 : fee;
  return { subtotal, delivery, total: subtotal + delivery };
}

module.exports = { validateOrderItems, priceOrder };
