import { supabase, SUPABASE_CONFIGURED, CONFIG_ERROR } from './lib/supabase.js';
import { loadAdminVehicles } from './lib/vehicles.js';
import { initEmployeesPanel } from './employees-panel.js';
import { initDealsPanel } from './deals-panel.js';
import { initEmpTxPanel } from './emp-tx-panel.js';
import { initNotificationsPanel } from './notifications-panel.js';
import { initHomePanel } from './home-panel.js';
import { saveVehicleOrder } from './lib/employees.js';
import { moveInOrder } from './lib/employee-logic.js';
import { filterVehicles, sortVehicles, manualOrderIds, isNewVehicle, newDaysLeft, newUntilFromDays, finalPrice, duplicatePayload, summarizeVehicles } from './lib/vehicle-logic.js';
import './admin.css';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const TEXT = {
  ar: {
    orderSaved: 'تم حفظ ترتيب العرض. سيظهر على الموقع بنفس الترتيب.', orderError: 'تعذر حفظ الترتيب. حاول مرة أخرى.', moveUp: 'أعلى', moveDown: 'أسفل', moveTop: 'في الأول', orderHint: 'لتغيير الترتيب أزل البحث والفلتر أولًا.',
    notConfigured: 'قاعدة Supabase غير مهيأة. أضف رابط المشروع والمفتاح العام إلى .env.local ثم أعد تشغيل الموقع.',
    configError: 'إعداد Supabase غير صالح. راجع .env.local؛ يجب استخدام المفتاح العام فقط، وليس secret أو service_role.',
    invalidLogin: 'تعذّر تسجيل الدخول. راجع البريد وكلمة المرور وإعداد Auth للمشروع.',
    signedIn: 'تم تسجيل الدخول، جارٍ التحقق من صلاحية المدير…',
    notAdmin: 'الحساب مسجل الدخول لكنه غير مخوّل كمدير. يجب منحه الصلاحية من مالك مشروع Supabase.',
    authUnavailable: 'تعذّر التحقق من الصلاحيات. تأكد من تطبيق migration ثم bootstrap المدير.',
    loading: 'جارٍ تحميل المخزون والإحصاءات…', followerLoaded: 'تم تحميل الأعداد الحالية.', followerSaving: 'جارٍ حفظ الأعداد…', followerSaved: 'تم حفظ أعداد المتابعين بنجاح.', followerSaveError: 'لم يتم الحفظ. تحقق من اتصال Supabase وصلاحية المدير.', followerInvalid: 'أدخل أعدادًا صحيحة غير سالبة.',
    ready: 'تم تحديث المخزون والإحصاءات من قاعدة البيانات.',
    loadError: 'تعذّر تحميل بيانات الإدارة. تحقق من اتصال المشروع وتطبيق migration.',
    migrationError: 'تعذّر جلب الإحصاءات. تأكد من وجود الدالة get_admin_analytics وصلاحية المدير.',
    added: 'تم حفظ السيارة في قاعدة البيانات.',
    updated: 'تم تحديث السيارة.',
    deleted: 'تم حذف السيارة وصورها.',
    statusSaved: 'تم تحديث حالة السيارة.',
    statusError: 'لم يتم تحديث الحالة. راجع صلاحيات قاعدة البيانات.',
    imageUploaded: 'تم رفع الصور وتسجيلها.',
    imageError: 'تعذر رفع الصور أو تسجيلها. تحقق من سياسة التخزين وحجم/نوع الملف.',
    imageDeleted: 'تم حذف الصورة.',
    imageOrder: 'تم حفظ ترتيب الصور.',
    primarySaved: 'تم تعيين الصورة الرئيسية.',
    badSlug: 'استخدم رابطًا إنجليزيًا صغير الأحرف وأرقامًا وشرطات فقط.',
    badNumber: 'تحقق من إدخال الأرقام الصحيحة للسنة والكيلومترات ومدة التقسيط.',
    saveError: 'تعذّر حفظ السيارة. راجع الاتصال وصلاحيات قاعدة البيانات.',
    badSpecs: 'المواصفات الإضافية يجب أن تكون كائن JSON صالحًا من مفاتيح وقيم.',
    required: 'أكمل الماركة والموديل بالعربية والإنجليزية والسنة.',
    duplicateSlug: 'الرابط مستخدم بالفعل. اكتب رابطًا مختلفًا.',
    deleting: 'جارٍ حذف الصور ثم السيارة…',
    source: { direct: 'مباشر', search: 'محركات بحث', social: 'شبكات اجتماعية', referral: 'مواقع أخرى', other: 'أخرى' },
    save: 'حفظ السيارة', edit: 'تعديل', delete: 'حذف', setPrimary: 'رئيسية', moveUp: '↑', moveDown: '↓', remove: 'إزالة', primary: 'رئيسية',
    noData: 'لا توجد بيانات في الفترة المحددة.',
    day: 'ساعة', week: 'يوم', month: 'يوم',
    confirmDelete: (name) => `هل تريد حذف ${name}؟ سيُحذف سجل السيارة وصورها المخزنة.`,
    signOutError: 'تعذّر تسجيل الخروج من الجلسة الحالية.',
  },
  en: {
    orderSaved: 'Display order saved. The website will use this order.', orderError: 'Could not save the order. Please try again.', moveUp: 'Up', moveDown: 'Down', moveTop: 'To first', orderHint: 'Clear the search and filter to change the order.',
    notConfigured: 'Supabase is not configured. Add the project URL and public key to .env.local, then restart the app.',
    configError: 'Supabase configuration is invalid. Check .env.local and use only a public key, never a secret/service_role key.',
    invalidLogin: 'Sign-in failed. Check the email, password, and project Auth settings.',
    signedIn: 'Signed in. Verifying manager authorization…',
    notAdmin: 'This account is signed in but is not authorized as a manager. The Supabase project owner must grant access.',
    authUnavailable: 'Could not verify permissions. Apply the migration and manager bootstrap first.',
    loading: 'Loading inventory and analytics…', followerLoaded: 'Current counts loaded.', followerSaving: 'Saving counts…', followerSaved: 'Follower counts saved successfully.', followerSaveError: 'Not saved. Check Supabase connectivity and manager authorization.', followerInvalid: 'Enter whole numbers greater than or equal to zero.',
    ready: 'Inventory and analytics refreshed from the database.',
    loadError: 'Could not load manager data. Check project connectivity and migration status.',
    migrationError: 'Could not load analytics. Check get_admin_analytics and manager authorization.',
    added: 'Vehicle saved to the database.',
    updated: 'Vehicle updated.',
    deleted: 'Vehicle and images deleted.',
    statusSaved: 'Vehicle status updated.',
    statusError: 'Status was not updated. Check database permissions.',
    imageUploaded: 'Photos uploaded and registered.',
    imageError: 'Could not upload/register photos. Check storage policy and file size/type.',
    imageDeleted: 'Photo deleted.',
    imageOrder: 'Photo order saved.',
    primarySaved: 'Primary photo updated.',
    badSlug: 'Use a lowercase English slug with letters, numbers, and hyphens only.',
    badNumber: 'Check the year, mileage, and installment term values.',
    saveError: 'Could not save the vehicle. Check connectivity and database permissions.',
    badSpecs: 'Additional specifications must be a valid JSON object of keys and values.',
    required: 'Enter Arabic and English brand and model names, plus the year.',
    duplicateSlug: 'That link slug is already in use. Choose another one.',
    deleting: 'Removing photos, then the vehicle…',
    source: { direct: 'Direct', search: 'Search engines', social: 'Social', referral: 'Referral', other: 'Other' },
    save: 'Save vehicle', edit: 'Edit', delete: 'Delete', setPrimary: 'Primary', moveUp: '↑', moveDown: '↓', remove: 'Remove', primary: 'Primary',
    noData: 'No data for the selected period.',
    day: 'hour', week: 'day', month: 'day',
    confirmDelete: (name) => `Delete ${name}? The vehicle record and its stored photos will be removed.`,
    signOutError: 'Could not sign out from the current session.',
  },
};

