import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

/**
 * Sanitize spot FeatureCollection for public build output:
 * Any spot whose desc_status is not 'approved' MUST NOT output desc_zh / desc_en (AC6 / Task 6.3).
 */
export function sanitizeSpotsForPublicBuild(spotsGeoJSON, buildings) {
  // 各校區建物與景點採嚴格雙向 1 對 1（同名優先，其次精確別名），避免跨校區或多景點誤配同一棟。
  const footprints = buildings?.features ?? [];
  function matchFootprint(spot) {
    const group = spot.campus === 'matsu' ? 'matsu' : 'keelung';
    const pool = footprints.filter(f => (f.properties.campus ?? 'keelung') === group);
    const exact = pool.filter(f => f.properties.name_zh === spot.name_zh);
    if (exact.length === 1) return exact[0];
    if (exact.length > 1) return null;
    const aliases = Array.isArray(spot.aliases) ? spot.aliases : [];
    const byAlias = pool.filter(f => f.properties.name_zh && aliases.includes(f.properties.name_zh));
    return byAlias.length === 1 ? byAlias[0] : null;
  }

  const matchedByPos = new Map();
  const hitCounts = new Map();
  for (const feature of spotsGeoJSON.features) {
    const matched = matchFootprint(feature.properties);
    if (!matched) continue;
    matchedByPos.set(feature.properties.pos, matched);
    const id = matched.properties.osm_id;
    hitCounts.set(id, (hitCounts.get(id) ?? 0) + 1);
  }

  function uniqueBuilding(spot) {
    const matched = matchedByPos.get(spot.pos);
    if (!matched || hitCounts.get(matched.properties.osm_id) !== 1) return null;
    return matched.properties;
  }

  function buildingInfo(building) {
    if (!building) return null;
    const { levels, levels_source_url: source } = building;
    if (!Number.isInteger(levels) || levels < 1 || !source?.startsWith('https://')) return null;
    return { levels, source };
  }

  return {
    type: 'FeatureCollection',
    features: spotsGeoJSON.features.map((feature) => {
      const props = feature.properties;
      const building = uniqueBuilding(props);
      const isApproved = props.desc_status === 'approved';
      return {
        type: 'Feature',
        geometry: feature.geometry ? structuredClone(feature.geometry) : null,
        properties: {
          pos: props.pos,
          campus: props.campus,
          building: buildingInfo(building),
          building_id: building?.osm_id ?? null,
          name_zh: props.name_zh,
          name_en: props.name_en,
          aliases: [...props.aliases],
          desc_zh: isApproved ? props.desc_zh : null,
          desc_en: isApproved ? props.desc_en : null,
          desc_status: props.desc_status,
          pano: { ...props.pano },
          coord_status: props.coord_status,
        },
      };
    }),
  };
}

function main() {
  const inArg = process.argv.find((a) => a.startsWith('--input='));
  const outArg = process.argv.find((a) => a.startsWith('--output='));
  const inputPath = inArg ? resolve(process.cwd(), inArg.split('=')[1]) : resolve(ROOT, 'data/spots.geojson');
  const outputPath = outArg ? resolve(process.cwd(), outArg.split('=')[1]) : resolve(ROOT, 'dist/data/spots.public.geojson');

  const spotsGeoJSON = JSON.parse(readFileSync(inputPath, 'utf8'));
  const buildings = JSON.parse(readFileSync(resolve(ROOT, 'data/campus-buildings.geojson'), 'utf8'));
  const publicGeoJSON = sanitizeSpotsForPublicBuild(spotsGeoJSON, buildings);
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(publicGeoJSON, null, 2)}\n`, 'utf8');
  console.log(`Exported ${publicGeoJSON.features.length} public spots -> ${outputPath}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
