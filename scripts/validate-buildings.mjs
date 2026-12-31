import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const BANNED_NAMES = ['Amungus', '綜合2管'];
// 暫定上限：校內最高建物樓層尚未查證（docs/fact-check/add-map-landing-view.md F-10）。
export const MAX_LEVELS = 15;
const SOURCES = ['osm', 'official', 'survey'];
const CAMPUSES = ['keelung', 'matsu'];
const SCHOOL_BBOX = { minLng: 121.7709, minLat: 25.146, maxLng: 121.7726, maxLat: 25.1488 };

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
    if (p.levels === null) {
      // kind: "pier"（小艇碼頭）為平面外形、不拉伸，免樓層（見 data/buildings-exclusions.md）。
      if (release && p.kind !== 'pier') fail('missing-levels');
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
  for (const e of errors) console.log(`  - ${e.id}: ${e.rule}`);
  process.exit(errors.length ? 1 : 0);
}
