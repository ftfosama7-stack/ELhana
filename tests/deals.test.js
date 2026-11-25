import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSchedule, validateDeal, installmentState, remainingBalance, filterDeals, printableDocument, summarizeDeal } from '../src/lib/deal-logic.js';

test('schedule mirrors the SQL algorithm (even split, last absorbs remainder, month-end safe)', () => {
  const s = buildSchedule({ final_price: 100000, down_payment: 10000, admin_fee: 1000, installments_count: 3, first_due_date: '2026-01-31', frequency: 'monthly' });
  assert.deepEqual(s.map((x) => x.amount), [30333.33, 30333.33, 30333.34]);
  assert.equal(s.reduce((a, x) => a + x.amount, 0).toFixed(2), '91000.00');
  assert.deepEqual(s.map((x) => x.due_date), ['2026-01-31', '2026-02-28', '2026-03-31']);
  assert.equal(buildSchedule({ final_price: 1200, installments_count: 2, first_due_date: '2026-01-10', frequency: 'quarterly' })[1].due_date, '2026-04-10');
  assert.deepEqual(buildSchedule({ installments_count: 0 }), []);
});

test('installment states', () => {
  const t = '2026-06-10';
  assert.equal(installmentState({ due_date: '2026-06-01', amount: 100, paid_amount: 0 }, t), 'overdue');
  assert.equal(installmentState({ due_date: '2026-06-10', amount: 100, paid_amount: 0 }, t), 'due_today');
  assert.equal(installmentState({ due_date: '2026-07-10', amount: 100, paid_amount: 40 }, t), 'partial');
  assert.equal(installmentState({ due_date: '2026-06-01', amount: 100, paid_amount: 100 }, t), 'paid');
});

test('validation: installment deal needs count/first date; cash deal clears installment fields', () => {
  const bad = validateDeal({ customer_name: 'A', deal_type: 'installment_sale', customer_phone: '12' }, 'en');
  assert.ok(bad.errors.customer_name && bad.errors.customer_phone && bad.errors.final_price && bad.errors.installments_count && bad.errors.first_due_date);
  const ok = validateDeal({ customer_name: 'Mahmoud Ali', deal_type: 'installment_sale', final_price: '١٠٠٬٠٠٠', down_payment: '10000', installments_count: '12', first_due_date: '2026-07-01', customer_phone: '٠١٠١١١١٢٢٢٢' });
  assert.equal(ok.ok, true); assert.equal(ok.payload.final_price, 100000); assert.equal(ok.payload.customer_phone, '01011112222');
  const cash = validateDeal({ customer_name: 'Mahmoud Ali', deal_type: 'cash_sale', installments_count: '5', guarantor_name: 'x' });
  assert.equal(cash.payload.installments_count, null); assert.equal(cash.payload.guarantor_name, null);
  assert.ok(validateDeal({ customer_name: 'Mahmoud', deal_type: 'installment_sale', final_price: 100, down_payment: 200, installments_count: 2, first_due_date: '2026-07-01' }).errors.down_payment);
});

test('balance, filtering and escaped printable documents', () => {
  const deal = { deal_no: 'DL-1', customer_name: '<script>alert(1)</script>', deal_type: 'cash_sale', final_price: 1000, admin_fee: 0, paid_amount: 400, deal_installments: [] };
  assert.equal(remainingBalance(deal), 600);
  assert.equal(summarizeDeal(deal).percent, 40);
  assert.equal(filterDeals([deal, { ...deal, is_archived: true }], {}).length, 1);
  const html = printableDocument('contract', deal, { lang: 'en' });
  assert.ok(!html.includes('<script>alert'));
  assert.ok(html.includes('&lt;script&gt;'));
  const receipt = printableDocument('receipt', deal, { payment: { receipt_no: 'RC-1', amount: 400, kind: 'cash', method: 'cash', paid_at: '2026-06-01T10:00:00Z' }, lang: 'ar' });
  assert.ok(receipt.includes('RC-1'));
});
