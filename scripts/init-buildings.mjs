// 由 OSM 匯出建立 data/campus-buildings.geojson 骨架與附中排除紀錄。
// 之後該檔案由人工維護；已存在時需加 --force 才會覆寫。
import { existsSync, writeFileSync } from 'node:fs';
import { isPointInRing } from './lib/geo.mjs';

const OUT = 'data/campus-buildings.geojson';
const EXCLUSIONS = 'data/buildings-exclusions.md';
const CAMPUS_WAYS = [220816325, 197748876]; // 基隆 relation/5473923 的 outer ways
const EXTRA_KEELUNG_WAYS = [1495014006]; // 校外但列於海大官方基隆主校區圖 #54（木蘭海洋海事教育大樓）
const MATSU_CAMPUS_WAY = 237174204; // 馬祖校區（北竿鄉坂里村 59 號）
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

function signedArea(ring) {
  let area = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    area += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  }
  return area / 2;
}

function normalizeRing(ring) {
  const out = ring.map(([lng, lat]) => [lng, lat]);
  const [fx, fy] = out[0];
  const [lx, ly] = out[out.length - 1];
  if (fx !== lx || fy !== ly) out.push([fx, fy]);
  return signedArea(out) < 0 ? out.reverse() : out;
}

function ringOfElement(el) {
  if (el.type === 'way' && Array.isArray(el.geometry)) {
    return normalizeRing(el.geometry.map((p) => [p.lon, p.lat]));
  }
  if (el.type === 'relation' && Array.isArray(el.members)) {
    const segs = el.members
      .filter((m) => m.type === 'way' && (m.role === 'outer' || !m.role) && Array.isArray(m.geometry))
      .map((m) => m.geometry.map((p) => [p.lon, p.lat]));
    if (!segs.length) return null;
    const same = (a, b) => a[0] === b[0] && a[1] === b[1];
    const ring = [...segs.shift()];
    while (segs.length && !same(ring[0], ring[ring.length - 1])) {
      const tail = ring[ring.length - 1];
      const idx = segs.findIndex((s) => same(s[0], tail) || same(s[s.length - 1], tail));
      if (idx === -1) break;
      const next = segs.splice(idx, 1)[0];
      if (!same(next[0], tail)) next.reverse();
      ring.push(...next.slice(1));
    }
    return normalizeRing(ring);
  }
  return null;
}

async function fetchBuildings(bbox) {
  const query = `[out:json][timeout:90];(way["building"](${bbox});relation["building"](${bbox}););out tags geom;`;
  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: UA,
    body: new URLSearchParams({ data: query }),
  });
  if (!res.ok) throw new Error(`Overpass (${bbox}): HTTP ${res.status}`);
  return (await res.json()).elements;
}

function toFeature(el, ring, campus) {
  const tags = el.tags ?? {};
  const raw = tags.name ?? null;
  return {
    type: 'Feature',
    geometry: { type: 'Polygon', coordinates: [ring] },
    properties: {
      osm_id: `${el.type}/${el.id}`,
      campus,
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
  };
}

const keelungRings = await Promise.all(CAMPUS_WAYS.map(ringOf));
const matsuRing = await ringOf(MATSU_CAMPUS_WAY);
const school = await ringOf(SCHOOL_WAY);
const [keelungElements, matsuElements] = await Promise.all([
  fetchBuildings('25.140,121.760,25.158,121.790'),
  fetchBuildings('26.214,119.973,26.217,119.976'),
]);

const keelungFeatures = [];
const excluded = [];
for (const el of keelungElements) {
  const ring = ringOfElement(el);
  if (!ring) continue;
  const open = ring.slice(0, -1);
  const centre = [0, 1].map((i) => open.reduce((s, p) => s + p[i], 0) / open.length);
  if (isPointInRing(centre, school)) {
    excluded.push(`| ${el.type}/${el.id} | ${el.tags?.name ?? '（未命名）'} | 位於海大附中範圍（way/${SCHOOL_WAY}） |`);
    continue;
  }
  const isExtra = el.type === 'way' && EXTRA_KEELUNG_WAYS.includes(el.id);
  if (!isExtra && !keelungRings.some((r) => isPointInRing(centre, r))) continue;
  keelungFeatures.push(toFeature(el, ring, 'keelung'));
}

const matsuFeatures = [];
for (const el of matsuElements) {
  const ring = ringOfElement(el);
  if (!ring) continue;
  const open = ring.slice(0, -1);
  const centre = [0, 1].map((i) => open.reduce((s, p) => s + p[i], 0) / open.length);
  if (!isPointInRing(centre, matsuRing)) continue;
  matsuFeatures.push(toFeature(el, ring, 'matsu'));
}

keelungFeatures.sort((a, b) => a.properties.osm_id.localeCompare(b.properties.osm_id));
matsuFeatures.sort((a, b) => a.properties.osm_id.localeCompare(b.properties.osm_id));
const features = [...keelungFeatures, ...matsuFeatures];
writeFileSync(OUT, `${JSON.stringify({ type: 'FeatureCollection', license: 'ODbL-1.0', attribution: '© OpenStreetMap contributors', features }, null, 1)}\n`);
writeFileSync(EXCLUSIONS, `# campus-buildings 排除紀錄

匯出日期：${new Date().toISOString().slice(0, 10)}。

- 基隆校區：建物中心落在 OSM relation/5473923（way/${CAMPUS_WAYS.join('、way/')}）內且排除海大附中，結果 ${keelungFeatures.length} 棟。
- 馬祖校區：建物中心落在 OSM way/${MATSU_CAMPUS_WAY} 內，結果 ${matsuFeatures.length} 棟。

## 排除的海大附中建物

relation 本身不含下列建物，仍列出以免日後誤收。

| OSM ID | 名稱 | 理由 |
|---|---|---|
${excluded.sort().join('\n')}
`);
console.log(`keelung=${keelungFeatures.length} matsu=${matsuFeatures.length} excluded_school=${excluded.length}`);
