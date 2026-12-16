import { supabase } from './supabase.js';

const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
export const isApiMode = Boolean(API_URL);

async function authHeaders() {
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    if (token) return { Authorization: `Bearer ${token}` };
  }
  // Demo-API mode: buyer token local user ke saath save hota hai.
  try {
    const user = JSON.parse(localStorage.getItem('jayva:user') || 'null');
    if (user?.token) return { Authorization: `Bearer ${user.token}` };
  } catch { /* ignore */ }
  return {};
}

export async function apiFetch(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(await authHeaders()), ...(options.headers || {}) },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
  return body;
}

export const formatPKR = (n) => `Rs. ${Number(n || 0).toLocaleString('en-PK')}`;
export const salePct = (p) => (p.oldPrice > p.price ? Math.round((1 - p.price / p.oldPrice) * 100) : 0);

// Anonymous visitor beacon: sirf page path + time (+ shop/product slug),
// koi personal data nahi. Shop page se shopSlug aur product page se
// productSlug khud nikal aata hai; product ki shop server resolve karta
// hai. API mode mein POST /api/track; demo mode mein is device par local
// count (Admin/Seller dashboard demo numbers ke saath jod kar dikhata hai).
export function trackVisit(path, extra = {}) {
  try {
    const shopSlug = extra.shopSlug || path.match(/^\/shop\/([a-z0-9-]+)/)?.[1] || null;
    const productSlug = extra.productSlug || path.match(/^\/product\/([a-z0-9-]+)/)?.[1] || null;
    if (isApiMode) {
      fetch(`${API_URL}/api/track`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path, shopSlug, productSlug }),
        keepalive: true,
      }).catch(() => {});
      return;
    }
    const key = 'jayva:visits:v1';
    const visits = JSON.parse(localStorage.getItem(key) || '[]');
    visits.push({ path, shopSlug, productSlug, at: new Date().toISOString() });
    localStorage.setItem(key, JSON.stringify(visits.slice(-5000)));
  } catch { /* tracking kabhi page ko roke nahi */ }
}
