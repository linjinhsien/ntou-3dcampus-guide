import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateBuildings } from '../scripts/validate-buildings.mjs';

const square = (lng, lat) => ({
  type: 'Polygon',
  coordinates: [[[lng, lat], [lng + 1e-4, lat], [lng + 1e-4, lat + 1e-4], [lng, lat]]],
});
const good = { osm_id: 'way/1', campus: 'keelung', name_zh: '測試館', name_en: null, levels: 5, levels_source: 'survey', levels_checked_on: '2026-12-30' };
const rules = (over, geometry = square(121.775, 25.15), release = true) =>
  validateBuildings({ features: [{ properties: { ...good, ...over }, geometry }] }, { release }).map((e) => e.rule);

test('正確建物通過', () => assert.deepEqual(rules({}), []));
test('馬祖校區建物通過', () => assert.deepEqual(rules({ campus: 'matsu' }, square(119.9745, 26.2155)), []));
test('缺或無效 campus', () => {
  assert.deepEqual(rules({ campus: undefined }), ['invalid-campus']);
  assert.deepEqual(rules({ campus: 'nangan' }), ['invalid-campus']);
});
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
test('kind：pier 在 release 免樓層；非法 kind 失敗；下限不使 release 通過', () => {
  assert.deepEqual(rules({ levels: null, kind: 'pier' }), []);
  assert.deepEqual(rules({ levels: null, kind: 'ferry' }), ['invalid-kind', 'missing-levels']);
  const lower = { levels: null, levels_min: 4, levels_min_basis: '官方資料至少 4 層', levels_min_source: 'survey', levels_min_source_url: null, levels_min_checked_on: '2026-12-30' };
  assert.deepEqual(rules(lower, undefined, false), []);
  assert.deepEqual(rules(lower), ['missing-levels']);
});
test('既有規則不受下限欄位影響：有 levels 時 levels_min 並存失敗', () => {
  assert.deepEqual(rules({ levels_min: 3, levels_min_basis: 'x', levels_min_source: 'survey', levels_min_source_url: null, levels_min_checked_on: '2026-12-30' }), ['levels-min-with-levels']);
});
test('repo 內資料含基隆 59（含 1 個碼頭、1 棟估計外形）+ 馬祖 7 共 66 棟並通過 draft 驗證', () => {
  const data = JSON.parse(readFileSync('data/campus-buildings.geojson', 'utf8'));
  assert.equal(data.features.length, 66);
  assert.equal(data.features.filter((f) => f.properties.campus === 'keelung').length, 59);
  const piers = data.features.filter((f) => f.properties.kind === 'pier');
  assert.deepEqual(piers.map((f) => f.properties.osm_id), ['way/704093649'], '目前只有小艇碼頭一個 pier');
  assert.equal(data.features.filter((f) => f.properties.campus === 'matsu').length, 7);
  const mulan = data.features.find((f) => f.properties.osm_id === 'way/1495014006');
  assert.ok(mulan, '應包含木蘭海洋海事教育大樓');
  assert.equal(mulan.properties.campus, 'keelung');
  assert.equal(mulan.properties.levels, 7);
  assert.deepEqual(validateBuildings(data), []);
});
