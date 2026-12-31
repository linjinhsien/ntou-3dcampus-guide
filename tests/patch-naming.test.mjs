import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const PATCH_PATH = new URL('../data/patches/buildings/naming.json', import.meta.url);
const BUILDINGS_PATH = new URL('../data/campus-buildings.geojson', import.meta.url);

export const TARGET_IDS = [
  'way/367832868', 'way/1495010199', 'way/1495028535', 'way/1495029475', 'way/1495030738',
  'way/1519743828', 'way/1519743829', 'way/1519743831', 'way/1520837769',
];

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const OSM_ID = /^(way|relation)\/\d+$/;
const isDate = (s) => typeof s === 'string' && DATE.test(s) && !Number.isNaN(Date.parse(s));
const isOfficialHost = (h) => h === 'ntou.edu.tw' || h.endsWith('.ntou.edu.tw') || h === 'gov.tw' || h.endsWith('.gov.tw');

/** 驗證單筆證據：https、官方網域、quote 非空且 ≤ 30 字、checked_on 為日期。 */
export function evidenceErrors(ev) {
  const errs = [];
  let url = null;
  try { url = new URL(ev?.url); } catch { errs.push('evidence-url-invalid'); }
  if (url) {
    if (url.protocol !== 'https:') errs.push('evidence-url-not-https');
    if (!isOfficialHost(url.hostname)) errs.push('evidence-url-not-official');
  }
  if (typeof ev?.quote !== 'string' || ev.quote.trim() === '') errs.push('evidence-quote-empty');
  else if ([...ev.quote].length > 30) errs.push('evidence-quote-too-long');
  if (!isDate(ev?.checked_on)) errs.push('evidence-date-invalid');
  return errs;
}

/** 驗證整份修補檔；buildings 為 { osm_id: name_zh } 對照表。回傳錯誤碼陣列。 */
export function validatePatch(patch, buildings, targetIds = TARGET_IDS) {
  const errs = [];
  if (typeof patch?.group !== 'string' || !patch.group) errs.push('group');
  if (!isDate(patch?.generated_on)) errs.push('generated_on');
  if (!Array.isArray(patch?.entries)) return [...errs, 'entries'];
  const seen = new Set();
  for (const e of patch.entries) {
    const tag = (c) => errs.push(`${c}:${e?.osm_id}`);
    if (!OSM_ID.test(e?.osm_id ?? '')) { tag('osm_id-format'); continue; }
    if (seen.has(e.osm_id)) tag('duplicate');
    seen.add(e.osm_id);
    if (!(e.osm_id in buildings)) tag('unknown-building');
    else if (buildings[e.osm_id] !== null && buildings[e.osm_id] !== e.name_zh) tag('already-named');
    for (const k of ['name_zh', 'name_en']) if (e[k] !== null && (typeof e[k] !== 'string' || !e[k].trim())) tag(`${k}-type`);
    if (!Array.isArray(e.name_evidence)) tag('name_evidence-type');
    if (!Array.isArray(e.evidence)) tag('evidence-type');
    if (e.name_zh !== null && e.name_zh !== undefined) {
      if (!Array.isArray(e.name_evidence) || e.name_evidence.length < 1) tag('named-without-evidence');
      for (const ev of e.name_evidence ?? []) for (const c of evidenceErrors(ev)) tag(c);
      if (!['high', 'medium'].includes(e.confidence)) tag('named-confidence');
    } else {
      if (e.name_en !== null) tag('name_en-without-name_zh');
      if (e.confidence !== 'low') tag('unnamed-confidence-not-low');
    }
    if (!['high', 'medium', 'low'].includes(e.confidence)) tag('confidence-invalid');
    if (typeof e.note !== 'string' || !e.note.trim()) tag('note-empty');
    for (const k of ['levels', 'levels_source', 'levels_checked_on', 'levels_source_url']) if (e[k] !== null) tag(`${k}-not-null`);
  }
  for (const id of targetIds) if (!seen.has(id)) errs.push(`missing:${id}`);
  const targets = new Set(targetIds);
  for (const id of seen) if (!targets.has(id)) errs.push(`unexpected:${id}`);
  return errs;
}

// ---------- 真實資料 ----------
const buildings = Object.fromEntries(
  JSON.parse(readFileSync(BUILDINGS_PATH, 'utf8')).features.map((f) => [f.properties.osm_id, f.properties.name_zh]),
);
const load = () => JSON.parse(readFileSync(PATCH_PATH, 'utf8'));

test('(a) 修補檔存在且結構符合 PATCH-FORMAT', () => {
  assert.ok(existsSync(PATCH_PATH), 'data/patches/buildings/naming.json 不存在');
  const p = load();
  assert.equal(p.group, 'naming');
  const errs = validatePatch(p, buildings).filter((e) => !/^(missing|duplicate|unknown|already|unexpected)/.test(e));
  assert.deepEqual(errs, []);
});

test('(b) 9 個 osm_id 各出現一次、存在於建物檔且無名稱或已套用本修補', () => {
  const p = load();
  assert.deepEqual(p.entries.map((e) => e.osm_id).sort(), [...TARGET_IDS].sort());
  for (const id of TARGET_IDS) {
    assert.ok(id in buildings, id);
    const entry = p.entries.find((e) => e.osm_id === id);
    // 尚未套用為 null；已套用（apply-patches）則等於本條目的名稱。
    assert.ok(buildings[id] === null || buildings[id] === entry.name_zh, id);
  }
});

