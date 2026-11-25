import { supabase } from './supabase.js';

const BUCKET = 'deal-files';
const SIGNED_URL_SECONDS = 60 * 60;
const FILE_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };
export const MAX_DEAL_FILE = 10 * 1024 * 1024;

function client() {
  if (!supabase) throw new Error('Supabase is not configured.');
  return supabase;
}

export function validateDealFile(file) {
  if (!file) return 'missing';
  if (!FILE_TYPES[file.type]) return 'type';
  if (file.size > MAX_DEAL_FILE) return 'size';
  return '';
}

export async function loadDeals() {
  const { data, error } = await client().from('deals')
    .select('*, deal_installments(*), deal_payments(*)')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (Array.isArray(data) ? data : []).map((d) => ({
    ...d,
    deal_installments: [...(d.deal_installments || [])].sort((a, b) => a.seq - b.seq),
    deal_payments: [...(d.deal_payments || [])].sort((a, b) => String(b.paid_at || b.created_at).localeCompare(String(a.paid_at || a.created_at))),
  }));
}

export async function loadCenter() {
  const { data, error } = await client().rpc('get_installments_center');
  if (error) throw error;
  return data || {};
}

/** Creates or updates a deal; new attachment files are uploaded to the private bucket first. */
export async function saveDeal({ id = null, payload, existing = null, files = [] }) {
  const c = client();
  const dealId = id || globalThis.crypto.randomUUID();
  const attachments = [...(existing?.attachments || [])];
  const uploaded = [];
  try {
    for (const file of files) {
      const ext = FILE_TYPES[file.type];
      const path = `${dealId}/${globalThis.crypto.randomUUID()}.${ext}`;
      const { error } = await c.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false, cacheControl: '3600' });
      if (error) throw error;
      uploaded.push(path);
      attachments.push({ path, name: String(file.name || 'file').slice(0, 120), type: file.type });
    }
    const row = { ...payload, attachments };
    const q = id ? c.from('deals').update(row).eq('id', id) : c.from('deals').insert({ ...row, id: dealId });
    const { data, error } = await q.select('*').single();
    if (error) throw error;
    return data;
  } catch (error) {
    if (uploaded.length) await c.storage.from(BUCKET).remove(uploaded);
    throw error;
  }
}

export async function patchDeal(id, patch) {
  const { error } = await client().from('deals').update(patch).eq('id', id);
  if (error) throw error;
}

export async function deleteDeal(deal) {
  const c = client();
  const { error } = await c.from('deals').delete().eq('id', deal.id);
  if (error) throw error;
  const paths = (deal.attachments || []).map((a) => a.path).filter(Boolean);
  if (paths.length) await c.storage.from(BUCKET).remove(paths);
}

export async function generateInstallments(dealId) {
  const { error } = await client().rpc('generate_installments', { p_deal_id: dealId });
  if (error) throw error;
}

export async function recordPayment({ dealId, amount, kind, method, paidAt, installmentId = null, notes = null }) {
  const { data, error } = await client().rpc('record_payment', {
    p_deal_id: dealId, p_amount: amount, p_kind: kind, p_method: method, p_paid_at: paidAt, p_installment_id: installmentId, p_notes: notes,
  });
  if (error) throw error;
  return data;
}

export async function signedDealFile(path) {
  const { data, error } = await client().storage.from(BUCKET).createSignedUrl(path, SIGNED_URL_SECONDS);
  return error ? '' : data?.signedUrl || '';
}
