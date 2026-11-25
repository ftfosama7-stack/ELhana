// Pure logic for employee transactions (salary, bonus, deduction, advance, HR events…). No DOM / network.
import { parseMoney } from './employee-logic.js';

export const TX_TYPES = Object.freeze([
  ['monthly_salary', 'راتب شهري', 'Monthly salary', 'due'], ['bonus', 'مكافأة', 'Bonus', 'bonus'], ['deduction', 'خصم', 'Deduction', 'deduction'],
  ['advance', 'سلفة', 'Advance', 'advance'], ['dues_payment', 'صرف مستحقات', 'Dues payment', 'due'], ['salary_raise', 'زيادة راتب', 'Salary raise', 'due'],
  ['promotion', 'ترقية', 'Promotion', null], ['disciplinary', 'جزاء إداري', 'Disciplinary penalty', 'deduction'], ['leave', 'إجازة', 'Leave', null],
  ['absence', 'غياب', 'Absence', 'deduction'], ['lateness', 'تأخير', 'Lateness', 'deduction'], ['title_change', 'تغيير مسمى وظيفي', 'Title change', null],
  ['permissions_change', 'تغيير صلاحيات', 'Permissions change', null], ['status_change', 'تغيير حالة الموظف', 'Status change', null],
  ['contract_renewal', 'تجديد عقد', 'Contract renewal', null], ['end_of_service', 'إنهاء خدمة', 'End of service', 'due'], ['other', 'أخرى', 'Other', null],
].map(([id, ar, en, kind]) => Object.freeze({ id, ar, en, kind })));

export const TX_STATUSES = Object.freeze({
  draft: { ar: 'مسودة', en: 'Draft' }, review: { ar: 'قيد المراجعة', en: 'Under review' }, approved: { ar: 'معتمدة', en: 'Approved' }, rejected: { ar: 'مرفوضة', en: 'Rejected' },
});
export const AMOUNT_KINDS = Object.freeze({
  due: { ar: 'مستحق', en: 'Due' }, deduction: { ar: 'خصم', en: 'Deduction' }, bonus: { ar: 'مكافأة', en: 'Bonus' }, advance: { ar: 'سلفة', en: 'Advance' },
});
export const TX_PAY_METHODS = Object.freeze({ cash: { ar: 'نقدي', en: 'Cash' }, transfer: { ar: 'تحويل', en: 'Transfer' }, cheque: { ar: 'شيك', en: 'Cheque' }, payroll: { ar: 'على الراتب', en: 'With payroll' }, other: { ar: 'أخرى', en: 'Other' } });

export const txType = (id) => TX_TYPES.find((t) => t.id === id) || TX_TYPES[TX_TYPES.length - 1];
export const txTypeLabel = (id, lang = 'ar') => txType(id)[lang === 'en' ? 'en' : 'ar'];
export const defaultKind = (typeId) => txType(typeId).kind;

/** Allowed status moves (what the buttons offer). Approved/rejected are final except an explicit re-open to review. */
export function allowedActions(status) {
  return {
    draft: ['edit', 'send', 'approve', 'reject'], review: ['edit', 'approve', 'reject'], approved: ['print'], rejected: ['edit', 'send'],
  }[status] || [];
}
export const nextStatus = { send: 'review', approve: 'approved', reject: 'rejected', draft: 'draft' };

const MSG = {
  ar: { emp: 'اختر الموظف.', title: 'اكتب عنوان المعاملة.', date: 'التاريخ غير صحيح.', money: 'المبلغ غير صحيح.', need: 'هذا النوع يحتاج مبلغًا أكبر من صفر.' },
  en: { emp: 'Choose the employee.', title: 'Enter a title.', date: 'Invalid date.', money: 'Invalid amount.', need: 'This type needs an amount greater than zero.' },
};
const AMOUNT_REQUIRED = new Set(['monthly_salary', 'bonus', 'deduction', 'advance', 'dues_payment', 'disciplinary']);
const isoDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

