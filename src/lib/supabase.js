import { createClient } from '@supabase/supabase-js';

const env = import.meta.env ?? {};
export const SUPABASE_URL = String(env.VITE_SUPABASE_URL ?? '').trim();
export const SUPABASE_PUBLIC_KEY = String(
  env.VITE_SUPABASE_PUBLISHABLE_KEY ?? env.VITE_SUPABASE_ANON_KEY ?? '',
).trim();

function publicKeyError(key) {
  if (!key) return null;
  if (/^sb_secret_/i.test(key) || /service[_-]?role/i.test(key)) {
    return 'A secret/service_role key was supplied to the browser. Remove it; only a Supabase publishable key or legacy anon key is allowed.';
  }
  if (key.split('.').length === 3) {
    try {
      const raw = key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const payload = JSON.parse(atob(raw.padEnd(Math.ceil(raw.length / 4) * 4, '=')));
      if (payload.role === 'service_role') {
        return 'The supplied JWT has service_role privileges and must never be used in browser code.';
      }
    } catch {
      // Opaque publishable keys are not JWTs; Supabase validates malformed values on requests.
    }
  }
  return null;
}

function validProjectUrl(value) {
  if (!value) return false;
  try {
    const url = new URL(value);
    const hostedSupabase = url.protocol === 'https:' && url.hostname.endsWith('.supabase.co');
    const localSupabase = ['localhost', '127.0.0.1'].includes(url.hostname)
      && ['http:', 'https:'].includes(url.protocol);
    return (hostedSupabase || localSupabase) && !url.username && !url.password
      && url.pathname === '/' && !url.search && !url.hash;
  } catch {
    return false;
  }
}

export const CONFIG_ERROR = publicKeyError(SUPABASE_PUBLIC_KEY)
  ?? (SUPABASE_URL && SUPABASE_PUBLIC_KEY && !validProjectUrl(SUPABASE_URL)
    ? 'The Supabase URL must be the HTTPS project URL ending in .supabase.co, or a local Supabase URL.'
    : null);
export const SUPABASE_CONFIGURED = Boolean(
  SUPABASE_URL && SUPABASE_PUBLIC_KEY && validProjectUrl(SUPABASE_URL) && !CONFIG_ERROR,
);

export const supabase = SUPABASE_CONFIGURED
  ? createClient(SUPABASE_URL.replace(/\/$/, ''), SUPABASE_PUBLIC_KEY, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
      global: {
        headers: { 'X-Client-Info': 'alhana-motors-web/1.0.0' },
      },
    })
  : null;
