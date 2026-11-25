// Notification rules (pure). Notifications are derived from live data, so they never go stale; read/archive state is kept separately.
import { installmentState, todayCairo, remainingBalance, lateCount } from './deal-logic.js';

export const CATEGORIES = Object.freeze({
  installments: { ar: 'الأقساط', en: 'Installments' }, employees: { ar: 'الموظفون', en: 'Employees' }, vehicles: { ar: 'السيارات والمخزون', en: 'Vehicles & inventory' },
  customers: { ar: 'العملاء والمعاملات', en: 'Customers & deals' }, security: { ar: 'الأمان والإدارة', en: 'Security & admin' },
});
export const PRIORITIES = Object.freeze({ critical: { ar: 'عاجل', en: 'Critical', rank: 0 }, important: { ar: 'مهم', en: 'Important', rank: 1 }, normal: { ar: 'عادي', en: 'Normal', rank: 2 } });

/** Who receives what. `owner` is always the manager; other roles get notified only for their own area. */
export const RECIPIENTS = Object.freeze([
  { category: 'installments', roles: ['manager', 'accountant'] },
  { category: 'employees', roles: ['manager', 'hr'] },
  { category: 'vehicles', roles: ['manager', 'sales'] },
  { category: 'customers', roles: ['manager', 'sales', 'accountant'] },
  { category: 'security', roles: ['manager'] },
]);
export const ROLE_LABELS = Object.freeze({ manager: { ar: 'المدير', en: 'Manager' }, accountant: { ar: 'المحاسب', en: 'Accountant' }, hr: { ar: 'شؤون الموظفين', en: 'HR' }, sales: { ar: 'المبيعات', en: 'Sales' } });

export const DEFAULT_SETTINGS = Object.freeze({ reminderDays: [7, 3, 0], categories: { installments: true, employees: true, vehicles: true, customers: true, security: true } });

export function normalizeSettings(raw) {
  const days = Array.isArray(raw?.reminderDays) ? [...new Set(raw.reminderDays.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 30))].sort((a, b) => b - a) : [...DEFAULT_SETTINGS.reminderDays];
  const categories = { ...DEFAULT_SETTINGS.categories };
  for (const k of Object.keys(categories)) if (raw?.categories && typeof raw.categories[k] === 'boolean') categories[k] = raw.categories[k];
  return { reminderDays: days.length ? days : [...DEFAULT_SETTINGS.reminderDays], categories };
}

const dayDiff = (a, b) => Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 864e5);

/** Returns notifications sorted by priority then date. Every item has a stable id so read/archive state survives refreshes. */
export function buildNotifications({ deals = [], employees = [], vehicles = [], empTx = [], siteChanged = false, settings = DEFAULT_SETTINGS, today = todayCairo() } = {}) {
  const s = normalizeSettings(settings); const out = [];
  const add = (n) => { if (s.categories[n.category]) out.push({ date: today, ...n }); };

  for (const d of deals) {
    if (d.is_archived || ['cancelled', 'completed'].includes(d.status)) continue;
    for (const i of d.deal_installments || []) {
      const st = installmentState(i, today); if (st === 'paid') continue;
      const rem = Math.round((Number(i.amount) - Number(i.paid_amount || 0)) * 100) / 100; const diff = dayDiff(i.due_date, today);
      const base = { category: 'installments', target: { view: 'deals', deal: d.id }, name: d.customer_name, deal_no: d.deal_no, seq: i.seq, amount: rem, date: i.due_date };
      if (diff < 0) add({ ...base, id: `inst:${i.id}:late`, priority: 'critical', kind: 'inst_overdue', days: -diff });
      else if (s.reminderDays.includes(diff)) add({ ...base, id: `inst:${i.id}:d${diff}`, priority: diff <= 3 ? 'important' : 'normal', kind: diff === 0 ? 'inst_today' : 'inst_soon', days: diff });
    }
    if (lateCount(d.deal_installments, today) >= 3 || d.status === 'defaulted') add({ id: `deal:${d.id}:default`, category: 'customers', priority: 'critical', kind: 'deal_defaulted', target: { view: 'deals', deal: d.id }, name: d.customer_name, deal_no: d.deal_no });
    if (d.status === 'review') add({ id: `deal:${d.id}:review`, category: 'customers', priority: 'important', kind: 'deal_review', target: { view: 'deals', deal: d.id }, name: d.customer_name, deal_no: d.deal_no, date: String(d.created_at || today).slice(0, 10) });
    if (d.deal_type === 'installment_sale' && ['approved', 'new'].includes(d.status) && !(d.deal_installments || []).length && d.installments_count)
      add({ id: `deal:${d.id}:nosched`, category: 'customers', priority: 'important', kind: 'deal_no_schedule', target: { view: 'deals', deal: d.id }, name: d.customer_name, deal_no: d.deal_no });
  }
  for (const t of empTx) if (t.status === 'review') add({ id: `etx:${t.id}:review`, category: 'employees', priority: 'important', kind: 'etx_review', target: { view: 'deals', tab: 'emp' }, name: t.title, deal_no: t.tx_no, date: String(t.created_at || today).slice(0, 10) });
  for (const e of employees) {
    if (e.is_archived) continue;
    if (e.status !== 'active' && e.login_email) add({ id: `emp:${e.id}:suspended`, category: 'security', priority: 'normal', kind: 'emp_suspended', target: { view: 'employees' }, name: e.full_name });
    if (e.status === 'active' && !e.login_email) add({ id: `emp:${e.id}:nologin`, category: 'employees', priority: 'normal', kind: 'emp_nologin', target: { view: 'employees' }, name: e.full_name });
    if (e.status === 'active' && e.login_email && !(e.permissions || []).length) add({ id: `emp:${e.id}:noperm`, category: 'security', priority: 'normal', kind: 'emp_noperm', target: { view: 'employees' }, name: e.full_name });
  }
  for (const v of vehicles) {
    if (v.is_archived) continue; const name = v.name_ar || v.name_en || v.slug;
    if (!(v.vehicle_images || []).length && v.is_published) add({ id: `veh:${v.id}:nophoto`, category: 'vehicles', priority: 'normal', kind: 'veh_nophoto', target: { view: 'vehicles' }, name });
    if (v.price_egp == null && v.is_published) add({ id: `veh:${v.id}:noprice`, category: 'vehicles', priority: 'important', kind: 'veh_noprice', target: { view: 'vehicles' }, name });
    if (v.status === 'reserved') add({ id: `veh:${v.id}:reserved`, category: 'vehicles', priority: 'normal', kind: 'veh_reserved', target: { view: 'vehicles' }, name });
  }
  if (siteChanged) add({ id: 'site:unpublished', category: 'security', priority: 'important', kind: 'site_unpublished', target: { view: 'vehicles' } });

  return out.sort((a, b) => PRIORITIES[a.priority].rank - PRIORITIES[b.priority].rank || String(a.date).localeCompare(String(b.date)));
}

