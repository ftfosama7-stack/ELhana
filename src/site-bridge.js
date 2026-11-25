import { CONFIG_ERROR, SUPABASE_CONFIGURED } from './lib/supabase.js';
import { loadPublicVehicles } from './lib/vehicles.js';
import { trackEvent } from './lib/analytics.js';

function setStatus(state) {
  window.AlhanaApp?.setBackendState(state);
}

function vehicleIdFromSlug(slug) {
  return window.AlhanaApp?.findVehicleId(slug) || null;
}

window.addEventListener('alhana:vehicle-view', (event) => {
  const id = vehicleIdFromSlug(event.detail?.slug);
  if (id) void trackEvent('vehicle_view', id);
});

document.addEventListener('click', (event) => {
  const link = event.target.closest?.('a[href]');
  if (!link) return;
  const href = link.getAttribute('href') || '';
  if (/^tel:/i.test(href)) void trackEvent('call_click');
  else if (/^https?:\/\/(?:www\.)?wa\.me\//i.test(href)) void trackEvent('whatsapp_click');
}, { capture: true });

if (!SUPABASE_CONFIGURED) {
  setStatus(CONFIG_ERROR ? 'configuration-error' : 'not-configured');
  window.AlhanaApp?.setInventory([]);
} else {
  setStatus('loading');
  void (async () => {
    try {
      const vehicles = await loadPublicVehicles();
      window.AlhanaApp?.setInventory(vehicles);
      setStatus('connected');
      void trackEvent('page_view');
    } catch (error) {
      setStatus('load-error');
      window.AlhanaApp?.setInventory([]);
      // Keep request details out of the visitor-facing interface.
      if (import.meta.env.DEV) console.error('ALHANA inventory load failed:', error?.message || error);
    }
  })();
}

// Public follower counts are optional: manual defaults remain visible when Supabase is not configured.
import { supabase } from './lib/supabase.js';
if (supabase) {
  void supabase.from('social_followers').select('platform,followers').then(({ data, error }) => {
    if (error || !Array.isArray(data)) return;
    const values = Object.fromEntries(data.map(row => [row.platform, Number(row.followers)]).filter(([, value]) => Number.isInteger(value) && value >= 0));
    window.dispatchEvent(new CustomEvent('alhana:social-followers', { detail: values }));
  });
}

// Staff published by the manager ("Update website") replace the default contact list in the WhatsApp picker.
function waNumber(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.startsWith('20')) return digits;
  return `20${digits.replace(/^0+/, '')}`;
}
if (supabase) {
  void supabase.from('staff_live').select('full_name,gender,job_title,work_phone,sort_order').order('sort_order').then(({ data, error }) => {
    if (error || !Array.isArray(data)) return;
    const people = data.filter((row) => /^\+?\d{7,15}$/.test(String(row.work_phone || ''))).map((row) => {
      const ar = row.gender === 'female' ? 'أستاذة' : row.gender === 'male' ? 'أستاذ' : '';
      const en = row.gender === 'female' ? 'Ms.' : row.gender === 'male' ? 'Mr.' : '';
      return { nameAr: `${ar} ${row.full_name}`.trim(), nameEn: `${en} ${row.full_name}`.trim(), phone: row.work_phone, wa: waNumber(row.work_phone) };
    });
    window.dispatchEvent(new CustomEvent('alhana:staff', { detail: people }));
  });
}
