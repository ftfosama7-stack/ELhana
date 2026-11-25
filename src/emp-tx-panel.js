// Employee transactions (manager): list, form (17 types), workflow buttons, print, per-transaction log.
import { TX_TYPES, TX_STATUSES, AMOUNT_KINDS, TX_PAY_METHODS, txTypeLabel, defaultKind, validateTx, allowedActions, nextStatus, appendLog, filterTx, netEffect, printableTx } from './lib/emp-tx-logic.js';
import { displayTitle, formatMoney } from './lib/employee-logic.js';
import { loadEmpTx, saveEmpTx, patchEmpTx, signedTxFile } from './lib/emp-tx.js';

const T = {
  ar: { add: '+ معاملة موظف جديدة', allEmp: 'كل الموظفين', allTypes: 'كل الأنواع', allStatus: 'كل الحالات', search: 'بحث بالعنوان أو الرقم', none: 'لا توجد معاملات موظفين.', loading: 'جارٍ التحميل…', loadError: 'تعذر تحميل معاملات الموظفين.',
    net: 'صافي المعتمد (المستحقات − الخصومات)', pending: 'بانتظار المراجعة', title: 'عنوان المعاملة', employee: 'الموظف', type: 'نوع المعاملة', desc: 'الوصف', date: 'التاريخ', amount: 'المبلغ', kind: 'نوع المبلغ', method: 'طريقة الصرف', notes: 'ملاحظات المدير', files: 'مرفقات (صور أو PDF)', pick: '— اختر —', noKind: '— بدون مبلغ —',
    newTitle: 'معاملة موظف جديدة', editTitle: 'تعديل معاملة', draft: 'حفظ كمسودة', send: 'إرسال للمراجعة', approve: 'اعتماد', reject: 'رفض', edit: 'تعديل', print: 'طباعة / PDF', log: 'السجل', close: 'إغلاق',
    by: 'سجّلها', fix: 'راجع الحقول المعلّمة بالأحمر.', saved: 'تم الحفظ.', err: 'تعذر الحفظ.', popup: 'اسمح بالنوافذ المنبثقة.', logTitle: 'سجل المعاملة', noLog: 'لا يوجد سجل.',
    actions: { created: 'أُنشئت', edited: 'تم التعديل', send: 'أُرسلت للمراجعة', approve: 'اعتُمدت', reject: 'رُفضت', draft: 'حُفظت كمسودة' } },
  en: { add: '+ New employee transaction', allEmp: 'All employees', allTypes: 'All types', allStatus: 'All statuses', search: 'Search title or number', none: 'No employee transactions.', loading: 'Loading…', loadError: 'Could not load employee transactions.',
    net: 'Approved net (dues − deductions)', pending: 'Awaiting review', title: 'Title', employee: 'Employee', type: 'Transaction type', desc: 'Description', date: 'Date', amount: 'Amount', kind: 'Amount kind', method: 'Payment method', notes: 'Manager notes', files: 'Attachments (images or PDF)', pick: '— choose —', noKind: '— no amount —',
    newTitle: 'New employee transaction', editTitle: 'Edit transaction', draft: 'Save as draft', send: 'Send for review', approve: 'Approve', reject: 'Reject', edit: 'Edit', print: 'Print / PDF', log: 'Log', close: 'Close',
    by: 'Recorded by', fix: 'Please check the fields marked in red.', saved: 'Saved.', err: 'Could not save.', popup: 'Allow pop-ups.', logTitle: 'Transaction log', noLog: 'No log.',
    actions: { created: 'Created', edited: 'Edited', send: 'Sent for review', approve: 'Approved', reject: 'Rejected', draft: 'Saved as draft' } },
};

function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) { if (v == null || v === false) continue; if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v; else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? '' : v); }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
}