export function validateTx(input, lang = 'ar') {
  const m = MSG[lang === 'en' ? 'en' : 'ar']; const errors = {}; const payload = {};
  payload.employee_id = String(input.employee_id || '');
  if (!payload.employee_id) errors.employee_id = m.emp;
  payload.tx_type = TX_TYPES.some((t) => t.id === input.tx_type) ? input.tx_type : 'other';
  const title = String(input.title ?? '').trim();
  if (!title) errors.title = m.title;
  payload.title = title.slice(0, 160);
  payload.description = String(input.description ?? '').trim().slice(0, 2000) || null;
  const d = String(input.tx_date ?? '').trim();
  if (!isoDate(d)) errors.tx_date = m.date;
  payload.tx_date = isoDate(d) ? d : null;
  const amount = parseMoney(input.amount);
  if (Number.isNaN(amount) || (amount != null && amount < 0)) errors.amount = m.money;
  else if (AMOUNT_REQUIRED.has(payload.tx_type) && !(amount > 0)) errors.amount = m.need;
  payload.amount = amount == null || Number.isNaN(amount) ? null : amount;
  payload.amount_kind = Object.hasOwn(AMOUNT_KINDS, input.amount_kind) ? input.amount_kind : (defaultKind(payload.tx_type) || null);
  payload.payment_method = Object.hasOwn(TX_PAY_METHODS, input.payment_method) ? input.payment_method : null;
  payload.manager_notes = String(input.manager_notes ?? '').trim().slice(0, 2000) || null;
  return { ok: Object.keys(errors).length === 0, errors, payload };
}

/** Net money effect on the employee: due/bonus/advance paid out (+), deduction (−). Only approved transactions count. */
export function netEffect(list) {
  let net = 0;
  for (const t of list || []) {
    if (t.status !== 'approved' || t.amount == null) continue;
    net += t.amount_kind === 'deduction' ? -Number(t.amount) : Number(t.amount);
  }
  return Math.round(net * 100) / 100;
}

export function filterTx(list, { employee = '', type = '', status = '', search = '' } = {}) {
  const q = String(search).normalize('NFKC').trim().toLocaleLowerCase();
  return (list || []).filter((t) => (!employee || t.employee_id === employee) && (!type || t.tx_type === type) && (!status || t.status === status)
    && (!q || `${t.title} ${t.description || ''} ${t.tx_no || ''}`.normalize('NFKC').toLocaleLowerCase().includes(q)));
}

export function appendLog(log, action, actor, now = new Date()) {
  return [...(Array.isArray(log) ? log : []), { action, actor: String(actor || ''), at: now.toISOString() }].slice(-100);
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function printableTx(tx, employeeName, { lang = 'ar', showroom = 'ALHANA MOTORS' } = {}) {
  const ar = lang !== 'en'; const L = (a, e) => (ar ? a : e);
  const amount = tx.amount == null ? '—' : `${new Intl.NumberFormat(ar ? 'ar-EG' : 'en-US').format(tx.amount)} ${ar ? 'ج.م' : 'EGP'}`;
  const row = (k, v) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`;
  return `<!doctype html><html lang="${ar ? 'ar' : 'en'}" dir="${ar ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><title>${esc(tx.tx_no || '')}</title>
<style>body{font-family:Arial,Tahoma,sans-serif;margin:32px;color:#111}h1{font-size:20px;margin:0 0 4px}.sub{color:#666;margin-bottom:18px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ccc;padding:8px 10px;text-align:start;font-size:14px}th{background:#f4f1ea;width:30%}.sign{display:flex;justify-content:space-between;margin-top:60px}.sign div{border-top:1px solid #333;padding-top:6px;width:30%;text-align:center;font-size:13px}</style></head><body>
<h1>${esc(showroom)}</h1><div class="sub">${esc(L('مستند معاملة موظف', 'Employee transaction'))} · ${esc(tx.tx_no || '')}</div>
<table>${row(L('الموظف', 'Employee'), employeeName)}${row(L('النوع', 'Type'), txTypeLabel(tx.tx_type, lang))}${row(L('العنوان', 'Title'), tx.title)}${row(L('الوصف', 'Description'), tx.description)}
${row(L('التاريخ', 'Date'), tx.tx_date)}${row(L('المبلغ', 'Amount'), amount)}${row(L('نوع المبلغ', 'Amount kind'), tx.amount_kind ? AMOUNT_KINDS[tx.amount_kind][ar ? 'ar' : 'en'] : '—')}
${row(L('طريقة الصرف', 'Method'), tx.payment_method ? TX_PAY_METHODS[tx.payment_method][ar ? 'ar' : 'en'] : '—')}${row(L('الحالة', 'Status'), TX_STATUSES[tx.status]?.[ar ? 'ar' : 'en'])}
${row(L('ملاحظات المدير', 'Manager notes'), tx.manager_notes)}${row(L('سُجّلت بواسطة', 'Recorded by'), tx.recorded_by)}</table>
<div class="sign"><div>${esc(L('الموظف', 'Employee'))}</div><div>${esc(L('المدير', 'Manager'))}</div></div></body></html>`;
}
