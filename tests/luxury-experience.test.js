import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const js=readFileSync(new URL('../src/luxury-experience.js',import.meta.url),'utf8');
const site=readFileSync(new URL('../src/site.js',import.meta.url),'utf8');
test('luxury experience tools are additive and expose all selected customer journeys',()=>{
  for(const key of ['finder','request','trade','appointment']) assert.match(html,new RegExp(`data-tool="${key}"`));
  assert.match(html,/luxury-experience\.css/); assert.match(html,/luxury-experience\.js/);
});
test('favorites and compare use separate local keys and a three-car compare limit',()=>{
  assert.match(js,/alhana:favorites:v1/); assert.match(js,/alhana:compare:v1/); assert.match(js,/arr\.length>=3/);
});
test('lead forms explicitly hand off to WhatsApp and do not claim server persistence',()=>{
  assert.match(js,/wa\.me\//); assert.match(js,/Your details are not stored by this site/); assert.match(js,/لن تُحفظ البيانات داخل الموقع/);
});
test('comparison reads only public inventory and existing vehicle cards keep the original click-through',()=>{
  assert.match(site,/getInventory\(\)\{return carRepository\.list\(\)/);
  assert.match(site,/data-car-action="favorite"/); assert.match(site,/data-car-action="compare"/);
  assert.match(site,/if\(!ev\.target\.closest\("\[data-car-action\]"\)\)openCar/);
});
test('no sample inventory or sample prices are introduced',()=>{
  assert.match(site,/const CARS=\[\]/);
  assert.doesNotMatch(js,/Toyota Corolla 2020|100000 EGP/i);
});

test('phase 2 finder maps all selected preferences into the existing inventory filters',()=>{
  for(const field of ['findBrand','findYear','findMin','findBudget','findPay','findTrans','findFuel','findStatus']) assert.match(js,new RegExp(field));
  for(const field of ['fb:$(\'#findBrand\')','fy:$(\'#findYear\')','fmin:$(\'#findMin\')','fmax:$(\'#findBudget\')','fp:$(\'#findPay\')','ft:$(\'#findTrans\')','ff:$(\'#findFuel\')','fst:$(\'#findStatus\')']) assert.ok(js.includes(field),field);
});
test('phase 2 keeps cinematic motion subtle and disables it for reduced-motion users',()=>{
  const css=readFileSync(new URL('../src/luxury-experience.css',import.meta.url),'utf8');
  assert.match(html,/hero-cinematic-label/); assert.match(css,/alhana-hero-drift/); assert.match(css,/prefers-reduced-motion:reduce\)\{\.hero:before\{animation:none/);
});