export function initEmpTxPanel({ getLanguage, getEmployees = () => [], getActor = () => '', onChange = () => {} }) {
  const box = document.querySelector('#empTxBox'); const dialog = document.querySelector('#empTxDialog');
  if (!box || !dialog) return { load() {}, render() {}, list: () => [] };
  const lang = () => (getLanguage() === 'en' ? 'en' : 'ar'); const tx = (k) => T[lang()][k];
  const money = (v) => formatMoney(Number(v) || 0, lang());
  const fmt = (d) => (d ? new Intl.DateTimeFormat(lang() === 'en' ? 'en-GB' : 'ar-EG', { dateStyle: 'medium', timeZone: 'Africa/Cairo' }).format(new Date(String(d).length === 10 ? `${d}T12:00:00Z` : d)) : '—');
  const empName = (id) => { const e = getEmployees().find((x) => x.id === id); return e ? displayTitle(e.full_name, e.gender, lang()) : '—'; };
  const msg = (t, bad = false) => { const m = document.querySelector('#dealsMessage'); if (m) { m.textContent = t || ''; m.classList.toggle('error', !!bad); } };
  let list = []; let loaded = false; const filters = { employee: '', type: '', status: '', search: '' }; let editing = null; let files = [];

  const sel = (name, opts, value = '') => { const s = h('select', { name, id: `etx_${name}` }); for (const [v, t] of opts) s.append(h('option', { value: v, text: t })); s.value = value; return s; };
  const field = (name, label, control, full = false) => h('label', { class: `field-block${full ? ' full' : ''}` }, h('span', { class: 'field-title', text: label }), control, h('em', { class: 'field-error', 'data-error-for': name }));

  function renderList() {
    const rows = filterTx(list, filters);
    const approvedNet = netEffect(filterTx(list, { employee: filters.employee }));
    const toolbar = h('div', { class: 'deal-toolbar-filters etx-filters' },
      (() => { const i = h('input', { type: 'search', id: 'etxSearch', placeholder: tx('search'), value: filters.search }); i.addEventListener('input', () => { filters.search = i.value; renderCards(); }); return i; })(),
      ...[['employee', [['', tx('allEmp')], ...getEmployees().filter((e) => !e.is_archived).map((e) => [e.id, e.full_name])]],
        ['type', [['', tx('allTypes')], ...TX_TYPES.map((t) => [t.id, t[lang()]])]], ['status', [['', tx('allStatus')], ...Object.keys(TX_STATUSES).map((k) => [k, TX_STATUSES[k][lang()]])]]]
        .map(([k, opts]) => { const s = sel(`f_${k}`, opts, filters[k]); s.addEventListener('input', () => { filters[k] = s.value; renderList(); }); return s; }));
    const stats = h('div', { class: 'metric-grid deal-kpis etx-kpis' },
      h('div', { class: 'metric deal-kpi' }, h('span', { text: tx('pending') }), h('strong', { text: String(list.filter((t) => t.status === 'review').length) })),
      h('div', { class: 'metric deal-kpi good' }, h('span', { text: tx('net') }), h('strong', { text: money(approvedNet) })));
    box.replaceChildren(stats, toolbar, h('div', { class: 'deal-grid', id: 'etxGrid' }));
    renderCards(rows);
  }
  function renderCards(rows = filterTx(list, filters)) {
    const grid = box.querySelector('#etxGrid'); if (!grid) return;
    grid.replaceChildren(...(rows.length ? rows.map(card) : [h('p', { class: 'empty-state', text: loaded ? tx('none') : tx('loading') })]));
  }
  function card(t) {
    const acts = allowedActions(t.status);
    const btn = (key, label, fn, cls = '') => h('button', { type: 'button', class: `small-action ${cls}`, 'data-act': key, text: label, onclick: fn });
    return h('article', { class: 'deal-card etx-card', 'data-tx-id': t.id },
      h('div', { class: 'deal-card-head' }, h('div', {}, h('b', { class: 'deal-no', text: t.tx_no || '' }), h('small', { text: txTypeLabel(t.tx_type, lang()) })), h('span', { class: `deal-chip etx-${t.status}`, text: TX_STATUSES[t.status]?.[lang()] || t.status })),
      h('h4', { text: t.title }), h('p', { class: 'muted', text: `${empName(t.employee_id)} · ${fmt(t.tx_date)}` }),
      t.amount != null ? h('div', { class: 'etx-amount' }, h('b', { text: `${t.amount_kind === 'deduction' ? '−' : ''}${money(t.amount)}` }), h('small', { text: t.amount_kind ? AMOUNT_KINDS[t.amount_kind][lang()] : '' })) : null,
      h('small', { class: 'muted', text: `${tx('by')}: ${t.recorded_by || '—'}` }),
      h('div', { class: 'deal-actions' },
        acts.includes('edit') ? btn('edit', tx('edit'), () => openForm(t)) : null,
        acts.includes('send') ? btn('send', tx('send'), () => act(t, 'send')) : null,
        acts.includes('approve') ? btn('approve', tx('approve'), () => act(t, 'approve')) : null,
        acts.includes('reject') ? btn('reject', tx('reject'), () => act(t, 'reject'), 'danger') : null,
        btn('print', tx('print'), () => print(t)), btn('log', tx('log'), () => showLog(t))));
  }
  async function act(t, key) {
    try { await patchEmpTx(t.id, { status: nextStatus[key], log: appendLog(t.log, key, getActor()) }); await load(); onChange(); } catch { msg(tx('err'), true); }
  }
  function print(t) {
    const win = window.open('', '_blank'); if (!win) { msg(tx('popup'), true); return; }
    win.document.open(); win.document.write(printableTx(t, empName(t.employee_id), { lang: lang() })); win.document.close(); setTimeout(() => { try { win.focus(); win.print(); } catch { /* manual */ } }, 300);
  }
  function showLog(t) {
    const rows = [...(t.log || [])].reverse().map((l) => h('li', { class: 'pay-row' }, h('b', { text: T[lang()].actions[l.action] || l.action }), h('small', { text: `${l.actor || ''} · ${fmt(l.at)}` })));
    dialog.replaceChildren(h('div', { class: 'deal-detail' }, h('div', { class: 'dialog-head' }, h('div', {}, h('span', { class: 'eyebrow', text: t.tx_no || '' }), h('h2', { text: tx('logTitle') })),
      h('button', { type: 'button', class: 'close-dialog', text: '×', onclick: () => dialog.close(), 'aria-label': tx('close') })), rows.length ? h('ul', { class: 'pay-list' }, rows) : h('p', { class: 'empty-state', text: tx('noLog') })));
    dialog.showModal();
  }

  function openForm(t = null) {
    editing = t; files = [];
    const emp = sel('employee_id', [['', tx('pick')], ...getEmployees().filter((e) => !e.is_archived).map((e) => [e.id, e.full_name])], t?.employee_id || '');
    const type = sel('tx_type', TX_TYPES.map((x) => [x.id, x[lang()]]), t?.tx_type || 'monthly_salary');
    const kind = sel('amount_kind', [['', tx('noKind')], ...Object.keys(AMOUNT_KINDS).map((k) => [k, AMOUNT_KINDS[k][lang()]])], t?.amount_kind ?? defaultKind(type.value) ?? '');
    type.addEventListener('input', () => { kind.value = defaultKind(type.value) || ''; });
    const fileIn = h('input', { type: 'file', name: 'files', multiple: true, accept: 'image/jpeg,image/png,image/webp,application/pdf' });
    fileIn.addEventListener('change', () => { files = [...fileIn.files]; });
    const m = h('span', { class: 'form-message', role: 'status' });
    const form = h('form', { id: 'etxForm', novalidate: true, class: 'deal-detail' },
      h('div', { class: 'dialog-head' }, h('div', {}, h('span', { class: 'eyebrow', text: tx('add').replace('+ ', '') }), h('h2', { text: t ? tx('editTitle') : tx('newTitle') })),
        h('button', { type: 'button', class: 'close-dialog', text: '×', onclick: () => dialog.close(), 'aria-label': tx('close') })),
      h('div', { class: 'form-grid' },
        field('employee_id', tx('employee'), emp), field('tx_type', tx('type'), type), field('title', tx('title'), h('input', { name: 'title', maxlength: '160', value: t?.title || '' }), true),
        field('description', tx('desc'), h('textarea', { name: 'description', rows: '3', maxlength: '2000', text: t?.description || '' }), true),
        field('tx_date', tx('date'), h('input', { name: 'tx_date', type: 'date', value: t?.tx_date || new Date().toISOString().slice(0, 10) })),
        field('amount', tx('amount'), h('input', { name: 'amount', inputmode: 'decimal', value: t?.amount ?? '' })), field('amount_kind', tx('kind'), kind),
        field('payment_method', tx('method'), sel('payment_method', [['', '—'], ...Object.keys(TX_PAY_METHODS).map((k) => [k, TX_PAY_METHODS[k][lang()]])], t?.payment_method || '')),
        field('manager_notes', tx('notes'), h('textarea', { name: 'manager_notes', rows: '2', maxlength: '2000', text: t?.manager_notes || '' }), true), field('files', tx('files'), fileIn, true),
        h('div', { class: 'full' }, (t?.attachments || []).map((a) => h('button', { type: 'button', class: 'small-action', text: a.name, onclick: async () => { const u = await signedTxFile(a.path); if (u) window.open(u, '_blank', 'noopener'); } })))),
      h('div', { class: 'dialog-actions' }, m, h('button', { type: 'button', class: 'button button-outline', text: tx('close'), onclick: () => dialog.close() }),
        h('button', { type: 'submit', class: 'button button-outline', 'data-mode': 'draft', text: tx('draft') }), h('button', { type: 'submit', class: 'button button-gold', 'data-mode': 'send', text: tx('send') })));
    let mode = 'draft';
    form.querySelectorAll('button[type=submit]').forEach((b) => b.addEventListener('click', () => { mode = b.dataset.mode; }));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const raw = Object.fromEntries(['employee_id', 'tx_type', 'title', 'description', 'tx_date', 'amount', 'amount_kind', 'payment_method', 'manager_notes'].map((n) => [n, form.elements[n].value]));
      const r = validateTx(raw, lang());
      form.querySelectorAll('[data-error-for]').forEach((x) => { x.textContent = r.errors[x.dataset.errorFor] || ''; });
      if (!r.ok) { m.textContent = tx('fix'); return; }
      form.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      try {
        let log = appendLog(t?.log, t ? 'edited' : 'created', getActor());
        const payload = { ...r.payload };
        if (mode === 'send') { payload.status = 'review'; log = appendLog(log, 'send', getActor()); }
        await saveEmpTx({ id: t?.id || null, payload, existing: t, files, actor: getActor(), log });
        dialog.close(); msg(tx('saved')); await load(); onChange();
      } catch { m.textContent = tx('err'); form.querySelectorAll('button').forEach((b) => { b.disabled = false; }); }
    });
    dialog.replaceChildren(form); window.dispatchEvent(new Event('alhana:refresh-files')); dialog.showModal();
  }

  async function load() { try { list = await loadEmpTx(); } catch { msg(tx('loadError'), true); } loaded = true; render(); }
  function render() { renderList(); }
  document.querySelector('#addEmpTx')?.addEventListener('click', () => openForm(null));
  return { load, render, openForm, list: () => list };
}
