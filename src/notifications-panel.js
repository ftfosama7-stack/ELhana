// Notification center: derived alerts with priorities, categories, read/archive state, settings, recipients table and history.
import { CATEGORIES, PRIORITIES, ROLE_LABELS, RECIPIENTS, buildNotifications, applyState, normalizeSettings, notificationText, recipientsFor } from './lib/notify-logic.js';

const KEY = 'alhana-notif-v1';
const T = {
  ar: { title: 'الإشعارات', bell: 'الإشعارات', tabs: { inbox: 'الوارد', archive: 'الأرشيف', history: 'السجل الكامل', settings: 'الإعدادات' }, all: 'الكل', allCat: 'كل الأقسام', allPri: 'كل الأولويات', unread: 'غير المقروء فقط',
    open: 'فتح', read: 'مقروء', unreadBtn: 'غير مقروء', archive: 'أرشفة', restore: 'استرجاع', readAll: 'تمييز الكل كمقروء', none: 'لا توجد إشعارات.', close: 'إغلاق', first: 'ظهر في',
    reminders: 'تذكير الأقساط قبل الاستحقاق (بالأيام)', day0: 'يوم الاستحقاق', dayN: (n) => `قبل ${n} ${n === 1 ? 'يوم' : 'أيام'}`, cats: 'الأقسام المفعّلة', recip: 'من يستلم ماذا', roleCol: 'القسم',
    note: 'الإشعارات تُحسب من بياناتك الحالية، وحالة القراءة والأرشفة والإعدادات محفوظة في هذا المتصفح.', saved: 'تم حفظ الإعدادات.' },
  en: { title: 'Notifications', bell: 'Notifications', tabs: { inbox: 'Inbox', archive: 'Archive', history: 'Full history', settings: 'Settings' }, all: 'All', allCat: 'All categories', allPri: 'All priorities', unread: 'Unread only',
    open: 'Open', read: 'Read', unreadBtn: 'Unread', archive: 'Archive', restore: 'Restore', readAll: 'Mark all as read', none: 'No notifications.', close: 'Close', first: 'First seen',
    reminders: 'Installment reminders before the due date (days)', day0: 'On the due date', dayN: (n) => `${n} ${n === 1 ? 'day' : 'days'} before`, cats: 'Enabled categories', recip: 'Who receives what', roleCol: 'Category',
    note: 'Notifications are computed from your current data; read/archive state and settings are kept in this browser.', saved: 'Settings saved.' },
};

function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) { if (v == null || v === false) continue; if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v; else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? '' : v); }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
}
function loadState() { try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); return { read: s.read || [], archived: s.archived || [], history: s.history || [], settings: normalizeSettings(s.settings) }; } catch { return { read: [], archived: [], history: [], settings: normalizeSettings(null) }; } }

