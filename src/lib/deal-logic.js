// Pure logic for customer transactions & installments (no DOM / Supabase). Mirrors the SQL in migration 20261128.
import { cleanPhone, toLatinDigits, parseMoney } from './employee-logic.js';

export const DEAL_TYPES = Object.freeze([
  { id: 'cash_sale', ar: 'بيع نقدي', en: 'Cash sale' },
  { id: 'installment_sale', ar: 'بيع بالتقسيط', en: 'Installment sale' },
  { id: 'reservation', ar: 'حجز سيارة', en: 'Reservation' },
  { id: 'trade_in', ar: 'استبدال سيارة (Trade-in)', en: 'Trade-in' },
  { id: 'buy_from_customer', ar: 'شراء سيارة من العميل', en: 'Buy from customer' },
  { id: 'cancellation', ar: 'إلغاء معاملة', en: 'Cancellation' },
  { id: 'refund', ar: 'استرداد مبلغ', en: 'Refund' },
  { id: 'other', ar: 'معاملة أخرى', en: 'Other' },
]);

export const DEAL_STATUSES = Object.freeze({
  new: { ar: 'جديدة', en: 'New' },
  review: { ar: 'قيد المراجعة', en: 'Under review' },
  approved: { ar: 'معتمدة', en: 'Approved' },
  completed: { ar: 'مكتملة', en: 'Completed' },
  cancelled: { ar: 'ملغاة', en: 'Cancelled' },
  defaulted: { ar: 'متعثرة', en: 'Defaulted' },
});

export const PAYMENT_METHODS = Object.freeze({
  cash: { ar: 'نقدي', en: 'Cash' }, transfer: { ar: 'تحويل', en: 'Transfer' }, card: { ar: 'بطاقة', en: 'Card' },
  cheque: { ar: 'شيك', en: 'Cheque' }, other: { ar: 'أخرى', en: 'Other' },
});
export const PAYMENT_KINDS = Object.freeze({
  down_payment: { ar: 'مقدم', en: 'Down payment' }, cash: { ar: 'دفعة نقدية', en: 'Cash payment' },
  installment: { ar: 'قسط', en: 'Installment' }, settlement: { ar: 'تسوية المتبقي', en: 'Full settlement' },
});
export const FREQUENCIES = Object.freeze({
  monthly: { ar: 'شهري', en: 'Monthly', months: 1 }, quarterly: { ar: 'ربع سنوي', en: 'Quarterly', months: 3 }, other: { ar: 'غير ذلك (كل عدد أشهر)', en: 'Other (every N months)', months: null },
});
export const INSTALLMENT_REQUEST = Object.freeze({
  review: { ar: 'قيد المراجعة', en: 'Under review' }, accepted: { ar: 'مقبول', en: 'Accepted' }, rejected: { ar: 'مرفوض', en: 'Rejected' },
});

export const label = (table, key, lang = 'ar') => table?.[key]?.[lang === 'en' ? 'en' : 'ar'] ?? String(key ?? '');
export const typeLabel = (id, lang = 'ar') => DEAL_TYPES.find((t) => t.id === id)?.[lang === 'en' ? 'en' : 'ar'] ?? String(id ?? '');

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const trunc2 = (n) => Math.trunc(Number(n) * 100) / 100;
export const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

/** Total the customer owes under this deal: price + administrative fee. */
export function totalOwed(deal) { return round2(num(deal.final_price) + num(deal.admin_fee)); }
export function remainingBalance(deal) { return Math.max(0, round2(totalOwed(deal) - num(deal.paid_amount))); }
export function financedAmount(deal) { return round2(num(deal.final_price) - num(deal.down_payment) + num(deal.admin_fee)); }

function addMonths(isoDate, months) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, last));
  return target.toISOString().slice(0, 10);
}