let language = localStorage.getItem('alhana-static-lang') === 'en' ? 'en' : 'ar';
let vehicles = [];
let imagesInEditor = [];
let currentVehicleId = null;
let isSaving = false;
const employeesPanel = initEmployeesPanel({ getLanguage: () => language, onChange: () => { void refreshPending(); } });
const homePanel = initHomePanel({ getLanguage: () => language });
const dealsPanel = initDealsPanel({ getLanguage: () => language, getVehicles: () => vehicles, getEmployees: () => employeesPanel.list(), onChange: () => { void homePanel.loadAll(); } });
let actorName = '';
const empTxPanel = initEmpTxPanel({ getLanguage: () => language, getEmployees: () => employeesPanel.list(), getActor: () => actorName });
const notifPanel = initNotificationsPanel({
  getLanguage: () => language,
  getData: () => ({ deals: dealsPanel.list(), employees: employeesPanel.list(), vehicles, empTx: empTxPanel.list(), siteChanged: !!document.querySelector('[data-publish-bar]:not([hidden])') }),
  navigate: (target) => { showView(target.view); if (target.deal) dealsPanel.openDeal(target.deal); else if (target.tab) dealsPanel.setTab(target.tab); },
});
window.addEventListener('alhana:data-changed', () => notifPanel.refresh());
window.addEventListener('alhana:refresh-files', () => refreshFileInputs());

const t = (key, ...args) => {
  const result = TEXT[language][key];
  return typeof result === 'function' ? result(...args) : result;
};

function applyLanguage() {
  document.documentElement.lang = language;
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  $$('[data-ar][data-en]').forEach((node) => {
    node.textContent = node.dataset[language];
  });
  $$('[data-ph-ar][data-ph-en]').forEach((node) => {
    node.placeholder = node.dataset[`ph${language === 'ar' ? 'Ar' : 'En'}`];
  });
  $$('[data-ar-label][data-en-label]').forEach((node) => {
    node.setAttribute('aria-label', node.dataset[`${language}Label`]);
  });
  $('#languageToggle').textContent = language === 'ar' ? 'English' : 'العربية';
  $('#dialogTitle').textContent = currentVehicleId
    ? (language === 'ar' ? 'تعديل سيارة' : 'Edit vehicle')
    : (language === 'ar' ? 'إضافة سيارة' : 'Add vehicle');
  renderInventory();
  renderPhotoList();
  employeesPanel.render();
  homePanel.render();
  dealsPanel.render();
  empTxPanel.render();
  notifPanel.render();
  refreshFileInputs();
}

function setNotice(message, kind = '') {
  const notice = $('#appNotice');
  notice.textContent = message || '';
  notice.className = `notice${kind ? ` ${kind}` : ''}`;
  notice.hidden = !message;
}

function setDashboardMessage(message, isError = false) {
  const node = $('#dashboardMessage');
  node.textContent = message || '';
  node.style.color = isError ? '#a63e37' : '';
}

function setLoginMessage(message, isError = false) {
  const node = $('#loginMessage');
  node.textContent = message || '';
  node.style.color = isError ? '#a63e37' : '#1d7454';
}

function setVehicleMessage(message, isError = false) {
  const node = $('#vehicleMessage');
  node.textContent = message || '';
  node.style.color = isError ? '#a63e37' : '#1d7454';
}

function showLogin(message = '') {
  $('#welcomePanel').hidden = true;
  $('#authPanel').hidden = false;
  $('#dashboard').hidden = true;
  $('#signOut').hidden = true;
  $('.page-intro').hidden = false;
  if (message) setLoginMessage(message, true);
}

function showDashboard() {
  $('#welcomePanel').hidden = true;
  $('#authPanel').hidden = true;
  $('#dashboard').hidden = false;
  $('#signOut').hidden = false;
  $('.page-intro').hidden = true;
  showView(location.hash.slice(1), { updateHash: false });
}

function showWelcome(profile) {
  $('#authPanel').hidden = true;
  $('#dashboard').hidden = true;
  const honorific = profile.gender === 'female' ? (language === 'ar' ? 'أستاذة' : 'Ms.') : profile.gender === 'male' ? (language === 'ar' ? 'أستاذ' : 'Mr.') : '';
  const name = [honorific, profile.full_name].filter(Boolean).join(' ');
  $('#welcomeTitle').textContent = language === 'ar' ? `أهلًا يا ${name}` : `Welcome, ${name}`;
  $('#welcomeText').textContent = profile.status === 'inactive'
    ? (language === 'ar' ? 'حسابك موقوف حاليًا. تواصل مع المدير.' : 'Your account is currently suspended. Please contact the manager.')
    : (language === 'ar' ? 'انتظر حتى يسمح لك المدير ببدء العمل.' : 'Please wait until the manager allows you to start working.');
  $('#welcomePanel').hidden = false;
  $('.page-intro').hidden = true;
}

