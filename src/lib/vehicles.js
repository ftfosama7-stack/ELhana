import { supabase } from './supabase.js';

const PAGE_SIZE = 250;
const MAX_VEHICLES = 5000;

function byPrimaryAndOrder(a, b) {
  return Number(Boolean(b.is_primary)) - Number(Boolean(a.is_primary))
    || Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0)
    || String(a.created_at ?? '').localeCompare(String(b.created_at ?? ''));
}

export function mapVehicleRow(row) {
  const images = [...(Array.isArray(row.vehicle_images) ? row.vehicle_images : [])]
    .sort(byPrimaryAndOrder)
    .map((image) => {
      if (!image.storage_path || !supabase) return null;
      const { data } = supabase.storage.from('vehicle-images').getPublicUrl(image.storage_path);
      return data?.publicUrl || null;
    })
    .filter(Boolean);

  let videoFile = '';
  if (row.video_path && supabase) videoFile = supabase.storage.from('vehicle-videos').getPublicUrl(row.video_path).data?.publicUrl || '';
  return {
    ...row,
    video_file: videoFile,
    brand: row.brand || row.brand_en || row.brand_ar || '',
    model: row.model || row.model_en || row.model_ar || '',
    price: row.price_egp == null ? null : Number(row.price_egp),
    mileage_km: row.mileage_km == null ? null : Number(row.mileage_km),
    color_ar: row.color_ar || '',
    color_en: row.color_en || '',
    body_condition_ar: row.body_condition_ar || '',
    body_condition_en: row.body_condition_en || '',
    engine_ar: row.engine_ar || '',
    engine_en: row.engine_en || '',
    interior_color_ar: row.interior_color_ar || '',
    interior_color_en: row.interior_color_en || '',
    features_ar: Array.isArray(row.features_ar) ? row.features_ar : [],
    features_en: Array.isArray(row.features_en) ? row.features_en : [],
    specifications: row.specifications && typeof row.specifications === 'object'
      ? row.specifications : {},
    images,
  };
}

async function readVehiclePages(query) {
  const result = [];
  for (let start = 0; start < MAX_VEHICLES; start += PAGE_SIZE) {
    const { data, error } = await query.range(start, start + PAGE_SIZE - 1);
    if (error) throw error;
    const page = Array.isArray(data) ? data : [];
    result.push(...page);
    if (page.length < PAGE_SIZE) return result;
  }
  throw new Error(`Inventory exceeds the ${MAX_VEHICLES.toLocaleString()}-vehicle safety limit.`);
}

export async function loadPublicVehicles() {
  if (!supabase) throw new Error('Supabase is not configured.');
  // The website reads only the published (live) copy; drafts and private fields never reach visitors.
  const query = supabase
    .from('vehicles_live')
    .select('*, vehicle_images:vehicle_images_live(id, storage_path, alt_ar, alt_en, sort_order, is_primary, created_at)')
    .order('is_pinned', { ascending: false })
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: false })
    .order('id', { ascending: true });
  const rows = await readVehiclePages(query);
  return rows.map(mapVehicleRow);
}

export async function loadAdminVehicles() {
  if (!supabase) throw new Error('Supabase is not configured.');
  const query = supabase
    .from('vehicles')
    .select('*, vehicle_images(id, storage_path, alt_ar, alt_en, sort_order, is_primary, created_at)')
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: false })
    .order('id', { ascending: true });
  const rows = await readVehiclePages(query);
  return rows.map(mapVehicleRow);
}
