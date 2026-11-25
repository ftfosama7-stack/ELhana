// Customer transactions + installments follow-up center (manager panel). All text is set with textContent.
import {
  DEAL_TYPES, DEAL_STATUSES, PAYMENT_METHODS, PAYMENT_KINDS, FREQUENCIES, INSTALLMENT_REQUEST,
  label, typeLabel, remainingBalance, totalOwed, financedAmount, buildSchedule, installmentState, validateDeal, filterDeals,
  summarizeDeal, printableDocument, todayCairo, num,
} from './lib/deal-logic.js';
import { formatMoney } from './lib/employee-logic.js';
import { loadDeals, loadCenter, saveDeal, patchDeal, deleteDeal, generateInstallments, recordPayment, signedDealFile, validateDealFile } from './lib/deals.js';

const TEXT = {
  ar: {
    tabCenter: 'مركز متابعة الأقساط', tabDeals: 'معاملات العملاء', tabEmp: 'معاملات الموظفين', addEmp: '+ معاملة موظف جديدة', add: '+ معاملة عميل جديدة', search: 'بحث بالاسم، الهاتف، رقم المعاملة أو السيارة',
    allTypes: 'كل الأنواع', allStatus: 'كل الحالات', current: 'الحالية', archived: 'المؤرشفة',
    remaining: 'إجمالي المتبقي', dueToday: 'أقساط مستحقة اليوم', upcoming: 'أقساط خلال 7 أيام', overdue: 'أقساط متأخرة', collectedToday: 'محصّل اليوم', collectedMonth: 'محصّل هذا الشهر',
    overdueList: 'الأقساط المتأخرة', upcomingList: 'الأقساط القادمة', defaulted: 'عملاء متعثرون', none: 'لا يوجد.', noDeals: 'لا توجد معاملات بعد. اضغط «معاملة عميل جديدة».',
    installmentNo: (n) => `القسط ${n}`, daysLate: (n) => `متأخر ${n} يوم`, lateCount: (n) => `${n} أقساط متأخرة`, due: 'الاستحقاق',
    customer: 'العميل', vehicle: 'السيارة', paid: 'المدفوع', left: 'المتبقي', total: 'الإجمالي', nextDue: 'أقرب قسط', late: 'متأخر',
    open: 'فتح', edit: 'تعديل', archive: 'أرشفة', restore: 'استرجاع', del: 'حذف', cancel: 'إلغاء المعاملة', call: 'اتصال',
    newTitle: 'معاملة عميل جديدة', editTitle: 'تعديل المعاملة', save: 'حفظ', close: 'إغلاق',
    secCustomer: 'بيانات العميل', secVehicle: 'بيانات السيارة', secDeal: 'بيانات المعاملة', secCash: 'تفاصيل الدفع', secInst: 'تفاصيل التقسيط', secTrade: 'سيارة العميل (استبدال)', secAdmin: 'بيانات إدارية',
    f_customer_name: 'اسم العميل', f_customer_phone: 'رقم الهاتف', f_alt_phone: 'هاتف آخر', f_national_id: 'الرقم القومي', f_customer_address: 'العنوان',
    f_vehicle_pick: 'اختيار من المخزون', f_vehicle_title: 'السيارة (الاسم/الموديل)', f_vehicle_year: 'سنة الصنع', f_plate_number: 'رقم اللوحة', f_vehicle_state: 'حالة السيارة وقت البيع',
    f_deal_type: 'نوع المعاملة', f_status: 'الحالة', f_list_price: 'سعر السيارة المعلن', f_discount_egp: 'الخصم', f_final_price: 'سعر البيع النهائي', f_payment_method: 'طريقة الدفع', f_payment_date: 'تاريخ الدفع',
    f_down_payment: 'المقدم', f_installments_count: 'عدد الأقساط', f_first_due_date: 'تاريخ أول قسط', f_frequency: 'دورية القسط', f_interval_months: 'كل كم شهر', f_admin_fee: 'المصاريف الإدارية', f_guarantor_name: 'اسم الضامن', f_guarantor_phone: 'هاتف الضامن', f_installment_request_status: 'حالة طلب التقسيط', f_required_docs: 'المستندات المطلوبة',
    f_trade_model: 'موديل سيارة العميل', f_trade_year: 'السنة', f_trade_plate: 'اللوحة', f_trade_km: 'العداد (كم)', f_trade_valuation: 'التقييم', f_trade_agreed_value: 'القيمة المتفق عليها', f_trade_diff: 'الفرق المدفوع', f_trade_notes: 'ملاحظات الفحص',
    f_assigned_employee_id: 'الموظف المسؤول', f_notes: 'ملاحظات', f_files: 'مرفقات (صور أو PDF، حتى 10MB)', noEmp: '— بدون —',
    firstInst: 'الأقساط تُنشأ بعد حفظ المعاملة من شاشة التفاصيل.', fixErrors: 'راجع الحقول المعلّمة بالأحمر.', saving: 'جارٍ الحفظ…', saved: 'تم حفظ المعاملة.', saveError: 'تعذر الحفظ. تأكد من تشغيل ملف قاعدة البيانات الجديد.',
    loadError: 'تعذر تحميل المعاملات. تأكد من تشغيل ملف قاعدة البيانات الجديد في Supabase.', loading: 'جارٍ التحميل…',
    fileType: 'نوع الملف غير مدعوم (صور أو PDF).', fileSize: 'الملف أكبر من 10MB.',
    schedule: 'جدول الأقساط', payments: 'الدفعات', noPay: 'لا توجد دفعات.', noSched: 'لم يتم إنشاء جدول الأقساط بعد.', genSched: 'إنشاء جدول الأقساط', regen: 'إعادة إنشاء الجدول',
    recordPay: 'تسجيل دفعة', amount: 'المبلغ', kind: 'نوع الدفعة', method: 'الطريقة', date: 'التاريخ', which: 'القسط', auto: 'تلقائي (الأقدم أولًا)', payNotes: 'ملاحظات',
    payOk: (r) => `تم تسجيل الدفعة. رقم الإيصال: ${r}`, payErr: 'تعذر تسجيل الدفعة. تأكد أن المبلغ لا يزيد عن المتبقي.', genOk: 'تم إنشاء جدول الأقساط.', genErr: 'تعذر إنشاء الجدول (قد توجد دفعات مسجلة).',
    contract: 'إنشاء/طباعة العقد', receipt: 'إيصال', pdf: 'تصدير PDF', changeStatus: 'تغيير الحالة', confirmCancel: 'إلغاء هذه المعاملة؟', confirmDel: (n) => `حذف المعاملة ${n} نهائيًا؟ لا يمكن التراجع.`, confirmArchive: 'أرشفة هذه المعاملة؟',
    attachments: 'المرفقات', openFile: 'فتح', paidBy: 'مدفوع', st: { paid: 'مدفوع', partial: 'جزئي', overdue: 'متأخر', due_today: 'اليوم', upcoming: 'قادم' }, popup: 'اسمح بالنوافذ المنبثقة لعرض المستند.',
    phone: 'الهاتف', info: 'بيانات المعاملة',
  },
  en: {
    tabCenter: 'Installments follow-up', tabDeals: 'Customer deals', tabEmp: 'Employee transactions', addEmp: '+ New employee transaction', add: '+ New customer deal', search: 'Search name, phone, deal no. or vehicle',
    allTypes: 'All types', allStatus: 'All statuses', current: 'Current', archived: 'Archived',
    remaining: 'Total remaining', dueToday: 'Due today', upcoming: 'Due in 7 days', overdue: 'Overdue', collectedToday: 'Collected today', collectedMonth: 'Collected this month',
    overdueList: 'Overdue installments', upcomingList: 'Upcoming installments', defaulted: 'Defaulting customers', none: 'None.', noDeals: 'No deals yet. Press “New customer deal”.',
    installmentNo: (n) => `Installment ${n}`, daysLate: (n) => `${n} days late`, lateCount: (n) => `${n} late`, due: 'Due',
    customer: 'Customer', vehicle: 'Vehicle', paid: 'Paid', left: 'Remaining', total: 'Total', nextDue: 'Next due', late: 'Late',
    open: 'Open', edit: 'Edit', archive: 'Archive', restore: 'Restore', del: 'Delete', cancel: 'Cancel deal', call: 'Call',
    newTitle: 'New customer deal', editTitle: 'Edit deal', save: 'Save', close: 'Close',
    secCustomer: 'Customer', secVehicle: 'Vehicle', secDeal: 'Deal', secCash: 'Payment details', secInst: 'Installment plan', secTrade: 'Customer vehicle (trade-in)', secAdmin: 'Administrative',
    f_customer_name: 'Customer name', f_customer_phone: 'Phone', f_alt_phone: 'Other phone', f_national_id: 'National ID', f_customer_address: 'Address',
    f_vehicle_pick: 'Pick from inventory', f_vehicle_title: 'Vehicle (name/model)', f_vehicle_year: 'Year', f_plate_number: 'Plate number', f_vehicle_state: 'Condition at sale',
    f_deal_type: 'Deal type', f_status: 'Status', f_list_price: 'Listed price', f_discount_egp: 'Discount', f_final_price: 'Final sale price', f_payment_method: 'Payment method', f_payment_date: 'Payment date',
    f_down_payment: 'Down payment', f_installments_count: 'Number of installments', f_first_due_date: 'First due date', f_frequency: 'Frequency', f_interval_months: 'Every N months', f_admin_fee: 'Admin fee', f_guarantor_name: 'Guarantor', f_guarantor_phone: 'Guarantor phone', f_installment_request_status: 'Installment request', f_required_docs: 'Required documents',
    f_trade_model: 'Customer car model', f_trade_year: 'Year', f_trade_plate: 'Plate', f_trade_km: 'Mileage (km)', f_trade_valuation: 'Valuation', f_trade_agreed_value: 'Agreed value', f_trade_diff: 'Difference paid', f_trade_notes: 'Inspection notes',
    f_assigned_employee_id: 'Assigned employee', f_notes: 'Notes', f_files: 'Attachments (images or PDF, up to 10MB)', noEmp: '— none —',
    firstInst: 'The schedule is generated from the details screen after saving.', fixErrors: 'Please check the fields marked in red.', saving: 'Saving…', saved: 'Deal saved.', saveError: 'Could not save. Make sure the new database file was run.',
    loadError: 'Could not load deals. Make sure the new database file was run in Supabase.', loading: 'Loading…',
    fileType: 'Unsupported file type (images or PDF).', fileSize: 'File is larger than 10MB.',
    schedule: 'Installment schedule', payments: 'Payments', noPay: 'No payments yet.', noSched: 'The schedule has not been generated yet.', genSched: 'Generate schedule', regen: 'Rebuild schedule',
    recordPay: 'Record payment', amount: 'Amount', kind: 'Payment type', method: 'Method', date: 'Date', which: 'Installment', auto: 'Automatic (oldest first)', payNotes: 'Notes',
    payOk: (r) => `Payment recorded. Receipt no: ${r}`, payErr: 'Could not record the payment. The amount may exceed the balance.', genOk: 'Schedule generated.', genErr: 'Could not generate the schedule (payments may exist).',
    contract: 'Create/print contract', receipt: 'Receipt', pdf: 'Export PDF', changeStatus: 'Change status', confirmCancel: 'Cancel this deal?', confirmDel: (n) => `Permanently delete deal ${n}? This cannot be undone.`, confirmArchive: 'Archive this deal?',
    attachments: 'Attachments', openFile: 'Open', paidBy: 'Paid', st: { paid: 'Paid', partial: 'Partial', overdue: 'Overdue', due_today: 'Today', upcoming: 'Upcoming' }, popup: 'Allow pop-ups to view the document.',
    phone: 'Phone', info: 'Deal information',
  },
};

