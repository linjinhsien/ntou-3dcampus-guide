// 下載舊站原圖到 pano/source/，產生 pano/derived/（兩者皆不進 Git），更新 data/panorama-manifest.json。
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { LEVELS } from './lib/pano.mjs';

const MANIFEST = 'data/panorama-manifest.json';
const sha = (buf) => createHash('sha256').update(buf).digest('hex');
const only = process.argv.slice(2);
const spots = JSON.parse(readFileSync('data/spots.geojson', 'utf8')).features.map((f) => f.properties)
  .filter((p) => !only.length || only.includes(p.pos));
const previous = new Map((existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')).items : []).map((i) => [i.pos, i]));
mkdirSync('pano/source', { recursive: true });
mkdirSync('pano/derived', { recursive: true });
const failures = [];

for (const { pos, pano } of spots) {
  try {
    const path = `pano/source/${pos}.jpg`;
    if (!existsSync(path)) {
      const res = await fetch(pano.source_url);
      if (!res.ok || !res.headers.get('content-type')?.startsWith('image/')) throw new Error(`HTTP ${res.status}`);
      writeFileSync(path, Buffer.from(await res.arrayBuffer()));
    }
    const source = readFileSync(path);
    const meta = await sharp(source).metadata();
    const derivatives = {};
    for (const [level, spec] of Object.entries(LEVELS)) {
      let out;
      // 超出單檔預算時降低品質。
      for (let quality = spec.quality; quality >= 30; quality -= 5) {
        out = await sharp(source).resize(spec.width, spec.width / 2, { fit: 'fill' }).webp({ quality }).toBuffer({ resolveWithObject: true });
        out.quality = quality;
        if (out.data.length <= spec.maxBytes) break;
      }
      writeFileSync(`pano/derived/${pos}-${level}.webp`, out.data);
      derivatives[level] = { width: out.info.width, height: out.info.height, bytes: out.data.length, quality: out.quality, sha256: sha(out.data) };
    }
    const sourceHash = sha(source);
    const old = previous.get(pos);
    const sameSource = old?.source_sha256 === sourceHash;
    const sameImages = sameSource && Object.keys(LEVELS).every(
      level => old.derivatives?.[level]?.sha256 === derivatives[level].sha256
    );
    previous.set(pos, {
      pos,
      source_url: pano.source_url,
      source_sha256: sourceHash,
      source_width: meta.width,
      source_height: meta.height,
      year: 2019,
      device: 'Insta360 ONE',
      rights_holder: sameSource ? old.rights_holder ?? null : null,
      license_scope: sameSource ? old.license_scope ?? null : null,
      masking_status: sameImages ? old.masking_status ?? 'pending' : 'pending',
      derivatives,
    });
    console.log(pos, Object.values(derivatives).map((d) => `${Math.round(d.bytes / 1000)}KB@q${d.quality}`).join(' '));
  } catch (error) {
    failures.push(`${pos}: ${error.message}`);
  }
  writeFileSync(MANIFEST, `${JSON.stringify({ items: [...previous.values()] }, null, 1)}\n`);
}
if (failures.length) { console.error(failures.join('\n')); process.exit(1); }
