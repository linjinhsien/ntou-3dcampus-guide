// 以合成圖片攔截 /pano/，CI 不需要（也不得取得）真實全景。
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import sharp from 'sharp';

const spots = JSON.parse(readFileSync('data/spots.geojson', 'utf8')).features;
const image = await sharp({ create: { width: 1024, height: 512, channels: 3, background: '#468' } }).webp().toBuffer();
const index = Object.fromEntries(spots.map((f) => [f.properties.pos, { year: 2019, holder: null }]));

async function fake(page, { fail = false, requests = [] } = {}) {
  await page.route('**/pano/**', (route) => {
    const url = route.request().url();
    if (url.endsWith('index.json')) return route.fulfill({ json: index });
    requests.push(url);
    if (fail && !url.includes('thumb')) return route.abort();
    return route.fulfill({ body: image, contentType: 'image/webp' });
  });
}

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
