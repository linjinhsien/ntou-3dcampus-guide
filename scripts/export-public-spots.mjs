import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

/**
 * Sanitize spot FeatureCollection for public build output:
 * Any spot whose desc_status is not 'approved' MUST NOT output desc_zh / desc_en (AC6 / Task 6.3).
 */
export function sanitizeSpotsForPublicBuild(spotsGeoJSON) {
  return {
    type: 'FeatureCollection',
    features: spotsGeoJSON.features.map((feature) => {
      const props = feature.properties;
      const isApproved = props.desc_status === 'approved';
      return {
        type: 'Feature',
        geometry: feature.geometry ? structuredClone(feature.geometry) : null,
        properties: {
          pos: props.pos,
          campus: props.campus,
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
  const publicGeoJSON = sanitizeSpotsForPublicBuild(spotsGeoJSON);
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(publicGeoJSON, null, 2)}\n`, 'utf8');
  console.log(`Exported ${publicGeoJSON.features.length} public spots -> ${outputPath}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
