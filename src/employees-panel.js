// Manager-only employee management panel (real data, stored in Supabase; see migration 20261123000000).
import {
  EMPLOYEE_ROLES, EMPLOYEE_STATUSES, PERMISSION_GROUPS, roleLabel, roleDefaultPermissions, normalizePermissions,
  validateEmployeeInput, validateImageFile, imageErrorMessage, filterEmployees, summarizeEmployees, formatMoney,
  GENDERS, displayTitle, ACTIVITY_LABELS,
} from './lib/employee-logic.js';
import { loadEmployees, saveEmployee, deleteEmployee, setEmployeeStatus, patchEmployee, loadActivity, sendPasswordReset, signedFileUrl, DuplicateCodeError } from './lib/employees.js';

const TEXT = {
  ar: {
    add: 'إضافة موظف', edit: 'تعديل بيانات الموظف', all: 'كل الأدوار', allStatus: 'كل الحالات',
    total: 'عدد الموظفين', active: 'نشطون', inactive: 'غير نشطين', payroll: 'إجمالي المرتبات الشهرية (للنشطين)',
    code: 'الكود', salary: 'المرتب', workPhone: 'الشغل', privatePhone: 'الخاص',
    editBtn: 'تعديل', suspend: 'إيقاف', reactivate: 'تفعيل', remove: 'حذف', viewId: 'عرض البطاقة',
    loading: 'جارٍ تحميل الموظفين…', loadError: 'تعذر تحميل الموظفين. تأكد من تشغيل ملف قاعدة البيانات الجديد في Supabase.',
    saving: 'جارٍ الحفظ…', saved: 'تم حفظ بيانات الموظف.', created: 'تمت إضافة الموظف.', deleted: 'تم حذف الموظف.',
    statusChanged: 'تم تحديث حالة الموظف.', saveError: 'تعذر حفظ الموظف. حاول مرة أخرى.',
    dupCode: 'هذا الكود مستخدم لموظف آخر. اكتب كودًا مختلفًا أو اتركه فارغًا ليُولَّد تلقائيًا.',
    fixErrors: 'راجع الحقول المعلّمة بالأحمر.',
    confirmDelete: (n) => `هل تريد حذف «${n}» نهائيًا مع صورته وبطاقته؟ لا يمكن التراجع.`,
    confirmStatus: (n, to) => `${to === 'active' ? 'تفعيل' : 'إيقاف'} «${n}»؟`,
    noPhoto: 'بدون صورة', idMissing: 'لم تُرفع صورة بطاقة', hired: 'تاريخ التعيين',
    permCount: (a, b) => `${a} من ${b} إذن`, hint: 'الأذونات',
    profile: 'عرض الملف', perms: 'تعديل الصلاحيات', role: 'تغيير الدور', reset: 'إعادة تعيين كلمة المرور', archive: 'أرشفة', restore: 'استرجاع',
    confirmArchive: (n) => `أرشفة «${n}»؟ سيختفي من القائمة الحالية ومن الموقع.`, resetSent: 'تم إرسال رابط تغيير كلمة المرور إلى بريد الموظف.', resetError: 'تعذر إرسال الرابط. تأكد من البريد وإعدادات Supabase.',
    archived: 'تمت الأرشفة.', restored: 'تم الاسترجاع.', department: 'القسم', hours: 'مواعيد العمل', gender: 'النوع', loginEmail: 'بريد الدخول', onSite: 'يظهر في الموقع', noLog: 'لا يوجد نشاط مسجل.', logError: 'تعذر تحميل السجل.', address: 'العنوان', nid: 'الرقم القومي', emergency: 'للطوارئ',
  },
  en: {
    add: 'Add employee', edit: 'Edit employee', all: 'All roles', allStatus: 'All statuses',
    total: 'Employees', active: 'Active', inactive: 'Inactive', payroll: 'Monthly payroll (active staff)',
    code: 'Code', salary: 'Salary', workPhone: 'Work', privatePhone: 'Private',
    editBtn: 'Edit', suspend: 'Suspend', reactivate: 'Activate', remove: 'Delete', viewId: 'View ID card',
    loading: 'Loading employees…', loadError: 'Could not load employees. Make sure the new database file was run in Supabase.',
    saving: 'Saving…', saved: 'Employee saved.', created: 'Employee added.', deleted: 'Employee deleted.',
    statusChanged: 'Employee status updated.', saveError: 'Could not save the employee. Please try again.',
    dupCode: 'This code belongs to another employee. Type a different code or leave it empty to auto-generate.',
    fixErrors: 'Please check the fields marked in red.',
    confirmDelete: (n) => `Permanently delete “${n}” with their photo and ID card? This cannot be undone.`,
    confirmStatus: (n, to) => `${to === 'active' ? 'Activate' : 'Suspend'} “${n}”?`,
    noPhoto: 'No photo', idMissing: 'No ID card uploaded', hired: 'Hired',
    permCount: (a, b) => `${a} of ${b} permissions`, hint: 'Permissions',
    profile: 'View profile', perms: 'Edit permissions', role: 'Change role', reset: 'Reset password', archive: 'Archive', restore: 'Restore',
    confirmArchive: (n) => `Archive “${n}”? They will disappear from the current list and the website.`, resetSent: 'A password-reset link was e-mailed to the employee.', resetError: 'Could not send the link. Check the e-mail and Supabase settings.',
    archived: 'Archived.', restored: 'Restored.', department: 'Department', hours: 'Work hours', gender: 'Gender', loginEmail: 'Sign-in e-mail', onSite: 'Shown on website', noLog: 'No activity recorded.', logError: 'Could not load the log.', address: 'Address', nid: 'National ID', emergency: 'Emergency',
  },
};

