import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isPointWithinBufferedGeometry } from '../scripts/lib/geo.mjs';

const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const POS = ['p17', 'p34', 'p70', 'p66', 'p65', 'p64', 'p63', 'p51', 'p50', 'p49'];
const patch = read('data/patches/spots/c2.json');
const spots = read('data/spots.geojson').features;
const beining = read('data/campus-boundaries.geojson').features.find((f) => f.properties.campus === 'beining').geometry;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

// ---- 規則函式（回傳錯誤字串陣列；空陣列代表通過） ----
function decimals(n) {
  const s = String(n);
  return s.includes('.') ? s.split('.')[1].length : 0;
}
export function checkEntry(e, nullGeomPos, boundary) {
  const errs = [];
  if (!nullGeomPos.has(e.pos)) errs.push('pos 在 spots.geojson 的 geometry 不是 null');
  if ('coord_by' in e || 'coord_checked_by' in e) errs.push('不得有 coord_by/coord_checked_by');
  if (!['high', 'medium', 'low'].includes(e.confidence)) errs.push('confidence 不合法');
  if (typeof e.note !== 'string') errs.push('note 必須是字串');
  if (e.coordinates === null) {
    if (e.confidence !== 'low') errs.push('coordinates 為 null 時 confidence 必須是 low');
    if (!e.note || !e.note.trim()) errs.push('coordinates 為 null 時 note 不可為空');
    if (e.coord_status === 'placed' || e.coord_status === 'verified') errs.push('不得 placed/verified');
    return errs;
  }
  if (!Array.isArray(e.coordinates) || e.coordinates.length !== 2 || e.coordinates.some((v) => typeof v !== 'number')) {
    errs.push('coordinates 格式錯誤');
    return errs;
  }
  if (e.coord_status !== 'candidate') errs.push('coord_status 必須是 candidate');
  if (e.coord_source !== 'overpass-candidate') errs.push('coord_source 必須是 overpass-candidate');
  if (e.coordinates.some((v) => decimals(v) < 6)) errs.push('座標需至少 6 位小數');
  if (!isPointWithinBufferedGeometry(e.coordinates, boundary, 30)) errs.push('座標不在北寧校區邊界（含 30 m）內');
  const m = e.match;
  if (!m || !['way', 'relation', 'node'].includes(m.type) || !Number.isInteger(m.id) || !m.name || !m.method) errs.push('match 不完整');
  if (!Array.isArray(e.evidence) || e.evidence.length === 0) errs.push('evidence 不可為空');
  else if (e.evidence.some((v) => !/^https?:\/\//.test(v.url || '') || !v.quote || v.quote.length > 30 || !DATE.test(v.checked_on || ''))) errs.push('evidence 項目不完整（url、quote≤30 字、checked_on）');
  if (!['high', 'medium'].includes(e.confidence)) errs.push('有座標時 confidence 必須是 high 或 medium');
  return errs;
}

// 「尚未套用（geometry 為 null）」或「已套用本修補（座標等於條目座標）」的 pos。
const entryByPos = new Map(patch.entries.map((e) => [e.pos, e]));
const nullSet = new Set(spots.filter((f) => {
  if (f.geometry === null) return true;
  const e = entryByPos.get(f.properties.pos);
  return Boolean(e) && JSON.stringify(f.geometry.coordinates) === JSON.stringify(e.coordinates);
}).map((f) => f.properties.pos));
const good = {
  pos: 'p17', coordinates: [121.775425, 25.150336], coord_status: 'candidate', coord_source: 'overpass-candidate',
  match: { type: 'relation', id: 20275576, name: '圖書館', method: 'x' },
  evidence: [{ url: 'https://ga.ntou.edu.tw/x', quote: '圖書館 G3', checked_on: '2026-12-31' }],
  confidence: 'high', note: 'n',
};
const nullEntry = { pos: 'p34', coordinates: null, confidence: 'low', note: '已查 OSM 無對應物件' };

// ---- 實際資料 ----
test('(a) 10 個 pos 各一筆，且 geometry 為 null 或已套用本修補', () => {
  assert.equal(patch.group, 'c2');
  assert.match(patch.generated_on, DATE);
  assert.deepEqual(patch.entries.map((e) => e.pos).sort(), [...POS].sort());
  for (const p of POS) assert.ok(nullSet.has(p), `${p} 的 geometry 應為 null 或已套用本修補`);
});

test('(b)(c)(d) 每一筆符合規則', () => {
  for (const e of patch.entries) assert.deepEqual(checkEntry(e, nullSet, beining), [], e.pos);
});

test('(c) 沒有任何 placed / verified / coord_by', () => {
  const s = JSON.stringify(patch);
  assert.doesNotMatch(s, /"placed"|"verified"|coord_by|coord_checked_by/);
});

test('證據文件存在並涵蓋 10 個 pos', () => {
  const md = readFileSync(new URL('../docs/fact-check/patch-c2.md', import.meta.url), 'utf8');
  for (const p of POS) assert.ok(md.includes(p), `${p} 未出現在證據文件`);
  assert.match(md, /查核日期/);
});

// ---- 反例（假資料） ----
test('反例：基準資料通過', () => {
  assert.deepEqual(checkEntry(good, nullSet, beining), []);
  assert.deepEqual(checkEntry(nullEntry, nullSet, beining), []);
});
test('反例：geometry 非 null 的 pos 被擋', () => {
  assert.ok(checkEntry({ ...good, pos: 'p01' }, nullSet, beining).length > 0);
});
test('反例：placed / verified / 錯誤 source 被擋', () => {
  assert.ok(checkEntry({ ...good, coord_status: 'placed' }, nullSet, beining).length > 0);
  assert.ok(checkEntry({ ...good, coord_status: 'verified' }, nullSet, beining).length > 0);
  assert.ok(checkEntry({ ...good, coord_source: 'manual' }, nullSet, beining).length > 0);
});
test('反例：coord_by / coord_checked_by 被擋', () => {
  assert.ok(checkEntry({ ...good, coord_by: 'a' }, nullSet, beining).length > 0);
  assert.ok(checkEntry({ ...good, coord_checked_by: 'b' }, nullSet, beining).length > 0);
});
test('反例：小數位不足被擋', () => {
  assert.ok(checkEntry({ ...good, coordinates: [121.7754, 25.1503] }, nullSet, beining).length > 0);
});
test('反例：校區外座標被擋', () => {
  assert.ok(checkEntry({ ...good, coordinates: [121.774000, 25.140000] }, nullSet, beining).length > 0);
  // 祥豐校區內的點不屬於北寧
  assert.ok(checkEntry({ ...good, coordinates: [121.773000, 25.149500] }, nullSet, beining).length > 0);
});
test('反例：match / evidence 不完整被擋', () => {
  assert.ok(checkEntry({ ...good, match: { type: 'way', id: 1, name: '', method: 'x' } }, nullSet, beining).length > 0);
  assert.ok(checkEntry({ ...good, match: undefined }, nullSet, beining).length > 0);
  assert.ok(checkEntry({ ...good, evidence: [] }, nullSet, beining).length > 0);
  assert.ok(checkEntry({ ...good, evidence: [{ url: 'x', quote: '', checked_on: 'bad' }] }, nullSet, beining).length > 0);
  assert.ok(checkEntry({ ...good, evidence: [{ ...good.evidence[0], quote: 'x'.repeat(31) }] }, nullSet, beining).length > 0);
});
test('反例：有座標但 confidence 為 low 被擋', () => {
  assert.ok(checkEntry({ ...good, confidence: 'low' }, nullSet, beining).length > 0);
});
test('反例：null 座標但 confidence 非 low 或 note 為空被擋', () => {
  assert.ok(checkEntry({ ...nullEntry, confidence: 'medium' }, nullSet, beining).length > 0);
  assert.ok(checkEntry({ ...nullEntry, note: '  ' }, nullSet, beining).length > 0);
  assert.ok(checkEntry({ ...nullEntry, note: undefined }, nullSet, beining).length > 0);
});
