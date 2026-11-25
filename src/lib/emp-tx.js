import { supabase } from './supabase.js';

const BUCKET = 'deal-files';
const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };
const client = () => { if (!supabase) throw new Error('Supabase is not configured.'); return supabase; };

export async function loadEmpTx() {
  const { data, error } = await client().from('employee_transactions').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return Array.isArray(data) ? data : [];
}

export async function saveEmpTx({ id = null, payload, existing = null, files = [], actor = '', log = [] }) {
  const c = client(); const txId = id || globalThis.crypto.randomUUID();
  const attachments = [...(existing?.attachments || [])]; const uploaded = [];
  try {
    for (const f of files) {
      if (!TYPES[f.type] || f.size > 10 * 1024 * 1024) throw new Error('bad file');
      const path = `emp/${txId}/${globalThis.crypto.randomUUID()}.${TYPES[f.type]}`;
      const { error } = await c.storage.from(BUCKET).upload(path, f, { contentType: f.type, upsert: false });
      if (error) throw error; uploaded.push(path); attachments.push({ path, name: String(f.name || 'file').slice(0, 120), type: f.type });
    }
    const row = { ...payload, attachments, log };
    const q = id ? c.from('employee_transactions').update(row).eq('id', id) : c.from('employee_transactions').insert({ status: 'draft', ...row, id: txId, recorded_by: actor });
    const { data, error } = await q.select('*').single();
    if (error) throw error; return data;
  } catch (e) { if (uploaded.length) await c.storage.from(BUCKET).remove(uploaded); throw e; }
}

export async function patchEmpTx(id, patch) {
  const { error } = await client().from('employee_transactions').update(patch).eq('id', id);
  if (error) throw error;
}
export async function signedTxFile(path) {
  const { data, error } = await client().storage.from(BUCKET).createSignedUrl(path, 3600);
  return error ? '' : data?.signedUrl || '';
}