async function verifyManager(session) {
  actorName = session?.user?.email || '';
  if (!session?.user) {
    showLogin();
    return;
  }
  showLogin(t('signedIn'));
  try {
    const { data, error } = await supabase.rpc('is_admin');
    if (error) throw error;
    if (data !== true) {
      $('#signOut').hidden = false;
      const mine = await supabase.rpc('get_my_employee');
      if (!mine.error && mine.data) { showWelcome(mine.data); return; }
      setLoginMessage(t('notAdmin'), true);
      return;
    }
    setLoginMessage('');
    showDashboard();
    await refreshAll();
  } catch (error) {
    $('#signOut').hidden = false;
    setLoginMessage(t('authUnavailable'), true);
    if (import.meta.env.DEV) console.error('Manager authorization check failed:', error?.message || error);
  }
}

function safeNumber(value, decimals = 0) {
  if (value == null || value === '') return '—';
  const n = Number(value);
  return Number.isFinite(n) ? new Intl.NumberFormat(language === 'ar' ? 'ar-EG' : 'en-US', { maximumFractionDigits: decimals }).format(n) : '—';
}

function vehicleLabel(vehicle) {
  const brand = vehicle[`brand_${language}`] || vehicle.brand || '';
  const model = vehicle[`model_${language}`] || vehicle.model || '';
  const trim = vehicle[`trim_${language}`] || '';
  return [brand, model, trim].filter(Boolean).join(' ');
}

function statusLabel(status) {
  const labels = {
    available: language === 'ar' ? 'متاحة' : 'Available',
    reserved: language === 'ar' ? 'محجوزة' : 'Reserved',
    sold: language === 'ar' ? 'مباعة' : 'Sold',
  };
  return labels[status] || status;
}

let sortKey = 'manual';
let sortDir = 'asc';
let pendingSite = false;
const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text != null) node.textContent = text; return node; };

function viewState() {
  return {
    search: $('#adminSearch').value, status: $('#statusFilter').value, condition: $('#conditionFilter').value,
    visibility: $('#visibilityFilter').value, from: $('#dateFrom').value, to: $('#dateTo').value, language,
  };
}

function visibleVehicles() {
  return sortVehicles(filterVehicles(vehicles, viewState()), sortKey, sortDir, language);
}

function renderSortBar() {
  $$('#sortBar [data-sort]').forEach((button) => {
    const active = button.dataset.sort === sortKey;
    button.classList.toggle('is-active', active);
    const base = button.dataset[language];
    button.textContent = active && sortKey !== 'manual' ? `${base} ${sortDir === 'asc' ? '▲' : '▼'}` : base;
    button.setAttribute('aria-pressed', String(active));
  });
}

function renderVehicleStats() {
  const s = summarizeVehicles(vehicles);
  const box = $('#vehicleStats'); box.replaceChildren();
  const items = language === 'ar'
    ? [['الإجمالي', s.total], ['متاحة', s.available], ['محجوزة', s.reserved], ['مباعة', s.sold], ['مخفية', s.hidden]]
    : [['Total', s.total], ['Available', s.available], ['Reserved', s.reserved], ['Sold', s.sold], ['Hidden', s.hidden]];
  for (const [label, value] of items) { const chip = el('div', 'vstat'); chip.append(el('b', null, safeNumber(value)), el('span', null, label)); box.append(chip); }
}

function renderPublishBar() {
  $$('[data-publish-bar]').forEach((bar) => { bar.hidden = !pendingSite; });
}

