// 以合成圖片攔截 /pano/，CI 不需要（也不得取得）真實全景。
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fake } from './pano-fixture.mjs';

const spots = JSON.parse(readFileSync('data/spots.geojson', 'utf8')).features;

test('預設建置不含任何全景', async ({ page, request }) => {
  expect(await (await request.get('/pano/index.json')).json()).toEqual({});
  await page.goto('/?spot=p12');
  await expect(page.locator('#card-pano')).toBeDisabled();
  await expect(page.locator('#card-pano')).toHaveText('全景整理中');
});

test('進入、返回、直接開啟，並標註拍攝年份', async ({ page }) => {
  await fake(page);
  await page.goto('/?spot=p12');
  await page.click('#card-pano');
  await expect(page).toHaveURL(/pano=p12/);
  await expect(page.locator('#pano-note')).toContainText('2019');
  await page.click('#pano-back');
  await expect(page.locator('#pano')).toBeHidden();
  await expect(page).not.toHaveURL(/pano=/);
  await page.goto('/?pano=m02&lang=en');
  await expect(page.locator('#pano-note')).toContainText('2019 photo');
  await expect(page.locator('#pano-view canvas').first()).toBeVisible();
});

test('最大貼圖 2048 時不請求 4k', async ({ page }) => {
  await page.addInitScript(() => {
    const original = WebGL2RenderingContext.prototype.getParameter;
    WebGL2RenderingContext.prototype.getParameter = function (p) {
      return p === this.MAX_TEXTURE_SIZE ? 2048 : original.call(this, p);
    };
  });
  const requests = [];
  await fake(page, { requests });
  await page.goto('/?pano=p12');
  await page.waitForLoadState('networkidle');
  expect(requests.some((u) => u.includes('2k'))).toBe(true);
  expect(requests.filter((u) => u.includes('4k'))).toEqual([]);
});

test('載入失敗顯示重試，重試後重新請求', async ({ page }) => {
  const requests = [];
  await fake(page, { fail: true, requests });
  await page.goto('/?pano=p12');
  await expect(page.locator('#pano-retry')).toBeVisible();
  const before = requests.length;
  await page.click('#pano-retry');
  await expect.poll(() => requests.length).toBeGreaterThan(before);
});

test('77 張全景都有拍攝年份標註', async ({ page }) => {
  test.setTimeout(300_000);
  await fake(page);
  for (const { properties } of spots) {
    await page.goto(`/?pano=${properties.pos}`);
    await expect(page.locator('#pano-note'), properties.pos).toContainText('2019 年拍攝');
  }
});

