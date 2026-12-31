// 可重複執行的全景載入效能測量腳本（不以 *.spec.mjs 命名，避免拖慢預設 CI E2E）。
// 以記憶體內合成的 WebP 搭配本地 HTTP 靜態伺服，確保 CDP Slow 4G 節流真實作用於 JS chunk 與 WebP 傳輸，且不產生任何圖檔。
import http from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const DIST_DIR = path.resolve('dist');
const TARGETS = ['p12', 'm02'];
const RUNS_PER_TARGET = Number(process.env.PANO_PERF_RUNS ?? 5);
const MOBILE_VIEWPORT = { width: 390, height: 844 };
const THROTTLE = {
  cpuRate: 4,
  latency: 150,
  downloadThroughput: (1.6 * 1024 * 1024) / 8,
  uploadThroughput: (750 * 1024) / 8,
};
const USE_GZIP = process.env.PANO_PERF_GZIP !== '0';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.geojson': 'application/geo+json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.wasm': 'application/wasm',
};
const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.geojson', '.md', '.svg']);

function makeDeterministicRaw(width, height, block, seed, amplitude) {
  let state = seed >>> 0;
  const nextByte = () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return (state >>> 8) & 0xff;
  };
  const gridW = Math.ceil(width / block);
  const gridH = Math.ceil(height / block);
  const grid = new Uint8Array(gridW * gridH * 3);
  for (let i = 0; i < grid.length; i++) {
    grid[i] = Math.round(128 + (nextByte() - 128) * amplitude);
  }
  const buffer = Buffer.allocUnsafe(width * height * 3);
  for (let y = 0; y < height; y++) {
    const gy = Math.floor(y / block);
    for (let x = 0; x < width; x++) {
      const gx = Math.floor(x / block);
      const gi = (gy * gridW + gx) * 3;
      const bi = (y * width + x) * 3;
      buffer[bi] = grid[gi];
      buffer[bi + 1] = grid[gi + 1];
      buffer[bi + 2] = grid[gi + 2];
    }
  }
  return buffer;
}

async function generateSyntheticWebps() {
  const thumbBuf = await sharp(makeDeterministicRaw(512, 256, 4, 20261231, 0.25), {
    raw: { width: 512, height: 256, channels: 3 },
  }).webp({ quality: 60 }).toBuffer();

  // 調整 quality 使 2048×1024 WebP 落在 120–140 KB，貼近真實 manifest 中位數 132,208 B。
  const raw2k = makeDeterministicRaw(2048, 1024, 4, 20261231, 0.15);
  const twoKQuality = 70;
  const twoKBuf = await sharp(raw2k, {
    raw: { width: 2048, height: 1024, channels: 3 },
  }).webp({ quality: twoKQuality }).toBuffer();

  // 4k 僅在 2k 顯示後於背景升級請求；提供有效 4096×2048 合成圖避免 404 干擾。
  const fourKBuf = await sharp(makeDeterministicRaw(4096, 2048, 8, 20261231, 0.35), {
    raw: { width: 4096, height: 2048, channels: 3 },
  }).webp({ quality: 80 }).toBuffer();

  return { thumbBuf, twoKBuf, fourKBuf, twoKQuality };
}

