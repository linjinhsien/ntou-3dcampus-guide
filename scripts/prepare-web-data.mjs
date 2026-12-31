import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { sanitizeSpotsForPublicBuild } from './export-public-spots.mjs';
import { LEVELS, publishablePositions } from './lib/pano.mjs';

const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const out = 'web/public/data';
mkdirSync(out, { recursive: true });
writeFileSync(`${out}/spots.public.geojson`, JSON.stringify(sanitizeSpotsForPublicBuild(
  read('data/spots.geojson'), read('data/campus-buildings.geojson'),
)));
copyFileSync('data/campus-buildings.geojson', `${out}/campus-buildings.geojson`);
if (existsSync('data/campus-facilities.geojson')) {
  copyFileSync('data/campus-facilities.geojson', `${out}/campus-facilities.geojson`);
}
copyFileSync('data/LICENSE-ODbL.md', `${out}/LICENSE-ODbL.md`);
copyFileSync('data/links.json', `${out}/links.json`);

// 全景發布閘門：PANO_PREVIEW=1 只供本機或受存取控制的預覽。
const manifest = read('data/panorama-manifest.json');
const release = process.argv.includes('--release');
const localPreview = !release && process.env.PANO_PREVIEW === '1';
const allowed = !release && process.argv.includes('--no-panoramas') ? []
  : publishablePositions(manifest, read('gate0.json'), { localPreview });
rmSync('web/public/pano', { recursive: true, force: true });
mkdirSync('web/public/pano', { recursive: true });
if (release && allowed.length !== manifest.items.length) {
  throw new Error('全景發布條件未滿足，請檢查 G0-1、G0-2、授權與遮蔽狀態');
}
const copied = {};
for (const item of manifest.items.filter((i) => allowed.includes(i.pos))) {
  const levels = Object.keys(LEVELS);
  const path = level => `pano/derived/${item.pos}-${level}.webp`;
  if (!release && !levels.every(level => existsSync(path(level)))) continue;
  for (const level of levels) {
    const image = readFileSync(path(level));
    if (createHash('sha256').update(image).digest('hex') !== item.derivatives[level].sha256) {
      throw new Error(`${path(level)} 與 manifest 的 checksum 不符`);
    }
    writeFileSync(`web/public/pano/${item.pos}-${level}.webp`, image);
  }
  copied[item.pos] = { year: item.year, holder: item.rights_holder };
}
writeFileSync('web/public/pano/index.json', JSON.stringify(copied));
console.log(`panoramas in build: ${Object.keys(copied).length}`);
