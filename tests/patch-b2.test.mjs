import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const IDS = ['way/367832839', 'way/1484287274', 'way/367681562', 'way/367681563', 'way/367832837',
  'way/367832840', 'way/367832842', 'way/367832844', 'way/367832846'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const hostOk = (u) => {
  try {
    const x = new URL(u);
    if (x.protocol !== 'https:') return false;
    const h = x.hostname;
    return h === 'ntou.edu.tw' || h.endsWith('.ntou.edu.tw') || h === 'gov.tw' || h.endsWith('.gov.tw');
  } catch { return false; }
};
const nonEmpty = (s) => typeof s === 'string' && s.trim().length > 0;

// 回傳違規規則名稱清單
export function validateEntry(e) {
  const r = [];
  if (!/^(way|relation)\/\d+$/.test(e.osm_id ?? '')) r.push('bad-osm-id');
  for (const k of ['name_zh', 'name_en']) if (e[k] !== null && e[k] !== undefined && !nonEmpty(e[k])) r.push('bad-name');
  if (!Array.isArray(e.name_evidence)) r.push('bad-name-evidence');
  if (!Array.isArray(e.evidence)) r.push('bad-evidence');
  if (!['high', 'medium', 'low'].includes(e.confidence)) r.push('bad-confidence');
  if (e.levels === null) {
    if (e.confidence !== 'low') r.push('null-needs-low');
    if (!nonEmpty(e.note)) r.push('null-needs-note');
  } else {
    if (!Number.isInteger(e.levels) || e.levels < 1 || e.levels > 15) r.push('levels-range');
    if (e.levels_source !== 'official') r.push('source-not-official');
    if (!hostOk(e.levels_source_url)) r.push('source-url');
    if (!DATE.test(e.levels_checked_on ?? '')) r.push('checked-on');
    if (!['high', 'medium'].includes(e.confidence)) r.push('confidence-too-low');
    if (!Array.isArray(e.evidence) || e.evidence.length < 1) r.push('evidence-missing');
    else for (const ev of e.evidence) {
      if (!nonEmpty(ev.quote) || [...ev.quote].length > 30) r.push('quote');
      if (!hostOk(ev.url)) r.push('evidence-url');
      if (!DATE.test(ev.checked_on ?? '')) r.push('evidence-date');
    }
    if (e.confidence === 'medium' && !nonEmpty(e.note)) r.push('medium-needs-note');
  }
  return [...new Set(r)];
}

export function validateFile(p, ids) {
  const r = [];
  if (!nonEmpty(p.group)) r.push('group');
  if (!DATE.test(p.generated_on ?? '')) r.push('generated-on');
  if (!Array.isArray(p.entries)) return [...r, 'entries'];
  const seen = new Set();
  for (const e of p.entries) { if (seen.has(e.osm_id)) r.push('duplicate'); seen.add(e.osm_id); }
  for (const id of IDS) if (!seen.has(id)) r.push('missing-' + id);
  for (const e of p.entries) if (ids && !ids.has(e.osm_id)) r.push('unknown-id');
  return r;
}

const good = () => ({
  osm_id: 'way/1', name_zh: null, name_en: null, name_evidence: [], levels: 5, levels_source: 'official',
  levels_checked_on: '2026-12-31', levels_source_url: 'https://ga.ntou.edu.tw/x',
  evidence: [{ url: 'https://ga.ntou.edu.tw/x', quote: '地上五層', checked_on: '2026-12-31' }],
  confidence: 'high', note: '',
});
const nul = () => ({ ...good(), levels: null, levels_source: null, levels_source_url: null, evidence: [], confidence: 'low', note: '已查 A' });

// ---- 規則的反例（假資料）----
test('反例：正確的非 null 與 null 條目通過', () => {
  assert.deepEqual(validateEntry(good()), []);
  assert.deepEqual(validateEntry(nul()), []);
});
test('反例：levels 非整數或超出 1~15', () => {
  for (const levels of [0, 16, 2.5, '5']) assert.ok(validateEntry({ ...good(), levels }).includes('levels-range'), String(levels));
});
test('反例：levels_source 非 official', () => {
  for (const s of ['survey', 'osm', null]) assert.ok(validateEntry({ ...good(), levels_source: s }).includes('source-not-official'));
});
test('反例：來源網址非 https 或網域不符', () => {
  for (const u of ['http://ga.ntou.edu.tw/x', 'https://example.com/x', 'https://evilntou.edu.tw/x', 'https://ntou.edu.tw.evil.com/', null, 'nonsense'])
    assert.ok(validateEntry({ ...good(), levels_source_url: u }).includes('source-url'), String(u));
  assert.deepEqual(validateEntry({ ...good(), levels_source_url: 'https://www.moi.gov.tw/a' }), []);
});
test('反例：evidence 為空或 quote 空白／超過 30 字', () => {
  assert.ok(validateEntry({ ...good(), evidence: [] }).includes('evidence-missing'));
  const ev = good().evidence[0];
  assert.ok(validateEntry({ ...good(), evidence: [{ ...ev, quote: '  ' }] }).includes('quote'));
  assert.ok(validateEntry({ ...good(), evidence: [{ ...ev, quote: '字'.repeat(31) }] }).includes('quote'));
  assert.deepEqual(validateEntry({ ...good(), evidence: [{ ...ev, quote: '字'.repeat(30) }] }), []);
  assert.ok(validateEntry({ ...good(), evidence: [{ ...ev, url: 'https://example.com' }] }).includes('evidence-url'));
});
test('反例：非 null 的 confidence 為 low', () => {
  assert.ok(validateEntry({ ...good(), confidence: 'low' }).includes('confidence-too-low'));
});
test('反例：medium 沒有 note', () => {
  assert.ok(validateEntry({ ...good(), confidence: 'medium', note: '' }).includes('medium-needs-note'));
});
test('反例：null 但 confidence 非 low 或 note 為空', () => {
  assert.ok(validateEntry({ ...nul(), confidence: 'high' }).includes('null-needs-low'));
  assert.ok(validateEntry({ ...nul(), note: '  ' }).includes('null-needs-note'));
});
test('反例：整份檔案缺筆、重複、未知 id', () => {
  const ids = new Set(IDS);
  const full = { group: 'b2', generated_on: '2026-12-31', entries: IDS.map((osm_id) => ({ ...nul(), osm_id })) };
  assert.deepEqual(validateFile(full, ids), []);
  assert.ok(validateFile({ ...full, entries: full.entries.slice(1) }, ids).some((x) => x.startsWith('missing-')));
  assert.ok(validateFile({ ...full, entries: [...full.entries, full.entries[0]] }, ids).includes('duplicate'));
  assert.ok(validateFile({ ...full, entries: [...full.entries, { ...nul(), osm_id: 'way/999' }] }, ids).includes('unknown-id'));
});

// ---- 真實檔案 ----
const geo = JSON.parse(readFileSync(new URL('../data/campus-buildings.geojson', import.meta.url), 'utf8'));
const geoIds = new Set(geo.features.map((f) => f.properties.osm_id));
test('9 個 osm_id 都存在於 campus-buildings.geojson', () => {
  for (const id of IDS) assert.ok(geoIds.has(id), id);
});
test('data/patches/buildings/b2.json 符合 PATCH-FORMAT', () => {
  const p = JSON.parse(readFileSync(new URL('../data/patches/buildings/b2.json', import.meta.url), 'utf8'));
  assert.equal(p.group, 'b2');
  assert.deepEqual(validateFile(p, geoIds), []);
  assert.equal(p.entries.length, 9);
  for (const e of p.entries) assert.deepEqual(validateEntry(e), [], e.osm_id);
});