function vehicleCard(vehicle, index, list, canReorder) {
  const card = el('article', `vcard${vehicle.is_pinned ? ' is-pinned' : ''}${isNewVehicle(vehicle) ? ' is-new' : ''}${vehicle.is_published ? '' : ' is-hidden'}${vehicle.is_archived ? ' is-archived' : ''}`);
  const media = el('div', 'vcard-media');
  const cover = vehicle.images?.[0];
  if (cover) { const img = el('img'); img.src = cover; img.alt = ''; img.loading = 'lazy'; media.append(img); }
  else media.append(el('span', 'vcard-noimg', language === 'ar' ? 'بدون صورة' : 'No photo'));
  const badges = el('div', 'vcard-badges');
  if (isNewVehicle(vehicle)) badges.append(el('span', 'vbadge vbadge-new', 'NEW'));
  if (vehicle.is_pinned) badges.append(el('span', 'vbadge vbadge-pin', language === 'ar' ? '📌 مثبتة' : '📌 Pinned'));
  media.append(badges);
  const statusBadge = el('span', `vbadge vstatus vstatus-${vehicle.status}`, statusLabel(vehicle.status));
  media.append(statusBadge);
  if (!vehicle.is_published) media.append(el('span', 'vbadge vbadge-hidden', language === 'ar' ? 'مخفية' : 'Hidden'));
  if (vehicle.is_archived) media.append(el('span', 'vbadge vbadge-hidden', language === 'ar' ? 'مؤرشفة' : 'Archived'));

  const body = el('div', 'vcard-body');
  body.append(el('h3', 'vcard-title', vehicleLabel(vehicle) || vehicle.slug));
  const meta = [vehicle.year, vehicle.mileage_km != null ? `${safeNumber(vehicle.mileage_km)} ${language === 'ar' ? 'كم' : 'km'}` : (vehicle.condition === 'new' ? (language === 'ar' ? 'جديدة' : 'New') : ''), vehicle.condition === 'used' ? (language === 'ar' ? 'مستعملة' : 'Used') : ''].filter(Boolean).map((v) => (typeof v === 'number' ? safeNumber(v).replace(/[٬,]/g, '') : v));
  body.append(el('p', 'vcard-meta', meta.join(' · ')));
  const priceBox = el('div', 'vcard-price');
  const fin = finalPrice(vehicle); const cur = language === 'ar' ? 'ج.م' : 'EGP';
  if (fin == null) priceBox.append(el('b', null, language === 'ar' ? 'حسب الاستفسار' : 'On request'));
  else {
    priceBox.append(el('b', null, `${safeNumber(fin)} ${cur}`));
    if (Number(vehicle.discount_egp) > 0) priceBox.append(el('s', null, `${safeNumber(vehicle.price_egp)} ${cur}`));
  }
  body.append(priceBox);
  if (isNewVehicle(vehicle)) body.append(el('small', 'vcard-newleft', language === 'ar' ? `علامة NEW متبقي لها ${safeNumber(newDaysLeft(vehicle))} يوم` : `NEW badge: ${newDaysLeft(vehicle)} day(s) left`));

  const status = el('select', 'small-select');
  status.setAttribute('aria-label', language === 'ar' ? 'تغيير الحالة' : 'Change status');
  for (const s of ['available', 'reserved', 'sold']) { const o = el('option', null, statusLabel(s)); o.value = s; o.selected = vehicle.status === s; status.append(o); }
  status.addEventListener('change', () => updateStatus(vehicle.id, status.value, status));

  const A = language === 'ar';
  const mk = (label, handler, cls = '', title = '', disabled = false) => { const b = el('button', `small-action ${cls}`.trim(), label); b.type = 'button'; if (title) b.title = title; b.disabled = disabled; b.addEventListener('click', handler); return b; };
  const primary = el('div', 'vcard-actions');
  primary.append(mk(A ? 'تعديل' : 'Edit', () => openVehicleDialog(vehicle), 'act-edit'), status);
  const more = el('div', 'vcard-actions vcard-more');
  more.append(
    mk(A ? 'نسخ الإعلان' : 'Copy listing', () => duplicateVehicle(vehicle)),
    mk(vehicle.is_published ? (A ? 'إخفاء' : 'Hide') : (A ? 'إظهار' : 'Show'), () => patchVehicle(vehicle, { is_published: !vehicle.is_published })),
    mk(vehicle.is_pinned ? (A ? 'إلغاء التثبيت' : 'Unpin') : (A ? 'تثبيت بالأعلى' : 'Pin to top'), () => patchVehicle(vehicle, { is_pinned: !vehicle.is_pinned })),
  );
  if (isNewVehicle(vehicle)) more.append(mk(A ? 'إزالة NEW' : 'Remove NEW', () => patchVehicle(vehicle, { new_until: null })));
  more.append(vehicle.is_archived
    ? mk(A ? 'استرجاع' : 'Restore', () => patchVehicle(vehicle, { is_archived: false }))
    : mk(A ? 'أرشفة' : 'Archive', () => patchVehicle(vehicle, { is_archived: true })));
  if (vehicle.is_archived) more.append(mk(A ? 'حذف نهائي' : 'Delete', () => deleteVehicle(vehicle), 'danger'));
  const orderRow = el('div', 'vcard-order');
  orderRow.append(el('span', 'order-position', `#${safeNumber(index + 1)}`));
  for (const [to, label, glyph] of [['top', t('moveTop'), '⤒'], ['up', t('moveUp'), '▲'], ['down', t('moveDown'), '▼']]) {
    const b = mk(to === 'top' ? `${glyph} ${label}` : glyph, () => moveVehicle(vehicle, to), `order-btn order-${to}`, canReorder ? label : t('orderHint'), !canReorder);
    b.setAttribute('aria-label', label); orderRow.append(b);
  }
  body.append(primary, more, orderRow);
  card.append(media, body);
  return card;
}

function renderInventory() {
  renderSortBar(); renderVehicleStats(); renderPublishBar();
  const grid = $('#vehicleGrid'); grid.replaceChildren();
  const list = visibleVehicles();
  $('#inventoryEmpty').hidden = list.length > 0;
  const state = viewState();
  const canReorder = sortKey === 'manual' && sortDir === 'asc' && !state.search && !state.status && !state.condition && !state.from && !state.to && state.visibility === 'active';
  list.forEach((vehicle, index) => grid.append(vehicleCard(vehicle, index, list, canReorder)));
}

async function moveVehicle(vehicle, to) {
  const shown = visibleVehicles().map((item) => item.id);
  const nextShown = moveInOrder(shown, vehicle.id, to);
  if (nextShown.join() === shown.join()) return;
  const rest = manualOrderIds(vehicles).filter((id) => !nextShown.includes(id));
  const next = [...nextShown, ...rest];
  const previous = vehicles;
  vehicles = vehicles.map((item) => ({ ...item, display_order: next.indexOf(item.id) + 1 }));
  renderInventory();
  try {
    await saveVehicleOrder(next);
    await refreshPending();
    setDashboardMessage(t('orderSaved'));
  } catch (error) {
    vehicles = previous;
    renderInventory();
    setDashboardMessage(t('orderError'), true);
    if (import.meta.env.DEV) console.error('Vehicle order save failed:', error?.message || error);
  }
}

async function refreshPending() {
  const { data, error } = await supabase.from('site_meta').select('last_change_at,last_published_at').eq('id', 1).maybeSingle();
  if (error || !data) { pendingSite = false; renderPublishBar(); return; }
  pendingSite = !data.last_published_at || Date.parse(data.last_change_at) > Date.parse(data.last_published_at);
  renderPublishBar();
}

async function publishSite() {
  const buttons = $$('[data-publish-site]'); buttons.forEach((b) => { b.disabled = true; });
  setDashboardMessage(language === 'ar' ? 'جارٍ تحديث الموقع…' : 'Updating the website…');
  try {
    const { error } = await supabase.rpc('publish_site');
    if (error) throw error;
    await refreshPending();
    setDashboardMessage(language === 'ar' ? 'تم تحديث الموقع ✓ التغييرات ظاهرة الآن للعملاء.' : 'Website updated ✓ Changes are now live for customers.');
  } catch (error) {
    setDashboardMessage(language === 'ar' ? 'تعذّر تحديث الموقع. تأكد من تطبيق ملف 20261125 وصلاحية المدير.' : 'Could not update the website. Apply migration 20261125 and check authorization.', true);
    if (import.meta.env.DEV) console.error('Publish failed:', error?.message || error);
  } finally { buttons.forEach((b) => { b.disabled = false; }); }
}

async function patchVehicle(vehicle, changes) {
  const { error } = await supabase.from('vehicles').update(changes).eq('id', vehicle.id);
  if (error) { setDashboardMessage(t('saveError'), true); return; }
  vehicles = vehicles.map((item) => (item.id === vehicle.id ? { ...item, ...changes } : item));
  renderInventory();
  await refreshPending();
  setDashboardMessage(t('updated'));
}

