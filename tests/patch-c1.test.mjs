import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { isPointWithinBufferedGeometry } from '../scripts/lib/geo.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PATCH_PATH = resolve(ROOT, 'data/patches/spots/c1.json');
const POS_LIST = ['p54', 'p14', 'g02', 'p69', 'p60', 'p57', 'p55', 'p40', 'p41', 'p44', 'p45', 'p61'];

const spots = JSON.parse(readFileSync(resolve(ROOT, 'data/spots.geojson'), 'utf8'));
const boundaries = JSON.parse(readFileSync(resolve(ROOT, 'data/campus-boundaries.geojson'), 'utf8'));
const spotByPos = new Map(spots.features.map((f) => [f.properties.pos, f]));
const boundaryByCampus = new Map(boundaries.features.map((f) => [f.properties.campus, f.geometry]));

const isIsoDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const nonEmpty = (s) => typeof s === 'string' && s.trim().length > 0;

/** Returns a list of rule violations (empty = valid). Pure, so it can be tested with fake data. */
export function checkEntry(entry, ctx) {
  const errs = [];
  const { campus, boundary, currentGeometry } = ctx;
  // 尚未套用：geometry 為 null；已套用（apply-patches）：座標等於本條目的座標。
  const applied = currentGeometry !== null && Array.isArray(entry.coordinates)
    && JSON.stringify(currentGeometry.coordinates) === JSON.stringify(entry.coordinates);
  if (currentGeometry !== null && !applied) errs.push('spots.geojson geometry is not null');
  if (!nonEmpty(entry.pos)) errs.push('pos missing');
  if ('coord_by' in entry) errs.push('coord_by must not appear');
  if ('coord_checked_by' in entry) errs.push('coord_checked_by must not appear');
  if (!['high', 'medium', 'low'].includes(entry.confidence)) errs.push('bad confidence');
  if (!Array.isArray(entry.evidence)) errs.push('evidence must be array');

  if (entry.coordinates === null) {
    if (entry.confidence !== 'low') errs.push('null coordinates require confidence low');
    if (!nonEmpty(entry.note)) errs.push('null coordinates require non-empty note');
    if ('coord_status' in entry && entry.coord_status !== undefined && entry.coord_status !== null) {
      errs.push('null coordinates must not carry coord_status');
    }
    return errs;
  }

  if (!Array.isArray(entry.coordinates) || entry.coordinates.length !== 2) {
    errs.push('coordinates must be [lng, lat] or null');
    return errs;
  }
  const [lng, lat] = entry.coordinates;
  if (typeof lng !== 'number' || typeof lat !== 'number') errs.push('coordinates must be numbers');
  for (const v of entry.coordinates) {
    const dec = String(v).split('.')[1] ?? '';
    if (dec.length < 6) errs.push(`coordinate ${v} has fewer than 6 decimals`);
  }
  if (entry.coord_status !== 'candidate') errs.push('coord_status must be candidate');
  if (entry.coord_source !== 'overpass-candidate') errs.push('coord_source must be overpass-candidate');
  if (!['high', 'medium'].includes(entry.confidence)) errs.push('coordinates require confidence high or medium');
  if (!boundary || !isPointWithinBufferedGeometry([lng, lat], boundary, 30).inside) {
    errs.push(`outside ${campus} boundary (+30m)`);
  }
  const m = entry.match;
  if (!m || !['node', 'way', 'relation'].includes(m.type) || !Number.isInteger(m.id) || !nonEmpty(m.method)) {
    errs.push('match incomplete (type, integer id, method)');
  } else if (typeof m.name !== 'string') {
    errs.push('match.name must be a string (may be empty for unnamed objects)');
  }
  if (!Array.isArray(entry.evidence) || entry.evidence.length === 0) {
    errs.push('evidence required');
  } else {
    for (const ev of entry.evidence) {
      if (!nonEmpty(ev.url) || !/^https?:\/\//.test(ev.url)) errs.push('evidence.url invalid');
      if (!nonEmpty(ev.quote) || ev.quote.length > 60) errs.push('evidence.quote missing or too long');
      if (!isIsoDate(ev.checked_on)) errs.push('evidence.checked_on invalid');
    }
  }
  if (!nonEmpty(entry.note)) errs.push('note required');
  return errs;
}

function loadPatch() {
  assert.ok(existsSync(PATCH_PATH), 'data/patches/spots/c1.json must exist');
  return JSON.parse(readFileSync(PATCH_PATH, 'utf8'));
}

function ctxFor(pos) {
  const f = spotByPos.get(pos);
  return {
    campus: f?.properties.campus,
    boundary: boundaryByCampus.get(f?.properties.campus),
    currentGeometry: f ? f.geometry : undefined,
  };
}

// ---------- real data ----------

test('(a) 12 entries, one per pos, geometry null or already applied', () => {
  const patch = loadPatch();
  assert.equal(patch.group, 'c1');
  assert.ok(isIsoDate(patch.generated_on));
  assert.equal(patch.entries.length, 12);
  assert.deepEqual([...patch.entries.map((e) => e.pos)].sort(), [...POS_LIST].sort());
  for (const e of patch.entries) {
    assert.ok(spotByPos.has(e.pos), `${e.pos} exists in spots.geojson`);
    const g = spotByPos.get(e.pos).geometry;
    const applied = g !== null && JSON.stringify(g.coordinates) === JSON.stringify(e.coordinates);
    assert.ok(g === null || applied, `${e.pos} geometry is null or already applied from this patch`);
  }
});

test('(b)(c)(d) every entry satisfies the PATCH-FORMAT rules', () => {
  const patch = loadPatch();
  for (const e of patch.entries) {
    assert.deepEqual(checkEntry(e, ctxFor(e.pos)), [], `entry ${e.pos}`);
  }
});

test('no entry is placed/verified and none carries coord_by', () => {
  const text = readFileSync(PATCH_PATH, 'utf8');
  assert.doesNotMatch(text, /"placed"|"verified"|coord_by|coord_checked_by/);
});

test('every candidate has unique OSM match id', () => {
  const patch = loadPatch();
  const ids = patch.entries.filter((e) => e.coordinates).map((e) => `${e.match.type}/${e.match.id}`);
  assert.equal(new Set(ids).size, ids.length);
});

test('evidence document exists and mentions every pos', () => {
  const p = resolve(ROOT, 'docs/fact-check/patch-c1.md');
  assert.ok(existsSync(p), 'docs/fact-check/patch-c1.md must exist');
  const md = readFileSync(p, 'utf8');
  for (const pos of POS_LIST) assert.ok(md.includes(pos), `doc mentions ${pos}`);
});

// ---------- counter-examples with fake data ----------

const GOOD = {
  pos: 'p14',
  coordinates: [121.773586, 25.150144],
  coord_status: 'candidate',
  coord_source: 'overpass-candidate',
  match: { type: 'way', id: 1, name: '', method: 'x' },
  evidence: [{ url: 'https://example.ntou.edu.tw/a', quote: 'q', checked_on: '2026-12-31' }],
  confidence: 'medium',
  note: 'n',
};
const NULLGOOD = { pos: 'g02', coordinates: null, confidence: 'low', note: 'checked', evidence: [] };
const xf = boundaryByCampus.get('xiangfeng');
const CTX = { campus: 'xiangfeng', boundary: xf, currentGeometry: null };

test('fake: valid candidate and valid null pass', () => {
  assert.deepEqual(checkEntry(GOOD, CTX), []);
  assert.deepEqual(checkEntry(NULLGOOD, CTX), []);
});

test('fake: placed / verified status rejected', () => {
  for (const s of ['placed', 'verified']) {
    assert.ok(checkEntry({ ...GOOD, coord_status: s }, CTX).length > 0, s);
  }
});

test('fake: coord_by / coord_checked_by rejected', () => {
  assert.ok(checkEntry({ ...GOOD, coord_by: 'someone' }, CTX).length > 0);
  assert.ok(checkEntry({ ...GOOD, coord_checked_by: 'someone' }, CTX).length > 0);
});

test('fake: wrong coord_source rejected', () => {
  assert.ok(checkEntry({ ...GOOD, coord_source: 'manual' }, CTX).length > 0);
});

test('fake: fewer than 6 decimals rejected', () => {
  assert.ok(checkEntry({ ...GOOD, coordinates: [121.7735, 25.150144] }, CTX).length > 0);
});

test('fake: outside campus boundary (+30m) rejected', () => {
  assert.ok(checkEntry({ ...GOOD, coordinates: [121.790123, 25.150144] }, CTX).length > 0);
  assert.ok(checkEntry({ ...GOOD, coordinates: [121.773586, 25.160144] }, CTX).length > 0);
});

test('fake: incomplete match rejected', () => {
  assert.ok(checkEntry({ ...GOOD, match: undefined }, CTX).length > 0);
  assert.ok(checkEntry({ ...GOOD, match: { type: 'way', id: 'x', name: '', method: 'x' } }, CTX).length > 0);
  assert.ok(checkEntry({ ...GOOD, match: { type: 'way', id: 1, name: '', method: '' } }, CTX).length > 0);
});

test('fake: missing or malformed evidence rejected', () => {
  assert.ok(checkEntry({ ...GOOD, evidence: [] }, CTX).length > 0);
  assert.ok(checkEntry({ ...GOOD, evidence: [{ url: 'nope', quote: 'q', checked_on: '2026-12-31' }] }, CTX).length > 0);
  assert.ok(checkEntry({ ...GOOD, evidence: [{ url: 'https://a.b', quote: '', checked_on: '2026-12-31' }] }, CTX).length > 0);
  assert.ok(checkEntry({ ...GOOD, evidence: [{ url: 'https://a.b', quote: 'q', checked_on: 'today' }] }, CTX).length > 0);
});

test('fake: coordinates with low confidence rejected', () => {
  assert.ok(checkEntry({ ...GOOD, confidence: 'low' }, CTX).length > 0);
});

test('fake: null coordinates need low confidence and a note', () => {
  assert.ok(checkEntry({ ...NULLGOOD, confidence: 'high' }, CTX).length > 0);
  assert.ok(checkEntry({ ...NULLGOOD, confidence: 'medium' }, CTX).length > 0);
  assert.ok(checkEntry({ ...NULLGOOD, note: '' }, CTX).length > 0);
  assert.ok(checkEntry({ ...NULLGOOD, note: undefined }, CTX).length > 0);
});

test('fake: pos whose geometry is already set is rejected', () => {
  const ctx = { ...CTX, currentGeometry: { type: 'Point', coordinates: [121.77, 25.15] } };
  assert.ok(checkEntry(GOOD, ctx).length > 0);
});
