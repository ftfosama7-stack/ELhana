import { SUPABASE_PUBLIC_KEY, SUPABASE_URL, SUPABASE_CONFIGURED } from './supabase.js';

const STORAGE_KEY = 'alhana.browser-id.v1';
const ID_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const EVENT_TYPES = new Set(['page_view', 'vehicle_view', 'call_click', 'whatsapp_click']);

function browserId() {
  const now = Date.now();
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved && typeof saved.id === 'string' && now < saved.expiresAt) return saved.id;
  } catch {
    // Storage can be unavailable in private browsing; fall back to a session-only ID.
  }
  const id = globalThis.crypto?.randomUUID?.();
  if (!id) return null;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ id, expiresAt: now + ID_TTL_MS }));
  } catch {
    // The generated ID still works for this page session.
  }
  return id;
}

function referral() {
  const referrer = document.referrer;
  if (!referrer) return { source: 'direct', referrer_host: null };
  try {
    const host = new URL(referrer).hostname.toLowerCase().replace(/\.$/, '').slice(0, 128);
    if (!host) return { source: 'other', referrer_host: null };
    const search = /(^|\.)(google\.[a-z.]+|bing\.com|yahoo\.[a-z.]+|duckduckgo\.com|baidu\.com|yandex\.[a-z.]+)$/i;
    const social = /(^|\.)(facebook\.com|fb\.com|instagram\.com|tiktok\.com|youtube\.com|youtu\.be|x\.com|twitter\.com|linkedin\.com|whatsapp\.com|t\.me)$/i;
    const source = search.test(host) ? 'search' : social.test(host) ? 'social' : 'referral';
    return { source, referrer_host: /^[a-z0-9.-]{1,128}$/.test(host) ? host : null };
  } catch {
    return { source: 'other', referrer_host: null };
  }
}

const attribution = referral();

export async function trackEvent(eventType, vehicleId = null) {
  if (!SUPABASE_CONFIGURED || !EVENT_TYPES.has(eventType)) return false;
  const id = browserId();
  if (!id) return false;

  const body = {
    event_type: eventType,
    browser_id: id,
    vehicle_id: vehicleId || null,
    source: attribution.source,
    referrer_host: attribution.referrer_host,
  };

  try {
    const response = await fetch(`${SUPABASE_URL.replace(/\/$/, '')}/rest/v1/analytics_events`, {
      method: 'POST',
      mode: 'cors',
      credentials: 'omit',
      keepalive: true,
      headers: {
        apikey: SUPABASE_PUBLIC_KEY,
        Authorization: `Bearer ${SUPABASE_PUBLIC_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(body),
    });
    return response.ok;
  } catch {
    return false;
  }
}
