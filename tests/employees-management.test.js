import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  EMPLOYEE_ROLES, roleDefaultPermissions, normalizePermissions, allPermissionIds, validateEmployeeInput, validateImageFile,
  parseMoney, formatMoney, cleanPhone, filterEmployees, summarizeEmployees, employeeFilePath, moveInOrder,
} from '../src/lib/employee-logic.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const adminHtml = read('../admin.html');
const adminJs = read('../src/admin.js');
const panelJs = read('../src/employees-panel.js');
const sql = read('../supabase/migrations/20261123000000_vehicle_order_and_employees.sql');

const valid = { full_name: 'أحمد علي', role: 'sales_manager', status: 'active' };

test('a valid employee needs only a name; optional fields become null and the code is left to the database', () => {
  const result = validateEmployeeInput(valid);
  assert.equal(result.ok, true);
  assert.equal(result.payload.employee_code, undefined);
  assert.equal(result.payload.monthly_salary_egp, null);
  assert.equal(result.payload.work_phone, null);
});

test('manager-typed code is kept and trimmed; too short is rejected', () => {
  assert.equal(validateEmployeeInput({ ...valid, employee_code: '  S-10 ' }).payload.employee_code, 'S-10');
  assert.ok(validateEmployeeInput({ ...valid, employee_code: 'X' }).errors.employee_code);
});

test('Arabic digits and separators are accepted for phones, salary and national id', () => {
  const result = validateEmployeeInput({ ...valid, work_phone: '٠١٠ ١٢٣٤-٥٦٧٨', monthly_salary_egp: '١٢٬٥٠٠', national_id_number: '٢٩٠٠١٠١١٢٣٤٥٦٧' });
  assert.equal(result.ok, true, JSON.stringify(result.errors));
  assert.equal(result.payload.work_phone, '01012345678');
  assert.equal(result.payload.monthly_salary_egp, 12500);
  assert.equal(result.payload.national_id_number, '29001011234567');
});

test('bad name, phone, salary, national id and date are rejected with Arabic and English messages', () => {
  const bad = { full_name: 'ا', role: 'x', status: 'zzz', work_phone: '12ab', monthly_salary_egp: '-5', national_id_number: '123', hire_date: '2026-13-45' };
  for (const language of ['ar', 'en']) {
    const result = validateEmployeeInput(bad, language);
    assert.equal(result.ok, false);
    for (const field of ['full_name', 'role', 'status', 'work_phone', 'monthly_salary_egp', 'national_id_number', 'hire_date']) assert.ok(result.errors[field], `${language}:${field}`);
  }
});

test('salary parsing and formatting', () => {
  assert.equal(parseMoney(''), null);
  assert.equal(parseMoney('8,500.5'), 8500.5);
  assert.ok(Number.isNaN(parseMoney('abc')));
  assert.ok(Number.isNaN(parseMoney('1.234')));
  assert.equal(formatMoney(null), '—');
  assert.match(formatMoney(8500, 'en'), /8,500 EGP/);
  assert.equal(cleanPhone(' +20 (10) 123-4567 '), '+20101234567');
});

test('every role has a default permission map; normalize keeps explicit choices and drops unknown ids', () => {
  const ids = allPermissionIds();
  assert.ok(ids.length >= 8);
  for (const role of EMPLOYEE_ROLES) assert.deepEqual(Object.keys(roleDefaultPermissions(role.id)).sort(), [...ids].sort());
  assert.equal(roleDefaultPermissions('principal_manager')['employees.manage'], true);
  assert.equal(roleDefaultPermissions('receptionist')['employees.manage'], false);
  const merged = normalizePermissions('receptionist', { 'employees.manage': true, 'inventory.view': false, hacker: true, 'reports.view': 'yes' });
  assert.equal(merged['employees.manage'], true);
  assert.equal(merged['inventory.view'], false);
  assert.equal(merged['reports.view'], false);
  assert.equal('hacker' in merged, false);
});

test('image validation allows only small jpg/png/webp', () => {
  assert.equal(validateImageFile(null), true);
  assert.equal(validateImageFile({ type: 'image/png', size: 1000 }), true);
  assert.equal(validateImageFile({ type: 'image/gif', size: 1000 }), false);
  assert.equal(validateImageFile({ type: 'image/jpeg', size: 6 * 1024 * 1024 }), false);
  assert.equal(validateImageFile({ type: 'application/pdf', size: 10 }), false);
});

test('storage path is built from the employee id and MIME type, never from the file name', () => {
  const id = '123e4567-e89b-12d3-a456-426614174000';
  assert.equal(employeeFilePath(id, 'photo', 'image/webp', 5), `employees/${id}/photo-5.webp`);
  assert.equal(employeeFilePath(id, 'id-card', 'image/png', 7), `employees/${id}/id-card-7.png`);
  assert.throws(() => employeeFilePath('../../etc', 'photo', 'image/png'));
  assert.throws(() => employeeFilePath(id, 'passwd', 'image/png'));
});