export function initEmployeesPanel({ getLanguage, onChange = () => {} }) {
  const $ = (selector, root = document) => root.querySelector(selector);
  const lang = () => (getLanguage() === 'en' ? 'en' : 'ar');
  const tx = () => TEXT[lang()];

  const list = $('#employeeList');
  const dialog = $('#employeeDialog');
  const form = $('#employeeForm');
  if (!list || !dialog || !form) return { load() {}, render() {}, list: () => [] };

  let employees = [];
  let editing = null;
  let photoFile = null; let idFile = null; let removePhoto = false; let removeId = false;
  let objectUrls = [];
  const urlCache = new Map();

  const say = (message, isError = false) => {
    const node = $('#employeesMessage');
    node.textContent = message || '';
    node.className = `form-message employees-message${isError ? ' error' : message ? ' ok' : ''}`;
  };

  async function urlFor(path) {
    if (!path) return '';
    if (urlCache.has(path)) return urlCache.get(path);
    const url = await signedFileUrl(path);
    if (url) urlCache.set(path, url);
    return url;
  }

  // ---- filters ----
  function fillFilters() {
    const roleSel = $('#employeeRoleFilter'); const statusSel = $('#employeeStatusFilter');
    const roleValue = roleSel.value; const statusValue = statusSel.value;
    roleSel.replaceChildren(new Option(tx().all, ''), ...EMPLOYEE_ROLES.map((r) => new Option(r[lang()], r.id)));
    statusSel.replaceChildren(new Option(tx().allStatus, ''), ...Object.entries(EMPLOYEE_STATUSES).map(([k, v]) => new Option(v[lang()], k)));
    roleSel.value = roleValue; statusSel.value = statusValue;
    const formRole = $('#empRole');
    const keep = formRole.value;
    formRole.replaceChildren(...EMPLOYEE_ROLES.map((r) => new Option(r[lang()], r.id)));
    if (keep) formRole.value = keep;
  }

  // ---- list ----
  function statCard(label, value) {
    const card = document.createElement('article'); card.className = 'metric';
    const span = document.createElement('span'); span.textContent = label;
    const strong = document.createElement('strong'); strong.textContent = value;
    card.append(span, strong); return card;
  }

  function el(tag, className, content) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content != null) node.textContent = content;
    return node;
  }

  function phoneLine(label, number) {
    if (!number) return null;
    const row = el('p', 'employee-line');
    row.append(el('span', 'employee-field-label', label));
    const link = el('a', null, number); link.href = `tel:${number}`; link.dir = 'ltr';
    row.append(link); return row;
  }

  function buildCard(employee) {
    const t = tx();
    const card = el('li', `employee-card${employee.status === 'inactive' ? ' is-inactive' : ''}`);
    const head = el('div', 'employee-card-head');
    const avatar = el('div', 'emp-avatar');
    avatar.textContent = (employee.full_name || '?').trim().charAt(0);
    if (employee.photo_path) {
      urlFor(employee.photo_path).then((url) => {
        if (!url) return;
        const img = document.createElement('img'); img.alt = ''; img.src = url; avatar.replaceChildren(img);
      });
    }
    const title = el('div', 'employee-card-title');
    title.append(el('h4', null, displayTitle(employee.full_name, employee.gender, lang())), el('span', 'employee-sub', [employee.job_title, employee.department, roleLabel(employee.role, lang())].filter(Boolean).join(' · ')));
    const pill = el('span', `employee-status ${employee.status === 'active' ? 'is-active' : 'is-inactive'}`, EMPLOYEE_STATUSES[employee.status]?.[lang()] || employee.status);
    head.append(avatar, title, pill);

    const body = el('div', 'employee-card-details');
    const codeRow = el('p', 'employee-line'); codeRow.append(el('span', 'employee-field-label', t.code)); const code = el('b', 'employee-code', employee.employee_code); code.dir = 'ltr'; codeRow.append(code);
    const salaryRow = el('p', 'employee-line'); salaryRow.append(el('span', 'employee-field-label', t.salary), el('b', null, formatMoney(employee.monthly_salary_egp, lang())));
    body.append(codeRow, salaryRow);
    for (const line of [phoneLine(t.workPhone, employee.work_phone), phoneLine(t.privatePhone, employee.private_phone)]) if (line) body.append(line);
    const perms = normalizePermissions(employee.role, employee.permissions);
    const granted = Object.values(perms).filter(Boolean).length;
    body.append(el('p', 'employee-line employee-perm-count', `${t.hint}: ${t.permCount(granted, Object.keys(perms).length)}`));

    const actions = el('div', 'row-actions employee-actions');
    const button = (label, handler, extra = '') => { const b = el('button', `small-action ${extra}`.trim(), label); b.type = 'button'; b.addEventListener('click', handler); return b; };
    if (employee.show_on_site) body.append(el('p', 'employee-line employee-perm-count', `🌐 ${t.onSite}`));
    actions.append(button(t.profile, () => openProfile(employee)), button(t.editBtn, () => openEditor(employee)));
    actions.append(button(t.perms, () => openEditor(employee, 'perms')), button(t.role, () => openEditor(employee, 'role')));
    if (employee.id_card_path) actions.append(button(t.viewId, async () => { const url = await urlFor(employee.id_card_path); if (url) window.open(url, '_blank', 'noopener'); }));
    if (employee.login_email) actions.append(button(t.reset, () => resetPassword(employee)));
    if (!employee.is_archived) actions.append(button(employee.status === 'active' ? t.suspend : t.reactivate, () => toggleStatus(employee)));
    actions.append(button(employee.is_archived ? t.restore : t.archive, () => toggleArchive(employee)));
    if (employee.is_archived) actions.append(button(t.remove, () => removeEmployee(employee), 'danger'));
    card.append(head, body, actions);
    return card;
  }

  function render() {
    fillFilters();
    const t = tx();
    const summary = summarizeEmployees(employees);
    $('#employeeStats').replaceChildren(
      statCard(t.total, String(summary.total)), statCard(t.active, String(summary.active)),
      statCard(t.inactive, String(summary.inactive)), statCard(t.payroll, formatMoney(summary.monthlyPayroll, lang())),
    );
    const visible = filterEmployees(employees, { search: $('#employeeSearch').value, role: $('#employeeRoleFilter').value, status: $('#employeeStatusFilter').value, archived: $('#employeeArchiveFilter').value === '1' });
    list.replaceChildren(...visible.map(buildCard));
    $('#employeesEmpty').hidden = visible.length > 0;
  }

  async function load() {
    say(tx().loading);
    try { employees = await loadEmployees(); say(''); render(); }
    catch (error) { say(tx().loadError, true); if (import.meta.env?.DEV) console.error(error); }
  }

  // ---- actions ----
  async function toggleStatus(employee) {
    const to = employee.status === 'active' ? 'inactive' : 'active';
    if (!window.confirm(tx().confirmStatus(employee.full_name, to))) return;
    try {
      const updated = await setEmployeeStatus(employee.id, to);
      employees = employees.map((e) => (e.id === updated.id ? updated : e)); render(); say(tx().statusChanged); onChange();
    } catch { say(tx().saveError, true); }
  }

  async function removeEmployee(employee) {
    if (!window.confirm(tx().confirmDelete(employee.full_name))) return;
    try { await deleteEmployee(employee); employees = employees.filter((e) => e.id !== employee.id); render(); say(tx().deleted); onChange(); }
    catch { say(tx().saveError, true); }
  }

  async function toggleArchive(employee) {
    const archiving = !employee.is_archived;
    if (archiving && !window.confirm(tx().confirmArchive(employee.full_name))) return;
    try {
      const changes = archiving ? { is_archived: true, status: 'inactive', show_on_site: false } : { is_archived: false };
      const updated = await patchEmployee(employee.id, changes);
      employees = employees.map((e) => (e.id === updated.id ? updated : e)); render(); say(archiving ? tx().archived : tx().restored); onChange();
    } catch { say(tx().saveError, true); }
  }

  async function resetPassword(employee) {
    try { await sendPasswordReset(employee.login_email); say(tx().resetSent); } catch { say(tx().resetError, true); }
  }

  // ---- profile ----
  async function openProfile(employee) {
    const t = tx();
    $('#profileTitle').textContent = displayTitle(employee.full_name, employee.gender, lang());
    const body = $('#profileBody'); body.replaceChildren();
    const rows = [[t.code, employee.employee_code], [t.hint ? (lang() === 'ar' ? 'الدور' : 'Role') : '', roleLabel(employee.role, lang())], [t.department, employee.department], [t.gender, GENDERS[employee.gender]?.[lang()]],
      [t.workPhone, employee.work_phone], [t.privatePhone, employee.private_phone], [t.address, employee.address], [t.nid, employee.national_id_number], [t.hired, employee.hire_date], [t.hours, employee.work_hours],
      [t.loginEmail, employee.login_email], [t.salary, formatMoney(employee.monthly_salary_egp, lang())], [t.emergency, [employee.emergency_contact_name, employee.emergency_contact_phone].filter(Boolean).join(' · ')]];
    for (const [label, value] of rows) { if (!value) continue; const p = el('p', 'employee-line'); p.append(el('span', 'employee-field-label', label), el('b', null, String(value))); body.append(p); }
    const log = $('#profileActivity'); log.replaceChildren(el('li', 'muted', '…'));
    $('#employeeProfile').showModal();
    try {
      const entries = await loadActivity(employee.id);
      log.replaceChildren();
      if (!entries.length) log.append(el('li', 'muted', t.noLog));
      for (const entry of entries) {
        const li = el('li'); const when = new Intl.DateTimeFormat(lang() === 'ar' ? 'ar-EG' : 'en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Cairo' }).format(new Date(entry.created_at));
        li.append(el('span', null, ACTIVITY_LABELS[entry.action]?.[lang()] || entry.action), el('b', 'list-value', when)); log.append(li);
      }
    } catch { log.replaceChildren(el('li', 'muted', t.logError)); }
  }

  // ---- editor ----
  function clearObjectUrls() { objectUrls.forEach((u) => URL.revokeObjectURL(u)); objectUrls = []; }
  function setFieldError(name, message) { const node = $(`[data-error-for="${name}"]`, form); if (node) node.textContent = message || ''; }
  function clearErrors() { form.querySelectorAll('.field-error').forEach((n) => { n.textContent = ''; }); $('#employeeMessage').textContent = ''; }

  function showPhoto(url) {
    const box = $('#empPhotoPreview');
    if (url) { const img = document.createElement('img'); img.alt = ''; img.src = url; box.replaceChildren(img); } else { box.textContent = '👤'; }
    $('#empPhotoRemove').hidden = !url;
  }
  function showId(url) {
    const box = $('#empIdPreview');
    if (url) { const img = document.createElement('img'); img.alt = ''; img.src = url; box.replaceChildren(img); }
    else { const s = document.createElement('span'); s.textContent = tx().idMissing; box.replaceChildren(s); }
    $('#empIdRemove').hidden = !url;
  }

  function renderPermissionChecklist(values) {
    const host = $('#permGroups'); host.replaceChildren();
    for (const group of PERMISSION_GROUPS) {
      const box = el('div', 'perm-group'); box.append(el('h5', null, group.label[lang()]));
      for (const permission of group.permissions) {
        const label = el('label', 'perm-item');
        const input = document.createElement('input'); input.type = 'checkbox'; input.name = `perm:${permission.id}`; input.checked = values[permission.id] === true;
        label.append(input, el('span', null, permission.label[lang()]));
        box.append(label);
      }
      host.append(box);
    }
  }
  const readPermissions = () => Object.fromEntries([...form.querySelectorAll('input[name^="perm:"]')].map((i) => [i.name.slice(5), i.checked]));

  async function openEditor(employee = null, focus = '') {
    editing = employee; photoFile = null; idFile = null; removePhoto = false; removeId = false; clearObjectUrls();
    form.reset(); clearErrors(); fillFilters();
    const set = (name, value) => { if (form.elements[name]) form.elements[name].value = value ?? ''; };
    set('id', employee?.id);
    for (const f of ['department', 'work_hours', 'login_email', 'gender', 'full_name', 'job_title', 'employee_code', 'address', 'work_phone', 'private_phone', 'emergency_contact_name', 'emergency_contact_phone', 'national_id_number', 'hire_date', 'notes']) set(f, employee?.[f]);
    set('monthly_salary_egp', employee?.monthly_salary_egp);
    form.elements.show_on_site.checked = Boolean(employee?.show_on_site);
    set('status', employee?.status || 'active');
    set('role', employee?.role || 'receptionist');
    renderPermissionChecklist(normalizePermissions(form.elements.role.value, employee?.permissions));
    $('#employeeDialogTitle').textContent = employee ? tx().edit : tx().add;
    showPhoto(''); showId('');
    dialog.showModal();
    if (focus === 'perms') $('#permGroups').scrollIntoView({ block: 'start' });
    else if (focus === 'role') form.elements.role.focus();
    else form.elements.full_name.focus();
    if (employee?.photo_path) showPhoto(await urlFor(employee.photo_path));
    if (employee?.id_card_path) showId(await urlFor(employee.id_card_path));
  }

  function closeEditor() { clearObjectUrls(); dialog.close(); }

  function pickImage(input, kind) {
    const file = input.files?.[0] || null;
    if (!file) return;
    if (!validateImageFile(file)) { input.value = ''; $('#employeeMessage').textContent = imageErrorMessage(lang()); return; }
    $('#employeeMessage').textContent = '';
    const url = URL.createObjectURL(file); objectUrls.push(url);
    if (kind === 'photo') { photoFile = file; removePhoto = false; showPhoto(url); } else { idFile = file; removeId = false; showId(url); }
  }

  async function submit(event) {
    event.preventDefault();
    clearErrors();
    const data = Object.fromEntries(new FormData(form).entries());
    delete data.photo; delete data.id_card;
    const result = validateEmployeeInput({ ...data, permissions: readPermissions() }, lang());
    for (const [field, message] of Object.entries(result.errors)) setFieldError(field, message);
    if (!result.ok) { $('#employeeMessage').textContent = tx().fixErrors; form.querySelector('.field-error:not(:empty)')?.closest('label')?.querySelector('input,textarea,select')?.focus(); return; }
    const button = $('#saveEmployee'); button.disabled = true; $('#employeeMessage').textContent = tx().saving;
    try {
      const wasNew = !editing;
      const saved = await saveEmployee({ id: editing?.id || null, payload: result.payload, existing: editing, photoFile, idCardFile: idFile, removePhoto, removeIdCard: removeId });
      employees = wasNew ? [...employees, saved] : employees.map((e) => (e.id === saved.id ? saved : e));
      urlCache.clear(); render(); closeEditor(); say(wasNew ? tx().created : tx().saved); onChange();
    } catch (error) {
      $('#employeeMessage').textContent = error instanceof DuplicateCodeError ? tx().dupCode : tx().saveError;
      if (error instanceof DuplicateCodeError) setFieldError('employee_code', tx().dupCode);
      if (import.meta.env?.DEV) console.error(error);
    } finally { button.disabled = false; }
  }

  // ---- wiring ----
  $('#addEmployee').addEventListener('click', () => openEditor());
  $('#closeEmployeeDialog').addEventListener('click', closeEditor);
  $('#cancelEmployee').addEventListener('click', closeEditor);
  dialog.addEventListener('close', clearObjectUrls);
  form.addEventListener('submit', submit);
  $('#empRole').addEventListener('change', (e) => renderPermissionChecklist(roleDefaultPermissions(e.target.value)));
  $('#empPhotoInput').addEventListener('change', (e) => pickImage(e.target, 'photo'));
  $('#empIdInput').addEventListener('change', (e) => pickImage(e.target, 'id'));
  $('#empPhotoRemove').addEventListener('click', () => { photoFile = null; removePhoto = true; $('#empPhotoInput').value = ''; showPhoto(''); });
  $('#empIdRemove').addEventListener('click', () => { idFile = null; removeId = true; $('#empIdInput').value = ''; showId(''); });
  $('#closeProfile').addEventListener('click', () => $('#employeeProfile').close());
  for (const id of ['#employeeSearch', '#employeeRoleFilter', '#employeeStatusFilter', '#employeeArchiveFilter']) $(id).addEventListener('input', render);

  return { load, render, list: () => employees };
}
