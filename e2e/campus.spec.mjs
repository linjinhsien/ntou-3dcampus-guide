import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const spots = JSON.parse(readFileSync('data/spots.geojson')).features;
const matsu = spots.find(f => f.properties.pos === 'm02').properties;

test.beforeEach(async ({ page }) => {
  // 固定底圖以隔離外部服務；不作為真實底圖或流量驗收。
  await page.route('https://tiles.openfreemap.org/styles/liberty', route => route.fulfill({
    json: { version: 8, sources: {}, glyphs: 'https://example.invalid/{fontstack}/{range}.pbf',
      layers: [{ id: 'base', type: 'background' }] },
  }));
  await page.route('https://example.invalid/**', route => route.fulfill({ body: '' }));
});

test('中英文同頁切換，跨校區搜尋，不載入 Unity', async ({ page }) => {
  const requests = [];
  page.on('request', r => requests.push(r.url()));
  await page.goto('/?lang=zh');
  const map = page.locator('#map');
  await expect(map).toHaveAttribute('data-campus', 'keelung', { timeout: 15000 });
  const start = await page.evaluate(() => performance.timeOrigin);
  await page.click('#matsu');
  await expect(map).toHaveAttribute('data-campus', 'matsu');
  await expect(page.locator('#address')).toContainText('北竿');
  await expect(page).toHaveURL(/lang=zh&campus=matsu/);
  await page.click('#lang');
  await page.click('#keelung');
  await expect(map).toHaveAttribute('data-campus', 'keelung');
  await expect(page).toHaveURL(/lang=en&campus=keelung/);
  await page.fill('#search', matsu.name_en);
  await page.click('#results [data-pos=m02]');
  await expect(map).toHaveAttribute('data-campus', 'matsu');
  await expect(page.locator('#card-name')).toHaveText(matsu.name_en);
  await expect(page).toHaveURL(/lang=en&campus=matsu&spot=m02/);
  await page.click('#keelung');
  await expect(page.locator('#card')).toBeHidden();
  await expect(page).not.toHaveURL(/spot=/);
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(start);
  expect(requests.filter(url => /Build2|unity|\.wasm/i.test(url))).toEqual([]);
});

test('直接進入馬祖載入建物資料一次並依校區篩選，切回基隆不重複請求', async ({ page }) => {
  const buildings = [];
  page.on('request', r => { if (r.url().endsWith('campus-buildings.geojson')) buildings.push(r.url()); });
  await page.goto('/?campus=matsu');
  const map = page.locator('#map');
  await expect(map).toHaveAttribute('data-campus', 'matsu', { timeout: 15000 });
  await expect(map).toHaveAttribute('data-idle-campus', 'matsu', { timeout: 15000 });
  await expect.poll(() => buildings.length).toBe(1);
  expect(await map.evaluate(el => ({
    visible: el.mapDebug.buildingsVisible,
    filter: el.mapDebug.buildingsFilter,
  }))).toEqual({ visible: true, filter: ['==', ['get', 'campus'], 'matsu'] });
  await page.click('#keelung');
  await expect(map).toHaveAttribute('data-idle-campus', 'keelung', { timeout: 15000 });
  expect(await map.evaluate(el => el.mapDebug.buildingsFilter)).toEqual(['==', ['get', 'campus'], 'keelung']);
  expect(buildings).toHaveLength(1);
});

test('清單備援可切換，舊 pos=60 修正為 p60', async ({ page }) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await page.goto('/?campus=matsu&pos=60');
  await expect(page).toHaveURL(/campus=keelung&spot=p60/);
  await expect(page.locator('#card-name')).toHaveText(spots.find(f => f.properties.pos === 'p60').properties.name_zh);
  await page.click('#matsu');
  await expect(page.locator('#list button:visible')).toHaveCount(8);
  await page.click('#list [data-pos=m02]');
  await expect(page.locator('#card-name')).toHaveText(matsu.name_zh);
});