test('切換校區時關閉全景並清除舊景點與分享參數', async ({ page }) => {
  await fake(page);
  await page.goto('/?pano=p12&lang=en');
  await expect(page.locator('#pano-view canvas').first()).toBeVisible();
  await page.click('#matsu');
  await expect(page.locator('#pano')).toBeHidden();
  await expect(page.locator('#pano-view canvas')).toHaveCount(0);
  await expect(page.locator('#card')).toBeHidden();
  await expect(page).toHaveURL('/?lang=en&campus=matsu');
  await page.reload();
  await expect(page.locator('#matsu')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#pano')).toBeHidden();
});

// ---- WP-K：全景載入並行與預取 ----
const isChunk = (u) => /\/assets\/pano-[^/]+\.js(\?|$)/.test(u);
const isPanoImage = (u) => /\/pano\/[^/]+\.webp/.test(u);

function track(page) {
  const log = { chunkReq: [], chunkDone: [], images: [] };
  page.on('request', (r) => {
    const u = r.url();
    if (isChunk(u)) log.chunkReq.push({ u, t: Date.now() });
    if (isPanoImage(u)) log.images.push({ u, t: Date.now() });
  });
  page.on('requestfinished', (r) => { if (isChunk(r.url())) log.chunkDone.push({ u: r.url(), t: Date.now() }); });
  return log;
}

test('首屏不請求任何全景資源或 PSV 區塊', async ({ page }) => {
  await fake(page);
  const log = track(page);
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  expect(log.chunkReq).toEqual([]);
  expect(log.images).toEqual([]);
});

test('state.panos 為空時開啟景點卡不預取任何全景相關請求', async ({ page }) => {
  const log = track(page);
  await page.goto('/?spot=p12');
  await expect(page.locator('#card-pano')).toBeDisabled();
  await page.waitForLoadState('networkidle');
  await page.hover('#card-pano', { force: true }).catch(() => {});
  await page.waitForTimeout(300);
  expect(log.chunkReq).toEqual([]);
  expect(log.images).toEqual([]);
});

test('開啟有全景的景點卡會預取 PSV 區塊，但不抓任何圖片（尤其 4k）', async ({ page }) => {
  await fake(page);
  const log = track(page);
  await page.goto('/?spot=p12');
  await expect(page.locator('#card-pano')).toBeEnabled();
  await expect.poll(() => log.chunkReq.length).toBeGreaterThan(0);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(300);
  expect(log.images).toEqual([]);
  await expect(page.locator('#pano')).toBeHidden();
});

test('進入全景時 2k 請求與 PSV 區塊並行（2k 開始不晚於區塊完成）', async ({ page }) => {
  await fake(page);
  // 延遲區塊回應，使「先等區塊再抓圖」的序列化實作必然暴露。
  await page.route(/\/assets\/pano-[^/]+\.js/, async (route) => {
    await new Promise((r) => setTimeout(r, 800));
    await route.continue();
  });
  const log = track(page);
  await page.goto('/?pano=p12');
  await expect(page.locator('#pano-view canvas').first()).toBeVisible();
  const twoK = log.images.find((i) => i.u.includes('p12-2k'));
  expect(twoK, '2k 已請求').toBeTruthy();
  expect(log.chunkDone.length).toBeGreaterThan(0);
  expect(twoK.t).toBeLessThanOrEqual(Math.min(...log.chunkDone.map((c) => c.t)));
  expect(log.images.filter((i) => i.u.includes('2k') && i.u.includes('p12'))).toHaveLength(1);
});

test('點擊進入全景時 2k 與區塊並行，且 2k 只請求一次', async ({ page }) => {
  await fake(page);
  await page.route(/\/assets\/pano-[^/]+\.js/, async (route) => {
    await new Promise((r) => setTimeout(r, 800));
    await route.continue();
  });
  await page.goto('/?spot=p12');
  await expect(page.locator('#card-pano')).toBeEnabled();
  const log = track(page);
  await page.click('#card-pano');
  await expect(page.locator('#pano-view canvas').first()).toBeVisible();
  const twoK = log.images.filter((i) => i.u.includes('p12-2k'));
  expect(twoK).toHaveLength(1);
  if (log.chunkDone.length) expect(twoK[0].t).toBeLessThanOrEqual(Math.min(...log.chunkDone.map((c) => c.t)));
});

test('預取不抓 4k：最大貼圖 2048 且預取後仍無 4k', async ({ page }) => {
  await page.addInitScript(() => {
    const original = WebGL2RenderingContext.prototype.getParameter;
    WebGL2RenderingContext.prototype.getParameter = function (p) {
      return p === this.MAX_TEXTURE_SIZE ? 2048 : original.call(this, p);
    };
  });
  await fake(page);
  const log = track(page);
  await page.goto('/?spot=p12');
  await page.click('#card-pano');
  await expect(page.locator('#pano-view canvas').first()).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(log.images.filter((i) => i.u.includes('4k'))).toEqual([]);
});

test('在正式 CSP（deploy/headers.json）下進入全景不出錯', async ({ page }) => {
  const csp = JSON.parse(readFileSync('deploy/headers.json', 'utf8'));
  const policy = JSON.stringify(csp).match(/"Content-Security-Policy":"([^"]+)"/)[1];
  await page.route(/\/(index\.html)?(\?.*)?$/, async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, headers: { ...response.headers(), 'content-security-policy': policy } });
  });
  await fake(page);
  await page.goto('/?spot=p12');
  await page.click('#card-pano');
  await expect(page.locator('#pano-view canvas').first()).toBeVisible();
  await page.waitForLoadState('networkidle');
  await expect(page.locator('#pano-error')).toBeHidden();
});
