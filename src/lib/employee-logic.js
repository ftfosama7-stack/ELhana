// Pure employee-management logic (no Supabase / DOM): validation, permission presets, totals, search.
import { EMPLOYEE_PERMISSION_PREVIEW_GROUPS } from '../employee-permission-demo.js';

export const EMPLOYEE_ROLES = Object.freeze([
  { id: 'principal_manager', ar: 'المدير الرئيسي', en: 'Principal Manager' },
  { id: 'sales_manager', ar: 'مسؤول المبيعات', en: 'Sales Manager' },
  { id: 'inventory_manager', ar: 'مسؤول المخزون', en: 'Inventory Manager' },
  { id: 'receptionist', ar: 'موظف الاستقبال', en: 'Receptionist' },
  { id: 'reports_manager', ar: 'مسؤول التقارير', en: 'Reports Manager' },
]);

export const EMPLOYEE_STATUSES = Object.freeze({
  active: { ar: 'نشط', en: 'Active' },
  inactive: { ar: 'غير نشط', en: 'Inactive' },
});

export const GENDERS = Object.freeze({
  male: { ar: 'ذكر', en: 'Male', honorific: { ar: 'أستاذ', en: 'Mr.' } },
  female: { ar: 'أنثى', en: 'Female', honorific: { ar: 'أستاذة', en: 'Ms.' } },
});

/** "أستاذ علي" / "أستاذة سارة" / "Mr. Ali" — falls back to the bare name when gender is unknown. */
export function displayTitle(name, gender, language = 'ar') {
  const honorific = GENDERS[gender]?.honorific?.[language === 'en' ? 'en' : 'ar'];
  return honorific ? `${honorific} ${name}` : String(name ?? '');
}

export const ACTIVITY_LABELS = Object.freeze({
  created: { ar: 'تمت إضافة الموظف', en: 'Employee added' },
  updated: { ar: 'تعديل البيانات', en: 'Details updated' },
  suspended: { ar: 'إيقاف الموظف', en: 'Suspended' },
  reactivated: { ar: 'إعادة تنشيط الموظف', en: 'Reactivated' },
  role_changed: { ar: 'تغيير الدور الوظيفي', en: 'Role changed' },
  permissions_changed: { ar: 'تعديل الصلاحيات', en: 'Permissions changed' },
  salary_changed: { ar: 'تغيير المرتب', en: 'Salary changed' },
  archived: { ar: 'أرشفة الموظف', en: 'Archived' },
  restored: { ar: 'استرجاع من الأرشيف', en: 'Restored from archive' },
});

export const PERMISSION_GROUPS = EMPLOYEE_PERMISSION_PREVIEW_GROUPS;

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const IMAGE_TYPES = Object.freeze(['image/jpeg', 'image/png', 'image/webp']);

export function roleLabel(role, language = 'ar') {
  const found = EMPLOYEE_ROLES.find((item) => item.id === role);
  return found ? found[language === 'en' ? 'en' : 'ar'] : String(role ?? '');
}

export function allPermissionIds() {
  return PERMISSION_GROUPS.flatMap((group) => group.permissions.map((permission) => permission.id));
}

/** Permission map {id: boolean} that a role gets by default. */
export function roleDefaultPermissions(role) {
  const result = {};
  for (const group of PERMISSION_GROUPS) {
    for (const permission of group.permissions) result[permission.id] = permission.roles?.[role] === true;
  }
  return result;
}

/** Keeps only known permission ids with boolean values; fills missing ones from the role default. */
export function normalizePermissions(role, permissions) {
  const base = roleDefaultPermissions(role);
  const source = permissions && typeof permissions === 'object' && !Array.isArray(permissions) ? permissions : {};
  for (const id of Object.keys(base)) if (typeof source[id] === 'boolean') base[id] = source[id];
  return base;
}

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
/** Converts Arabic-Indic digits to Latin digits and trims spaces. */
export function toLatinDigits(value) {
  return String(value ?? '').replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit))).trim();
}

const PHONE_PATTERN = /^\+?\d{7,15}$/;
export function cleanPhone(value) {
  return toLatinDigits(value).replace(/[\s\-()]/g, '');
}