const M = {
  ar: { inst_overdue: (n) => `قسط متأخر ${n.days} يوم — ${n.name}`, inst_today: (n) => `قسط يُستحق اليوم — ${n.name}`, inst_soon: (n) => `قسط يُستحق بعد ${n.days} أيام — ${n.name}`,
    deal_defaulted: (n) => `عميل متعثر — ${n.name}`, deal_review: (n) => `معاملة بانتظار المراجعة — ${n.name}`, deal_no_schedule: (n) => `معاملة تقسيط بلا جدول أقساط — ${n.name}`,
    etx_review: (n) => `معاملة موظف بانتظار الاعتماد — ${n.name}`, emp_suspended: (n) => `موظف موقوف لديه حساب دخول — ${n.name}`, emp_nologin: (n) => `موظف نشط بلا بريد دخول — ${n.name}`, emp_noperm: (n) => `موظف بلا صلاحيات — ${n.name}`,
    veh_nophoto: (n) => `سيارة منشورة بلا صور — ${n.name}`, veh_noprice: (n) => `سيارة منشورة بلا سعر — ${n.name}`, veh_reserved: (n) => `سيارة محجوزة — ${n.name}`, site_unpublished: () => 'هناك تغييرات لم تُنشر على الموقع بعد' },
  en: { inst_overdue: (n) => `Installment ${n.days} days overdue — ${n.name}`, inst_today: (n) => `Installment due today — ${n.name}`, inst_soon: (n) => `Installment due in ${n.days} days — ${n.name}`,
    deal_defaulted: (n) => `Defaulting customer — ${n.name}`, deal_review: (n) => `Deal awaiting review — ${n.name}`, deal_no_schedule: (n) => `Installment deal without a schedule — ${n.name}`,
    etx_review: (n) => `Employee transaction awaiting approval — ${n.name}`, emp_suspended: (n) => `Suspended employee still has a login — ${n.name}`, emp_nologin: (n) => `Active employee without sign-in e-mail — ${n.name}`, emp_noperm: (n) => `Employee with no permissions — ${n.name}`,
    veh_nophoto: (n) => `Published vehicle without photos — ${n.name}`, veh_noprice: (n) => `Published vehicle without a price — ${n.name}`, veh_reserved: (n) => `Reserved vehicle — ${n.name}`, site_unpublished: () => 'Changes are not published to the website yet' },
};
export const notificationText = (n, lang = 'ar') => (M[lang === 'en' ? 'en' : 'ar'][n.kind] || (() => n.kind))(n);

export const recipientsFor = (category) => RECIPIENTS.find((r) => r.category === category)?.roles || ['manager'];

export function applyState(list, state = {}) {
  const read = new Set(state.read || []); const archived = new Set(state.archived || []);
  return list.map((n) => ({ ...n, read: read.has(n.id), archived: archived.has(n.id) }));
}
