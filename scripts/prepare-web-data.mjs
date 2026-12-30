import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { sanitizeSpotsForPublicBuild } from './export-public-spots.mjs';
import { LEVELS, publishablePositions } from './lib/pano.mjs';

const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const out = 'web/public/data';
mkdirSync(out, { recursive: true });
writeFileSync(`${out}/spots.public.geojson`, JSON.stringify(sanitizeSpotsForPublicBuild(read('data/spots.geojson'))));
copyFileSync('data/campus-buildings.geojson', `${out}/campus-buildings.geojson`);
copyFileSync('data/LICENSE-ODbL.md', `${out}/LICENSE-ODbL.md`);
copyFileSync('data/links.json', `${out}/links.json`);

// 全景發布閘門：PANO_PREVIEW=1 只供本機或受存取控制的預覽。
const manifest = read('data/panorama-manifest.json');
const allowed = publishablePositions(manifest, read('gate0.json'), { localPreview: process.env.PANO_PREVIEW === '1' });
rmSync('web/public/pano', { recursive: true, force: true });
mkdirSync('web/public/pano', { recursive: true });
const copied = {};
for (const item of manifest.items.filter((i) => allowed.includes(i.pos))) {
  const files = Object.keys(LEVELS).map((level) => `${item.pos}-${level}.webp`);
  if (!files.every((f) => existsSync(`pano/derived/${f}`))) continue;
  for (const f of files) copyFileSync(`pano/derived/${f}`, `web/public/pano/${f}`);
  copied[item.pos] = { year: item.year, holder: item.rights_holder };
}
writeFileSync('web/public/pano/index.json', JSON.stringify(copied));
console.log(`panoramas in build: ${Object.keys(copied).length}`);
