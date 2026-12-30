// 由 OSM 匯出建立 data/campus-buildings.geojson 骨架與附中排除紀錄。
// 之後該檔案由人工維護；已存在時需加 --force 才會覆寫。
import { existsSync, writeFileSync } from 'node:fs';
import { isPointInRing } from './lib/geo.mjs';

const OUT = 'data/campus-buildings.geojson';
const EXCLUSIONS = 'data/buildings-exclusions.md';
const CAMPUS_WAYS = [220816325, 197748876]; // relation/5473923 的 outer ways
const SCHOOL_WAY = 220821517; // 海大附中
const UA = { 'User-Agent': 'ntou-3dcampus-guide/0.1 (github.com/linjinhsien/ntou-3dcampus-guide)' };
const NAME_FIXES = { '綜合2管': '綜合二館', '五南文化広場（海洋書坊）': '五南文化廣場（海洋書坊）', Amungus: null };

if (existsSync(OUT) && !process.argv.includes('--force')) {
  console.error(`${OUT} 已存在（含人工修正），要覆寫請加 --force`);
  process.exit(1);
}

async function ringOf(id) {
  const res = await fetch(`https://www.openstreetmap.org/api/0.6/way/${id}/full.json`, { headers: UA });
  if (!res.ok) throw new Error(`way/${id}: HTTP ${res.status}`);
  const { elements } = await res.json();
  const nodes = new Map(elements.filter((e) => e.type === 'node').map((e) => [e.id, [e.lon, e.lat]]));
  return elements.find((e) => e.type === 'way').nodes.map((n) => nodes.get(n));
}

const campus = await Promise.all(CAMPUS_WAYS.map(ringOf));
const school = await ringOf(SCHOOL_WAY);
const query = '[out:json][timeout:90];way["building"](25.140,121.760,25.158,121.790);out tags geom;';
const res = await fetch('https://overpass-api.de/api/interpreter', {
  method: 'POST',
  headers: UA,
  body: new URLSearchParams({ data: query }),
});
if (!res.ok) throw new Error(`Overpass: HTTP ${res.status}`);
const { elements } = await res.json();

const features = [];
const excluded = [];
for (const el of elements) {
  const ring = el.geometry.map((p) => [p.lon, p.lat]);
  const open = ring.slice(0, -1);
  const centre = [0, 1].map((i) => open.reduce((s, p) => s + p[i], 0) / open.length);
  const tags = el.tags ?? {};
  if (isPointInRing(centre, school)) {
    excluded.push(`| way/${el.id} | ${tags.name ?? '（未命名）'} | 位於海大附中範圍（way/${SCHOOL_WAY}） |`);
    continue;
  }
  if (!campus.some((r) => isPointInRing(centre, r))) continue;
  const raw = tags.name ?? null;
  features.push({
    type: 'Feature',
    geometry: { type: 'Polygon', coordinates: [ring] },
    properties: {
      osm_id: `way/${el.id}`,
      name_zh: raw !== null && raw in NAME_FIXES ? NAME_FIXES[raw] : raw,
      name_en: tags['name:en'] ?? null,
      levels: null,
      height_m: null,
      levels_source: null,
      levels_checked_on: null,
      levels_source_url: null,
      // OSM 原值僅供查證參考；20 層已確認為錯誤（盤點），不帶入。
      osm_levels_hint: tags['building:levels'] && Number(tags['building:levels']) <= 15 ? Number(tags['building:levels']) : null,
    },
  });
}
features.sort((a, b) => a.properties.osm_id.localeCompare(b.properties.osm_id));
writeFileSync(OUT, `${JSON.stringify({ type: 'FeatureCollection', license: 'ODbL-1.0', attribution: '© OpenStreetMap contributors', features }, null, 1)}\n`);
writeFileSync(EXCLUSIONS, `# campus-buildings 排除紀錄

匯出日期：${new Date().toISOString().slice(0, 10)}。納入條件：建物中心落在 OSM relation/5473923（way/${CAMPUS_WAYS.join('、way/')}）內，結果 ${features.length} 棟。

盤點記載 56 棟，本次匯出 ${features.length} 棟。差異原因未確認（可能是 OSM 資料在盤點後有變動），需在 task 2.1 複核。

## 排除的海大附中建物

relation 本身不含下列建物，仍列出以免日後誤收。

| OSM ID | 名稱 | 理由 |
|---|---|---|
${excluded.sort().join('\n')}
`);
console.log(`buildings=${features.length} excluded_school=${excluded.length}`);
