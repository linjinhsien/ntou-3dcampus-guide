import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isPointWithinBufferedGeometry } from './lib/geo.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

const OSM_KEELUNG_BBOX_URL =
  'https://api.openstreetmap.org/api/0.6/map.json?bbox=121.7715,25.1478,121.7840,25.1530';

// Known OSM typo normalization so Overpass candidates still match NTOU spots while excluding NTOU High School.
const OSM_NAME_NORMALIZATION = new Map([
  ['綜合2管', '綜合二館'],
  ['五南文化広場（海洋書坊）', '五南文化廣場'],
]);

function normalizeLabel(text) {
  if (!text) return '';
  const mapped = OSM_NAME_NORMALIZATION.get(text.trim()) ?? text.trim();
  return mapped
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s()（）/・\-_]+/g, '');
}

function roundCoord(value) {
  return Number(value.toFixed(6));
}

function extractNamedOsmFeatures(osmJson, campusBoundaries) {
  const nodes = new Map();
  for (const el of osmJson.elements ?? []) {
    if (el.type === 'node') {
      nodes.set(el.id, [el.lon, el.lat]);
    }
  }

  const keelungGeometries = campusBoundaries.features
    .filter((f) => f.properties.campus !== 'matsu')
    .map((f) => ({ campus: f.properties.campus, geometry: f.geometry }));

  const candidates = [];
  for (const el of osmJson.elements ?? []) {
    const tags = el.tags ?? {};
    // Skip roads and bus stops (not campus spot targets except explicit gates)
    if (tags.highway && tags.highway !== 'pedestrian') continue;
    if (tags.public_transport || tags.bus === 'yes') continue;

    const names = [tags.name, tags['name:zh'], tags.alt_name, tags.short_name].filter(Boolean);
    if (names.length === 0) continue;

    let point = null;
    if (el.type === 'node') {
      point = [el.lon, el.lat];
    } else if (el.type === 'way' && Array.isArray(el.nodes)) {
      const pts = el.nodes.map((id) => nodes.get(id)).filter(Boolean);
      if (pts.length === 0) continue;
      // Exclude duplicate closing vertex when computing polygon centroid average
      const ring =
        pts.length > 2 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]
          ? pts.slice(0, -1)
          : pts;
      const lon = ring.reduce((sum, p) => sum + p[0], 0) / ring.length;
      const lat = ring.reduce((sum, p) => sum + p[1], 0) / ring.length;
      point = [lon, lat];
    }
    if (!point) continue;

    // Must lie within NTOU Keelung campus boundaries (excludes NTOU Affiliated Senior High School)
    const matchedCampuses = keelungGeometries
      .filter((c) => isPointWithinBufferedGeometry(point, c.geometry, 25).inside)
      .map((c) => c.campus);
    if (matchedCampuses.length === 0) continue;

    candidates.push({
      osmId: `${el.type}/${el.id}`,
      rawName: names[0],
      normNames: names.map(normalizeLabel).filter(Boolean),
      coordinates: [roundCoord(point[0]), roundCoord(point[1])],
      campuses: matchedCampuses,
      isBuildingOrAmenity: Boolean(tags.building || tags.leisure || tags.amenity || tags.barrier),
    });
  }
  return candidates;
}

export function applyOsmCandidates(spotsGeoJSON, osmJson, campusBoundaries) {
  const osmFeatures = extractNamedOsmFeatures(osmJson, campusBoundaries);
  const boundaryByCampus = new Map(
    campusBoundaries.features.map((f) => [f.properties.campus, f.geometry]),
  );

  let matchedCount = 0;
  for (const feature of spotsGeoJSON.features) {
    const props = feature.properties;
    if (props.campus === 'matsu') continue;
    // Never overwrite manually placed or verified coordinates
    if (props.coord_status === 'placed' || props.coord_status === 'verified') continue;

    const targetGeometry = boundaryByCampus.get(props.campus);
    const searchTerms = [props.name_zh, ...props.aliases]
      .map(normalizeLabel)
      .filter((s) => s.length >= 2);

    let best = null;
    let bestScore = 0;

    for (const cand of osmFeatures) {
      if (!isPointWithinBufferedGeometry(cand.coordinates, targetGeometry, 30).inside) {
        continue;
      }
      for (const term of searchTerms) {
        for (const osmTerm of cand.normNames) {
          let score = 0;
          if (term === osmTerm) {
            score = 100;
          } else if (
            term.length >= 3 &&
            osmTerm.length >= 3 &&
            (term.includes(osmTerm) || osmTerm.includes(term))
          ) {
            score = 70;
          }
          if (score > 0 && cand.isBuildingOrAmenity) {
            score += 5;
          }
          if (score > bestScore) {
            bestScore = score;
            best = cand;
          }
        }
      }
    }

    if (best) {
      feature.geometry = {
        type: 'Point',
        coordinates: best.coordinates,
      };
      props.coord_status = 'candidate';
      props.coord_source = 'overpass-candidate';
      props.coord_note = `OSM 自動候選比對：${best.rawName}（${best.osmId}），待人工依全景移至實際拍攝點`;
      matchedCount += 1;
    }
  }

  return { matchedCount, totalKeelung: spotsGeoJSON.features.filter((f) => f.properties.campus !== 'matsu').length };
}

async function main() {
  const spotsPath = resolve(ROOT, 'data/spots.geojson');
  const boundariesPath = resolve(ROOT, 'data/campus-boundaries.geojson');
  const spotsGeoJSON = JSON.parse(readFileSync(spotsPath, 'utf8'));
  const campusBoundaries = JSON.parse(readFileSync(boundariesPath, 'utf8'));

  const inputJsonArg = process.argv.find((a) => a.startsWith('--osm-file='));
  let osmJson;
  if (inputJsonArg) {
    osmJson = JSON.parse(readFileSync(resolve(process.cwd(), inputJsonArg.split('=')[1]), 'utf8'));
  } else {
    const res = await fetch(OSM_KEELUNG_BBOX_URL, {
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'ntou-3dcampus-guide-data-pipeline/0.1',
      },
    });
    if (!res.ok) {
      throw new Error(`Failed to fetch OSM data: HTTP ${res.status}`);
    }
    osmJson = await res.json();
  }

  const { matchedCount, totalKeelung } = applyOsmCandidates(spotsGeoJSON, osmJson, campusBoundaries);
  writeFileSync(spotsPath, `${JSON.stringify(spotsGeoJSON, null, 2)}\n`, 'utf8');
  console.log(`Matched ${matchedCount}/${totalKeelung} Keelung spots with OSM candidates (coord_status=candidate).`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
