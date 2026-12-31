import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const IDS = [
  'way/367832849', 'way/603542079', 'way/367832850', 'way/367832851',
  'way/367832853', 'way/1488866463', 'way/1488646510', 'way/367681568',
  'way/367681567', 'way/367681565', 'way/367681569',
];
const PATCH_PATH = new URL('../data/patches/buildings/b1.json', import.meta.url);
const GEO_PATH = new URL('../data/campus-buildings.geojson', import.meta.url);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// ---- 規則函式（回傳錯誤字串陣列；空陣列代表通過）----
export function hostOk(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:') return false;
    const h = u.hostname.toLowerCase();
    return h === 'ntou.edu.tw' || h.endsWith('.ntou.edu.tw') || h === 'gov.tw' || h.endsWith('.gov.tw');
  } catch { return false; }
}

export function checkStructure(e) {
  const errs = [];
  if (!/^(way|relation)\/\d+$/.test(e.osm_id ?? '')) errs.push('osm_id 格式錯誤');
  for (const k of ['name_zh', 'name_en']) if (!(k in e)) errs.push(`缺 ${k}`);
  if (!Array.isArray(e.name_evidence)) errs.push('name_evidence 須為陣列');
  if (!('levels' in e)) errs.push('缺 levels');
  if (!['high', 'medium', 'low'].includes(e.confidence)) errs.push('confidence 不合法');
  if (typeof e.note !== 'string') errs.push('note 須為字串');
  if (!Array.isArray(e.evidence)) errs.push('evidence 須為陣列');
  return errs;
}

export function checkLevelsNonNull(e) {
  const errs = [];
  if (e.levels === null) return errs;
  if (!Number.isInteger(e.levels) || e.levels < 1 || e.levels > 15) errs.push('levels 須為 1~15 整數');
  if (e.levels_source !== 'official') errs.push('levels_source 須為 official');
  if (!hostOk(e.levels_source_url)) errs.push('levels_source_url 網域/協定不合');
  if (!DATE_RE.test(e.levels_checked_on ?? '')) errs.push('levels_checked_on 格式錯誤');
  if (!['high', 'medium'].includes(e.confidence)) errs.push('confidence 須為 high/medium');
  if (!Array.isArray(e.evidence) || e.evidence.length < 1) errs.push('evidence 至少 1 筆');
  for (const ev of e.evidence ?? []) {
    if (!hostOk(ev.url)) errs.push('evidence.url 網域不合');
    if (typeof ev.quote !== 'string' || ev.quote.trim() === '') errs.push('quote 不得為空');
    else if ([...ev.quote].length > 30) errs.push('quote 超過 30 字');
    if (!DATE_RE.test(ev.checked_on ?? '')) errs.push('evidence.checked_on 格式錯誤');
  }
  if (e.confidence === 'medium' && !/推|下限|至少/.test(e.note ?? '')) errs.push('medium 的 note 須寫推論過程');
  return errs;
}

export function checkLevelsNull(e) {
  const errs = [];
  if (e.levels !== null) return errs;
  if (e.confidence !== 'low') errs.push('levels 為 null 時 confidence 須為 low');
  if (typeof e.note !== 'string' || e.note.trim() === '') errs.push('levels 為 null 時 note 不得為空');
  if (e.levels_source !== null || e.levels_source_url !== null) errs.push('levels 為 null 時來源欄位須為 null');
  for (const ev of e.evidence ?? []) {
    if (!hostOk(ev.url)) errs.push('evidence.url 網域不合');
    if (typeof ev.quote !== 'string' || ev.quote.trim() === '') errs.push('quote 不得為空');
    else if ([...ev.quote].length > 30) errs.push('quote 超過 30 字');
    if (!DATE_RE.test(ev.checked_on ?? '')) errs.push('evidence.checked_on 格式錯誤');
  }
  return errs;
}

export function checkNot20(e) {
  return e.osm_id === 'way/367832849' && e.levels === 20 ? ['電機二館 levels 不得為 20'] : [];
}

export function checkSet(entries, geoIds) {
  const errs = [];
  const seen = new Map();
  for (const e of entries) seen.set(e.osm_id, (seen.get(e.osm_id) ?? 0) + 1);
  for (const id of IDS) if (seen.get(id) !== 1) errs.push(`${id} 應恰好一筆，實際 ${seen.get(id) ?? 0}`);
  for (const e of entries) {
    if (!IDS.includes(e.osm_id)) errs.push(`多餘 id ${e.osm_id}`);
    if (!geoIds.has(e.osm_id)) errs.push(`geojson 不存在 ${e.osm_id}`);
  }
  return errs;
}

// ---- 讀真實資料 ----
const patch = JSON.parse(readFileSync(PATCH_PATH, 'utf8'));
const geoIds = new Set(JSON.parse(readFileSync(GEO_PATH, 'utf8')).features.map((f) => f.properties.osm_id));
const entries = patch.entries;