/** Same algorithm as SQL generate_installments(): even split truncated to 2 decimals, last one absorbs the remainder. */
export function buildSchedule(deal) {
  const n = Number(deal.installments_count);
  if (!Number.isInteger(n) || n < 1 || !deal.first_due_date || deal.final_price == null) return [];
  const financed = financedAmount(deal);
  if (financed < 0) return [];
  const step = deal.frequency === 'quarterly' ? 3 : deal.frequency === 'other' ? Math.max(1, num(deal.interval_months)) : 1;
  const base = trunc2(financed / n);
  return Array.from({ length: n }, (_, i) => ({
    seq: i + 1,
    due_date: addMonths(deal.first_due_date, step * i),
    amount: i === n - 1 ? round2(financed - base * (n - 1)) : base,
  }));
}

/** 'paid' | 'partial' | 'overdue' | 'due_today' | 'upcoming' for one installment relative to today (ISO date, Cairo). */
export function installmentState(inst, today) {
  const paid = num(inst.paid_amount); const amount = num(inst.amount);
  if (paid >= amount - 0.001) return 'paid';
  if (inst.due_date < today) return 'overdue';
  if (inst.due_date === today) return 'due_today';
  return paid > 0 ? 'partial' : 'upcoming';
}

export function lateCount(installments, today) {
  return (installments || []).filter((i) => installmentState(i, today) === 'overdue').length;
}

