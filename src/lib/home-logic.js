// Pure helpers for the manager Home page (no DOM, no Supabase).
export const PERIODS = Object.freeze(['day', 'week', 'month', 'year']);

/** Percentage change from previous to current. Returns null when there is nothing to compare with. */
export function percentChange(current, previous) {
  const cur = Number(current) || 0;
  const prev = Number(previous) || 0;
  if (prev === 0) return cur === 0 ? 0 : null;
  return Math.round(((cur - prev) / prev) * 1000) / 10;
}

/** Alerts that need the manager's attention, derived from the inventory snapshot. */
export function buildAlerts(inventory = {}) {
  const n = (key) => Number(inventory[key]) || 0;
  const rules = [
    { id: 'without_photos', level: 'important', count: n('without_photos') },
    { id: 'without_price', level: 'important', count: n('without_price') },
    { id: 'unpublished', level: 'normal', count: n('unpublished') },
  ];
  return rules.filter((rule) => rule.count > 0);
}

/** Share of each traffic source as a rounded percentage list. */
export function sourceShares(sources = []) {
  const list = Array.isArray(sources) ? sources : [];
  const total = list.reduce((sum, item) => sum + (Number(item.visits) || 0), 0);
  return list.map((item) => ({ ...item, percent: total ? Math.round(((Number(item.visits) || 0) / total) * 100) : 0 }));
}

/** Validates the three follower counts. Returns {ok, values}. */
export function parseFollowerCounts(raw) {
  const values = {};
  for (const key of ['facebook', 'instagram', 'tiktok']) {
    const text = String(raw?.[key] ?? '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[,\s]/g, '');
    if (!/^\d{1,9}$/.test(text)) return { ok: false, values: {} };
    values[key] = Number(text);
  }
  return { ok: true, values };
}

/** True when any follower value differs from the last saved one. */
export function followersChanged(current, saved) {
  return ['facebook', 'instagram', 'tiktok'].some((key) => Number(current?.[key]) !== Number(saved?.[key]));
}
