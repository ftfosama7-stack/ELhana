import test from 'node:test';
import assert from 'node:assert/strict';
import { TX_TYPES, validateTx, netEffect, allowedActions, appendLog, printableTx, filterTx } from '../src/lib/emp-tx-logic.js';

test('17 transaction types', () => assert.equal(TX_TYPES.length, 17));
test('validation requires employee, title, date and amount for money types', () => {
  const r = validateTx({ tx_type: 'bonus', title: '', tx_date: 'x', amount: '0' });
  assert.equal(r.ok, false); assert.ok(r.errors.employee_id && r.errors.title && r.errors.tx_date && r.errors.amount);
  const ok = validateTx({ employee_id: 'e1', tx_type: 'deduction', title: 'تأخير', tx_date: '2026-11-20', amount: '١٥٠' });
  assert.equal(ok.ok, true); assert.equal(ok.payload.amount, 150); assert.equal(ok.payload.amount_kind, 'deduction');
});
test('non-money types do not need an amount', () => assert.equal(validateTx({ employee_id: 'e', tx_type: 'leave', title: 'إجازة', tx_date: '2026-11-20' }).ok, true));
test('net effect counts only approved; deductions subtract', () => {
  assert.equal(netEffect([{ status: 'approved', amount: 1000, amount_kind: 'bonus' }, { status: 'approved', amount: 300, amount_kind: 'deduction' }, { status: 'review', amount: 999, amount_kind: 'bonus' }]), 700);
});
test('actions by status', () => { assert.ok(allowedActions('draft').includes('send')); assert.ok(!allowedActions('approved').includes('edit')); });
test('log appends and printable escapes', () => {
  assert.equal(appendLog([], 'created', 'me').length, 1);
  assert.ok(!printableTx({ title: '<script>x</script>', status: 'draft', tx_type: 'other' }, '<b>').includes('<script>x'));
  assert.equal(filterTx([{ title: 'سلفة', employee_id: 'a' }, { title: 'x', employee_id: 'b' }], { employee: 'a' }).length, 1);
});
