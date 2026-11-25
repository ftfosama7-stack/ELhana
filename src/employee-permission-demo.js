const ROLE_DESCRIPTIONS = Object.freeze({
  principal_manager: Object.freeze({
    ar: 'نموذج تجريبي لدور إداري واسع للاطلاع على جميع مجموعات الصلاحيات في هذه المعاينة.',
    en: 'A fictional broad-access role used to preview all permission groups in this demo.',
  }),
  inventory_manager: Object.freeze({
    ar: 'نموذج تجريبي يركز على الاطلاع على المخزون وإدارته دون صلاحيات إدارة الفريق.',
    en: 'A fictional role focused on viewing and managing inventory, without team-administration access.',
  }),
  sales_manager: Object.freeze({
    ar: 'نموذج تجريبي يركز على متابعة استفسارات العملاء والاطلاع على السيارات.',
    en: 'A fictional role focused on customer inquiries and viewing vehicle inventory.',
  }),
  receptionist: Object.freeze({
    ar: 'نموذج تجريبي للاستقبال يركز على الاطلاع على المخزون ومتابعة استفسارات العملاء.',
    en: 'A fictional reception role focused on viewing inventory and handling customer inquiries.',
  }),
  reports_manager: Object.freeze({
    ar: 'نموذج تجريبي يركز على التقارير وسجلات النشاط مع صلاحيات اطلاع محدودة.',
    en: 'A fictional role focused on reports and activity logs with limited view access.',
  }),
});

const ROLE_STATUS_LABELS = Object.freeze({
  active: Object.freeze({ ar: 'نشط', en: 'Active' }),
  suspended: Object.freeze({ ar: 'موقوف', en: 'Suspended' }),
});

export const EMPLOYEE_PERMISSION_PREVIEW_GROUPS = Object.freeze([
  Object.freeze({
    id: 'dashboard-reports',
    label: Object.freeze({ ar: 'لوحة المعلومات والتقارير', en: 'Dashboard & Reports' }),
    permissions: Object.freeze([
      Object.freeze({ id: 'dashboard.view', label: Object.freeze({ ar: 'عرض لوحة المعلومات', en: 'View dashboard' }), roles: Object.freeze({ principal_manager: true, inventory_manager: true, sales_manager: true, receptionist: false, reports_manager: true }) }),
      Object.freeze({ id: 'reports.view', label: Object.freeze({ ar: 'عرض التقارير', en: 'View reports' }), roles: Object.freeze({ principal_manager: true, inventory_manager: false, sales_manager: false, receptionist: false, reports_manager: true }) }),
    ]),
  }),
  Object.freeze({
    id: 'vehicle-inventory',
    label: Object.freeze({ ar: 'مخزون السيارات', en: 'Vehicle Inventory' }),
    permissions: Object.freeze([
      Object.freeze({ id: 'inventory.view', label: Object.freeze({ ar: 'عرض السيارات', en: 'View vehicles' }), roles: Object.freeze({ principal_manager: true, inventory_manager: true, sales_manager: true, receptionist: true, reports_manager: true }) }),
      Object.freeze({ id: 'inventory.manage', label: Object.freeze({ ar: 'إدارة بيانات السيارات', en: 'Manage vehicle records' }), roles: Object.freeze({ principal_manager: true, inventory_manager: true, sales_manager: false, receptionist: false, reports_manager: false }) }),
    ]),
  }),
  Object.freeze({
    id: 'employee-management',
    label: Object.freeze({ ar: 'إدارة الموظفين', en: 'Employee Management' }),
    permissions: Object.freeze([
      Object.freeze({ id: 'employees.view', label: Object.freeze({ ar: 'عرض دليل الموظفين', en: 'View employee directory' }), roles: Object.freeze({ principal_manager: true, inventory_manager: false, sales_manager: false, receptionist: false, reports_manager: true }) }),
      Object.freeze({ id: 'employees.manage', label: Object.freeze({ ar: 'إدارة حسابات الموظفين', en: 'Manage employee accounts' }), roles: Object.freeze({ principal_manager: true, inventory_manager: false, sales_manager: false, receptionist: false, reports_manager: false }) }),
    ]),
  }),
  Object.freeze({
    id: 'customer-inquiries',
    label: Object.freeze({ ar: 'استفسارات العملاء', en: 'Customer Inquiries' }),
    permissions: Object.freeze([
      Object.freeze({ id: 'inquiries.view', label: Object.freeze({ ar: 'عرض استفسارات العملاء', en: 'View customer inquiries' }), roles: Object.freeze({ principal_manager: true, inventory_manager: false, sales_manager: true, receptionist: true, reports_manager: false }) }),
      Object.freeze({ id: 'inquiries.respond', label: Object.freeze({ ar: 'متابعة الاستفسارات', en: 'Respond to inquiries' }), roles: Object.freeze({ principal_manager: true, inventory_manager: false, sales_manager: true, receptionist: true, reports_manager: false }) }),
    ]),
  }),
  Object.freeze({
    id: 'website-settings',
    label: Object.freeze({ ar: 'إعدادات الموقع', en: 'Website Settings' }),
    permissions: Object.freeze([
      Object.freeze({ id: 'website.manage', label: Object.freeze({ ar: 'إدارة إعدادات الموقع', en: 'Manage website settings' }), roles: Object.freeze({ principal_manager: true, inventory_manager: false, sales_manager: false, receptionist: false, reports_manager: false }) }),
    ]),
  }),
  Object.freeze({
    id: 'activity-logs',
    label: Object.freeze({ ar: 'سجلات النشاط', en: 'Activity Logs' }),
    permissions: Object.freeze([
      Object.freeze({ id: 'activity.view', label: Object.freeze({ ar: 'عرض سجل النشاط', en: 'View activity logs' }), roles: Object.freeze({ principal_manager: true, inventory_manager: false, sales_manager: false, receptionist: false, reports_manager: true }) }),
    ]),
  }),
]);

export function getEmployeePermissionPreview(employee, language = 'ar') {
  if (!employee || !ROLE_DESCRIPTIONS[employee.role]) return null;
  const locale = language === 'en' ? 'en' : 'ar';
  const statusKey = employee.status === 'active' ? 'active' : 'suspended';
  return {
    employeeId: employee.id,
    name: locale === 'en' ? employee.nameEn : employee.nameAr,
    role: employee.role,
    roleDescription: ROLE_DESCRIPTIONS[employee.role][locale],
    statusKey,
    statusLabel: ROLE_STATUS_LABELS[statusKey][locale],
    groups: EMPLOYEE_PERMISSION_PREVIEW_GROUPS.map((group) => ({
      id: group.id,
      label: group.label[locale],
      permissions: group.permissions.map((permission) => ({
        id: permission.id,
        label: permission.label[locale],
        allowed: permission.roles[employee.role] === true,
      })),
    })),
  };
}
