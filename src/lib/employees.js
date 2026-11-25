import { supabase } from './supabase.js';
import { employeeFilePath } from './employee-logic.js';

const BUCKET = 'employee-files';
const SIGNED_URL_SECONDS = 60 * 60;

function requireClient() {
  if (!supabase) throw new Error('Supabase is not configured.');
  return supabase;
}

export async function loadEmployees() {
  const client = requireClient();
  const { data, error } = await client.from('employees').select('*').order('created_at', { ascending: true });
  if (error) throw error;
  return Array.isArray(data) ? data : [];
}

/** Private files are only viewable through short-lived signed links. */
export async function signedFileUrl(path) {
  if (!path) return '';
  const client = requireClient();
  const { data, error } = await client.storage.from(BUCKET).createSignedUrl(path, SIGNED_URL_SECONDS);
  if (error) return '';
  return data?.signedUrl || '';
}

async function upload(path, file) {
  const client = requireClient();
  const { error } = await client.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false, cacheControl: '3600' });
  if (error) throw error;
}

async function removeFiles(paths) {
  const list = paths.filter(Boolean);
  if (!list.length) return;
  await requireClient().storage.from(BUCKET).remove(list);
}

export class DuplicateCodeError extends Error {}

/**
 * Creates or updates one employee.
 * options: { photoFile, idCardFile, removePhoto, removeIdCard } — files are optional.
 * New files are uploaded first; if the database write fails they are removed again, and
 * replaced files are deleted only after the database accepted the change.
 */
export async function saveEmployee({ id = null, payload, existing = null, photoFile = null, idCardFile = null, removePhoto = false, removeIdCard = false }) {
  const client = requireClient();
  const employeeId = id || globalThis.crypto.randomUUID();
  const row = { ...payload };
  const uploaded = [];
  const toDelete = [];
  try {
    if (photoFile) {
      const path = employeeFilePath(employeeId, 'photo', photoFile.type);
      await upload(path, photoFile); uploaded.push(path);
      row.photo_path = path; if (existing?.photo_path) toDelete.push(existing.photo_path);
    } else if (removePhoto && existing?.photo_path) {
      row.photo_path = null; toDelete.push(existing.photo_path);
    }
    if (idCardFile) {
      const path = employeeFilePath(employeeId, 'id-card', idCardFile.type);
      await upload(path, idCardFile); uploaded.push(path);
      row.id_card_path = path; if (existing?.id_card_path) toDelete.push(existing.id_card_path);
    } else if (removeIdCard && existing?.id_card_path) {
      row.id_card_path = null; toDelete.push(existing.id_card_path);
    }

    const query = id
      ? client.from('employees').update(row).eq('id', id)
      : client.from('employees').insert({ id: employeeId, ...row });
    const { data, error } = await query.select('*').single();
    if (error) {
      if (error.code === '23505') throw new DuplicateCodeError(error.message);
      throw error;
    }
    await removeFiles(toDelete);
    return data;
  } catch (error) {
    await removeFiles(uploaded).catch(() => {});
    throw error;
  }
}

export async function deleteEmployee(employee) {
  const client = requireClient();
  const { error } = await client.from('employees').delete().eq('id', employee.id);
  if (error) throw error;
  await removeFiles([employee.photo_path, employee.id_card_path]).catch(() => {});
}

/** Saves the manager-chosen vehicle order (first id = first on the website). */
export async function saveVehicleOrder(ids) {
  const client = requireClient();
  const { error } = await client.rpc('reorder_vehicles', { p_ids: ids });
  if (error) throw error;
}

export async function setEmployeeStatus(id, status) {
  const client = requireClient();
  const { data, error } = await client.from('employees').update({ status }).eq('id', id).select('*').single();
  if (error) throw error;
  return data;
}

export async function patchEmployee(id, changes) {
  const client = requireClient();
  const { data, error } = await client.from('employees').update(changes).eq('id', id).select('*').single();
  if (error) throw error;
  return data;
}

export async function loadActivity(employeeId) {
  const client = requireClient();
  const { data, error } = await client.from('employee_activity').select('id,action,details,created_at')
    .eq('employee_id', employeeId).order('created_at', { ascending: false }).limit(50);
  if (error) throw error;
  return Array.isArray(data) ? data : [];
}

/** Sends the employee a password-reset e-mail (no password is ever seen by the manager). */
export async function sendPasswordReset(email) {
  const client = requireClient();
  const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: `${globalThis.location?.origin || ''}/admin.html` });
  if (error) throw error;
}
