import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolveView } from '../web/src/campus.js';
import legacy from '../data/legacy-mapping.json' with { type: 'json' };

const spots = JSON.parse(readFileSync('data/spots.geojson')).features;
const ids = new Set(spots.map(f => f.properties.pos));
const view = query => resolveView(new URLSearchParams(query), spots);

test('預設基隆，直接開啟馬祖，無效校區回基隆', () => {
  assert.equal(view('').campus, 'keelung');
  assert.equal(view('campus=matsu').campus, 'matsu');
  assert.equal(view('campus=nangan').campus, 'keelung');
  assert.equal(view('campus=matsu&spot=bad').notice, 'badSpot');
});

test('校區切換不改變語言參數，景點優先於校區', () => {
  const params = new URLSearchParams('lang=en&campus=keelung&spot=m02');
  assert.deepEqual(resolveView(params, spots), { campus: 'matsu', selected: 'm02', notice: null });
  assert.equal(params.get('lang'), 'en');
  assert.equal(view('campus=matsu&spot=p12').campus, 'keelung');
});

test('BUG-4：舊 pos=60 對應 p60，現行 spot 優先', () => {
  assert.equal(view('pos=60').selected, 'p60');
  assert.equal(view('pos=m02').campus, 'matsu');
  assert.equal(view('spot=m02&pos=60').selected, 'm02');
});

function validateMapping({ paths, pos }) {
  assert.equal(paths['/'], '/');
  assert.equal(paths['/index.html'], '/?campus=keelung');
  assert.equal(paths['/index2.html'], '/?campus=matsu');
  for (const target of Object.values(paths)) {
    const url = new URL(target, 'https://campus.invalid');
    assert.equal(url.origin, 'https://campus.invalid');
    assert.equal(url.pathname, '/');
    assert.equal(url.hash, '');
    for (const [key, value] of url.searchParams) {
      assert.ok({ campus: ['keelung', 'matsu'], lang: ['en', 'zh'], spot: [...ids] }[key]?.includes(value), target);
    }
  }
  for (const id of Object.values(pos)) assert.ok(ids.has(id), id);
}

test('舊站對應目標存在，錯誤校區與不存在的景點驗證失敗', () => {
  validateMapping(legacy);
  for (const target of ['/?campus=nangan', '/?spot=p08', 'https://example.org/']) {
    assert.throws(() => validateMapping({ ...legacy, paths: { ...legacy.paths, '/bad': target } }));
  }
  assert.throws(() => validateMapping({ ...legacy, pos: { 60: 'p08' } }));
});