async function duplicateVehicle(vehicle) {
  const payload = duplicatePayload(vehicle, vehicles.map((item) => item.slug));
  const { data, error } = await supabase.from('vehicles').insert(payload).select('*').single();
  if (error) { setDashboardMessage(t('saveError'), true); return; }
  await refreshAll();
  setDashboardMessage(language === 'ar' ? 'تم نسخ الإعلان كمسودة مخفية. عدّل بياناته ثم أظهره.' : 'Listing copied as a hidden draft. Edit it, then show it.');
  const copy = vehicles.find((item) => item.id === data.id);
  if (copy) openVehicleDialog(copy);
}

async function refreshAll() {
  setDashboardMessage(t('loading'));
  const panelLoads = [employeesPanel.load(), homePanel.loadAll(), dealsPanel.load(), empTxPanel.load()];
  try {
    vehicles = await loadAdminVehicles();
    renderInventory();
    await refreshPending();
    setDashboardMessage(t('ready'));
    void Promise.allSettled(panelLoads).then(() => notifPanel.refresh());
  } catch (error) {
    setDashboardMessage(t('loadError'), true);
    if (import.meta.env.DEV) console.error('Admin data load failed:', error?.message || error);
  }
}

// Native "Choose file / No file chosen" text follows the browser language, so each file input gets an Arabic/English label.
function fileInputLabels(input) {
  const multiple = input.multiple;
  return language === 'ar'
    ? { button: multiple ? 'اختر ملفات' : 'اختر ملفًا', none: 'لم يتم اختيار ملف', many: (n) => `${n} ملفات مختارة` }
    : { button: multiple ? 'Choose files' : 'Choose file', none: 'No file chosen', many: (n) => `${n} files selected` };
}
function refreshFileInputs() {
  $$('input[type="file"]').forEach((input) => {
    if (!input.dataset.enhanced) {
      input.dataset.enhanced = '1';
      input.classList.add('native-file');
      const button = document.createElement('span'); button.className = 'file-btn';
      const name = document.createElement('span'); name.className = 'file-name';
      input.after(button, name);
      input.addEventListener('change', refreshFileInputs);
      input.form?.addEventListener('reset', () => setTimeout(refreshFileInputs, 0));
    }
    const labels = fileInputLabels(input);
    const [button, name] = [input.nextElementSibling, input.nextElementSibling?.nextElementSibling];
    if (button) button.textContent = labels.button;
    const files = input.files ? [...input.files] : [];
    if (name) name.textContent = files.length === 0 ? labels.none : files.length === 1 ? files[0].name : labels.many(files.length);
  });
}

document.addEventListener('click', (event) => { if (event.target.closest?.('#empPhotoRemove, #empIdRemove')) setTimeout(refreshFileInputs, 0); });

const VIEWS = ['home', 'vehicles', 'employees', 'deals'];
function showView(name, { updateHash = true } = {}) {
  const view = VIEWS.includes(name) ? name : 'home';
  $$('[data-view-panel]').forEach((node) => { node.hidden = node.dataset.viewPanel !== view; });
  $$('.sidebar-nav a[data-view]').forEach((link) => link.classList.toggle('is-active', link.dataset.view === view));
  if (updateHash && location.hash !== `#${view}`) history.replaceState(null, '', `#${view}`);
  window.scrollTo({ top: 0 });
}

async function updateStatus(id, status, select) {
  select.disabled = true;
  const { error } = await supabase.from('vehicles').update({ status }).eq('id', id);
  select.disabled = false;
  if (error) { setDashboardMessage(t('statusError'), true); await refreshAll(); return; }
  setDashboardMessage(t('statusSaved'));
  void homePanel.loadAll();
  await Promise.allSettled([loadAdminVehicles().then((data) => { vehicles = data; renderInventory(); }), refreshPending()]);
}

function slugify(value) {
  return String(value || '').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 72);
}

function lines(value) {
  return String(value || '').split(/\r?\n/).map((item) => item.trim()).filter(Boolean).slice(0, 100);
}

function optionalNumber(value) {
  if (value == null || String(value).trim() === '') return null;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) throw new Error('invalid number');
  return number;
}

function optionalInteger(value) {
  const number = optionalNumber(value);
  if (number != null && !Number.isInteger(number)) throw new Error('invalid number');
  return number;
}

function parseSpecifications(value) {
  if (!value.trim()) return {};
  const parsed = JSON.parse(value);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object');
  const entries = Object.entries(parsed);
  if (entries.length > 50 || entries.some(([key, val]) => !key.trim() || key.length > 100 || !['string', 'number', 'boolean'].includes(typeof val) || String(val).length > 500)) throw new Error('invalid specification values');
  return parsed;
}

function setFormValue(form, name, value) {
  const field = form.elements.namedItem(name);
  if (!field) return;
  if (field.type === 'checkbox') field.checked = Boolean(value);
  else if (field.type !== 'file') field.value = value == null ? '' : String(value);
}

function openVehicleDialog(vehicle = null) {
  currentVehicleId = vehicle?.id || null;
  imagesInEditor = vehicle ? [...(vehicle.vehicle_images || [])].sort((a, b) => Number(a.sort_order) - Number(b.sort_order)) : [];
  const form = $('#vehicleForm');
  form.reset();
  for (const element of $$('[name]', form)) {
    if (element.type === 'checkbox') element.checked = element.name === 'cash_available' || element.name === 'is_published';
  }
  setFormValue(form, 'id', vehicle?.id || '');
  if (vehicle) {
    for (const key of ['slug','brand_ar','brand_en','model_ar','model_en','trim_ar','trim_en','year','price_egp','mileage_km','status','is_published','engine_ar','engine_en','transmission','fuel','color_ar','color_en','interior_color_ar','interior_color_en','body_condition_ar','body_condition_en','description_ar','description_en','cash_available','installment_available','down_payment','remaining_amount','installment_months','installment_amount','installment_notes_ar','installment_notes_en','condition','cylinders','drivetrain','paint_condition_ar','paint_condition_en','interior_condition_ar','interior_condition_en','vin','engine_number','private_notes','instant_price_egp','discount_egp','offer_ar','offer_en','trade_in_available','instant_delivery','headline_ar','headline_en','terms_ar','terms_en','video_url']) setFormValue(form, key, vehicle[key]);
    setFormValue(form, 'extra_features_ar', (vehicle.extra_features_ar || []).join('\n'));
    setFormValue(form, 'extra_features_en', (vehicle.extra_features_en || []).join('\n'));
    setFormValue(form, 'features_ar', (vehicle.features_ar || []).join('\n'));
    setFormValue(form, 'features_en', (vehicle.features_en || []).join('\n'));
    setFormValue(form, 'specifications', JSON.stringify(vehicle.specifications || {}, null, 2));
  }
  $('#videoFile').value = ''; $('#removeVideo').checked = false;
  $('#removeVideoRow').hidden = !vehicle?.video_path;
  refreshFileInputs();
  const info = $('#newBadgeInfo');
  if (vehicle) info.textContent = isNewVehicle(vehicle) ? (language === 'ar' ? `العلامة ظاهرة حاليًا، متبقي ${newDaysLeft(vehicle)} يوم.` : `Badge is showing, ${newDaysLeft(vehicle)} day(s) left.`) : (language === 'ar' ? 'لا توجد علامة NEW حاليًا.' : 'No NEW badge right now.');
  else { setFormValue(form, 'new_days', 30); info.textContent = language === 'ar' ? 'السيارة الجديدة تأخذ علامة NEW لمدة 30 يومًا تلقائيًا ويمكنك تغيير المدة.' : 'New cars get a NEW badge for 30 days by default; you can change it.'; }
  $('#vehicleDialog').showModal();
  applyLanguage();
}

