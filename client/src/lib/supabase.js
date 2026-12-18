import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Null in demo mode (no env). Only the anon key is ever used in the browser.
// Persistent login: the session is kept in localStorage and the access token
// auto-refreshes, so buyer/seller/Admin stay signed in across refresh and
// browser reopen until they explicitly sign out.
export const supabase = url && anonKey
  ? createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storage: typeof window !== 'undefined' ? window.localStorage : undefined,
        storageKey: 'jayva-auth',
      },
    })
  : null;
export const isSupabaseConfigured = Boolean(supabase);

// Register before rendering so the recovery event is captured during client startup.
let activeRecovery = null;
supabase?.auth.onAuthStateChange((event, session) => {
  if (event === 'PASSWORD_RECOVERY') activeRecovery = session;
  if (event === 'SIGNED_OUT' || event === 'USER_UPDATED' || session?.user.id !== activeRecovery?.user.id) {
    activeRecovery = null;
  }
});
export const recoverySession = () => activeRecovery;
