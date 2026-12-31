import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateBuildings, summarizeLevels } from '../scripts/validate-buildings.mjs';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const square = (lng = 121.775, lat = 25.15) => ({
  type: 'Polygon',
  coordinates: [[[lng, lat], [lng + 1e-4, lat], [lng + 1e-4, lat + 1e-4], [lng, lat]]],
});
const base = {
  osm_id: 'way/1', campus: 'keelung', name_zh: '測試館', name_en: null,
  levels: null, levels_source: null, levels_checked_on: null, levels_source_url: null,
};
const min = {
  levels_min: 6,
  levels_min_basis: '官方分機表最高房號 EE2-632 → 地上至少 6 層',
  levels_min_source: 'official',
  levels_min_source_url: 'https://ee.ntou.edu.tw/p/412-1062-7888.php?Lang=zh-tw',
  levels_min_checked_on: '2026-12-31',
};
const rules = (over, release = false) =>
  validateBuildings({ features: [{ properties: { ...base, ...over }, geometry: square() }] }, { release }).map((e) => e.rule);
const withMin = (over = {}) => rules({ ...min, ...over });

test('正例：official 下限（draft）通過', () => assert.deepEqual(withMin(), []));
test('正例：official 子網域與 .gov.tw 通過', () => {
  assert.deepEqual(withMin({ levels_min_source_url: 'https://ntou.edu.tw/x' }), []);
  assert.deepEqual(withMin({ levels_min_source_url: 'https://www.moe.gov.tw/x' }), []);
});
test('正例：survey 下限且網址為 null 通過', () =>
  assert.deepEqual(withMin({ levels_min_source: 'survey', levels_min_source_url: null }), []));
test('正例：levels_min 邊界 1 與 15', () => {
  assert.deepEqual(withMin({ levels_min: 1 }), []);
  assert.deepEqual(withMin({ levels_min: 15 }), []);
});
test('正例：沒有下限時 levels_min* 為 null 通過', () =>
  assert.deepEqual(rules({ levels_min: null, levels_min_basis: null, levels_min_source: null, levels_min_source_url: null, levels_min_checked_on: null }), []));

test('反例：偽裝網域', () => {
  for (const u of ['https://ntou.edu.tw.evil.com/x', 'https://evilntou.edu.tw/x', 'https://gov.tw.evil.com/x', 'https://ntou.edu.tw@evil.com/x', 'http://ee.ntou.edu.tw/x', 'https://example.com/x']) {
    assert.deepEqual(withMin({ levels_min_source_url: u }), ['invalid-levels-min-source-url'], u);
  }
});
test('反例：official 無網址', () => {
  assert.deepEqual(withMin({ levels_min_source_url: null }), ['invalid-levels-min-source-url']);
  assert.deepEqual(withMin({ levels_min_source_url: undefined }), ['invalid-levels-min-source-url']);
});
test('反例：survey 帶網址', () =>
  assert.deepEqual(withMin({ levels_min_source: 'survey', levels_min_source_url: 'https://ee.ntou.edu.tw/x' }), ['invalid-levels-min-source-url']));
test('反例：levels 與 levels_min 並存', () =>
  assert.deepEqual(withMin({ levels: 5, levels_source: 'official', levels_checked_on: '2026-12-30' }), ['levels-min-with-levels']));
test('反例：levels_min 為 0／16／小數／字串', () => {
  for (const v of [0, 16, 2.5, '6', -1]) assert.deepEqual(withMin({ levels_min: v }), ['invalid-levels-min'], String(v));
});
test('反例：缺 basis', () => {
  for (const v of [undefined, null, '', '   ']) assert.deepEqual(withMin({ levels_min_basis: v }), ['missing-levels-min-basis'], String(v));
});
test('反例：source 缺或非法', () => {
  for (const v of [undefined, null, 'osm', 'Official']) assert.deepEqual(withMin({ levels_min_source: v }), ['invalid-levels-min-source'], String(v));
});
test('反例：checked_on 缺或不合法', () => {
  for (const v of [undefined, null, '2026/12/31', '2026-13-40']) assert.deepEqual(withMin({ levels_min_checked_on: v }), ['invalid-levels-min-date'], String(v));
});
test('反例：沒有 levels_min 卻有其他 levels_min_* 欄位', () => {
  assert.deepEqual(rules({ levels_min_basis: '憑空' }), ['unexpected-levels-min-field']);
  assert.deepEqual(rules({ levels_min: null, levels_min_source: 'official' }), ['unexpected-levels-min-field']);
});
test('反例：未知欄位 levels_min_foo', () => {
  assert.deepEqual(withMin({ levels_min_foo: 1 }), ['unexpected-levels-min-field']);
  assert.deepEqual(rules({ levels_min_foo: null }), ['unexpected-levels-min-field']);
});

