import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { sortVehicles, filterVehicles, isNewVehicle, newUntilFromDays, finalPrice, duplicatePayload, makeCopySlug } from '../src/lib/vehicle-logic.js';

const cars = [
  { id: '1', brand_ar: 'ب', year: 2020, price_egp: 100, discount_egp: 10, display_order: 2, created_at: '2026-01-01T00:00:00Z', is_published: true, status: 'available', slug: 'b' },
  { id: '2', brand_ar: 'أ', year: 2022, price_egp: null, display_order: 1, created_at: '2026-02-01T00:00:00Z', is_published: true, status: 'sold', slug: 'a' },
  { id: '3', brand_ar: 'ج', year: 2021, price_egp: 50, display_order: 3, is_pinned: true, created_at: '2026-03-01T00:00:00Z', is_published: false, status: 'reserved', slug: 'c' },
];

test('pinned first in manual order; sorts have both directions; missing prices go last', () => {
  assert.deepEqual(sortVehicles(cars, 'manual').map((c) => c.id), ['3', '2', '1']);
  assert.deepEqual(sortVehicles(cars, 'price', 'asc').map((c) => c.id), ['3', '1', '2']);
  assert.deepEqual(sortVehicles(cars, 'price', 'desc').map((c) => c.id), ['1', '3', '2']);
  assert.deepEqual(sortVehicles(cars, 'year', 'desc').map((c) => c.id), ['2', '3', '1']);
});

test('filters: visibility views, status, date range, search', () => {
  assert.deepEqual(filterVehicles(cars, { visibility: 'active' }).map((c) => c.id), ['1', '2']);
  assert.deepEqual(filterVehicles(cars, { visibility: 'hidden' }).map((c) => c.id), ['3']);
  assert.equal(filterVehicles(cars, { visibility: 'active', status: 'sold' }).length, 1);
  assert.equal(filterVehicles(cars, { visibility: 'active', from: '2026-02-01' }).length, 1);
  assert.equal(filterVehicles(cars, { visibility: 'active', search: 'أ' }).length, 1);
});

test('NEW badge window, removal and keep-current semantics', () => {
  const now = Date.parse('2026-06-01T00:00:00Z');
  assert.equal(isNewVehicle({ new_until: '2026-06-10T00:00:00Z' }, now), true);
  assert.equal(isNewVehicle({ new_until: '2026-05-01T00:00:00Z' }, now), false);
  assert.equal(newUntilFromDays('0', now), null);
  assert.equal(newUntilFromDays('', now), undefined);
  assert.equal(newUntilFromDays('7', now), new Date(now + 7 * 86400000).toISOString());
  assert.throws(() => newUntilFromDays('-1'));
});

test('discount and copy-listing never leak private data or publish automatically', () => {
  assert.equal(finalPrice(cars[0]), 90);
  const copy = duplicatePayload({ ...cars[0], vin: 'SECRET', engine_number: 'E1', brand: 'K', model: 'S', images: ['x'], vehicle_images: [{}] }, ['b']);
  assert.equal(copy.vin, undefined); assert.equal(copy.engine_number, undefined);
  assert.equal(copy.is_published, false); assert.equal(copy.slug, 'b-copy'); assert.equal(copy.status, 'available');
  assert.equal(makeCopySlug('b-copy', ['b-copy']), 'b-copy-2');
});

test('migration keeps private fields out of the live tables and revokes anonymous draft access', () => {
  const sql = fs.readFileSync(new URL('../supabase/migrations/20261125000000_vehicle_details_and_publish.sql', import.meta.url), 'utf8');
  assert.match(sql, /- 'vin' - 'engine_number' - 'private_notes'/);
  assert.match(sql, /revoke select on table public\.vehicles, public\.vehicle_images from anon/);
  assert.match(sql, /public\.is_admin\(\)/);
  const loader = fs.readFileSync(new URL('../src/lib/vehicles.js', import.meta.url), 'utf8');
  assert.match(loader, /from\('vehicles_live'\)/);
});