function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
}

export function initDealsPanel({ getLanguage, getVehicles = () => [], getEmployees = () => [], onChange = () => {} }) {
  const root = document.querySelector('#dealsRoot');
  if (!root) return { load() {}, render() {} };
  const lang = () => (getLanguage() === 'en' ? 'en' : 'ar');
  const tx = (k, ...a) => { const v = TEXT[lang()][k]; return typeof v === 'function' ? v(...a) : v; };
  const money = (v) => formatMoney(num(v), lang());
  const fmtDate = (d) => (d ? new Intl.DateTimeFormat(lang() === 'en' ? 'en-GB' : 'ar-EG', { dateStyle: 'medium', timeZone: 'Africa/Cairo' }).format(new Date(String(d).length === 10 ? `${d}T12:00:00Z` : d)) : '—');
  const msg = (text, bad = false) => { const m = document.querySelector('#dealsMessage'); if (m) { m.textContent = text || ''; m.classList.toggle('error', !!bad); } };

  let deals = []; let center = null; let tab = 'center'; let loaded = false; let loadFailed = false;
  const filters = { search: '', type: '', status: '', archived: false };

  const tabs = root.querySelector('#dealsTabs'); const centerBox = root.querySelector('#dealsCenter'); const listBox = root.querySelector('#dealsListBox');
  const toolbar = root.querySelector('#dealsToolbar'); const grid = root.querySelector('#dealsGrid');
  const formDialog = document.querySelector('#dealDialog'); const detailDialog = document.querySelector('#dealDetail');

  // ----- Tabs & toolbar -----
  function renderTabs() {
    tabs.replaceChildren(
      h('button', { type: 'button', class: `deal-tab${tab === 'center' ? ' is-active' : ''}`, 'data-tab': 'center', text: tx('tabCenter'), onclick: () => setTab('center') }),
      h('button', { type: 'button', class: `deal-tab${tab === 'deals' ? ' is-active' : ''}`, 'data-tab': 'deals', text: tx('tabDeals'), onclick: () => setTab('deals') }),
      h('button', { type: 'button', class: `deal-tab${tab === 'emp' ? ' is-active' : ''}`, 'data-tab': 'emp', text: tx('tabEmp'), onclick: () => setTab('emp') }),
    );
    centerBox.hidden = tab !== 'center'; listBox.hidden = tab !== 'deals';
    const empBox = document.querySelector('#empTxBox'); if (empBox) empBox.hidden = tab !== 'emp';
    root.querySelector('#addDeal').textContent = tx('add'); root.querySelector('#addDeal').hidden = tab === 'emp';
    const addEmp = document.querySelector('#addEmpTx'); if (addEmp) { addEmp.hidden = tab !== 'emp'; addEmp.textContent = tx('addEmp'); }
  }
  function setTab(next) { tab = next; renderTabs(); }

  function renderToolbar() {
    const sel = (id, opts, value) => { const s = h('select', { id }); for (const [v, t] of opts) s.append(h('option', { value: v, text: t })); s.value = value; s.addEventListener('input', () => { filters[id === 'dealType' ? 'type' : id === 'dealStatus' ? 'status' : 'archived'] = id === 'dealView' ? s.value === '1' : s.value; renderList(); }); return s; };
    const search = h('input', { id: 'dealSearch', type: 'search', placeholder: tx('search'), value: filters.search, 'aria-label': tx('search') });
    search.addEventListener('input', () => { filters.search = search.value; renderList(); });
    toolbar.replaceChildren(search,
      sel('dealType', [['', tx('allTypes')], ...DEAL_TYPES.map((d) => [d.id, d[lang()]])], filters.type),
      sel('dealStatus', [['', tx('allStatus')], ...Object.keys(DEAL_STATUSES).map((k) => [k, label(DEAL_STATUSES, k, lang())])], filters.status),
      sel('dealView', [['0', tx('current')], ['1', tx('archived')]], filters.archived ? '1' : '0'));
  }

  // ----- Installments center -----
  function kpi(text, value, tone = '') { return h('div', { class: `metric deal-kpi ${tone}` }, h('span', { text }), h('strong', { text: value })); }
  function personRow(item, extra) {
    return h('li', { class: 'center-row' },
      h('div', { class: 'center-who' }, h('b', { text: item.customer_name }), h('small', { text: `${item.deal_no || ''}${item.seq ? ` · ${tx('installmentNo', item.seq)}` : ''}` })),
      h('div', { class: 'center-meta' }, h('b', { text: money(item.remaining ?? item.late_amount) }), h('small', { text: extra })),
      h('div', { class: 'center-actions' },
        item.customer_phone ? h('a', { class: 'small-action', href: `tel:${String(item.customer_phone).replace(/[^\d+]/g, '')}`, text: tx('call') }) : null,
        h('button', { type: 'button', class: 'small-action', text: tx('open'), onclick: () => openDetail(item.deal_id || item.id) })));
  }
  function listPanel(title, items, rowFn, tone = '') {
    return h('section', { class: `panel center-panel ${tone}` }, h('div', { class: 'panel-heading' }, h('h3', { text: title }), h('small', { text: String(items.length) })),
      items.length ? h('ul', { class: 'center-list' }, items.map(rowFn)) : h('p', { class: 'empty-state', text: tx('none') }));
  }
  function renderCenter() {
    if (!center) { centerBox.replaceChildren(h('p', { class: 'empty-state', text: loadFailed ? tx('loadError') : tx('loading') })); return; }
    const c = center;
    centerBox.replaceChildren(
      h('div', { class: 'metric-grid deal-kpis' },
        kpi(tx('remaining'), money(c.remaining_total)), kpi(tx('dueToday'), `${c.due_today?.count ?? 0} · ${money(c.due_today?.amount)}`, 'warn'),
        kpi(tx('upcoming'), `${c.upcoming_7?.count ?? 0} · ${money(c.upcoming_7?.amount)}`), kpi(tx('overdue'), `${c.overdue?.count ?? 0} · ${money(c.overdue?.amount)}`, 'bad'),
        kpi(tx('collectedToday'), money(c.collected_today), 'good'), kpi(tx('collectedMonth'), money(c.collected_month), 'good')),
      h('div', { class: 'center-grid' },
        listPanel(tx('overdueList'), c.overdue_list || [], (i) => personRow(i, `${tx('daysLate', i.days_late)} · ${fmtDate(i.due_date)}`), 'bad'),
        listPanel(tx('upcomingList'), c.upcoming_list || [], (i) => personRow(i, `${tx('due')}: ${fmtDate(i.due_date)}`)),
        listPanel(tx('defaulted'), c.defaulted_customers || [], (i) => personRow(i, `${tx('lateCount', i.late_count)}`), 'bad')));
  }

  // ----- Deals list -----
  function statusChip(status) { return h('span', { class: `deal-chip st-${status}`, text: label(DEAL_STATUSES, status, lang()) }); }
  function dealCard(deal) {
    const s = summarizeDeal(deal);
    const card = h('article', { class: 'deal-card', 'data-deal-id': deal.id },
      h('div', { class: 'deal-card-head' }, h('div', {}, h('b', { class: 'deal-no', text: deal.deal_no }), h('small', { text: typeLabel(deal.deal_type, lang()) })), statusChip(deal.status)),
      h('h4', { text: deal.customer_name }),
      h('p', { class: 'muted', text: [deal.vehicle_title, deal.vehicle_year].filter(Boolean).join(' · ') || '—' }),
      h('div', { class: 'deal-money' },
        h('div', {}, h('small', { text: tx('total') }), h('b', { text: money(s.owed) })), h('div', {}, h('small', { text: tx('paid') }), h('b', { text: money(s.paid) })), h('div', {}, h('small', { text: tx('left') }), h('b', { text: money(s.remaining) }))),
      h('div', { class: 'deal-progress', role: 'progressbar', 'aria-valuenow': String(s.percent), 'aria-valuemin': '0', 'aria-valuemax': '100' }, h('i', { style: `width:${s.percent}%` })),
      h('div', { class: 'deal-foot' },
        s.late ? h('span', { class: 'deal-chip st-defaulted', text: `${tx('late')}: ${s.late}` }) : null,
        s.nextDue ? h('small', { text: `${tx('nextDue')}: ${fmtDate(s.nextDue.due_date)}` }) : null),
      h('div', { class: 'deal-actions' },
        h('button', { type: 'button', class: 'small-action', 'data-act': 'open', text: tx('open'), onclick: () => openDetail(deal.id) }),
        h('button', { type: 'button', class: 'small-action', 'data-act': 'edit', text: tx('edit'), onclick: () => openForm(deal) }),
        h('button', { type: 'button', class: 'small-action', 'data-act': 'archive', text: deal.is_archived ? tx('restore') : tx('archive'), onclick: () => toggleArchive(deal) }),
        h('button', { type: 'button', class: 'small-action danger', 'data-act': 'delete', text: tx('del'), onclick: () => removeDeal(deal) })));
    return card;
  }
  function renderList() {
    const rows = filterDeals(deals, filters);
    grid.replaceChildren(...(rows.length ? rows.map(dealCard) : [h('p', { class: 'empty-state', text: loaded ? tx('noDeals') : tx('loading') })]));
  }

  async function toggleArchive(deal) {
    if (!deal.is_archived && !window.confirm(tx('confirmArchive'))) return;
    try { await patchDeal(deal.id, { is_archived: !deal.is_archived }); await load(); } catch { msg(tx('saveError'), true); }
  }
  async function removeDeal(deal) {
    if (!window.confirm(tx('confirmDel', deal.deal_no))) return;
    try { await deleteDeal(deal); detailDialog.open && detailDialog.close(); await load(); } catch { msg(tx('saveError'), true); }
  }

  // ----- Form dialog -----
  const FIELD_NAMES = ['customer_name', 'customer_phone', 'alt_phone', 'national_id', 'customer_address', 'vehicle_title', 'vehicle_year', 'plate_number', 'vehicle_state',
    'deal_type', 'status', 'list_price', 'discount_egp', 'final_price', 'payment_method', 'payment_date', 'down_payment', 'installments_count', 'first_due_date', 'frequency', 'interval_months', 'admin_fee',
    'guarantor_name', 'guarantor_phone', 'installment_request_status', 'required_docs', 'trade_model', 'trade_year', 'trade_plate', 'trade_km', 'trade_valuation', 'trade_agreed_value', 'trade_diff', 'trade_notes', 'assigned_employee_id', 'notes'];
  let editing = null; let pendingFiles = [];

  function field(name, control, full = false) {
    return h('label', { class: `field-block${full ? ' full' : ''}`, 'data-field': name }, h('span', { class: 'field-title', text: tx(`f_${name}`) }), control, h('em', { class: 'field-error', 'data-error-for': name }));
  }
  const input = (name, type = 'text', extra = {}) => h('input', { name, type, autocomplete: 'off', ...extra });
  const select = (name, opts) => { const s = h('select', { name }); for (const [v, t] of opts) s.append(h('option', { value: v, text: t })); return s; };

  function buildForm() {
    const vehicleOpts = [['', tx('noEmp')], ...getVehicles().filter((v) => !v.is_archived).map((v) => [v.id, `${v.name_ar || v.name_en || v.slug}${v.year ? ` ${v.year}` : ''}`])];
    const vehiclePick = select('vehicle_id', vehicleOpts);
    const empOpts = [['', tx('noEmp')], ...getEmployees().filter((e) => !e.is_archived && e.status === 'active').map((e) => [e.id, e.full_name])];
    const type = select('deal_type', DEAL_TYPES.map((d) => [d.id, d[lang()]]));
    const sections = [
      h('fieldset', { class: 'deal-section' }, h('legend', { text: tx('secCustomer') }), h('div', { class: 'form-grid' },
        field('customer_name', input('customer_name', 'text', { required: true, maxlength: '120' })), field('customer_phone', input('customer_phone', 'tel', { inputmode: 'tel' })),
        field('alt_phone', input('alt_phone', 'tel', { inputmode: 'tel' })), field('national_id', input('national_id', 'text', { inputmode: 'numeric', maxlength: '20' })), field('customer_address', input('customer_address'), true))),
      h('fieldset', { class: 'deal-section' }, h('legend', { text: tx('secVehicle') }), h('div', { class: 'form-grid' },
        field('vehicle_pick', vehiclePick, true), field('vehicle_title', input('vehicle_title')), field('vehicle_year', input('vehicle_year', 'text', { inputmode: 'numeric', maxlength: '4' })),
        field('plate_number', input('plate_number')), field('vehicle_state', input('vehicle_state')))),
      h('fieldset', { class: 'deal-section' }, h('legend', { text: tx('secDeal') }), h('div', { class: 'form-grid' },
        field('deal_type', type), field('status', select('status', Object.keys(DEAL_STATUSES).map((k) => [k, label(DEAL_STATUSES, k, lang())]))),
        field('list_price', input('list_price', 'text', { inputmode: 'decimal' })), field('discount_egp', input('discount_egp', 'text', { inputmode: 'decimal' })), field('final_price', input('final_price', 'text', { inputmode: 'decimal' })))),
      h('fieldset', { class: 'deal-section', 'data-for': 'cash' }, h('legend', { text: tx('secCash') }), h('div', { class: 'form-grid' },
        field('payment_method', select('payment_method', [['', '—'], ...Object.keys(PAYMENT_METHODS).map((k) => [k, label(PAYMENT_METHODS, k, lang())])])), field('payment_date', input('payment_date', 'date')))),
      h('fieldset', { class: 'deal-section', 'data-for': 'installment' }, h('legend', { text: tx('secInst') }), h('div', { class: 'form-grid' },
        field('down_payment', input('down_payment', 'text', { inputmode: 'decimal' })), field('installments_count', input('installments_count', 'text', { inputmode: 'numeric' })),
        field('first_due_date', input('first_due_date', 'date')), field('frequency', select('frequency', Object.keys(FREQUENCIES).map((k) => [k, label(FREQUENCIES, k, lang())]))),
        field('interval_months', input('interval_months', 'text', { inputmode: 'numeric', value: '1' })), field('admin_fee', input('admin_fee', 'text', { inputmode: 'decimal' })),
        field('guarantor_name', input('guarantor_name')), field('guarantor_phone', input('guarantor_phone', 'tel')),
        field('installment_request_status', select('installment_request_status', Object.keys(INSTALLMENT_REQUEST).map((k) => [k, label(INSTALLMENT_REQUEST, k, lang())]))), field('required_docs', input('required_docs'), true),
        h('p', { class: 'muted full', text: tx('firstInst') }))),
      h('fieldset', { class: 'deal-section', 'data-for': 'trade' }, h('legend', { text: tx('secTrade') }), h('div', { class: 'form-grid' },
        ...['model', 'year', 'plate', 'km', 'valuation', 'agreed_value', 'diff'].map((k) => field(`trade_${k}`, input(`trade_${k}`))), field('trade_notes', input('trade_notes'), true))),
      h('fieldset', { class: 'deal-section' }, h('legend', { text: tx('secAdmin') }), h('div', { class: 'form-grid' },
        field('assigned_employee_id', select('assigned_employee_id', empOpts)), field('notes', h('textarea', { name: 'notes', rows: '3', maxlength: '4000' }), true),
        field('files', h('input', { type: 'file', name: 'files', multiple: true, accept: 'image/jpeg,image/png,image/webp,application/pdf' }), true), h('div', { class: 'full', id: 'dealExistingFiles' }))),
    ];
    const msgEl = h('span', { class: 'form-message', id: 'dealFormMessage', role: 'status' });
    const form = h('form', { id: 'dealForm', novalidate: true },
      h('div', { class: 'dialog-head' }, h('div', {}, h('span', { class: 'eyebrow', text: tx('tabDeals') }), h('h2', { id: 'dealFormTitle', text: editing ? tx('editTitle') : tx('newTitle') })),
        h('button', { type: 'button', class: 'close-dialog', 'aria-label': tx('close'), text: '×', onclick: () => formDialog.close() })),
      ...sections,
      h('div', { class: 'dialog-actions' }, msgEl, h('button', { type: 'button', class: 'button button-outline', text: tx('close'), onclick: () => formDialog.close() }), h('button', { type: 'submit', class: 'button button-gold', id: 'dealSave', text: tx('save') })));
    form.addEventListener('submit', onSubmit);
    vehiclePick.addEventListener('input', () => {
      const v = getVehicles().find((x) => x.id === vehiclePick.value); if (!v) return;
      form.vehicle_title.value = `${v.name_ar || v.name_en || ''}`.trim(); if (v.year) form.vehicle_year.value = v.year;
      if (v.price_egp != null) { form.list_price.value = v.price_egp; if (!form.final_price.value) form.final_price.value = v.instant_price_egp ?? v.price_egp; }
    });
    const sync = () => {
      const k = form.deal_type.value;
      form.querySelector('[data-for="installment"]').hidden = k !== 'installment_sale';
      form.querySelector('[data-for="trade"]').hidden = k !== 'trade_in';
      form.querySelector('[data-for="cash"]').hidden = !['cash_sale', 'reservation', 'trade_in', 'buy_from_customer', 'refund', 'installment_sale'].includes(k);
    };
    type.addEventListener('input', sync); form.addEventListener('reset', () => setTimeout(sync, 0));
    form.querySelector('[name="files"]').addEventListener('change', (e) => { pendingFiles = [...e.target.files]; });
    return { form, sync };
  }

  function openForm(deal = null) {
    editing = deal; pendingFiles = [];
    const { form, sync } = buildForm();
    formDialog.replaceChildren(form);
    if (deal) {
      for (const name of FIELD_NAMES) {
        const el = form.elements[name]; if (!el) continue;
        if (name.startsWith('trade_')) el.value = deal.trade_in?.[name.slice(6)] ?? '';
        else el.value = deal[name] ?? (name === 'frequency' ? 'monthly' : '');
      }
      form.elements.vehicle_id.value = deal.vehicle_id || '';
    } else { form.elements.status.value = 'new'; form.elements.installment_request_status.value = 'review'; form.elements.payment_date.value = todayCairo(); }
    sync();
    const existing = form.querySelector('#dealExistingFiles');
    for (const a of deal?.attachments || []) existing.append(h('button', { type: 'button', class: 'small-action', text: a.name, onclick: async () => { const url = await signedDealFile(a.path); if (url) window.open(url, '_blank', 'noopener'); } }));
    window.dispatchEvent(new Event('alhana:refresh-files'));
    formDialog.showModal();
  }

  async function onSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget; const message = form.querySelector('#dealFormMessage');
    const raw = Object.fromEntries(FIELD_NAMES.map((n) => [n, form.elements[n]?.value ?? '']));
    raw.vehicle_id = form.elements.vehicle_id.value;
    const result = validateDeal(raw, lang());
    form.querySelectorAll('[data-error-for]').forEach((e) => { e.textContent = result.errors[e.dataset.errorFor] || ''; });
    for (const f of pendingFiles) { const bad = validateDealFile(f); if (bad) { message.textContent = tx(bad === 'type' ? 'fileType' : 'fileSize'); return; } }
    if (!result.ok) { message.textContent = tx('fixErrors'); return; }
    const save = form.querySelector('#dealSave'); save.disabled = true; message.textContent = tx('saving');
    try {
      await saveDeal({ id: editing?.id || null, payload: result.payload, existing: editing, files: pendingFiles });
      formDialog.close(); msg(tx('saved')); await load(); onChange();
    } catch (error) { message.textContent = tx('saveError'); if (import.meta.env?.DEV) console.error(error); } finally { save.disabled = false; }
  }

  // ----- Detail dialog -----
  let detailId = null;
  function openDetail(id) { detailId = id; renderDetail(); if (!detailDialog.open) detailDialog.showModal(); }

  function printDoc(kind, deal, payment = null) {
    const html = printableDocument(kind, deal, { payment, lang: lang() });
    const win = window.open('', '_blank');
    if (!win) { msg(tx('popup'), true); return; }
    win.document.open(); win.document.write(html); win.document.close();
    setTimeout(() => { try { win.focus(); win.print(); } catch { /* user can print manually */ } }, 300);
  }

  function renderDetail() {
    const deal = deals.find((d) => d.id === detailId);
    if (!deal) { detailDialog.open && detailDialog.close(); return; }
    const s = summarizeDeal(deal); const today = todayCairo();
    const inst = deal.deal_installments || [];
    const info = [
      [tx('f_customer_name'), deal.customer_name], [tx('f_customer_phone'), deal.customer_phone], [tx('f_vehicle_title'), [deal.vehicle_title, deal.vehicle_year].filter(Boolean).join(' ')],
      [tx('f_deal_type'), typeLabel(deal.deal_type, lang())], [tx('f_final_price'), deal.final_price != null ? money(deal.final_price) : '—'], [tx('total'), money(s.owed)],
    ];
    const statusSel = select('st', Object.keys(DEAL_STATUSES).map((k) => [k, label(DEAL_STATUSES, k, lang())])); statusSel.value = deal.status; statusSel.id = 'dealStatusChange';
    statusSel.addEventListener('input', async () => { try { await patchDeal(deal.id, { status: statusSel.value }); await load(); } catch { msg(tx('saveError'), true); } });

    const schedRows = inst.map((i) => {
      const st = installmentState(i, today);
      return h('tr', { class: `inst-row st-${st}`, 'data-seq': String(i.seq) }, h('td', { text: String(i.seq) }), h('td', { text: fmtDate(i.due_date) }), h('td', { text: money(i.amount) }), h('td', { text: money(i.paid_amount) }), h('td', {}, h('span', { class: `deal-chip inst-${st}`, text: tx('st')[st] })));
    });
    const schedule = inst.length
      ? h('div', { class: 'table-wrap' }, h('table', { class: 'inst-table' }, h('thead', {}, h('tr', {}, ['#', tx('due'), tx('amount'), tx('paid'), ''].map((t) => h('th', { text: t })))), h('tbody', {}, schedRows)))
      : h('p', { class: 'empty-state', text: tx('noSched') });

    const payRows = (deal.deal_payments || []).map((p) => h('li', { class: 'pay-row' },
      h('div', {}, h('b', { text: money(p.amount) }), h('small', { text: ` ${label(PAYMENT_KINDS, p.kind, lang())} · ${label(PAYMENT_METHODS, p.method, lang())}` })),
      h('small', { text: `${p.receipt_no} · ${fmtDate(p.paid_at)}` }),
      h('button', { type: 'button', class: 'small-action', 'data-act': 'receipt', text: tx('receipt'), onclick: () => printDoc('receipt', deal, p) })));

    // payment form
    const openInst = inst.filter((i) => installmentState(i, today) !== 'paid');
    const amount = h('input', { name: 'amount', type: 'text', inputmode: 'decimal', id: 'payAmount' });
    const kind = select('kind', Object.keys(PAYMENT_KINDS).map((k) => [k, label(PAYMENT_KINDS, k, lang())])); kind.value = deal.deal_type === 'installment_sale' && inst.length ? 'installment' : 'cash';
    const method = select('method', Object.keys(PAYMENT_METHODS).map((k) => [k, label(PAYMENT_METHODS, k, lang())]));
    const which = select('inst', [['', tx('auto')], ...openInst.map((i) => [i.id, `${i.seq} — ${fmtDate(i.due_date)} — ${money(num(i.amount) - num(i.paid_amount))}`])]);
    const when = h('input', { name: 'date', type: 'date', value: today });
    const pn = h('input', { name: 'notes', type: 'text', maxlength: '500' });
    const pmsg = h('span', { class: 'form-message', id: 'payMessage', role: 'status' });
    const payForm = h('form', { class: 'pay-form', id: 'payForm', novalidate: true },
      h('div', { class: 'form-grid' }, field('amount', amount), field('kind', kind), field('method', method), field('which', which), field('date', when), field('notes', pn)),
      h('div', { class: 'dialog-actions' }, pmsg, h('button', { type: 'submit', class: 'button button-gold', text: tx('recordPay') })));
    payForm.querySelectorAll('.field-title').forEach((el) => { const map = { amount: 'amount', kind: 'kind', method: 'method', which: 'which', date: 'date', notes: 'payNotes' }; const key = el.parentElement.dataset.field; el.textContent = tx(map[key]); });
    amount.value = String(Math.min(s.remaining, s.nextDue ? num(s.nextDue.amount) - num(s.nextDue.paid_amount) : s.remaining) || '');
    payForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const value = Number(String(amount.value).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(',', '.'));
      if (!(value > 0)) { pmsg.textContent = tx('payErr'); return; }
      try {
        const r = await recordPayment({ dealId: deal.id, amount: value, kind: kind.value, method: method.value, paidAt: new Date(`${when.value}T12:00:00+02:00`).toISOString(), installmentId: which.value || null, notes: pn.value.trim() || null });
        msg(tx('payOk', r?.receipt_no || '')); await load(); onChange();
      } catch { pmsg.textContent = tx('payErr'); }
    });

    const canGenerate = deal.deal_type === 'installment_sale' && buildSchedule(deal).length > 0;
    const genBtn = canGenerate ? h('button', { type: 'button', class: 'button button-outline', id: 'genSchedule', text: inst.length ? tx('regen') : tx('genSched'), onclick: async () => {
      try { await generateInstallments(deal.id); msg(tx('genOk')); await load(); } catch { msg(tx('genErr'), true); }
    } }) : null;

    detailDialog.replaceChildren(h('div', { class: 'deal-detail' },
      h('div', { class: 'dialog-head' }, h('div', {}, h('span', { class: 'eyebrow', text: deal.deal_no }), h('h2', { text: deal.customer_name })),
        h('button', { type: 'button', class: 'close-dialog', 'aria-label': tx('close'), text: '×', onclick: () => detailDialog.close() })),
      h('div', { class: 'deal-summary' }, kpi(tx('total'), money(s.owed)), kpi(tx('paid'), money(s.paid), 'good'), kpi(tx('left'), money(s.remaining), s.remaining > 0 ? 'warn' : 'good'),
        h('div', { class: 'deal-progress big', role: 'progressbar', 'aria-valuenow': String(s.percent) }, h('i', { style: `width:${s.percent}%` }))),
      h('dl', { class: 'deal-info' }, info.map(([k, v]) => h('div', {}, h('dt', { text: k }), h('dd', { text: v || '—' })))),
      h('div', { class: 'deal-toolbar' }, h('label', { class: 'field-block' }, h('span', { class: 'field-title', text: tx('changeStatus') }), statusSel),
        h('div', { class: 'deal-toolbar-btns' },
          h('button', { type: 'button', class: 'button button-gold', id: 'printContract', text: tx('contract'), onclick: () => printDoc('contract', deal) }),
          h('button', { type: 'button', class: 'button button-outline', text: tx('pdf'), onclick: () => printDoc('contract', deal) }),
          h('button', { type: 'button', class: 'button button-outline', text: tx('edit'), onclick: () => { detailDialog.close(); openForm(deal); } }),
          deal.status !== 'cancelled' ? h('button', { type: 'button', class: 'button button-outline danger', id: 'cancelDeal', text: tx('cancel'), onclick: async () => { if (!window.confirm(tx('confirmCancel'))) return; try { await patchDeal(deal.id, { status: 'cancelled' }); await load(); } catch { msg(tx('saveError'), true); } } }) : null,
          h('button', { type: 'button', class: 'button button-outline', text: deal.is_archived ? tx('restore') : tx('archive'), onclick: async () => { await toggleArchive(deal); detailDialog.close(); } }))),
      h('section', { class: 'panel' }, h('div', { class: 'panel-heading' }, h('h3', { text: tx('schedule') }), genBtn), schedule),
      !['cancelled'].includes(deal.status) ? h('section', { class: 'panel' }, h('div', { class: 'panel-heading' }, h('h3', { text: tx('recordPay') })), payForm) : null,
      h('section', { class: 'panel' }, h('div', { class: 'panel-heading' }, h('h3', { text: tx('payments') })), payRows.length ? h('ul', { class: 'pay-list' }, payRows) : h('p', { class: 'empty-state', text: tx('noPay') })),
      (deal.attachments || []).length ? h('section', { class: 'panel' }, h('div', { class: 'panel-heading' }, h('h3', { text: tx('attachments') })),
        h('div', { class: 'row-actions' }, deal.attachments.map((a) => h('button', { type: 'button', class: 'small-action', text: a.name, onclick: async () => { const url = await signedDealFile(a.path); if (url) window.open(url, '_blank', 'noopener'); } })))) : null));
  }

  // ----- Loading -----
  async function load() {
    try {
      [deals, center] = await Promise.all([loadDeals(), loadCenter()]);
      loaded = true; loadFailed = false; msg('');
    } catch (error) { loadFailed = true; loaded = true; msg(tx('loadError'), true); if (import.meta.env?.DEV) console.error(error); }
    render();
  }

  function render() {
    renderTabs(); renderToolbar(); renderCenter(); renderList();
    if (detailDialog?.open) renderDetail();
  }

  root.querySelector('#addDeal').addEventListener('click', () => openForm(null));
  formDialog.addEventListener('close', () => { editing = null; });
  setTab('center');
  return { load, render, list: () => deals, openDeal: (id) => { setTab('deals'); openDetail(id); }, setTab };
}