test('kind：building、pier、缺省通過；其他值失敗', () => {
  assert.deepEqual(rules({ kind: 'building', levels: 3, levels_source: 'official', levels_checked_on: '2026-12-30' }), []);
  assert.deepEqual(rules({ kind: 'pier' }), []);
  for (const k of ['Pier', 'dock', '', null, 1]) assert.deepEqual(rules({ kind: k }), ['invalid-kind'], String(k));
});

test('release：只有下限仍失敗（下限不等於已查證）', () => {
  assert.deepEqual(withMin(), []);
  assert.deepEqual(rules({ ...min }, true), ['missing-levels']);
});
test('release：沒有任何樓層資料失敗', () => assert.deepEqual(rules({}, true), ['missing-levels']));
test('release：pier 免樓層通過；building 同樣條件失敗', () => {
  assert.deepEqual(rules({ kind: 'pier' }, true), []);
  assert.deepEqual(rules({ kind: 'building' }, true), ['missing-levels']);
});
test('release：有 levels 的 building 通過', () =>
  assert.deepEqual(rules({ levels: 3, levels_source: 'survey', levels_checked_on: '2026-12-30' }, true), []));

test('summarizeLevels：已查證、下限、無資料與碼頭分開計', () => {
  const f = (over) => ({ properties: { ...base, ...over }, geometry: square() });
  const c = { features: [
    f({ osm_id: 'way/1', levels: 3, levels_source: 'official', levels_checked_on: '2026-12-30' }),
    f({ osm_id: 'way/2', ...min }),
    f({ osm_id: 'way/3', ...min }),
    f({ osm_id: 'way/4' }),
    f({ osm_id: 'way/5', kind: 'pier' }),
  ] };
  assert.deepEqual(summarizeLevels(c), { verified: 1, lower: 2, none: 1, pier: 1, minor: 0, total: 4 });
});

test('CLI：draft 輸出列出已查證／下限／無資料（碼頭單獨列出）', () => {
  const root = mkdtempSync(join(tmpdir(), 'lm-'));
  const src = join(REPO, 'data/campus-buildings.geojson');
  const data = JSON.parse(readFileSync(src, 'utf8'));
  // 不依賴真實資料有沒有碼頭：先移除，再疊加本測試自己的假碼頭。
  data.features = data.features.filter((f) => f.properties.kind !== 'pier');
  // 同理，清掉真實資料已套用的下限，只留本測試自己設定的那一筆。
  for (const f of data.features) {
    Object.assign(f.properties, { levels_min: null, levels_min_basis: null, levels_min_source: null, levels_min_source_url: null, levels_min_checked_on: null });
  }
  const p = data.features[0].properties;
  Object.assign(p, { levels: null, levels_source: null, levels_checked_on: null, levels_source_url: null, ...min });
  data.features[1].properties.kind = 'pier';
  data.features[1].properties.levels = null;
  mkdirSync(join(root, 'data'), { recursive: true });
  writeFileSync(join(root, 'data/campus-buildings.geojson'), JSON.stringify(data));
  const r = spawnSync(process.execPath, [join(REPO, 'scripts/validate-buildings.mjs')], { encoding: 'utf8', cwd: root });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /已查證 \d+、下限 1、無資料 \d+/);
  assert.match(r.stdout, /碼頭 1/);
  const rel = spawnSync(process.execPath, [join(REPO, 'scripts/validate-buildings.mjs'), '--release'], { encoding: 'utf8', cwd: root });
  assert.equal(rel.status, 1);
  rmSync(root, { recursive: true, force: true });
});
