import test from 'node:test';
import assert from 'node:assert/strict';
import { buildNotifications, normalizeSettings, applyState, recipientsFor, notificationText } from '../src/lib/notify-logic.js';

const deal = (over = {}) => ({ id: 'd1', deal_no: 'DL-1', customer_name: 'عميل', status: 'approved', deal_type: 'installment_sale', installments_count: 3, created_at: '2026-11-01',
  deal_installments: [{ id: 'i1', seq: 1, due_date: '2026-11-20', amount: 100, paid_amount: 0 }, { id: 'i2', seq: 2, due_date: '2026-11-25', amount: 100, paid_amount: 0 }, { id: 'i3', seq: 3, due_date: '2026-11-28', amount: 100, paid_amount: 0 }, { id: 'i4', seq: 4, due_date: '2026-12-02', amount: 100, paid_amount: 0 }], ...over });

test('installments: overdue is critical; reminders at 0/3/7 days', () => {
  const list = buildNotifications({ deals: [deal()], today: '2026-11-25' });
  const byId = Object.fromEntries(list.map((n) => [n.id, n]));
  assert.equal(byId['inst:i1:late'].priority, 'critical'); assert.equal(byId['inst:i1:late'].days, 5);
  assert.equal(byId['inst:i2:d0'].kind, 'inst_today'); assert.equal(byId['inst:i3:d3'].priority, 'important'); assert.equal(byId['inst:i4:d7'].priority, 'normal');
  assert.equal(list[0].priority, 'critical');
});
test('custom reminder days and disabled categories', () => {
  assert.deepEqual(normalizeSettings({ reminderDays: [1, 1, 5, 'x', 99] }).reminderDays, [5, 1]);
  const list = buildNotifications({ deals: [deal()], today: '2026-11-25', settings: { reminderDays: [3], categories: { installments: true } } });
  assert.ok(!list.some((n) => n.id === 'inst:i4:d7') && list.some((n) => n.id === 'inst:i3:d3'));
  assert.equal(buildNotifications({ deals: [deal()], today: '2026-11-25', settings: { categories: { installments: false } } }).filter((n) => n.category === 'installments').length, 0);
});
test('other categories, read/archive state, recipients, text', () => {
  const list = buildNotifications({ deals: [deal({ status: 'review', deal_installments: [] }), deal({ id: 'd2', status: 'approved', deal_installments: [] })], empTx: [{ id: 't', status: 'review', title: 'مكافأة', created_at: '2026-11-24' }], siteChanged: true, vehicles: [{ id: 'v', name_ar: 'كيا', is_published: true, vehicle_images: [], price_egp: null }], today: '2026-11-25' });
  const kinds = list.map((n) => n.kind);
  for (const k of ['deal_review', 'deal_no_schedule', 'etx_review', 'site_unpublished', 'veh_nophoto', 'veh_noprice']) assert.ok(kinds.includes(k), k);
  const s = applyState(list, { read: [list[0].id], archived: [list[1].id] });
  assert.equal(s[0].read, true); assert.equal(s[1].archived, true);
  assert.deepEqual(recipientsFor('security'), ['manager']); assert.match(notificationText({ kind: 'inst_overdue', days: 2, name: 'س' }, 'en'), /2 days/);
});
