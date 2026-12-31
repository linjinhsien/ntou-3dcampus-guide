import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isOfficialUrl, isValidDate } from './lib/patches.mjs';

export const BANNED_NAMES = ['Amungus', '綜合2管'];
// 暫定上限：校內最高建物樓層尚未查證（docs/fact-check/add-map-landing-view.md F-10）。
export const MAX_LEVELS = 15;
const SOURCES = ['osm', 'official', 'survey'];
const KINDS = ['building', 'pier', 'minor'];
const MIN_SOURCES = ['official', 'survey'];
export const MIN_FIELDS = ['levels_min', 'levels_min_basis', 'levels_min_source', 'levels_min_source_url', 'levels_min_checked_on'];
const CAMPUSES = ['keelung', 'matsu'];
const SCHOOL_BBOX = { minLng: 121.7709, minLat: 25.146, maxLng: 121.7726, maxLat: 25.1488 };

const isBlank = (v) => v === null || v === undefined;

/** 下限樓層欄位規則（格式見 LEVELS-MIN-FORMAT：僅 levels 為 null 時允許）。 */
function validateLevelsMin(p, fail) {
  if (Object.keys(p).some((k) => k.startsWith('levels_min') && !MIN_FIELDS.includes(k))) fail('unexpected-levels-min-field');
  if (isBlank(p.levels_min)) {
    if (MIN_FIELDS.slice(1).some((k) => !isBlank(p[k]))) fail('unexpected-levels-min-field');
    return;
  }
  if (!isBlank(p.levels)) fail('levels-min-with-levels');
  if (!Number.isInteger(p.levels_min) || p.levels_min < 1 || p.levels_min > MAX_LEVELS) fail('invalid-levels-min');
  if (typeof p.levels_min_basis !== 'string' || p.levels_min_basis.trim() === '') fail('missing-levels-min-basis');
  if (!MIN_SOURCES.includes(p.levels_min_source)) fail('invalid-levels-min-source');
  else if (p.levels_min_source === 'official' ? !isOfficialUrl(p.levels_min_source_url) : !isBlank(p.levels_min_source_url)) {
    fail('invalid-levels-min-source-url');
  }
  if (!isValidDate(p.levels_min_checked_on)) fail('invalid-levels-min-date');
}

/** 樓層資料概況：碼頭（pier）與附屬設施（minor）單獨計，不計入 total。 */
export function summarizeLevels(collection) {
  const out = { verified: 0, lower: 0, none: 0, pier: 0, minor: 0, total: 0 };
  for (const { properties: p } of collection.features) {
    if (p.kind === 'pier') { out.pier += 1; continue; }
    if (p.kind === 'minor') { out.minor += 1; continue; }
    out.total += 1;
    if (!isBlank(p.levels)) out.verified += 1;
    else if (!isBlank(p.levels_min)) out.lower += 1;
    else out.none += 1;
  }
  return out;
}

export function validateBuildings(collection, { release = false } = {}) {
  const errors = [];
  const seen = new Set();
  for (const { properties: p, geometry } of collection.features) {
    const fail = (rule) => errors.push({ id: p.osm_id, rule });
    if (seen.has(p.osm_id)) fail('duplicate-id');
    seen.add(p.osm_id);
    if (!CAMPUSES.includes(p.campus)) fail('invalid-campus');
    if (BANNED_NAMES.some((n) => p.name_zh?.includes(n) || p.name_en?.includes(n))) fail('banned-name');
    const ring = geometry.coordinates[0];
    const [lng, lat] = [0, 1].map((i) => ring.reduce((s, c) => s + c[i], 0) / ring.length);
    if (lng > SCHOOL_BBOX.minLng && lng < SCHOOL_BBOX.maxLng && lat > SCHOOL_BBOX.minLat && lat < SCHOOL_BBOX.maxLat) {
      fail('affiliated-school');
    }
    if (p.kind !== undefined && !KINDS.includes(p.kind)) fail('invalid-kind');
    validateLevelsMin(p, fail);
    if (p.levels === null) {
      if (release && p.kind !== 'pier' && p.kind !== 'minor') fail('missing-levels');
      continue;
    }
    if (!Number.isInteger(p.levels) || p.levels < 1) fail('invalid-levels');
    else if (p.levels > MAX_LEVELS) fail('levels-over-limit');
    if (!SOURCES.includes(p.levels_source) || !/^\d{4}-\d{2}-\d{2}$/.test(p.levels_checked_on ?? '')) fail('missing-source');
  }
  return errors;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const release = process.argv.includes('--release');
  const data = JSON.parse(readFileSync('data/campus-buildings.geojson', 'utf8'));
  const errors = validateBuildings(data, { release });
  const done = data.features.filter((f) => f.properties.levels !== null).length;
  const keelung = data.features.filter((f) => f.properties.campus === 'keelung');
  const keelungDone = keelung.filter((f) => f.properties.levels !== null).length;
  const matsu = data.features.filter((f) => f.properties.campus === 'matsu');
  const matsuDone = matsu.filter((f) => f.properties.levels !== null).length;
  console.log(`[validate-buildings] ${release ? '--release' : '--draft'}：${done}/${data.features.length} 棟樓層已查證（基隆 ${keelungDone}/${keelung.length}、馬祖 ${matsuDone}/${matsu.length}），${errors.length} 項錯誤`);
  const sm = summarizeLevels(data);
  console.log(`[validate-buildings] 樓層資料：已查證 ${sm.verified}、下限 ${sm.lower}、無資料 ${sm.none}（共 ${sm.total} 棟）${sm.pier ? `；碼頭 ${sm.pier} 處，不計入` : ''}${sm.minor ? `；附屬設施／非建物 ${sm.minor} 處，不計入` : ''}`);
  for (const e of errors) console.log(`  - ${e.id}: ${e.rule}`);
  process.exit(errors.length ? 1 : 0);
}
