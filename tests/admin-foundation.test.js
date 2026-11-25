import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { percentChange, buildAlerts, sourceShares, parseFollowerCounts, followersChanged } from '../src/lib/home-logic.js';

const html = fs.readFileSync(new URL('../admin.html', import.meta.url), 'utf8');
const js = fs.readFileSync(new URL('../src/admin.js', import.meta.url), 'utf8');

test('sidebar has exactly the four requested sections', () => {
  const nav = html.match(/<nav class="sidebar-nav"[\s\S]*?<\/nav>/)[0];
  const views = [...nav.matchAll(/data-view="(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(views, ['home', 'vehicles', 'employees', 'deals']);
  for (const v of views) assert.match(html, new RegExp(`data-view-panel="${v}"`));
  for (const text of ['الرئيسية', 'إدارة السيارات', 'إدارة الموظفين', 'إدارة المعاملات']) assert.ok(nav.includes(text));
});

test('home has stats, followers form with a hidden update button, and no placeholder cards', () => {
  assert.match(html, /id="homeKpis"/);
  for (const p of ['day', 'week', 'month', 'year']) assert.match(html, new RegExp(`data-period="${p}"`));
  assert.match(html, /id="followersUpdate"[^>]*hidden/);
  assert.doesNotMatch(html, /foundation-grid/);
  assert.match(js, /showView/);
});

test('home logic helpers', () => {
  assert.equal(percentChange(150, 100), 50);
  assert.equal(percentChange(5, 0), null);
  assert.equal(percentChange(0, 0), 0);
  assert.deepEqual(buildAlerts({ without_photos: 2, without_price: 0, unpublished: 1 }).map((a) => a.id), ['without_photos', 'unpublished']);
  assert.equal(sourceShares([{ source: 'a', visits: 1 }, { source: 'b', visits: 3 }])[1].percent, 75);
  assert.equal(parseFollowerCounts({ facebook: '١٢٣', instagram: '5', tiktok: '0' }).values.facebook, 123);
  assert.equal(parseFollowerCounts({ facebook: 'x', instagram: '5', tiktok: '0' }).ok, false);
  assert.equal(followersChanged({ facebook: 1, instagram: 2, tiktok: 3 }, { facebook: 1, instagram: 2, tiktok: 3 }), false);
});
