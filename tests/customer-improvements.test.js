import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CONTACT_DIRECTORY, SOCIAL_FOLLOWERS_DEFAULTS, SOCIAL_LINKS } from '../src/contact-directory.js';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const admin = readFileSync(new URL('../src/admin.js', import.meta.url), 'utf8');
const migration = readFileSync(new URL('../supabase/migrations/20261122000000_social_followers_settings.sql', import.meta.url), 'utf8');

test('canonical directory contains exactly the nine existing contacts', () => {
  assert.equal(CONTACT_DIRECTORY.length, 9);
  assert.deepEqual(CONTACT_DIRECTORY.map(person => person.phone), ['01515239392','01505945894','01505945847','01505945834','01505945883','01091727886','01515239391','01515239390','01556294959']);
});
test('trade-in, social links and manual initial follower counts are present', () => {
  assert.match(html, /id="trade-in"/); assert.match(html, /استبدال سيارتك/); assert.match(html, /Trade in your car/);
  for (const link of Object.values(SOCIAL_LINKS)) assert.match(html, new RegExp(link.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.deepEqual(SOCIAL_FOLLOWERS_DEFAULTS, { facebook: 364000, instagram: 18700, tiktok: 58200 });
  assert.match(html, /data-followers="364000"/); assert.match(html, /data-followers="18700"/); assert.match(html, /data-followers="58200"/);
});
test('WhatsApp picker is accessible and uses the shared directory', () => {
  assert.match(html, /id="waFab"[^>]+aria-haspopup="dialog"/); assert.match(html, /id="waPicker"[^>]+role="dialog"/);
  const site = readFileSync(new URL('../src/site.js', import.meta.url), 'utf8');
  assert.match(site, /CONTACT_DIRECTORY/); assert.match(site, /Escape/); assert.match(site, /wa\.me/);
});
test('follower administration validates integers and explicit Supabase failures', () => {
  const hp = readFileSync(new URL('../src/home-panel.js', import.meta.url), 'utf8'); assert.match(hp, /parseFollowerCounts/); assert.match(hp, /social_followers/); assert.match(hp, /fError/);
});
test('follower migration seeds counts and limits writes to administrators', () => {
  for (const value of ['364000','18700','58200']) assert.match(migration, new RegExp(value));
  assert.match(migration, /using \(true\)/); assert.match(migration, /public\.is_admin\(\)/); assert.match(migration, /followers >= 0/);
});


test('social links live on the hero image only; filters stay after Hero before inventory', () => {
  const home = html.indexOf('id="home"');
  const searchPanel = html.indexOf('id="search-panel"');
  const featured = html.indexOf('id="featured"');
  const inventory = html.indexOf('id="inventory"');
  assert.doesNotMatch(html, /id="social"/);
  assert.doesNotMatch(html, /#social\{order:-1\}/);
  const heroEnd = html.indexOf('id="search-panel"');
  const rail = html.indexOf('class="hero-social"');
  assert.ok(rail > home && rail < heroEnd);
  for (const id of ['followersFacebook', 'followersInstagram', 'followersTiktok']) assert.equal((html.match(new RegExp(`id="${id}"`, 'g')) || []).length, 1);
  assert.ok(home < searchPanel && searchPanel < featured && featured < inventory);
  assert.equal((html.match(/id="filters"/g) || []).length, 1);
});

test('floating contact buttons: WhatsApp bottom-left, call bottom-right, each with dismissible Contact-us bubble', () => {
  assert.match(html, /\.dock-wa\{left:20px;right:auto/);
  assert.match(html, /\.dock-call\{right:20px;left:auto/);
  assert.match(html, /id="waBubble"/); assert.match(html, /id="callBubble"/);
  assert.equal((html.match(/data-fab-close=/g) || []).length, 2);
  assert.doesNotMatch(html, /\.dock\{display:flex!important/);
});

test('WhatsApp selector is icon-only, circular, and still backed by nine contacts', () => {
  assert.match(html, /id="waFab"[^>]*aria-haspopup="dialog"/);
  assert.match(html, /wa-fab#waFab[^}]*border-radius:50%/);
  assert.match(html, /class="wa-fab-label sr"/);
  assert.match(html, /class="call-fab"[^>]*aria-label="اتصل الآن"/);
  assert.equal(CONTACT_DIRECTORY.length, 9);
});

test('scroll reveal has JavaScript fallback, reversible visibility, and reduced-motion support', () => {
  assert.doesNotMatch(html, /document\.documentElement\.classList\.add\(["']js/);
  const site = readFileSync(new URL('../src/site.js', import.meta.url), 'utf8');
  assert.match(site, /root\.classList\.add\(['"]js['"]\)/);
  assert.match(site, /classList\.toggle\("in",isIntersecting\)/);
  assert.match(site, /prefers-reduced-motion:reduce/);
  assert.match(html, /\.js \.rv\.in\{opacity:1;transform:none\}/);
});


test('scroll reveal replays in both directions and covers major page content', () => {
  const site = readFileSync(new URL('../src/site.js', import.meta.url), 'utf8');
  assert.match(site, /target\.classList\.toggle\("in",isIntersecting\)/);
  assert.match(site, /rootMargin:"0px 0px -8% 0px"/);
  assert.match(site, /\.hero-search/);
  assert.match(site, /\.footer-grid>\*/);
  assert.match(site, /dataset\.scrollRevealObserved/);
  assert.match(html, /filter:blur\(3px\)/);
  assert.match(html, /prefers-reduced-motion:reduce\)\{\.js \.rv,\.js \.rv\.in/);
});
