import { readFileSync } from 'node:fs';
import { validateManifest } from './lib/pano.mjs';
import { validateLinks } from './lib/links.mjs';

const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const release = process.argv.includes('--release');
const spots = read('data/spots.geojson').features;
const errors = [
  ...validateManifest(read('data/panorama-manifest.json'), spots.map((f) => f.properties.pos), { release }),
  ...validateLinks(read('data/links.json'), spots, { release }),
];
console.log(`[validate-panoramas] ${release ? '--release' : '--draft'}：${errors.length} 項錯誤`);
for (const e of errors.slice(0, 30)) console.log(`  - ${e.pos ?? e.detail ?? ''}: ${e.rule}`);
process.exit(errors.length ? 1 : 0);
