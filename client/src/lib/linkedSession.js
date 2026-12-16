// Linked session (same email, buyer + seller accounts).
// Buyer and seller accounts stay SEPARATE records, but when one email holds
// both, a single sign-in opens both sides — going to My Account or to the
// Seller Dashboard never asks for the password again. Sign out ends both.
//
// Demo mode keeps a small on-device buyer-account registry so the seller
// side can tell that a buyer account exists for the same email (the seller
// account already lives in sellerDb). API mode uses the server response
// (roles / buyer / seller / shop) instead.

export const BUYER_USER_KEY = 'jayva:user';
export const BUYER_ACCOUNTS_KEY = 'jayva:buyerAccounts:v1';
export const SELLER_DB_KEY = 'jayva:sellerDb:v1';
export const SELLER_SESSION_KEY = 'jayva:sellerSession:v1';

const load = (key, fallback) => {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
  catch { return fallback; }
};
const save = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ } };
const remove = (key) => { try { localStorage.removeItem(key); } catch { /* ignore */ } };
export const cleanEmail = (email) => String(email || '').trim().toLowerCase();

export const SAME_PASSWORD_MESSAGE = 'This email already has an account on JAYVA. Use the same password so one sign-in opens both your buyer and seller accounts.';

// ---- Demo buyer-account registry (on-device only) ----
export function demoBuyerAccount(email) {
  const clean = cleanEmail(email);
  return (load(BUYER_ACCOUNTS_KEY, []) || []).find((a) => cleanEmail(a.email) === clean) || null;
}
export function rememberDemoBuyerAccount({ email, password, name }) {
  const clean = cleanEmail(email);
  const list = (load(BUYER_ACCOUNTS_KEY, []) || []).filter((a) => cleanEmail(a.email) !== clean);
  list.push({ email: clean, password, name: name || clean.split('@')[0] });
  save(BUYER_ACCOUNTS_KEY, list);
}

// ---- Demo seller account on this device ----
export function demoSellerAccount(email) {
  const db = load(SELLER_DB_KEY, null);
  if (!db?.account || db.accountDeleted) return null;
  if (email && cleanEmail(db.account.email) !== cleanEmail(email)) return null;
  return { account: db.account, shop: db.shop || null };
}

// Open the seller side without a second password when this email has a
// seller account on this device (demo) — used right after buyer sign-in.
export function openSellerSideFor(email, token) {
  const found = demoSellerAccount(email);
  if (!found?.shop?.slug) return null;
  const session = {
    email: cleanEmail(email),
    name: found.shop.ownerName || found.shop.name,
    shopSlug: found.shop.slug,
    shopName: found.shop.name,
    role: 'seller',
    mode: token ? 'demo-api' : 'demo',
    token: token || `demo-seller-${found.shop.slug}`,
  };
  save(SELLER_SESSION_KEY, session);
  window.dispatchEvent(new Event('jayva:shops-changed'));
  return session;
}

// Open the buyer side without a second password when this email has a
// buyer account on this device (demo) — used right after seller sign-in.
export function openBuyerSideFor(email, token) {
  const account = demoBuyerAccount(email);
  const current = load(BUYER_USER_KEY, null);
  if (!account && cleanEmail(current?.email) !== cleanEmail(email)) return null;
  const user = {
    id: current?.id || 'demo',
    email: cleanEmail(email),
    name: account?.name || current?.name || cleanEmail(email).split('@')[0],
    ...(token ? { token } : {}),
  };
  save(BUYER_USER_KEY, user);
  return user;
}

// API mode: server login/register responses carry the linked side
// (roles + buyer + seller + shop). Mirror it into local sessions so the
// role switch is instant and survives refresh.
export function applyLinkedResponse(body, email, token) {
  if (!body) return { buyer: null, seller: null };
  const clean = cleanEmail(email || body.buyer?.email || body.seller?.email);
  let buyer = null;
  let seller = null;
  if (body.buyer && clean) {
    buyer = { id: body.buyer.id || 'demo', email: clean, name: body.buyer.name || clean.split('@')[0], token: token || body.token };
    save(BUYER_USER_KEY, buyer);
  }
  if (body.seller && body.shop?.slug && clean) {
    seller = {
      email: clean,
      name: body.shop.ownerName || body.shop.name,
      shopSlug: body.shop.slug,
      shopName: body.shop.name,
      role: 'seller',
      mode: body.mode === 'supabase' ? 'supabase' : 'demo-api',
      token: token || body.token,
    };
    save(SELLER_SESSION_KEY, seller);
    window.dispatchEvent(new Event('jayva:shops-changed'));
  }
  return { buyer, seller };
}

// Sign out ends BOTH sides of a linked session. A buyer/seller session for
// a DIFFERENT email is left alone.
export function clearLinkedSessions(email) {
  const clean = cleanEmail(email);
  const user = load(BUYER_USER_KEY, null);
  const seller = load(SELLER_SESSION_KEY, null);
  if (!clean || cleanEmail(user?.email) === clean) remove(BUYER_USER_KEY);
  if (!clean || cleanEmail(seller?.email) === clean) {
    remove(SELLER_SESSION_KEY);
    window.dispatchEvent(new Event('jayva:shops-changed'));
  }
}
