const { createClient } = require('@supabase/supabase-js');

const url = process.env.SUPABASE_URL;
const anonKey = process.env.SUPABASE_ANON_KEY;
const isConfigured = Boolean(url && anonKey);

// Anon key only — the service_role key is never used anywhere in JAYVA.
// When a user JWT is present it is forwarded so RLS sees the real user.
function clientFor(req) {
  if (!isConfigured) return null;
  const token = (req?.headers?.authorization || '').replace(/^Bearer\s+/i, '');
  return createClient(url, anonKey, {
    auth: { persistSession: false },
    global: token ? { headers: { Authorization: `Bearer ${token}` } } : {},
  });
}

module.exports = { clientFor, isConfigured };