test('(c) 有名稱的條目具官方原文證據', () => {
  const named = load().entries.filter((e) => e.name_zh !== null);
  assert.ok(named.length >= 1, '至少應辨識出郵局');
  for (const e of named) {
    assert.ok(e.name_evidence.length >= 1, e.osm_id);
    for (const ev of e.name_evidence) assert.deepEqual(evidenceErrors(ev), [], e.osm_id);
  }
});

test('(d) 沒有 levels 非 null 的條目', () => {
  for (const e of load().entries)
    for (const k of ['levels', 'levels_source', 'levels_checked_on', 'levels_source_url']) assert.equal(e[k], null, `${e.osm_id}.${k}`);
});

test('整份驗證無任何錯誤', () => assert.deepEqual(validatePatch(load(), buildings), []));

// ---------- (e) 每條規則的反例 ----------
const okEv = { url: 'https://ga.ntou.edu.tw/p/x.php', quote: '7 郵局 F4', checked_on: '2026-12-31' };
const mk = (over = {}) => ({
  osm_id: 'way/1', name_zh: null, name_en: null, name_evidence: [], levels: null, levels_source: null,
  levels_checked_on: null, levels_source_url: null, evidence: [], confidence: 'low', note: '查無', ...over,
});
const run = (entry, over = {}) =>
  validatePatch({ group: 'g', generated_on: '2026-12-31', entries: [entry] }, { 'way/1': null, 'way/2': 'X' }, ['way/1'], ...[]).concat(over.extra ?? []);

test('反例：證據規則', () => {
  assert.deepEqual(evidenceErrors(okEv), []);
  assert.ok(evidenceErrors({ ...okEv, url: 'http://ga.ntou.edu.tw/x' }).includes('evidence-url-not-https'));
  assert.ok(evidenceErrors({ ...okEv, url: 'https://evil.com/ntou.edu.tw' }).includes('evidence-url-not-official'));
  assert.ok(evidenceErrors({ ...okEv, url: 'https://notntou.edu.tw/' }).includes('evidence-url-not-official'));
  assert.deepEqual(evidenceErrors({ ...okEv, url: 'https://www.post.gov.tw/x' }), []);
  assert.ok(evidenceErrors({ ...okEv, url: 'not a url' }).includes('evidence-url-invalid'));
  assert.ok(evidenceErrors({ ...okEv, quote: '  ' }).includes('evidence-quote-empty'));
  assert.ok(evidenceErrors({ ...okEv, quote: '字'.repeat(31) }).includes('evidence-quote-too-long'));
  assert.deepEqual(evidenceErrors({ ...okEv, quote: '字'.repeat(30) }), []);
  assert.ok(evidenceErrors({ ...okEv, checked_on: '2026/12/31' }).includes('evidence-date-invalid'));
});

test('反例：條目規則', () => {
  assert.deepEqual(run(mk()), []);
  assert.deepEqual(run(mk({ name_zh: '郵局', name_evidence: [okEv], confidence: 'high' })), []);
  assert.ok(run(mk({ name_zh: '郵局', confidence: 'high' })).includes('named-without-evidence:way/1'));
  assert.ok(run(mk({ name_zh: '郵局', name_evidence: [{ ...okEv, url: 'https://example.com' }], confidence: 'high' })).includes('evidence-url-not-official:way/1'));
  assert.ok(run(mk({ name_zh: '郵局', name_evidence: [okEv], confidence: 'low' })).includes('named-confidence:way/1'));
  assert.ok(run(mk({ confidence: 'high' })).includes('unnamed-confidence-not-low:way/1'));
  assert.ok(run(mk({ name_en: 'Post Office' })).includes('name_en-without-name_zh:way/1'));
  assert.ok(run(mk({ note: '' })).includes('note-empty:way/1'));
  assert.ok(run(mk({ levels: 2 })).includes('levels-not-null:way/1'));
  assert.ok(run(mk({ levels_source: 'official' })).includes('levels_source-not-null:way/1'));
  assert.ok(run(mk({ osm_id: 'way/2' })).includes('already-named:way/2'));
  assert.ok(run(mk({ osm_id: 'way/9' })).includes('unknown-building:way/9'));
  assert.ok(run(mk({ osm_id: 'way/abc' })).includes('osm_id-format:way/abc'));
});

test('反例：整檔規則（缺、重複、多餘、頂層欄位）', () => {
  const b = { 'way/1': null, 'way/2': null };
  const wrap = (entries, over = {}) => ({ group: 'g', generated_on: '2026-12-31', entries, ...over });
  assert.ok(validatePatch(wrap([mk()]), b, ['way/1', 'way/2']).includes('missing:way/2'));
  assert.ok(validatePatch(wrap([mk(), mk()]), b, ['way/1']).includes('duplicate:way/1'));
  assert.ok(validatePatch(wrap([mk(), mk({ osm_id: 'way/2' })]), b, ['way/1']).includes('unexpected:way/2'));
  assert.ok(validatePatch(wrap([mk()], { group: '' }), b, ['way/1']).includes('group'));
  assert.ok(validatePatch(wrap([mk()], { generated_on: 'x' }), b, ['way/1']).includes('generated_on'));
  assert.ok(validatePatch({ group: 'g', generated_on: '2026-12-31' }, b, []).includes('entries'));
});