/** Salary typed by the manager (allows 12,500 and Arabic digits). Returns number, null (empty) or NaN (invalid). */
export function parseMoney(value) {
  const raw = toLatinDigits(value).replace(/[,٬\s]/g, '').replace('٫', '.');
  if (raw === '') return null;
  if (!/^\d+(\.\d{1,2})?$/.test(raw)) return Number.NaN;
  return Number(raw);
}

export function formatMoney(value, language = 'ar') {
  if (value == null || value === '' || Number.isNaN(Number(value))) return '—';
  const number = new Intl.NumberFormat(language === 'en' ? 'en-US' : 'ar-EG', { maximumFractionDigits: 2 }).format(Number(value));
  return `${number} ${language === 'en' ? 'EGP' : 'ج.م'}`;
}

const MESSAGES = {
  ar: {
    name: 'اكتب اسم الموظف (حرفان على الأقل).',
    code: 'الكود يجب أن يكون من حرفين إلى 30 حرفًا.',
    phone: 'رقم الهاتف غير صحيح (أرقام فقط، من 7 إلى 15 رقمًا).',
    nationalId: 'الرقم القومي يجب أن يكون 14 رقمًا.',
    salary: 'المرتب يجب أن يكون رقمًا صحيحًا (مثال: 8500).',
    date: 'تاريخ التعيين غير صحيح.',
    role: 'اختر دورًا وظيفيًا صحيحًا.',
    status: 'اختر حالة صحيحة.',
    image: 'الملف يجب أن يكون صورة JPG أو PNG أو WebP لا يتجاوز 5 ميجابايت.',
    long: 'النص طويل جدًا.',
    email: 'البريد الإلكتروني غير صحيح.',
    gender: 'اختر النوع.',
  },
  en: {
    name: 'Enter the employee name (at least 2 characters).',
    code: 'The code must be 2 to 30 characters.',
    phone: 'Invalid phone number (digits only, 7 to 15 digits).',
    nationalId: 'The national ID must be 14 digits.',
    salary: 'The salary must be a valid number (example: 8500).',
    date: 'Invalid hire date.',
    role: 'Choose a valid job role.',
    status: 'Choose a valid status.',
    image: 'The file must be a JPG, PNG or WebP image up to 5 MB.',
    long: 'The text is too long.',
    email: 'Invalid e-mail address.',
    gender: 'Choose a gender.',
  },
};

export function validateImageFile(file) {
  if (!file) return true;
  return IMAGE_TYPES.includes(file.type) && file.size > 0 && file.size <= MAX_IMAGE_BYTES;
}

function text(value, max) {
  const trimmed = String(value ?? '').trim();
  return { value: trimmed === '' ? null : trimmed, tooLong: trimmed.length > max };
}

/**
 * Validates raw form values. Returns { ok, errors: {field: message}, payload }.
 * payload uses the exact database column names; empty optional values become null.
 * employee_code is omitted when blank so the database generates EMP-0001, EMP-0002 ...
 */
