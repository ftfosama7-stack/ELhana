// Pure vehicle-management logic: filtering, sorting, NEW badge, duplication. No DOM / Supabase.
const DAY = 86400000;

export const SORT_KEYS = Object.freeze(['manual', 'name', 'price', 'year', 'date', 'status']);
const STATUS_RANK = { available: 0, reserved: 1, sold: 2 };

export function isNewVehicle(vehicle, now = Date.now()) {
  const until = vehicle?.new_until ? Date.parse(vehicle.new_until) : NaN;
  return Number.isFinite(until) && until > now;
}

export function newDaysLeft(vehicle, now = Date.now()) {
  if (!isNewVehicle(vehicle, now)) return 0;
  return Math.ceil((Date.parse(vehicle.new_until) - now) / DAY);
}

/** Converts the "NEW badge days" form field. '' keeps the current value (undefined); 0 removes it (null). */
export function newUntilFromDays(value, now = Date.now()) {
  const text = String(value ?? '').trim();
  if (text === '') return undefined;
  const days = Number(text);
  if (!Number.isInteger(days) || days < 0 || days > 365) throw new Error('invalid number');
  return days === 0 ? null : new Date(now + days * DAY).toISOString();
}

export function displayName(vehicle, language = 'ar') {
  const l = language === 'en' ? 'en' : 'ar';
  return [vehicle[`brand_${l}`] || vehicle.brand, vehicle[`model_${l}`] || vehicle.model, vehicle[`trim_${l}`]].filter(Boolean).join(' ');
}

/** Price after the fixed discount (never below zero). Returns null when there is no price. */
export function finalPrice(vehicle) {
  if (vehicle.price_egp == null || vehicle.price_egp === '') return null;
  const price = Number(vehicle.price_egp);
  const discount = Number(vehicle.discount_egp) || 0;
  return Math.max(0, price - discount);
}

export function visibilityOf(vehicle) {
  if (vehicle.is_archived) return 'archived';
  return vehicle.is_published ? 'active' : 'hidden';
}

export function filterVehicles(list, { search = '', status = '', condition = '', visibility = 'active', from = '', to = '', language = 'ar' } = {}) {
  const query = String(search).normalize('NFKC').trim().toLocaleLowerCase();
  const fromMs = from ? Date.parse(`${from}T00:00:00`) : null;
  const toMs = to ? Date.parse(`${to}T23:59:59.999`) : null;
  return (Array.isArray(list) ? list : []).filter((v) => {
    // "current" shows live + hidden-from-site cars alike? No: hidden cars have their own view.
    if (visibility === 'active' && visibilityOf(v) !== 'active') return false;
    if (visibility === 'hidden' && visibilityOf(v) !== 'hidden') return false;
    if (visibility === 'archived' && !v.is_archived) return false;
    if (status && v.status !== status) return false;
    if (condition && v.condition !== condition) return false;
    const created = Date.parse(v.created_at);
    if (fromMs != null && !(created >= fromMs)) return false;
    if (toMs != null && !(created <= toMs)) return false;
    if (query) {
      const hay = [v.brand, v.brand_ar, v.brand_en, v.model, v.model_ar, v.model_en, v.trim_ar, v.trim_en, v.headline_ar, v.headline_en, v.slug, v.year]
        .join(' ').normalize('NFKC').toLocaleLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });
}

/** Sorts a copy. Pinned cars always come first in the manual order. dir: 'asc' | 'desc'. */
export function sortVehicles(list, key = 'manual', dir = 'asc', language = 'ar') {
  const sign = dir === 'desc' ? -1 : 1;
  const collator = new Intl.Collator(language === 'en' ? 'en' : 'ar');
  const byOrder = (a, b) => (Number(a.display_order) || 0) - (Number(b.display_order) || 0) || String(b.created_at).localeCompare(String(a.created_at)) || String(a.id).localeCompare(String(b.id));
  const nullsLast = (a, b, x, y) => (x == null && y == null ? 0 : x == null ? 1 : y == null ? -1 : sign * (x - y)) || byOrder(a, b);
  const cmp = {
    manual: (a, b) => (Number(!!b.is_pinned) - Number(!!a.is_pinned)) || sign * byOrder(a, b),
    name: (a, b) => sign * collator.compare(displayName(a, language), displayName(b, language)) || byOrder(a, b),
    price: (a, b) => nullsLast(a, b, finalPrice(a), finalPrice(b)),
    year: (a, b) => nullsLast(a, b, Number(a.year), Number(b.year)),
    date: (a, b) => nullsLast(a, b, Date.parse(a.created_at), Date.parse(b.created_at)),
    status: (a, b) => sign * ((STATUS_RANK[a.status] ?? 9) - (STATUS_RANK[b.status] ?? 9)) || byOrder(a, b),
  }[key] || (() => 0);
  return [...list].sort(cmp);
}

/** Ids in the order the website shows them (pinned first, then manual order). */
export function manualOrderIds(list) {
  return sortVehicles(list, 'manual', 'asc').map((v) => v.id);
}

export function makeCopySlug(slug, existing, suffix = 'copy') {
  const taken = new Set(existing);
  const base = String(slug || 'vehicle').replace(/-copy(-\d+)?$/, '').slice(0, 60);
  let candidate = `${base}-${suffix}`;
  for (let n = 2; taken.has(candidate); n += 1) candidate = `${base}-${suffix}-${n}`;
  return candidate;
}

const COPY_EXCLUDE = new Set(['id', 'created_at', 'updated_at', 'vehicle_images', 'images', 'vin', 'engine_number', 'sold_at', 'new_until', 'price', 'brand', 'model', 'is_pinned', 'is_archived']);
/** Draft payload for "copy listing": no photos, no VIN/engine number, hidden until the manager reviews it, status available. */
export function duplicatePayload(vehicle, existingSlugs) {
  const payload = {};
  for (const [key, value] of Object.entries(vehicle)) if (!COPY_EXCLUDE.has(key)) payload[key] = value;
  payload.brand = vehicle.brand || vehicle.brand_en || vehicle.brand_ar;
  payload.model = vehicle.model || vehicle.model_en || vehicle.model_ar;
  payload.slug = makeCopySlug(vehicle.slug, existingSlugs);
  payload.status = 'available';
  payload.is_published = false;
  payload.display_order = 0;
  return payload;
}

export function summarizeVehicles(list) {
  const live = (Array.isArray(list) ? list : []).filter((v) => !v.is_archived);
  return {
    total: live.length,
    available: live.filter((v) => v.status === 'available').length,
    reserved: live.filter((v) => v.status === 'reserved').length,
    sold: live.filter((v) => v.status === 'sold').length,
    hidden: live.filter((v) => !v.is_published).length,
    archived: (Array.isArray(list) ? list : []).filter((v) => v.is_archived).length,
  };
}