export const todayCairo = (now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(now);

const MSG = {
  ar: { name: 'اكتب اسم العميل (حرفان على الأقل).', phone: 'رقم الهاتف غير صحيح.', money: 'المبلغ غير صحيح.', price: 'اكتب سعر البيع النهائي.', count: 'عدد الأقساط من 1 إلى 120.', first: 'اختر تاريخ أول قسط.', down: 'المقدم لا يمكن أن يزيد عن السعر.', nid: 'الرقم القومي يجب أن يكون 14 رقمًا.', date: 'التاريخ غير صحيح.', year: 'سنة الصنع غير صحيحة.' },
  en: { name: 'Enter the customer name (2+ characters).', phone: 'Invalid phone number.', money: 'Invalid amount.', price: 'Enter the final sale price.', count: 'Installments must be 1 to 120.', first: 'Choose the first installment date.', down: 'Down payment cannot exceed the price.', nid: 'National ID must be 14 digits.', date: 'Invalid date.', year: 'Invalid model year.' },
};
const PHONE = /^\+?\d{7,15}$/;
const isoDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

/** Validates the raw form and returns {ok, errors, payload} using exact column names. */
export function validateDeal(input, lang = 'ar') {
  const m = MSG[lang === 'en' ? 'en' : 'ar']; const errors = {}; const payload = {};
  const str = (k, max = 400) => { const v = String(input[k] ?? '').trim(); return v === '' ? null : v.slice(0, max); };
  const name = String(input.customer_name ?? '').trim();
  if (name.length < 2 || name.length > 120) errors.customer_name = m.name;
  payload.customer_name = name;
  payload.deal_type = DEAL_TYPES.some((t) => t.id === input.deal_type) ? input.deal_type : 'cash_sale';
  payload.status = Object.hasOwn(DEAL_STATUSES, input.status) ? input.status : 'new';
  for (const f of ['customer_phone', 'alt_phone', 'guarantor_phone']) {
    const p = cleanPhone(input[f]); if (p !== '' && !PHONE.test(p)) errors[f] = m.phone; payload[f] = p === '' ? null : p;
  }
  for (const f of ['customer_address', 'vehicle_title', 'plate_number', 'vehicle_state', 'guarantor_name', 'required_docs', 'notes']) payload[f] = str(f, 1000);
  const nid = toLatinDigits(input.national_id).replace(/\s/g, '');
  if (nid !== '' && !/^\d{14}$/.test(nid)) errors.national_id = m.nid;
  payload.national_id = nid === '' ? null : nid;
  const year = toLatinDigits(input.vehicle_year);
  if (year !== '' && !(/^\d{4}$/.test(year) && Number(year) >= 1950 && Number(year) <= 2100)) errors.vehicle_year = m.year;
  payload.vehicle_year = year === '' || errors.vehicle_year ? null : Number(year);
  payload.vehicle_id = input.vehicle_id || null;
  payload.assigned_employee_id = input.assigned_employee_id || null;
  for (const f of ['list_price', 'final_price', 'discount_egp', 'down_payment', 'admin_fee']) {
    const v = parseMoney(input[f]); if (Number.isNaN(v)) errors[f] = m.money;
    payload[f] = Number.isNaN(v) ? null : (v ?? (f === 'discount_egp' || f === 'admin_fee' ? 0 : null));
  }
  payload.payment_method = Object.hasOwn(PAYMENT_METHODS, input.payment_method) ? input.payment_method : null;
  const pd = String(input.payment_date ?? '').trim();
  if (pd !== '' && !isoDate(pd)) errors.payment_date = m.date;
  payload.payment_date = pd === '' ? null : pd;

  if (payload.deal_type === 'installment_sale') {
    if (payload.final_price == null) errors.final_price = m.price;
    const count = Number(toLatinDigits(input.installments_count));
    if (!Number.isInteger(count) || count < 1 || count > 120) errors.installments_count = m.count;
    payload.installments_count = Number.isInteger(count) && count >= 1 && count <= 120 ? count : null;
    const fd = String(input.first_due_date ?? '').trim();
    if (!isoDate(fd)) errors.first_due_date = m.first;
    payload.first_due_date = isoDate(fd) ? fd : null;
    payload.frequency = Object.hasOwn(FREQUENCIES, input.frequency) ? input.frequency : 'monthly';
    const im = Number(toLatinDigits(input.interval_months)); payload.interval_months = Number.isInteger(im) && im >= 1 && im <= 24 ? im : 1;
    payload.installment_request_status = Object.hasOwn(INSTALLMENT_REQUEST, input.installment_request_status) ? input.installment_request_status : 'review';
    if (payload.final_price != null && payload.down_payment != null && payload.down_payment > payload.final_price) errors.down_payment = m.down;
  } else {
    Object.assign(payload, { installments_count: null, first_due_date: null, frequency: 'monthly', interval_months: 1, installment_request_status: null, guarantor_name: null, guarantor_phone: null });
  }
  const ti = {};
  if (payload.deal_type === 'trade_in') for (const k of ['model', 'year', 'plate', 'km', 'valuation', 'agreed_value', 'diff', 'notes']) { const v = String(input[`trade_${k}`] ?? '').trim(); if (v) ti[k] = v.slice(0, 300); }
  payload.trade_in = ti;
  return { ok: Object.keys(errors).length === 0, errors, payload };
}

export function filterDeals(deals, { search = '', type = '', status = '', archived = false } = {}) {
  const q = String(search).normalize('NFKC').trim().toLocaleLowerCase();
  return (deals || []).filter((d) => Boolean(d.is_archived) === Boolean(archived)
    && (!type || d.deal_type === type) && (!status || d.status === status)
    && (!q || [d.deal_no, d.customer_name, d.customer_phone, d.vehicle_title, d.plate_number].join(' ').normalize('NFKC').toLocaleLowerCase().includes(q)));
}

export function summarizeDeal(deal, today = todayCairo()) {
  const inst = deal.deal_installments || [];
  const owed = totalOwed(deal);
  return {
    owed, paid: round2(num(deal.paid_amount)), remaining: remainingBalance(deal),
    percent: owed > 0 ? Math.min(100, Math.round((num(deal.paid_amount) / owed) * 100)) : 0,
    late: lateCount(inst, today),
    nextDue: inst.filter((i) => installmentState(i, today) !== 'paid').sort((a, b) => a.due_date.localeCompare(b.due_date))[0] || null,
  };
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (v, lang) => `${new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'ar-EG', { maximumFractionDigits: 2 }).format(num(v))} ${lang === 'en' ? 'EGP' : 'ج.م'}`;

/** Self-contained printable page (contract or receipt). Users print it or "Save as PDF". All values are escaped. */
export function printableDocument(kind, deal, { payment = null, lang = 'ar', showroom = 'ALHANA MOTORS' } = {}) {
  const ar = lang !== 'en';
  const rows = [];
  const add = (a, e, v) => { if (v !== null && v !== undefined && v !== '') rows.push(`<tr><th>${ar ? a : e}</th><td>${esc(v)}</td></tr>`); };
  add('رقم المعاملة', 'Deal no.', deal.deal_no); add('نوع المعاملة', 'Type', typeLabel(deal.deal_type, lang));
  add('اسم العميل', 'Customer', deal.customer_name); add('الهاتف', 'Phone', deal.customer_phone); add('الرقم القومي', 'National ID', deal.national_id); add('العنوان', 'Address', deal.customer_address);
  add('السيارة', 'Vehicle', [deal.vehicle_title, deal.vehicle_year].filter(Boolean).join(' ')); add('رقم اللوحة', 'Plate', deal.plate_number);
  let body = '';
  if (kind === 'receipt' && payment) {
    add('رقم الإيصال', 'Receipt no.', payment.receipt_no); add('المبلغ المدفوع', 'Amount paid', money(payment.amount, lang));
    add('نوع الدفعة', 'Payment kind', label(PAYMENT_KINDS, payment.kind, lang)); add('طريقة الدفع', 'Method', label(PAYMENT_METHODS, payment.method, lang));
    add('تاريخ الدفع', 'Paid on', new Date(payment.paid_at).toLocaleDateString(ar ? 'ar-EG' : 'en-US')); add('المتبقي على العميل', 'Balance due', money(remainingBalance(deal), lang));
  } else {
    add('السعر النهائي', 'Final price', money(deal.final_price, lang)); add('الخصم', 'Discount', num(deal.discount_egp) ? money(deal.discount_egp, lang) : '');
    add('المقدم', 'Down payment', deal.down_payment != null ? money(deal.down_payment, lang) : ''); add('المصاريف الإدارية', 'Admin fee', num(deal.admin_fee) ? money(deal.admin_fee, lang) : '');
    add('إجمالي المستحق', 'Total owed', money(totalOwed(deal), lang)); add('المدفوع', 'Paid', money(deal.paid_amount, lang)); add('المتبقي', 'Remaining', money(remainingBalance(deal), lang));
    add('الضامن', 'Guarantor', [deal.guarantor_name, deal.guarantor_phone].filter(Boolean).join(' · '));
    const inst = deal.deal_installments || [];
    if (inst.length) body = `<h3>${ar ? 'جدول الأقساط' : 'Installment schedule'}</h3><table class="grid"><tr><th>#</th><th>${ar ? 'تاريخ الاستحقاق' : 'Due date'}</th><th>${ar ? 'القسط' : 'Amount'}</th></tr>${[...inst].sort((a, b) => a.seq - b.seq).map((i) => `<tr><td>${esc(i.seq)}</td><td>${esc(i.due_date)}</td><td>${esc(money(i.amount, lang))}</td></tr>`).join('')}</table>`;
    body += `<p class="terms">${ar ? 'أقرّ الطرفان بصحة البيانات أعلاه، وبالتزام العميل بسداد الأقساط في مواعيدها.' : 'Both parties confirm the details above and the customer agrees to pay installments on their due dates.'}</p><div class="sign"><div>${ar ? 'توقيع العميل' : 'Customer signature'}</div><div>${ar ? 'توقيع المعرض' : 'Showroom signature'}</div></div>`;
  }
  const title = kind === 'receipt' ? (ar ? 'إيصال استلام نقدية' : 'Payment receipt') : (ar ? 'عقد بيع سيارة' : 'Vehicle sale contract');
  return `<!doctype html><html lang="${ar ? 'ar' : 'en'}" dir="${ar ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><title>${esc(title)} ${esc(deal.deal_no)}</title><style>
body{font-family:"IBM Plex Sans Arabic",Tahoma,Arial,sans-serif;margin:32px;color:#111}h1{margin:0 0 4px;font-size:24px}h2{margin:0 0 18px;color:#8a6410;font-size:18px}
table{border-collapse:collapse;width:100%;margin:10px 0}th,td{border:1px solid #bbb;padding:8px 10px;text-align:start;font-size:14px}th{background:#f1eee6;width:34%}.grid th{width:auto}
.sign{display:flex;justify-content:space-between;margin-top:60px}.sign div{border-top:1px solid #111;padding-top:6px;width:40%;text-align:center}.terms{margin-top:18px;line-height:1.9}
@media print{body{margin:14mm}}</style></head><body><h1>${esc(showroom)}</h1><h2>${esc(title)}</h2><table>${rows.join('')}</table>${body}</body></html>`;
}
