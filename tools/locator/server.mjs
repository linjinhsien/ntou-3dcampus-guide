import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID, createHash } from 'node:crypto';
import { runReview } from '../../scripts/review-spots.mjs';
import { validateProjectSpots } from '../../scripts/validate-data.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const host = '127.0.0.1';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

export function locatorServer(dir = root, assets = new Map()) {
  const file = resolve(dir, 'data/spots.geojson');
  const photo = pos => resolve(dir, 'pano/derived', pos + '-2k.webp');
  const initial = JSON.parse(readFileSync(file));
  const result = validateProjectSpots(initial, 'draft');
  if (!result.valid) throw new Error(JSON.stringify(result.errors));
  const known = new Set(initial.features.map(f => f.properties.pos));

  function save({ action, campus, pos, coordinates, actor, source, note, revision }) {
    const bytes = readFileSync(file);
    if (digest(bytes) !== revision) throw new Error('資料已更新，請重新整理後再確認');
    if (!['place', 'verify'].includes(action) || !known.has(pos) ||
        !Array.isArray(coordinates) || coordinates.length !== 2 ||
        !coordinates.every(v => typeof v === 'string') || !actor?.trim()) {
      throw new Error('請確認景點、座標與代號');
    }
    const args = [action, campus, pos, ...coordinates, actor.trim()];
    if (action === 'place') args.push(source, note.trim());
    const cache = resolve(dir, '.cache');
    mkdirSync(cache, { recursive: true });
    writeFileSync(resolve(cache, `spots-${Date.now()}-${randomUUID()}.geojson`), bytes, { flag: 'wx' });
    runReview(file, args);
  }

  return createServer(async (req, res) => {
    const origin = 'http://' + host + ':' + req.socket.localPort;
    const send = (status, type, body) => {
      res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store',
        'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'same-origin' });
      res.end(body);
    };
    const fail = (code, error) => send(code, 'application/json', JSON.stringify({ error }));
    if ('http://' + req.headers.host !== origin || (req.headers.origin && req.headers.origin !== origin))
      return fail(403, '只接受本機同源請求');
    try {
      if (req.method === 'POST' && req.url === '/spots') {
        if (req.headers.origin !== origin || req.headers['content-type'] !== 'application/json')
          return fail(403, '請從定位頁送出');
        let body = '';
        req.setEncoding('utf8');
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 16384) return fail(413, '資料過長');
        }
        save(JSON.parse(body));
      } else if (req.method !== 'GET') return fail(405, '不支援的操作');
      if (req.url === '/spots') {
        const bytes = readFileSync(file);
        const photos = [...known].filter(pos => existsSync(photo(pos)));
        return send(200, 'application/json', JSON.stringify({
          revision: digest(bytes), features: JSON.parse(bytes).features, photos,
        }));
      }
      const pos = req.url.match(/^\/photo\/(\w+)$/)?.[1];
      if (known.has(pos) && existsSync(photo(pos))) return send(200, 'image/webp', readFileSync(photo(pos)));
      if (assets.has(req.url)) {
        const type = { '.js': 'text/javascript', '.css': 'text/css' }[extname(req.url)] || 'text/html';
        return send(200, type + '; charset=utf-8', assets.get(req.url));
      }
      return fail(404, '找不到資源');
    } catch (error) {
      return fail(400, error.message);
    }
  }).listen(0, host);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // 只提供記憶體中的編譯結果，不開放 repo 或 Vite 開發伺服器。
  const { build } = await import('vite');
  const { output } = await build({ root: import.meta.dirname, configFile: false, publicDir: false,
    logLevel: 'error', build: { write: false } });
  const assets = new Map(output.map(item => ['/' + item.fileName, item.code ?? item.source]));
  assets.set('/', assets.get('/index.html'));
  const server = locatorServer(root, assets);
  server.once('listening', () => console.log('http://' + host + ':' + server.address().port));
}
