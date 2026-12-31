// 線上唯讀 smoke 測試：只送 GET，總請求數 < 60。不部署、不操作任何帳號。
// 執行：npx playwright test -c playwright.live.config.mjs
// PAGES_URL 指定網址；EXPECT_LEGACY_FIX=1 時，未知舊路徑（web720/*）必須 301（修正部署後的嚴格模式）。
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { LEGACY_ASSET_DIRS } from '../scripts/lib/deploy.mjs';

const { paths } = JSON.parse(readFileSync('data/legacy-mapping.json', 'utf8'));
const { headers } = JSON.parse(readFileSync('deploy/headers.json', 'utf8'));
const STRICT = process.env.EXPECT_LEGACY_FIX === '1';
const MAX_REQUESTS = 60;
// 本工作包新增、需等下次部署才會在線上生效的入口；非嚴格模式只記錄不判定。
const PENDING_DEPLOY = ['/index_style.css'];
let count = 0;

test.afterAll(() => {
  console.log(`[live] 總請求數：${count}（上限 ${MAX_REQUESTS - 1}）`);
  expect(count).toBeLessThan(MAX_REQUESTS);
});

async function get(request, path) {
  count += 1;
  return request.get(path, { maxRedirects: 0 });
}
const resolve = (to, base) => new URL(to, base).href;

test('首頁 200，CSP 與 HSTS 等標頭與 deploy/headers.json 一致', async ({ request }) => {
  const res = await get(request, '/');
  expect(res.status()).toBe(200);
  for (const [name, value] of Object.entries(headers)) {
    expect(res.headers()[name.toLowerCase()], name).toBe(value);
  }
});

test('Gate 0 未通過：pano/index.json 為 {}，全景圖檔 404', async ({ request }) => {
  const idx = await get(request, '/pano/index.json');
  expect(idx.status()).toBe(200);
  expect(await idx.json()).toEqual({});
  expect((await get(request, '/pano/p12-2k.webp')).status()).toBe(404);
});

test('對應表中的舊入口皆 301 且 Location 正確', async ({ request, baseURL }) => {
  for (const [from, to] of Object.entries(paths).filter(([f]) => f !== '/')) {
    const res = await get(request, from);
    if (!STRICT && PENDING_DEPLOY.includes(from)) {
      console.log(`[live] ${from} 目前：${res.status()}（待部署，未判定）`);
      continue;
    }
    expect(res.status(), from).toBe(301);
    expect(resolve(res.headers().location, baseURL), from).toBe(resolve(to, baseURL));
  }
  // 舊 Unity 目錄（Build、Build2、TemplateData）已於部署；web720 為新增，線上需等下次部署。
  for (const dir of LEGACY_ASSET_DIRS.filter(d => d !== 'web720')) {
    for (const p of [`/${dir}`, `/${dir}/old.data`]) {
      const res = await get(request, p);
      expect(res.status(), p).toBe(301);
      expect(resolve(res.headers().location, baseURL), p).toBe(resolve('/', baseURL));
    }
  }
});

test('?campus=matsu&spot=m02 載入後瀏覽器網址保持', async ({ page, baseURL }) => {
  // 外部底圖不屬於本站，攔截以維持唯讀、低請求量。
  await page.route(url => new URL(url).origin !== new URL(baseURL).origin, route => route.abort());
  page.on('request', r => { if (new URL(r.url()).origin === new URL(baseURL).origin) count += 1; });
  const res = await page.goto('/?campus=matsu&spot=m02');
  expect(res.status()).toBe(200);
  await page.waitForLoadState('load');
  await page.waitForTimeout(1500);
  const u = new URL(page.url());
  expect(u.searchParams.get('campus')).toBe('matsu');
  expect(u.searchParams.get('spot')).toBe('m02');
});

test(STRICT ? '未知舊路徑 web720/* 必須 301 到首頁（嚴格模式）' : '記錄未知舊路徑 web720/* 目前行為（不失敗）', async ({ request, baseURL }, info) => {
  const samples = ['/web720/map.js', '/web720/Panorama_Figures/school/p01.jpg', '/web720'];
  const observed = [];
  for (const p of samples) {
    const res = await get(request, p);
    observed.push({ path: p, status: res.status(), location: res.headers().location ?? null });
    if (STRICT) {
      expect(res.status(), p).toBe(301);
      expect(resolve(res.headers().location, baseURL), p).toBe(resolve('/', baseURL));
    }
  }
  console.log('[live] web720 目前行為：' + JSON.stringify(observed));
  info.annotations.push({ type: 'legacy-behavior', description: JSON.stringify(observed) });
});
