import { test, expect } from '@playwright/test';
import { readFileSync, mkdirSync } from 'node:fs';

const spots = JSON.parse(readFileSync('data/spots.geojson', 'utf8')).features;
const located = spots.filter((f) => f.geometry && f.properties.campus !== 'matsu');
const mapReady = (page) => expect(page.locator('#map')).toHaveAttribute('data-markers', String(located.length), { timeout: 60_000 });

test('地圖載入、署名可見、首屏不請求全景', async ({ page }) => {
  const requests = [];
  page.on('request', (r) => requests.push(r.url()));
  await page.goto('/');
  await mapReady(page);
  await expect(page.locator('footer #credit')).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(requests.filter((u) => /panorama|web720|\/pano\/.*\.webp/i.test(u))).toEqual([]);
  expect(requests.filter((u) => u.startsWith('http://') && !u.startsWith('http://localhost'))).toEqual([]);
  mkdirSync('docs/screenshots', { recursive: true });
  await page.screenshot({ path: 'docs/screenshots/w2-desktop.png' });
});

test('375px 署名可見', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto('/');
  await mapReady(page);
  await expect(page.locator('footer #credit')).toBeInViewport();
  await page.screenshot({ path: 'docs/screenshots/w2-375.png' });
});

for (const pos of ['p12', 'g01', 'm02']) {
  test(`分享網址 ?spot=${pos} 開啟景點卡`, async ({ page }) => {
    const { properties } = spots.find((f) => f.properties.pos === pos);
    await page.goto(`/?spot=${pos}`);
    await expect(page.locator('#card-name')).toHaveText(properties.name_zh);
    await expect(page.locator('#card-desc')).toBeHidden();
  });
}

test('無效 pos 顯示提示', async ({ page }) => {
  await page.goto('/?spot=zzz');
  await expect(page.locator('#notice')).toContainText('找不到該景點');
  await expect(page.locator('#card')).toBeHidden();
});

test('搜尋與無結果', async ({ page }) => {
  await page.goto('/');
  await page.fill('#search', spots[0].properties.name_en.toUpperCase());
  await page.locator(`#results button[data-pos="${spots[0].properties.pos}"]`).click();
  await expect(page.locator('#card-name')).toHaveText(spots[0].properties.name_zh);
  await page.fill('#search', '不存在的地方');
  await expect(page.locator('#results')).toContainText('找不到符合的景點');
});

test('語言切換涵蓋 77 個景點並於再次造訪保留（BUG-1、BUG-3）', async ({ page }) => {
  await page.goto('/');
  const names = () => page.locator('#list button').allTextContents();
  const expected = (key) => spots.map((f) => f.properties[key]).sort();
  await expect(page.locator('#list button')).toHaveCount(spots.length);
  expect((await names()).sort()).toEqual(expected('name_zh'));
  await page.click('#lang');
  expect((await names()).sort()).toEqual(expected('name_en'));
  await page.reload();
  await expect(page.locator('#title')).toHaveText('NTOU Campus Guide');
  await expect(page.locator('#list button')).toHaveCount(spots.length);
  await page.click('#lang');
  expect((await names()).sort()).toEqual(expected('name_zh'));
});

test('無 WebGL 時顯示可搜尋的清單', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      return String(type).startsWith('webgl') ? null : original.call(this, type, ...rest);
    };
  });
  await page.goto('/');
  await expect(page.locator('#list button')).toHaveCount(spots.length);
  await expect(page.locator('#notice')).toContainText('清單');
  await page.locator('#list button[data-pos="p12"]').click();
  await expect(page.locator('#card')).toBeVisible();
});

test('樓層卡可切換語言，未查證建物不沿用上一筆資訊', async ({ page }) => {
  await page.goto('/?spot=g03&lang=zh');
  await expect(page.locator('#levels')).toHaveText('地上 6 層');
  await expect(page.locator('#level-source')).toHaveAttribute('href', /^https:\/\/dstm\.ntou\.edu\.tw\//);
  await expect(page.locator('#card-desc')).toBeHidden();
  await page.click('#lang');
  await expect(page.locator('#levels')).toHaveText('6 above-ground floors');
  await page.fill('#search', '大型空蝕水槽實驗室');
  await page.click('#results [data-pos="p62"]');
  await expect(page.locator('#building')).toBeHidden();
  await expect(page.locator('#level-source')).not.toHaveAttribute('href', /.+/);

  await page.goto('/?spot=p21&lang=zh');
  await expect(page.locator('#levels')).toHaveText('地上 4 層');
  await expect(page.locator('#level-source')).toHaveAttribute('href', /^https:\/\/ga\.ntou\.edu\.tw\//);
  await expect(page.locator('#card-desc')).toBeHidden();

  await page.goto('/?spot=p24&lang=zh');
  await expect(page.locator('#levels')).toHaveText('地上 7 層');
  await page.click('#lang');
  await expect(page.locator('#levels')).toHaveText('7 above-ground floors');

  await page.goto('/?spot=m02&lang=zh');
  await expect(page.locator('#card-desc')).toBeHidden();
});

test('底圖 style 載入失敗時顯示可見錯誤與重試，清單可用', async ({ page }) => {
  await page.route('https://tiles.openfreemap.org/styles/liberty', (route) => route.abort());
  await page.goto('/');
  await expect(page.locator('#notice')).toContainText('地圖載入失敗');
  await expect(page.locator('#map-retry')).toBeVisible();
  await expect(page.locator('#list button').first()).toBeVisible();
});