function startStaticServer({ indexJson, thumbBuf, twoKBuf, fourKBuf }) {
  const servedAssets = {};
  const server = http.createServer((req, res) => {
    const reqUrl = new URL(req.url ?? '/', 'http://127.0.0.1');
    const pathname = decodeURIComponent(reqUrl.pathname);

    res.setHeader('Cache-Control', 'no-store');
    if (pathname === '/pano/index.json') {
      const raw = Buffer.from(indexJson);
      const acceptGzip = USE_GZIP && String(req.headers['accept-encoding'] ?? '').includes('gzip');
      const body = acceptGzip ? gzipSync(raw) : raw;
      const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': String(body.length) };
      if (acceptGzip) headers['Content-Encoding'] = 'gzip';
      res.writeHead(200, headers);
      res.end(body);
      return;
    }
    if (pathname.startsWith('/pano/') && pathname.endsWith('.webp')) {
      const body = pathname.endsWith('-thumb.webp')
        ? thumbBuf
        : pathname.endsWith('-4k.webp')
          ? fourKBuf
          : twoKBuf;
      res.writeHead(200, { 'Content-Type': 'image/webp', 'Content-Length': String(body.length) });
      res.end(body);
      return;
    }

    const relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const resolved = path.resolve(DIST_DIR, relPath);
    if (!resolved.startsWith(DIST_DIR + path.sep) || !existsSync(resolved)) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }
    const ext = path.extname(resolved).toLowerCase();
    const raw = readFileSync(resolved);
    const acceptGzip = USE_GZIP && COMPRESSIBLE.has(ext) && String(req.headers['accept-encoding'] ?? '').includes('gzip');
    const body = acceptGzip ? gzipSync(raw) : raw;
    if (/\/assets\/pano-[^/]+\.(js|css)$/.test(pathname)) {
      servedAssets[path.basename(pathname)] = { rawBytes: raw.length, wireBytes: body.length, gzip: acceptGzip };
    }
    const headers = { 'Content-Type': MIME[ext] ?? 'application/octet-stream', 'Content-Length': String(body.length) };
    if (acceptGzip) headers['Content-Encoding'] = 'gzip';
    res.writeHead(200, headers);
    res.end(body);
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}`, servedAssets });
    });
  });
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

if (!existsSync(path.join(DIST_DIR, 'index.html'))) {
  console.error('找不到 dist/index.html，請先執行 npm run build');
  process.exit(1);
}

const spots = JSON.parse(readFileSync('data/spots.geojson', 'utf8')).features;
const indexJson = JSON.stringify(Object.fromEntries(spots.map((f) => [f.properties.pos, { year: 2019, holder: null }])));
const { thumbBuf, twoKBuf, fourKBuf, twoKQuality } = await generateSyntheticWebps();
const { server, baseUrl, servedAssets } = await startStaticServer({ indexJson, thumbBuf, twoKBuf, fourKBuf });

const playwrightVersion = JSON.parse(readFileSync('node_modules/@playwright/test/package.json', 'utf8')).version;
const browser = await chromium.launch({
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});

const results = {};
try {
  const chromiumVersion = browser.version();

  for (const pos of TARGETS) {
    const runs = [];
    for (let run = 1; run <= RUNS_PER_TARGET; run++) {
      const context = await browser.newContext({ viewport: MOBILE_VIEWPORT });
      const page = await context.newPage();

      await page.route('https://tiles.openfreemap.org/styles/liberty', (route) => route.fulfill({
        json: {
          version: 8,
          sources: {},
          glyphs: 'https://tiles.openfreemap.org/{fontstack}/{range}.pbf',
          layers: [{ id: 'base', type: 'background' }],
        },
      }));
      await page.route('https://tiles.openfreemap.org/**/*.pbf', (route) => route.fulfill({ body: '' }));

      // PANO_PERF_EAGER=1：節流在開啟頁面前就生效，且卡片可點擊後立即點擊（不等 networkidle），
      // 模擬使用者開卡片後馬上進入、預取尚未完成的最壞情形。預設情形與先前文件相同。
      const eager = process.env.PANO_PERF_EAGER === '1';
      const cdp = await context.newCDPSession(page);
      const applyThrottle = async () => {
        await cdp.send('Network.enable');
        await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE.cpuRate });
        await cdp.send('Network.emulateNetworkConditions', {
          offline: false,
          latency: THROTTLE.latency,
          downloadThroughput: THROTTLE.downloadThroughput,
          uploadThroughput: THROTTLE.uploadThroughput,
        });
      };
      if (eager) await applyThrottle();
      await page.goto(`${baseUrl}/?spot=${pos}`);
      await page.locator('#card-pano').waitFor({ state: 'visible', timeout: 30_000 });
      await page.waitForFunction(() => !document.getElementById('card-pano')?.disabled);
      if (!eager) {
        await page.waitForLoadState('networkidle');
        await applyThrottle();
      }

      const marks = { t0: 0, panoJsDone: null, panoCssDone: null, thumbDone: null, twoKReqStart: null, twoKDone: null, visible: null };
      const pending = new Map();
      const onRequest = (req) => {
        const u = req.url();
        const elapsed = performance.now() - marks.t0;
        pending.set(req, elapsed);
        if (u.endsWith(`/pano/${pos}-2k.webp`)) marks.twoKReqStart = elapsed;
      };
      const onRequestFinished = (req) => {
        const u = req.url();
        const elapsed = performance.now() - marks.t0;
        if (/\/assets\/pano-[^/]+\.js$/.test(u) || u.endsWith('/pano.js')) marks.panoJsDone = elapsed;
        if (/\/assets\/pano-[^/]+\.css$/.test(u)) marks.panoCssDone = elapsed;
        if (u.endsWith(`/pano/${pos}-thumb.webp`)) marks.thumbDone = elapsed;
        if (u.endsWith(`/pano/${pos}-2k.webp`)) marks.twoKDone = elapsed;
      };
      page.on('request', onRequest);
      page.on('requestfinished', onRequestFinished);

      const twoKResponsePromise = page.waitForResponse((r) => r.url().endsWith(`/pano/${pos}-2k.webp`));
      marks.t0 = performance.now();
      await page.click('#card-pano');
      const twoKResponse = await twoKResponsePromise;
      await twoKResponse.finished();
      const twoKFinishedMs = performance.now() - marks.t0;

      await page.waitForFunction(() => {
        const pano = document.getElementById('pano');
        if (!pano || pano.hidden) return false;
        const canvas = document.querySelector('#pano-view canvas');
        if (!canvas) return false;
        const rect = canvas.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return false;
        const loaders = document.querySelectorAll('.psv-loader-container, .psv-loader');
        for (const el of loaders) {
          const style = getComputedStyle(el);
          const visible = style.display !== 'none' && style.visibility !== 'hidden' && parseFloat(style.opacity) > 0 && el.getBoundingClientRect().width > 0;
          if (visible) return false;
        }
        return true;
      }, null, { timeout: 60_000 });
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      marks.visible = performance.now() - marks.t0;

      const entry = {
        run,
        panoJsDoneMs: marks.panoJsDone !== null ? Math.round(marks.panoJsDone) : null,
        panoCssDoneMs: marks.panoCssDone !== null ? Math.round(marks.panoCssDone) : null,
        thumbDoneMs: marks.thumbDone !== null ? Math.round(marks.thumbDone) : null,
        twoKReqStartMs: marks.twoKReqStart !== null ? Math.round(marks.twoKReqStart) : null,
        twoKFinishedMs: Math.round(twoKFinishedMs),
        twoKTransferMs: marks.twoKReqStart !== null ? Math.round(twoKFinishedMs - marks.twoKReqStart) : null,
        visibleMs: Math.round(marks.visible),
      };
      runs.push(entry);

      page.off('request', onRequest);
      page.off('requestfinished', onRequestFinished);
      await context.close();
    }
    results[pos] = {
      runs,
      medianTwoKFinishedMs: Math.round(median(runs.map((r) => r.twoKFinishedMs))),
      maxTwoKFinishedMs: Math.max(...runs.map((r) => r.twoKFinishedMs)),
      medianVisibleMs: Math.round(median(runs.map((r) => r.visibleMs))),
      maxVisibleMs: Math.max(...runs.map((r) => r.visibleMs)),
    };
  }

  const allVisible = Object.values(results).flatMap((r) => r.runs.map((x) => x.visibleMs));
  console.log(JSON.stringify({
    eager: process.env.PANO_PERF_EAGER === '1',
    date: new Date().toISOString().slice(0, 10),
    gzipEnabled: USE_GZIP,
    playwrightVersion,
    chromiumVersion,
    viewport: MOBILE_VIEWPORT,
    throttle: THROTTLE,
    servedAssets,
    syntheticAssets: {
      thumb: { width: 512, height: 256, quality: 60, bytes: thumbBuf.length },
      '2k': { width: 2048, height: 1024, quality: twoKQuality, bytes: twoKBuf.length },
      '4k': { width: 4096, height: 2048, quality: 80, bytes: fourKBuf.length },
    },
    results,
    overallMedianVisibleMs: Math.round(median(allVisible)),
    overallMaxVisibleMs: Math.max(...allVisible),
  }, null, 2));
} finally {
  await browser.close();
  server.close();
}