test('(a) 11 個 osm_id 各一筆且存在於 geojson', () => {
  assert.equal(patch.group, 'b1');
  assert.deepEqual(checkSet(entries, geoIds), []);
  assert.equal(entries.length, 11);
});
test('(b) 每筆結構符合 PATCH-FORMAT', () => {
  for (const e of entries) assert.deepEqual(checkStructure(e), [], e.osm_id);
});
test('(c) levels 非 null 的筆符合官方來源規則', () => {
  for (const e of entries) assert.deepEqual(checkLevelsNonNull(e), [], e.osm_id);
});
test('(d) levels 為 null 的筆 confidence=low 且 note 非空', () => {
  for (const e of entries) assert.deepEqual(checkLevelsNull(e), [], e.osm_id);
});
test('(e) 電機二館 levels 不得為 20', () => {
  for (const e of entries) assert.deepEqual(checkNot20(e), [], e.osm_id);
});

// ---- (f) 反例：假資料必須被各規則攔下 ----
const good = {
  osm_id: 'way/367832849', name_zh: null, name_en: null, name_evidence: [],
  levels: 5, levels_source: 'official', levels_checked_on: '2026-12-31',
  levels_source_url: 'https://x.ntou.edu.tw/a', confidence: 'high', note: 'n',
  evidence: [{ url: 'https://x.ntou.edu.tw/a', quote: '地上五層', checked_on: '2026-12-31' }],
};
const mut = (o) => ({ ...good, ...o });
test('(f) 正例通過', () => {
  assert.deepEqual([...checkStructure(good), ...checkLevelsNonNull(good), ...checkNot20(good)], []);
});
test('(f) 反例：缺筆/重複/多餘/不存在於 geojson', () => {
  assert.ok(checkSet(entries.slice(1), geoIds).length > 0);
  assert.ok(checkSet([...entries, entries[0]], geoIds).length > 0);
  assert.ok(checkSet([...entries, { osm_id: 'way/1' }], geoIds).length > 0);
  assert.ok(checkSet(entries, new Set()).length > 0);
});
test('(f) 反例：結構錯誤', () => {
  assert.ok(checkStructure(mut({ osm_id: 'foo' })).length);
  assert.ok(checkStructure(mut({ confidence: 'x' })).length);
  assert.ok(checkStructure(mut({ evidence: null })).length);
  assert.ok(checkStructure(mut({ note: undefined })).length);
});
test('(f) 反例：非 null levels 的各項違規', () => {
  const bad = [
    { levels_source: 'survey' },
    { levels_source: 'osm' },
    { levels_source_url: 'http://a.ntou.edu.tw/x' },
    { levels_source_url: 'https://example.com/ntou.edu.tw' },
    { levels_source_url: 'https://evilntou.edu.tw/x' },
    { levels_source_url: 'https://www.jjpan.com/x' },
    { evidence: [] },
    { evidence: [{ url: 'https://a.ntou.edu.tw', quote: '', checked_on: '2026-12-31' }] },
    { evidence: [{ url: 'https://a.ntou.edu.tw', quote: '字'.repeat(31), checked_on: '2026-12-31' }] },
    { evidence: [{ url: 'https://a.com', quote: 'x', checked_on: '2026-12-31' }] },
    { confidence: 'low' },
    { levels: 0 }, { levels: 16 }, { levels: 20 }, { levels: 5.5 }, { levels: '5' },
    { confidence: 'medium', note: '無說明' },
  ];
  for (const b of bad) assert.ok(checkLevelsNonNull(mut(b)).length > 0, JSON.stringify(b));
  assert.ok(hostOk('https://a.gov.tw/x'));
  assert.ok(!hostOk('not a url'));
});
test('(f) 反例：null levels 的違規', () => {
  const validNull = { levels: null, levels_source: null, levels_source_url: null, confidence: 'low', note: '已查 X' };
  assert.ok(checkLevelsNull(mut({ ...validNull, confidence: 'high' })).length);
  assert.ok(checkLevelsNull(mut({ ...validNull, note: '' })).length);
  assert.ok(checkLevelsNull(mut({ ...validNull, note: '  ' })).length);
  assert.ok(checkLevelsNull(mut({ ...validNull, levels_source: 'official' })).length);
  assert.ok(checkLevelsNull(mut({ ...validNull, levels_source_url: 'https://x.ntou.edu.tw/a' })).length);
  assert.ok(checkLevelsNull(mut({ ...validNull, evidence: [{ url: 'http://x.ntou.edu.tw/a', quote: '字', checked_on: '2026-12-31' }] })).length);
  assert.ok(checkLevelsNull(mut({ ...validNull, evidence: [{ url: 'https://x.ntou.edu.tw/a', quote: ' ', checked_on: '2026-12-31' }] })).length);
  assert.ok(checkLevelsNull(mut({ ...validNull, evidence: [{ url: 'https://x.ntou.edu.tw/a', quote: '字'.repeat(31), checked_on: '2026-12-31' }] })).length);
  assert.ok(checkLevelsNull(mut({ ...validNull, evidence: [{ url: 'https://x.ntou.edu.tw/a', quote: '字', checked_on: 'bad' }] })).length);
  assert.deepEqual(checkLevelsNull(mut(validNull)), []);
});
test('(f) 反例：電機二館 20 層被攔下', () => {
  assert.ok(checkNot20(mut({ levels: 20 })).length);
  assert.deepEqual(checkNot20(mut({ osm_id: 'way/603542079', levels: 20 })), []);
});
