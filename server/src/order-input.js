const uuidPattern = /^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i;

function validateCheckout(body, buyerEmail) {
  if (body?.paymentMethod !== 'cod') return { error: 'Only cash on delivery is available.' };
  const fields = { name: 120, phone: 40, address: 400, city: 100 };
  const customer = { email: buyerEmail };
  for (const [field, limit] of Object.entries(fields)) {
    const value = body.customer?.[field];
    if (typeof value !== 'string' || !value.trim() || value.trim().length > limit) {
      return { error: 'Enter a valid name, phone, address and city.' };
    }
    customer[field] = value.trim();
  }
  if (body.customer?.notes != null) {
    if (typeof body.customer.notes !== 'string' || body.customer.notes.length > 600) {
      return { error: 'Delivery notes must be 600 characters or fewer.' };
    }
    customer.notes = body.customer.notes.trim();
  }
  if (!Array.isArray(body.items) || !body.items.length) return { error: 'Your cart is empty.' };
  if (body.items.length > 100 || body.items.some(item =>
    typeof item?.slug !== 'string' || !item.slug.trim() || item.slug.length > 160
    || !Number.isSafeInteger(item.qty) || item.qty < 1 || item.qty > 999
    || (item.size != null && (typeof item.size !== 'string' || item.size.length > 32))
  )) return { error: 'Invalid order item.' };
  if (body.requestId != null && (typeof body.requestId !== 'string' || !uuidPattern.test(body.requestId))) {
    return { error: 'Invalid checkout request identifier.' };
  }
  return {
    customer,
    items: body.items.map(({ slug, qty, size }) => ({ slug: slug.trim(), qty, size: size ?? '' })),
    requestId: body.requestId ?? null,
  };
}

module.exports = { validateCheckout };
