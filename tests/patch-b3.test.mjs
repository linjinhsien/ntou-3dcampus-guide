import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const IDS = [
  'way/367681578', 'way/367681573', 'way/367900184', 'way/367903052',
  'way/1484287823', 'way/1002847587', 'way/1498230143', 'way/1519743830',
];
const CONFLICT_IDS = ['way/367900184', 'way/367903052'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const KEYS = ['osm_id', 'name_zh', 'name_en', 'name_evidence', 'levels', 'levels_source',
  'levels_checked_on', 'levels_source_url', 'evidence', 'confidence', 'note'];

const officialHost = (u) => {
  let url;
  try { url = new URL(u); } catch { return false; }
  if (url.protocol !== 'https:') return false;
  const h = url.hostname;
  return h === 'ntou.edu.tw' || h.endsWith('.ntou.edu.tw') || h === 'gov.tw' || h.endsWith('.gov.tw');
};
const ev = (e) => e && typeof e === 'object' && typeof e.url === 'string' && e.url.startsWith('https://') &&
  typeof e.quote === 'string' && e.quote.trim() !== '' && [...e.quote].length <= 30 && DATE.test(e.checked_on ?? '');

// (b) 結構
export const structureErrors = (entry) => {
  const errs = [];
  if (!entry || typeof entry !== 'object') return ['not-object'];
  for (const k of KEYS) if (!(k in entry)) errs.push(`missing:${k}`);
  if (typeof entry.osm_id !== 'string' || !/^(way|relation)\/\d+$/.test(entry.osm_id)) errs.push('bad-osm-id');
  if (!Array.isArray(entry.evidence)) errs.push('evidence-not-array');
  if (!Array.isArray(entry.name_evidence)) errs.push('name-evidence-not-array');
  if (!['high', 'medium', 'low'].includes(entry.confidence)) errs.push('bad-confidence');
  if (typeof entry.note !== 'string') errs.push('note-not-string');
  return errs;
};
// (c) 非 null
export const nonNullErrors = (e) => {
  const errs = [];
  if (e.levels === null) return errs;
  if (!Number.isInteger(e.levels) || e.levels < 1 || e.levels > 15) errs.push('levels-range');
  if (e.levels_source !== 'official') errs.push('source-not-official');
  if (!officialHost(e.levels_source_url)) errs.push('source-url');
  if (!DATE.test(e.levels_checked_on ?? '')) errs.push('checked-on');
  if (!Array.isArray(e.evidence) || e.evidence.length < 1) errs.push('evidence-empty');
  else if (!e.evidence.every(ev)) errs.push('evidence-quote');
  else if (!e.evidence.every((x) => officialHost(x.url))) errs.push('evidence-host');
  if (!['high', 'medium'].includes(e.confidence)) errs.push('confidence');
  return errs;
};
// (d)(e) null
export const nullErrors = (e) => {
  const errs = [];
  if (e.levels !== null) return errs;
  if (e.confidence !== 'low') errs.push('confidence-not-low');
  if (typeof e.note !== 'string' || e.note.trim() === '') errs.push('note-empty');
  else if (CONFLICT_IDS.includes(e.osm_id) && !e.note.includes('衝突')) errs.push('conflict-not-mentioned');
  if (e.levels_source !== null || e.levels_source_url !== null) errs.push('null-with-source');
  return errs;
};

// (a) 集合
export const idSetErrors = (entries, known) => {
  const ids = entries.map((e) => e.osm_id);
  const errs = [];
  if (new Set(ids).size !== ids.length) errs.push('duplicate');
  for (const id of IDS) if (!ids.includes(id)) errs.push(`missing:${id}`);
  for (const id of ids) {
    if (!IDS.includes(id)) errs.push(`extra:${id}`);
    if (!known.has(id)) errs.push(`unknown:${id}`);
  }
  return errs;
};

const load = () => JSON.parse(readFileSync('data/patches/buildings/b3.json', 'utf8'));
const geo = JSON.parse(readFileSync('data/campus-buildings.geojson', 'utf8'));
const geoIds = new Set(geo.features.map((f) => f.properties.osm_id));

const good = () => ({
  osm_id: 'way/367681573', name_zh: null, name_en: null, name_evidence: [], levels: 2,
  levels_source: 'official', levels_checked_on: '2026-12-31',
  levels_source_url: 'https://www.ntou.edu.tw/x',
  evidence: [{ url: 'https://www.ntou.edu.tw/x', quote: '地上二層', checked_on: '2026-12-31' }],
  confidence: 'high', note: '',
});
const nul = (id = 'way/1519743830') => ({ ...good(), osm_id: id, levels: null, levels_source: null,
  levels_source_url: null, levels_checked_on: null, evidence: [], confidence: 'low', note: '查無' });

// ---- 實際檔案 ----
test('(a) 8 個 osm_id 各一筆且存在於 campus-buildings.geojson', () => {
  const p = load();
  assert.equal(p.group, 'b3');
  assert.match(p.generated_on, DATE);
  assert.deepEqual(idSetErrors(p.entries, geoIds), []);
});
test('(b)(c)(d)(e) 實際條目符合規則', () => {
  for (const e of load().entries) {
    assert.deepEqual(structureErrors(e), [], e.osm_id);
    assert.deepEqual(nonNullErrors(e), [], e.osm_id);
    assert.deepEqual(nullErrors(e), [], e.osm_id);
    for (const x of e.evidence) assert.ok(ev(x) && officialHost(x.url), `${e.osm_id} evidence ${x.url}`);
    if (e.name_zh !== null || e.name_en !== null) assert.ok(e.name_evidence.length > 0, `${e.osm_id} name`);
  }
});
test('每棟建物 note 不得空白', () => {
  for (const e of load().entries) assert.ok(e.note.trim().length > 0, e.osm_id);
});

// ---- 反例（假資料）----
test('反例 (a)：缺、重複、多出、不在 geojson', () => {
  const full = IDS.map((id) => ({ osm_id: id }));
  assert.deepEqual(idSetErrors(full, new Set(IDS)), []);
  assert.ok(idSetErrors(full.slice(1), new Set(IDS)).some((x) => x.startsWith('missing:')));
  assert.ok(idSetErrors([...full, full[0]], new Set(IDS)).includes('duplicate'));
  assert.ok(idSetErrors([...full, { osm_id: 'way/1' }], new Set(IDS)).includes('extra:way/1'));
  assert.ok(idSetErrors(full, new Set(IDS.slice(1))).includes(`unknown:${IDS[0]}`));
});
test('反例 (b)：缺欄位、壞 id、壞 confidence', () => {
  const e = good(); delete e.note;
  assert.ok(structureErrors(e).includes('missing:note'));
  assert.ok(structureErrors({ ...good(), osm_id: 'node/1' }).includes('bad-osm-id'));
  assert.ok(structureErrors({ ...good(), confidence: 'certain' }).includes('bad-confidence'));
  assert.deepEqual(structureErrors(good()), []);
});
test('反例 (c)：非 null 但不合規', () => {
  assert.deepEqual(nonNullErrors(good()), []);
  assert.ok(nonNullErrors({ ...good(), levels_source: 'osm' }).includes('source-not-official'));
  assert.ok(nonNullErrors({ ...good(), levels_source: 'survey' }).includes('source-not-official'));
  assert.ok(nonNullErrors({ ...good(), levels_source_url: 'http://www.ntou.edu.tw/x' }).includes('source-url'));
  assert.ok(nonNullErrors({ ...good(), levels_source_url: 'https://evilntou.edu.tw/x' }).includes('source-url'));
  assert.ok(nonNullErrors({ ...good(), levels_source_url: 'https://example.com/x' }).includes('source-url'));
  assert.deepEqual(nonNullErrors({ ...good(), levels_source_url: 'https://www.moe.gov.tw/x' }), []);
  assert.ok(nonNullErrors({ ...good(), evidence: [] }).includes('evidence-empty'));
  assert.ok(nonNullErrors({ ...good(), evidence: [{ url: 'https://www.ntou.edu.tw/x', quote: '  ', checked_on: '2026-12-31' }] }).includes('evidence-quote'));
  assert.ok(nonNullErrors({ ...good(), evidence: [{ url: 'https://www.ntou.edu.tw/x', quote: '字'.repeat(31), checked_on: '2026-12-31' }] }).includes('evidence-quote'));
  assert.ok(nonNullErrors({ ...good(), evidence: [{ url: 'https://example.com/x', quote: '地上二層', checked_on: '2026-12-31' }] }).includes('evidence-host'));
  assert.ok(nonNullErrors({ ...good(), confidence: 'low' }).includes('confidence'));
  for (const levels of [0, 16, 2.5, '2']) assert.ok(nonNullErrors({ ...good(), levels }).includes('levels-range'));
});
test('反例 (d)：null 但 confidence 非 low 或 note 空', () => {
  assert.deepEqual(nullErrors(nul()), []);
  assert.ok(nullErrors({ ...nul(), confidence: 'medium' }).includes('confidence-not-low'));
  assert.ok(nullErrors({ ...nul(), note: ' ' }).includes('note-empty'));
  assert.ok(nullErrors({ ...nul(), levels_source: 'official' }).includes('null-with-source'));
});
test('反例 (e)：體育館／學生活動中心 null 但 note 未提衝突', () => {
  for (const id of CONFLICT_IDS) {
    assert.ok(nullErrors({ ...nul(id), note: '查無' }).includes('conflict-not-mentioned'));
    assert.deepEqual(nullErrors({ ...nul(id), note: '來源衝突：A 與 B' }), []);
  }
});
test('反例：null 條目附帶的 evidence 也必須格式正確', () => {
  const bad = { url: 'http://x.ntou.edu.tw/', quote: '字', checked_on: '2026-12-31' };
  assert.equal(ev(bad) && officialHost(bad.url), false);
  assert.equal(ev({ url: 'https://ga.ntou.edu.tw/x', quote: '', checked_on: '2026-12-31' }), false);
  assert.equal(ev({ url: 'https://ga.ntou.edu.tw/x', quote: '字', checked_on: '12/31' }), false);
  assert.equal(ev({ url: 'https://ga.ntou.edu.tw/x', quote: '字', checked_on: '2026-12-31' }), true);
});
