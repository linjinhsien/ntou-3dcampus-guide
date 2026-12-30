import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateProjectSpots } from './validate-data.mjs';

const usage = [
  'npm run spots:review -- list <campus>',
  'npm run spots:review -- place <campus> <pos> <經度> <緯度> <定位者> <manual-imagery|manual-survey> "<定位依據>"',
  'npm run spots:review -- verify <campus> <pos> <經度> <緯度> <複核者>',
].join('\n');

function formatCoordinate(value) {
  return Number(value.toFixed(6)) === value ? value.toFixed(6) : String(value);
}

function reviewSpots(data, args) {
  const [action, campus, pos, lon, lat, actor, source, note] = args;
  const features = data.features.filter(f => f.properties.campus === campus);
  if (!features.length) throw new Error('找不到校區\n' + usage);
  if (action === 'list' && args.length === 2) {
    return features.map(({ properties: p, geometry }) => [
      p.pos, p.name_zh, p.coord_status,
      geometry?.coordinates.map(formatCoordinate).join(', ') ?? '待定位',
      p.coord_by ?? '—', p.coord_checked_by ?? '—', p.coord_note ?? '—', p.pano.source_url,
    ].join('\t')).join('\n');
  }
  if (!(action === 'place' && args.length === 8 || action === 'verify' && args.length === 6)) {
    throw new Error(usage);
  }
  const feature = features.find(f => f.properties.pos === pos);
  if (!feature) throw new Error(`${campus} 找不到景點 ${pos}`);
  if (![lon, lat].every(s => /^\d+\.\d{6,}$/.test(s))) {
    throw new Error(`${pos} 經度與緯度必須各有至少六位小數`);
  }
  const coordinates = [Number(lon), Number(lat)];
  const p = feature.properties;
  if (action === 'place') {
    feature.geometry = { type: 'Point', coordinates };
    Object.assign(p, {
      coord_status: 'placed', coord_source: source, coord_note: note,
      coord_by: actor, coord_checked_by: null,
    });
  } else {
    if (p.coord_status !== 'placed') throw new Error(`${pos} 只能複核 placed 景點`);
    if (!coordinates.every((n, i) => n === feature.geometry.coordinates[i])) {
      throw new Error(`${pos} 座標與複核資料不符，請重新確認`);
    }
    p.coord_status = 'verified';
    p.coord_checked_by = actor;
  }
  const { valid, errors } = validateProjectSpots(data);
  if (!valid) throw new Error(errors.map(e => `[${e.pos}] ${e.field}: ${e.message}`).join('\n'));
  return `${campus} ${pos} ${p.coord_status}`;
}

export function runReview(path, args) {
  const data = JSON.parse(readFileSync(path, 'utf8'));
  const message = reviewSpots(data, args);
  if (args[0] !== 'list') {
    const temp = `${path}.${process.pid}.tmp`;
    writeFileSync(temp, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
    renameSync(temp, path);
  }
  return message;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    console.log(runReview(fileURLToPath(new URL('../data/spots.geojson', import.meta.url)), process.argv.slice(2)));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