export function validateEmployeeInput(input, language = 'ar') {
  const m = MESSAGES[language === 'en' ? 'en' : 'ar'];
  const errors = {};
  const payload = {};

  const name = String(input.full_name ?? '').trim();
  if (name.length < 2 || name.length > 120) errors.full_name = m.name;
  payload.full_name = name;

  const code = String(input.employee_code ?? '').trim();
  if (code !== '') {
    if (code.length < 2 || code.length > 30) errors.employee_code = m.code;
    payload.employee_code = code;
  }

  const role = String(input.role ?? '');
  if (!EMPLOYEE_ROLES.some((item) => item.id === role)) errors.role = m.role;
  payload.role = role;

  const status = String(input.status ?? 'active');
  if (!Object.hasOwn(EMPLOYEE_STATUSES, status)) errors.status = m.status;
  payload.status = status;

  for (const [field, max] of [['job_title', 120], ['department', 120], ['work_hours', 200], ['address', 400], ['emergency_contact_name', 120], ['notes', 2000]]) {
    const result = text(input[field], max);
    if (result.tooLong) errors[field] = m.long;
    payload[field] = result.value;
  }

  for (const field of ['work_phone', 'private_phone', 'emergency_contact_phone']) {
    const phone = cleanPhone(input[field]);
    if (phone !== '' && !PHONE_PATTERN.test(phone)) errors[field] = m.phone;
    payload[field] = phone === '' ? null : phone;
  }

  const nationalId = toLatinDigits(input.national_id_number).replace(/\s/g, '');
  if (nationalId !== '' && !/^\d{14}$/.test(nationalId)) errors.national_id_number = m.nationalId;
  payload.national_id_number = nationalId === '' ? null : nationalId;

  const salary = parseMoney(input.monthly_salary_egp);
  if (Number.isNaN(salary)) errors.monthly_salary_egp = m.salary;
  payload.monthly_salary_egp = Number.isNaN(salary) ? null : salary;

  const hire = String(input.hire_date ?? '').trim();
  if (hire !== '' && (!/^\d{4}-\d{2}-\d{2}$/.test(hire) || Number.isNaN(Date.parse(hire)))) errors.hire_date = m.date;
  payload.hire_date = hire === '' ? null : hire;

  const gender = String(input.gender ?? '');
  if (gender !== '' && !Object.hasOwn(GENDERS, gender)) errors.gender = m.gender;
  payload.gender = gender === '' ? null : gender;

  const email = String(input.login_email ?? '').trim().toLowerCase();
  if (email !== '' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) errors.login_email = m.email;
  payload.login_email = email === '' ? null : email;
  payload.show_on_site = input.show_on_site === true || input.show_on_site === 'on';

  payload.permissions = normalizePermissions(role, input.permissions);

  return { ok: Object.keys(errors).length === 0, errors, payload, messages: m };
}

export function imageErrorMessage(language = 'ar') {
  return MESSAGES[language === 'en' ? 'en' : 'ar'].image;
}

export function filterEmployees(employees, { search = '', role = '', status = '', archived = false } = {}) {
  const query = String(search).normalize('NFKC').trim().toLocaleLowerCase();
  return (Array.isArray(employees) ? employees : []).filter((employee) => {
    const haystack = [employee.full_name, employee.employee_code, employee.job_title, employee.work_phone, employee.private_phone]
      .join(' ').normalize('NFKC').toLocaleLowerCase();
    return Boolean(employee.is_archived) === Boolean(archived)
      && (!query || haystack.includes(query))
      && (!role || employee.role === role)
      && (!status || employee.status === status);
  });
}

/** Summary for the cards at the top of the employee section. Only active employees count toward payroll. */
export function summarizeEmployees(employees) {
  const list = Array.isArray(employees) ? employees : [];
  const active = list.filter((employee) => employee.status === 'active' && !employee.is_archived);
  const payroll = active.reduce((sum, employee) => sum + (Number(employee.monthly_salary_egp) || 0), 0);
  const live = list.filter((employee) => !employee.is_archived);
  return { total: live.length, active: active.length, inactive: live.length - active.length, monthlyPayroll: Math.round(payroll * 100) / 100 };
}

/** File extension for the storage path, taken from the MIME type (never from the user's file name). */
export function extensionForMime(type) {
  return { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[type] || 'jpg';
}

export function employeeFilePath(employeeId, kind, mime, now = Date.now()) {
  if (!/^[0-9a-f-]{36}$/i.test(String(employeeId))) throw new Error('Invalid employee id.');
  if (!['photo', 'id-card'].includes(kind)) throw new Error('Invalid file kind.');
  return `employees/${employeeId}/${kind}-${now}.${extensionForMime(mime)}`;
}

/** Computes the new full order after moving one vehicle. `to` is 'top' | 'up' | 'down'. Returns ids in the new order. */
export function moveInOrder(ids, id, to) {
  const list = [...ids];
  const index = list.indexOf(id);
  if (index === -1) return list;
  let target = index;
  if (to === 'top') target = 0;
  else if (to === 'up') target = Math.max(0, index - 1);
  else if (to === 'down') target = Math.min(list.length - 1, index + 1);
  if (target === index) return list;
  list.splice(index, 1);
  list.splice(target, 0, id);
  return list;
}
