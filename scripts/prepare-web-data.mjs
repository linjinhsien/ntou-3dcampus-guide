import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { sanitizeSpotsForPublicBuild } from './export-public-spots.mjs';

const out = 'web/public/data';
mkdirSync(out, { recursive: true });
const spots = JSON.parse(readFileSync('data/spots.geojson', 'utf8'));
writeFileSync(`${out}/spots.public.geojson`, JSON.stringify(sanitizeSpotsForPublicBuild(spots)));
copyFileSync('data/campus-buildings.geojson', `${out}/campus-buildings.geojson`);
copyFileSync('data/LICENSE-ODbL.md', `${out}/LICENSE-ODbL.md`);