function imageUrl(image) {
  if (!image?.storage_path) return '';
  return supabase.storage.from('vehicle-images').getPublicUrl(image.storage_path).data?.publicUrl || '';
}

function renderPhotoList() {
  const list = $('#photoList');
  if (!list) return;
  list.replaceChildren();
  imagesInEditor.forEach((image, index) => {
    const card = document.createElement('article'); card.className = 'photo-item';
    const img = document.createElement('img'); img.src = imageUrl(image); img.alt = language === 'ar' ? (image.alt_ar || '') : (image.alt_en || ''); img.loading = 'lazy';
    const caption = document.createElement('div'); caption.className = 'photo-caption'; caption.textContent = image.is_primary ? t('primary') : `${language === 'ar' ? 'صورة' : 'Image'} ${index + 1}`;
    const actions = document.createElement('div'); actions.className = 'photo-actions';
    const primary = document.createElement('button'); primary.type = 'button'; primary.textContent = t('setPrimary'); primary.setAttribute('aria-pressed', String(Boolean(image.is_primary))); primary.addEventListener('click', () => setPrimaryImage(image));
    const up = document.createElement('button'); up.type = 'button'; up.textContent = t('moveUp'); up.disabled = index === 0; up.addEventListener('click', () => moveImage(index, -1));
    const down = document.createElement('button'); down.type = 'button'; down.textContent = t('moveDown'); down.disabled = index === imagesInEditor.length - 1; down.addEventListener('click', () => moveImage(index, 1));
    const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = t('remove'); remove.className = 'danger'; remove.addEventListener('click', () => removeImage(image));
    actions.append(primary, up, down, remove); card.append(img, caption, actions); list.append(card);
  });
}

async function persistPhotoOrder() {
  for (const [index, image] of imagesInEditor.entries()) {
    if (!image.id) continue;
    const { error } = await supabase.from('vehicle_images').update({ sort_order: index }).eq('id', image.id);
    if (error) throw error;
  }
}

async function moveImage(index, shift) {
  const target = index + shift;
  if (target < 0 || target >= imagesInEditor.length) return;
  [imagesInEditor[index], imagesInEditor[target]] = [imagesInEditor[target], imagesInEditor[index]];
  try {
    await persistPhotoOrder();
    setVehicleMessage(t('imageOrder'));
  } catch {
    setVehicleMessage(t('imageError'), true);
  }
  renderPhotoList();
}

async function setPrimaryImage(image) {
  if (!image.id) return;
  const { error } = await supabase.rpc('set_primary_vehicle_image', { p_image_id: image.id });
  if (error) { setVehicleMessage(t('imageError'), true); return; }
  imagesInEditor = imagesInEditor.map((item) => ({ ...item, is_primary: item.id === image.id }));
  renderPhotoList();
  setVehicleMessage(t('primarySaved'));
}

async function removeImage(image) {
  if (!image.id || !currentVehicleId) return;
  const { error: storageError } = await supabase.storage.from('vehicle-images').remove([image.storage_path]);
  if (storageError) { setVehicleMessage(t('imageError'), true); return; }
  const { error } = await supabase.from('vehicle_images').delete().eq('id', image.id);
  if (error) { setVehicleMessage(t('imageError'), true); return; }
  imagesInEditor = imagesInEditor.filter((item) => item.id !== image.id);
  if (image.is_primary && imagesInEditor[0]) {
    const { error: primaryError } = await supabase.rpc('set_primary_vehicle_image', { p_image_id: imagesInEditor[0].id });
    if (!primaryError) imagesInEditor = imagesInEditor.map((item, index) => ({ ...item, is_primary: index === 0 }));
  }
  try { await persistPhotoOrder(); } catch { setVehicleMessage(t('imageError'), true); renderPhotoList(); return; }
  renderPhotoList();
  setVehicleMessage(t('imageDeleted'));
}

const EXTENSION = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif' };
async function uploadNewPhotos(vehicle) {
  const input = $('#photoFiles');
  const files = [...(input.files || [])];
  if (!files.length) return;
  if (files.some((file) => !EXTENSION[file.type] || file.size > 10 * 1024 * 1024)) throw new Error('unsupported image');
  let nextOrder = imagesInEditor.reduce((max, item) => Math.max(max, Number(item.sort_order) + 1), 0);
  for (const [index, file] of files.entries()) {
    const path = `vehicles/${vehicle.id}/${crypto.randomUUID()}.${EXTENSION[file.type]}`;
    const { error: uploadError } = await supabase.storage.from('vehicle-images').upload(path, file, {
      cacheControl: '3600', contentType: file.type, upsert: false,
    });
    if (uploadError) throw uploadError;
    const isPrimary = imagesInEditor.length === 0 && index === 0;
    const altBase = vehicle.brand_en && vehicle.model_en ? `${vehicle.brand_en} ${vehicle.model_en}` : vehicle.slug;
    const { data, error } = await supabase.from('vehicle_images').insert({
      vehicle_id: vehicle.id,
      storage_path: path,
      alt_ar: [vehicle.brand_ar, vehicle.model_ar].filter(Boolean).join(' '),
      alt_en: altBase,
      sort_order: nextOrder++,
      is_primary: isPrimary,
    }).select('*').single();
    if (error) {
      await supabase.storage.from('vehicle-images').remove([path]);
      throw error;
    }
    imagesInEditor.push(data);
    if (typeof DataTransfer !== 'undefined') {
      const transfer = new DataTransfer();
      files.slice(index + 1).forEach((remainingFile) => transfer.items.add(remainingFile));
      input.files = transfer.files;
    }
  }
  input.value = '';
  await persistPhotoOrder();
  renderPhotoList();
}

