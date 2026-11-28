/* =========================================================
   QuickBite — supabase.js
   Supabase JS v2 client (ES module CDN) + Google-only OAuth
   ========================================================= */

import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

function isValidSupabaseConfig(url, anonKey) {
  if (!url || !anonKey) return false;
  if (url.includes('YOUR_PROJECT_REF') || anonKey.includes('YOUR_SUPABASE_ANON_KEY')) {
    return false;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const isSupabaseConfigured = isValidSupabaseConfig(SUPABASE_URL, SUPABASE_ANON_KEY);

export const supabase = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

/**
 * Starts Google OAuth sign-in and redirects back to the current origin
 * (works on both localhost and the deployed Netlify domain).
 */
export async function signInWithGoogle() {
  if (!supabase) {
    return {
      data: null,
      error: new Error(
        'Supabase is not configured yet. Add SUPABASE_URL and SUPABASE_ANON_KEY to js/config.js.'
      ),
    };
  }

  return supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
    },
  });
}

/**
 * Signs out the current user and clears the persisted session.
 */
export async function signOut() {
  if (!supabase) {
    return { error: null };
  }
  return supabase.auth.signOut();
}

/**
 * Returns the currently persisted session, if any.
 */
export async function getSession() {
  if (!supabase) {
    return { session: null, error: null };
  }
  const { data, error } = await supabase.auth.getSession();
  return { session: data?.session ?? null, error };
}

/**
 * Subscribes to Supabase auth state changes (INITIAL_SESSION, SIGNED_IN, SIGNED_OUT, TOKEN_REFRESHED).
 */
export function onAuthStateChange(callback) {
  if (!supabase) {
    return { unsubscribe: () => {} };
  }
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    callback(event, session);
  });
  return data.subscription;
}

/**
 * Reads the signed-in user's row from public.profiles (protected by RLS).
 */
export async function fetchUserProfile(userId) {
  if (!supabase || !userId) {
    return { data: null, error: null };
  }
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, full_name, avatar_url, updated_at')
    .eq('id', userId)
    .maybeSingle();

  return { data, error };
}