test('search/filter and payroll summary count only active staff salaries', () => {
  const staff = [
    { full_name: 'أحمد', employee_code: 'EMP-0001', role: 'sales_manager', status: 'active', monthly_salary_egp: '8000.00', work_phone: '0101' },
    { full_name: 'سارة', employee_code: 'EMP-0002', role: 'receptionist', status: 'inactive', monthly_salary_egp: 5000 },
    { full_name: 'منى', employee_code: 'M-9', role: 'receptionist', status: 'active', monthly_salary_egp: null },
  ];
  assert.equal(filterEmployees(staff, { search: 'emp-0002' }).length, 1);
  assert.equal(filterEmployees(staff, { role: 'receptionist', status: 'active' }).length, 1);
  assert.deepEqual(summarizeEmployees(staff), { total: 3, active: 2, inactive: 1, monthlyPayroll: 8000 });
});

test('moveInOrder moves a vehicle to the top, up or down and never changes the other relative order', () => {
  assert.deepEqual(moveInOrder(['a', 'b', 'c', 'd'], 'c', 'top'), ['c', 'a', 'b', 'd']);
  assert.deepEqual(moveInOrder(['a', 'b', 'c', 'd'], 'c', 'up'), ['a', 'c', 'b', 'd']);
  assert.deepEqual(moveInOrder(['a', 'b', 'c', 'd'], 'c', 'down'), ['a', 'b', 'd', 'c']);
  assert.deepEqual(moveInOrder(['a', 'b'], 'a', 'up'), ['a', 'b']);
  assert.deepEqual(moveInOrder(['a', 'b'], 'zzz', 'top'), ['a', 'b']);
});

test('admin page exposes all requested employee fields and no longer ships the fictional demo', () => {
  for (const name of ['full_name', 'employee_code', 'job_title', 'status', 'work_phone', 'private_phone', 'address', 'national_id_number', 'hire_date', 'monthly_salary_egp', 'role', 'notes']) {
    assert.match(adminHtml, new RegExp(`name="${name}"`), name);
  }
  assert.match(adminHtml, /name="photo"[^>]*accept="image\/jpeg,image\/png,image\/webp"/);
  assert.match(adminHtml, /name="id_card"[^>]*accept=/);
  assert.match(adminHtml, /id="permGroups"/);
  assert.doesNotMatch(adminHtml, /سجل تجريبي|Demo record|employeeActivity/);
  assert.doesNotMatch(adminJs, /Demo|demo/);
});

test('employee UI renders user data with textContent only (no innerHTML) and uses signed links for private files', () => {
  assert.doesNotMatch(panelJs, /innerHTML/);
  assert.match(panelJs, /signedFileUrl/);
  assert.match(panelJs, /window\.open\(url, '_blank', 'noopener'\)/);
});

test('vehicle table has ordering controls wired to the atomic reorder function', () => {
  assert.match(adminJs, /order-\$\{to\}/);
  assert.match(adminJs, /saveVehicleOrder\(next\)/);
  assert.match(read('../src/lib/employees.js'), /rpc\('reorder_vehicles'/);
  assert.match(read('../src/lib/vehicles.js'), /order\('display_order', \{ ascending: true \}\)/);
});

test('migration keeps employee data manager-only and the files bucket private', () => {
  assert.match(sql, /alter table public\.employees enable row level security/);
  assert.match(sql, /using \(public\.is_admin\(\)\)/);
  assert.match(sql, /values \('employee-files', 'employee-files', false/);
  assert.match(sql, /revoke all on table public\.employees from public, anon, authenticated/);
  assert.doesNotMatch(sql, /employees[^;]*to anon/);
  assert.match(sql, /create or replace function public\.reorder_vehicles/);
});

import { displayTitle, validateEmployeeInput as validateNew, filterEmployees as filterNew, summarizeEmployees as sumNew } from '../src/lib/employee-logic.js';
test('honorific, e-mail validation, archive filtering', () => {
  assert.equal(displayTitle('سارة', 'female', 'ar'), 'أستاذة سارة');
  assert.equal(displayTitle('Ali', 'male', 'en'), 'Mr. Ali');
  assert.equal(displayTitle('Ali', null, 'en'), 'Ali');
  const bad = validateNew({ full_name: 'Ali Hassan', role: 'receptionist', login_email: 'nope', gender: 'x' }, 'en');
  assert.ok(bad.errors.login_email && bad.errors.gender);
  const good = validateNew({ full_name: 'Ali Hassan', role: 'receptionist', login_email: ' Ali@X.com ', gender: 'male', show_on_site: 'on' }, 'en');
  assert.equal(good.payload.login_email, 'ali@x.com'); assert.equal(good.payload.show_on_site, true);
  const list = [{ full_name: 'A', status: 'active', monthly_salary_egp: 10 }, { full_name: 'B', status: 'active', is_archived: true, monthly_salary_egp: 99 }];
  assert.equal(filterNew(list, {}).length, 1); assert.equal(filterNew(list, { archived: true }).length, 1);
  assert.equal(sumNew(list).monthlyPayroll, 10);
});