const TEXT_FIELDS = ['paint_condition_ar', 'paint_condition_en', 'interior_condition_ar', 'interior_condition_en', 'vin', 'engine_number', 'private_notes', 'offer_ar', 'offer_en', 'headline_ar', 'headline_en', 'terms_ar', 'terms_en'];
function extraPayload(data) {
  const out = {};
  for (const key of TEXT_FIELDS) out[key] = String(data.get(key) || '').trim() || null;
  out.condition = String(data.get('condition') || '') || null;
  out.drivetrain = String(data.get('drivetrain') || '') || null;
  out.cylinders = optionalInteger(data.get('cylinders'));
  out.instant_price_egp = optionalNumber(data.get('instant_price_egp'));
  out.discount_egp = optionalNumber(data.get('discount_egp'));
  out.trade_in_available = data.get('trade_in_available') === 'on';
  out.instant_delivery = data.get('instant_delivery') === 'on';
  out.extra_features_ar = lines(data.get('extra_features_ar'));
  out.extra_features_en = lines(data.get('extra_features_en'));
  const video = String(data.get('video_url') || '').trim();
  if (video && !/^https:\/\/[^\s]{3,500}$/.test(video)) throw new Error('badVideo');
  out.video_url = video || null;
  const until = newUntilFromDays(data.get('new_days'));
  if (until !== undefined) out.new_until = until;
  return out;
}

function formPayload(form) {
  const data = new FormData(form);
  const brandAr = String(data.get('brand_ar') || '').trim();
  const brandEn = String(data.get('brand_en') || '').trim();
  const modelAr = String(data.get('model_ar') || '').trim();
  const modelEn = String(data.get('model_en') || '').trim();
  const year = Number(data.get('year'));
  if (!brandAr || !brandEn || !modelAr || !modelEn || !Number.isInteger(year) || year < 1886 || year > 2100) throw new Error('required');
  const rawSlug = String(data.get('slug') || '').trim() || [year, slugify(brandEn), slugify(modelEn), crypto.randomUUID().slice(0, 8)].filter(Boolean).join('-');
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(rawSlug)) throw new Error('badSlug');
  let specifications;
  try { specifications = parseSpecifications(String(data.get('specifications') || '')); }
  catch { throw new Error('badSpecs'); }

  return {
    slug: rawSlug,
    brand: brandEn || brandAr,
    brand_ar: brandAr,
    brand_en: brandEn,
    model: modelEn || modelAr,
    model_ar: modelAr,
    model_en: modelEn,
    trim_ar: String(data.get('trim_ar') || '').trim() || null,
    trim_en: String(data.get('trim_en') || '').trim() || null,
    year,
    price_egp: optionalNumber(data.get('price_egp')),
    mileage_km: optionalInteger(data.get('mileage_km')),
    status: String(data.get('status') || 'available'),
    is_published: data.get('is_published') === 'on',
    engine_ar: String(data.get('engine_ar') || '').trim() || null,
    engine_en: String(data.get('engine_en') || '').trim() || null,
    transmission: String(data.get('transmission') || '') || null,
    fuel: String(data.get('fuel') || '') || null,
    color_ar: String(data.get('color_ar') || '').trim() || null,
    color_en: String(data.get('color_en') || '').trim() || null,
    interior_color_ar: String(data.get('interior_color_ar') || '').trim() || null,
    interior_color_en: String(data.get('interior_color_en') || '').trim() || null,
    body_condition_ar: String(data.get('body_condition_ar') || '').trim() || null,
    body_condition_en: String(data.get('body_condition_en') || '').trim() || null,
    description_ar: String(data.get('description_ar') || '').trim() || null,
    description_en: String(data.get('description_en') || '').trim() || null,
    cash_available: data.get('cash_available') === 'on',
    installment_available: data.get('installment_available') === 'on',
    down_payment: optionalNumber(data.get('down_payment')),
    remaining_amount: optionalNumber(data.get('remaining_amount')),
    installment_months: optionalInteger(data.get('installment_months')),
    installment_amount: optionalNumber(data.get('installment_amount')),
    installment_notes_ar: String(data.get('installment_notes_ar') || '').trim() || null,
    installment_notes_en: String(data.get('installment_notes_en') || '').trim() || null,
    features_ar: lines(data.get('features_ar')),
    features_en: lines(data.get('features_en')),
    specifications,
    ...extraPayload(data),
  };
}

async function saveVehicle(event) {
  event.preventDefault();
  if (isSaving) return;
  const saveButton = $('#saveVehicle');
  isSaving = true; saveButton.disabled = true; setVehicleMessage('');
  let phase = 'save';
  try {
    const payload = formPayload(event.currentTarget);
    const id = String(new FormData(event.currentTarget).get('id') || '');
    let saved;
    if (id) {
      const { data, error } = await supabase.from('vehicles').update(payload).eq('id', id).select('*').single();
      if (error) throw error;
      saved = data;
    } else {
      const { data, error } = await supabase.from('vehicles').insert(payload).select('*').single();
      if (error) throw error;
      saved = data;
    }
    setFormValue(event.currentTarget, 'id', saved.id);
    currentVehicleId = saved.id;
    imagesInEditor = [...(await (async () => {
      const { data, error } = await supabase.from('vehicle_images').select('*').eq('vehicle_id', saved.id).order('sort_order');
      if (error) throw error;
      return data || [];
    })())];
    phase = 'photos';
    await uploadNewPhotos(saved);
    phase = 'video';
    await handleVideo(saved);
    await refreshAll();
    $('#vehicleDialog').close();
    setDashboardMessage(id ? t('updated') : t('added'));
  } catch (error) {
    const message = error?.message === 'required' ? t('required')
      : error?.message === 'badSlug' ? t('badSlug')
        : error?.message === 'invalid number' ? t('badNumber')
        : error?.message === 'badSpecs' ? t('badSpecs')
          : error?.message === 'badVideo' ? (language === 'ar' ? 'رابط الفيديو يجب أن يبدأ بـ https://' : 'The video link must start with https://')
          : /duplicate key|vehicles_slug_key/i.test(error?.message || '') ? t('duplicateSlug')
            : error?.message === 'badVideoFile' ? (language === 'ar' ? 'ملف الفيديو يجب أن يكون MP4 أو WebM أو MOV وأقل من 50 ميجابايت.' : 'The video must be MP4, WebM or MOV and under 50 MB.')
            : phase === 'video' ? (language === 'ar' ? 'تعذّر رفع الفيديو. تأكد من تشغيل ملف 20261127 وحجم الملف.' : 'Video upload failed. Make sure migration 20261127 was run and check the file size.')
            : phase === 'photos' ? t('imageError') : t('saveError');
    setVehicleMessage(message, true);
    if (import.meta.env.DEV && error?.message) console.error('Vehicle save failed:', error.message);
  } finally {
    isSaving = false; saveButton.disabled = false;
  }
}

