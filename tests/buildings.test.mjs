import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateBuildings } from '../scripts/validate-buildings.mjs';

const square = (lng, lat) => ({
  type: 'Polygon',
  coordinates: [[[lng, lat], [lng + 1e-4, lat], [lng + 1e-4, lat + 1e-4], [lng, lat]]],
});
const good = { osm_id: 'way/1', name_zh: '測試館', name_en: null, levels: 5, levels_source: 'survey', levels_checked_on: '2026-12-30' };
const rules = (over, geometry = square(121.775, 25.15), release = true) =>
  validateBuildings({ features: [{ properties: { ...good, ...over }, geometry }] }, { release }).map((e) => e.rule);

test('正確建物通過', () => assert.deepEqual(rules({}), []));
test('缺樓層：release 失敗、draft 通過', () => {
  assert.deepEqual(rules({ levels: null }), ['missing-levels']);
  assert.deepEqual(rules({ levels: null }, undefined, false), []);
});
test('缺來源或查核日期', () => {
  assert.deepEqual(rules({ levels_source: null }), ['missing-source']);
  assert.deepEqual(rules({ levels_checked_on: null }), ['missing-source']);
});
test('禁用名稱', () => {
  for (const name_zh of ['Amungus', '綜合2管']) assert.deepEqual(rules({ name_zh }), ['banned-name']);
});
test('樓層不合理', () => {
  assert.deepEqual(rules({ levels: 20 }), ['levels-over-limit']);
  assert.deepEqual(rules({ levels: 0 }), ['invalid-levels']);
});
test('附中範圍建物', () => assert.deepEqual(rules({}, square(121.7718, 25.1475)), ['affiliated-school']));
test('ID 重複', () => {
  const f = { properties: good, geometry: square(121.775, 25.15) };
  assert.deepEqual(validateBuildings({ features: [f, f] }).map((e) => e.rule), ['duplicate-id']);
});
test('repo 內資料通過 draft 驗證', () => {
  const data = JSON.parse(readFileSync('data/campus-buildings.geojson', 'utf8'));
  assert.deepEqual(validateBuildings(data), []);
});