export function initNotificationsPanel({ getLanguage, getData, navigate = () => {} }) {
  const bell = document.querySelector('#notifBell'); const dialog = document.querySelector('#notifDialog');
  if (!bell || !dialog) return { refresh() {}, render() {} };
  const lang = () => (getLanguage() === 'en' ? 'en' : 'ar'); const tx = (k) => T[lang()][k];
  let state = loadState(); let items = []; let tab = 'inbox'; const f = { category: '', priority: '', unread: false };
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage unavailable */ } };
  const fmt = (d) => { try { return new Intl.DateTimeFormat(lang() === 'en' ? 'en-GB' : 'ar-EG', { dateStyle: 'medium', timeZone: 'Africa/Cairo' }).format(new Date(`${String(d).slice(0, 10)}T12:00:00Z`)); } catch { return String(d); } };

  function refresh() {
    bell.hidden = !!document.querySelector('#dashboard')?.hidden;
    const raw = buildNotifications({ ...getData(), settings: state.settings });
    // history: remember the first time every notification was seen
    const known = new Set(state.history.map((x) => x.id)); let added = false;
    for (const n of raw) if (!known.has(n.id)) { state.history.unshift({ id: n.id, category: n.category, priority: n.priority, kind: n.kind, name: n.name, days: n.days, seq: n.seq, seenAt: new Date().toISOString(), target: n.target }); added = true; }
    if (added) { state.history = state.history.slice(0, 400); persist(); }
    items = applyState(raw, state);
    const unread = items.filter((n) => !n.read && !n.archived).length; const critical = items.some((n) => !n.read && !n.archived && n.priority === 'critical');
    const badge = bell.querySelector('.notif-badge'); badge.textContent = unread > 99 ? '99+' : String(unread); badge.hidden = unread === 0; badge.classList.toggle('critical', critical);
    bell.setAttribute('aria-label', `${tx('bell')} (${unread})`);
    if (dialog.open) render();
  }

  const setFlag = (id, key, on) => { const set = new Set(state[key]); on ? set.add(id) : set.delete(id); state[key] = [...set]; persist(); refresh(); };

  function row(n, { history = false } = {}) {
    const text = notificationText(n, lang());
    return h('li', { class: `notif-item pri-${n.priority}${n.read ? ' is-read' : ''}`, 'data-notif-id': n.id },
      h('div', { class: 'notif-main' }, h('span', { class: `deal-chip notif-pri ${n.priority}`, text: PRIORITIES[n.priority][lang()] }), h('span', { class: 'notif-cat', text: CATEGORIES[n.category][lang()] }),
        h('b', { class: 'notif-text', text })),
      h('div', { class: 'notif-meta' }, h('small', { text: history ? `${tx('first')}: ${fmt(n.seenAt)}` : fmt(n.date) }), h('small', { text: recipientsFor(n.category).map((r) => ROLE_LABELS[r][lang()]).join(' · ') })),
      history ? null : h('div', { class: 'notif-actions' },
        n.target ? h('button', { type: 'button', class: 'small-action', 'data-act': 'open', text: tx('open'), onclick: () => { setFlag(n.id, 'read', true); dialog.close(); navigate(n.target); } }) : null,
        h('button', { type: 'button', class: 'small-action', 'data-act': 'read', text: n.read ? tx('unreadBtn') : tx('read'), onclick: () => setFlag(n.id, 'read', !n.read) }),
        h('button', { type: 'button', class: 'small-action', 'data-act': 'archive', text: n.archived ? tx('restore') : tx('archive'), onclick: () => setFlag(n.id, 'archived', !n.archived) })));
  }

  function settingsView() {
    const days = [14, 7, 3, 2, 1, 0];
    const dayBoxes = days.map((d) => { const c = h('input', { type: 'checkbox', value: String(d), checked: state.settings.reminderDays.includes(d) }); c.checked = state.settings.reminderDays.includes(d);
      return h('label', { class: 'check-field' }, c, h('span', { text: d === 0 ? tx('day0') : tx('dayN')(d) })); });
    const catBoxes = Object.keys(CATEGORIES).map((k) => { const c = h('input', { type: 'checkbox', value: k }); c.checked = state.settings.categories[k]; return h('label', { class: 'check-field' }, c, h('span', { text: CATEGORIES[k][lang()] })); });
    const save = () => {
      state.settings = normalizeSettings({ reminderDays: dayBoxes.map((l) => l.firstChild).filter((c) => c.checked).map((c) => Number(c.value)), categories: Object.fromEntries(catBoxes.map((l) => [l.firstChild.value, l.firstChild.checked])) });
      persist(); refresh(); msg.textContent = tx('saved');
    };
    const msg = h('p', { class: 'form-message', role: 'status' });
    [...dayBoxes, ...catBoxes].forEach((l) => l.firstChild.addEventListener('change', save));
    const roles = Object.keys(ROLE_LABELS);
    return h('div', { class: 'notif-settings' },
      h('section', { class: 'panel' }, h('h3', { text: tx('reminders') }), h('div', { class: 'notif-checks' }, dayBoxes)),
      h('section', { class: 'panel' }, h('h3', { text: tx('cats') }), h('div', { class: 'notif-checks' }, catBoxes)),
      h('section', { class: 'panel' }, h('h3', { text: tx('recip') }), h('div', { class: 'table-wrap' }, h('table', { class: 'recipients-table' },
        h('thead', {}, h('tr', {}, h('th', { text: tx('roleCol') }), roles.map((r) => h('th', { text: ROLE_LABELS[r][lang()] })))),
        h('tbody', {}, RECIPIENTS.map((r) => h('tr', {}, h('td', { text: CATEGORIES[r.category][lang()] }), roles.map((role) => h('td', { text: r.roles.includes(role) ? '✓' : '—' }))))))),
      h('p', { class: 'muted', text: tx('note') }), msg));
  }

  function render() {
    const tabs = h('div', { class: 'deal-tabs' }, Object.keys(T.ar.tabs).map((k) => h('button', { type: 'button', class: `deal-tab${tab === k ? ' is-active' : ''}`, 'data-ntab': k, text: tx('tabs')[k], onclick: () => { tab = k; render(); } })));
    let body;
    if (tab === 'settings') body = settingsView();
    else {
      const cat = h('select', { id: 'notifCat' }, h('option', { value: '', text: tx('allCat') }), Object.keys(CATEGORIES).map((k) => h('option', { value: k, text: CATEGORIES[k][lang()] }))); cat.value = f.category;
      const pri = h('select', { id: 'notifPri' }, h('option', { value: '', text: tx('allPri') }), Object.keys(PRIORITIES).map((k) => h('option', { value: k, text: PRIORITIES[k][lang()] }))); pri.value = f.priority;
      const un = h('input', { type: 'checkbox', id: 'notifUnread' }); un.checked = f.unread;
      for (const el of [cat, pri, un]) el.addEventListener('input', () => { f.category = cat.value; f.priority = pri.value; f.unread = un.checked; render(); });
      let list;
      if (tab === 'history') list = state.history.filter((n) => (!f.category || n.category === f.category) && (!f.priority || n.priority === f.priority)).map((n) => row(n, { history: true }));
      else list = items.filter((n) => (tab === 'archive' ? n.archived : !n.archived) && (!f.category || n.category === f.category) && (!f.priority || n.priority === f.priority) && (!f.unread || !n.read)).map((n) => row(n));
      const readAll = h('button', { type: 'button', class: 'button button-outline', id: 'notifReadAll', text: tx('readAll'), onclick: () => { state.read = [...new Set([...state.read, ...items.map((n) => n.id)])]; persist(); refresh(); } });
      body = h('div', {}, h('div', { class: 'notif-filters' }, cat, pri, tab === 'history' ? null : h('label', { class: 'check-field' }, un, h('span', { text: tx('unread') })), tab === 'inbox' ? readAll : null),
        list.length ? h('ul', { class: 'notif-list' }, list) : h('p', { class: 'empty-state', text: tx('none') }));
    }
    dialog.replaceChildren(h('div', { class: 'deal-detail' }, h('div', { class: 'dialog-head' }, h('div', {}, h('span', { class: 'eyebrow', text: 'ALHANA MOTORS' }), h('h2', { text: tx('title') })),
      h('button', { type: 'button', class: 'close-dialog', text: '×', 'aria-label': tx('close'), onclick: () => dialog.close() })), tabs, body));
  }

  bell.addEventListener('click', () => { refresh(); render(); dialog.showModal(); });
  setInterval(refresh, 60000);
  return { refresh, render: () => { refresh(); } };
}