const VIDEO_TYPES = { 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' };
const MAX_VIDEO = 50 * 1024 * 1024;
async function handleVideo(vehicle) {
  const file = $('#videoFile').files?.[0] || null;
  const remove = $('#removeVideo').checked;
  if (!file && !remove) return;
  if (file && (!VIDEO_TYPES[file.type] || file.size > MAX_VIDEO || file.size === 0)) throw new Error('badVideoFile');
  let newPath = null;
  if (file) {
    setVehicleMessage(language === 'ar' ? 'جارٍ رفع الفيديو… قد يستغرق دقيقة.' : 'Uploading the video… this may take a minute.');
    newPath = `vehicles/${vehicle.id}/${crypto.randomUUID()}.${VIDEO_TYPES[file.type]}`;
    const { error } = await supabase.storage.from('vehicle-videos').upload(newPath, file, { cacheControl: '3600', contentType: file.type, upsert: false });
    if (error) throw error;
  }
  const { error: updateError } = await supabase.from('vehicles').update({ video_path: newPath }).eq('id', vehicle.id);
  if (updateError) { if (newPath) await supabase.storage.from('vehicle-videos').remove([newPath]); throw updateError; }
  if (vehicle.video_path) await supabase.storage.from('vehicle-videos').remove([vehicle.video_path]);
}

async function deleteVehicle(vehicle) {
  if (!window.confirm(t('confirmDelete', vehicleLabel(vehicle) || vehicle.slug))) return;
  setDashboardMessage(t('deleting'));
  if (vehicle.video_path) await supabase.storage.from('vehicle-videos').remove([vehicle.video_path]);
  const paths = (vehicle.vehicle_images || []).map((image) => image.storage_path).filter(Boolean);
  if (paths.length) {
    const { error: storageError } = await supabase.storage.from('vehicle-images').remove(paths);
    if (storageError) { setDashboardMessage(t('loadError'), true); return; }
  }
  const { error } = await supabase.from('vehicles').delete().eq('id', vehicle.id);
  if (error) { setDashboardMessage(t('loadError'), true); return; }
  await refreshAll();
  setDashboardMessage(t('deleted'));
}

async function signIn(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = $('#loginButton');
  button.disabled = true; setLoginMessage('');
  try {
    const email = String(new FormData(form).get('email') || '').trim();
    const password = String(new FormData(form).get('password') || '');
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    await verifyManager(data.session);
  } catch (error) {
    setLoginMessage(t('invalidLogin'), true);
    if (import.meta.env.DEV && error?.message) console.error('Manager sign-in failed:', error.message);
  } finally {
    button.disabled = false;
  }
}

async function signOut() {
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) { setNotice(t('signOutError'), 'error'); return; }
  setNotice('', '');
  showLogin();
}

function bindEvents() {
  $('#languageToggle').addEventListener('click', () => {
    language = language === 'ar' ? 'en' : 'ar';
    try { localStorage.setItem('alhana-static-lang', language); } catch { /* optional preference */ }
    applyLanguage();
  });
  $('#loginForm').addEventListener('submit', signIn);
  $('#signOut').addEventListener('click', signOut);
  $$('.sidebar-nav a[data-view]').forEach((link) => link.addEventListener('click', (event) => { event.preventDefault(); showView(link.dataset.view); }));
  $$('[data-goto]').forEach((button) => button.addEventListener('click', () => { showView(button.dataset.goto); $(`#${button.dataset.then}`)?.click(); }));
  window.addEventListener('hashchange', () => { if (!$('#dashboard').hidden) showView(location.hash.slice(1), { updateHash: false }); });
  $('#addVehicle').addEventListener('click', () => openVehicleDialog());
  $('#vehicleForm').addEventListener('submit', saveVehicle);
  $('#closeDialog').addEventListener('click', () => $('#vehicleDialog').close());
  $('#cancelVehicle').addEventListener('click', () => $('#vehicleDialog').close());
  ['#adminSearch', '#statusFilter', '#conditionFilter', '#visibilityFilter', '#dateFrom', '#dateTo'].forEach((id) => $(id).addEventListener(id === '#adminSearch' ? 'input' : 'change', renderInventory));
  $$('[data-publish-site]').forEach((b) => b.addEventListener('click', publishSite));
  $$('#sortBar [data-sort]').forEach((button) => button.addEventListener('click', () => {
    const key = button.dataset.sort;
    if (key === sortKey) sortDir = sortDir === 'asc' ? 'desc' : 'asc';
    else { sortKey = key; sortDir = key === 'date' || key === 'year' ? 'desc' : 'asc'; }
    renderInventory();
  }));
}

bindEvents();
applyLanguage();

if (!SUPABASE_CONFIGURED) {
  const message = CONFIG_ERROR ? t('configError') : t('notConfigured');
  setNotice(message, 'error');
  $$('#loginForm input, #loginForm button').forEach((field) => { field.disabled = true; });
  setLoginMessage(message, true);
} else {
  setNotice('');
  supabase.auth.getSession().then(({ data, error }) => {
    if (error) { showLogin(t('authUnavailable')); return; }
    void verifyManager(data.session);
  }).catch(() => showLogin(t('authUnavailable')));
  const { data: authSubscription } = supabase.auth.onAuthStateChange((_event, session) => {
    window.setTimeout(() => { void verifyManager(session); }, 0);
  });
  window.addEventListener('pagehide', () => authSubscription.subscription.unsubscribe(), { once: true });
}
