import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fake } from './pano-fixture.mjs';

const BEIGAN_CAMPUS = { lat: 26.21554, lng: 119.97453 };
const spots = JSON.parse(readFileSync('data/spots.geojson', 'utf8')).features;
const matsuSpots = spots.filter((f) => f.properties.campus === 'matsu');

// 北竿校區多邊形（lng 119.97365~119.97525、lat 26.21485~26.21665）內均勻 4×2 網格，避免聚合與重疊。
const TEST_GRID = [
  [119.9739, 26.2153],
  [119.9743, 26.2153],
  [119.9747, 26.2153],
  [119.9751, 26.2153],
  [119.9739, 26.2161],
  [119.9743, 26.2161],
  [119.9747, 26.2161],
  [119.9751, 26.2161],
];

function haversineMeters(a, b) {
  const R = 6_371_000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.sqrt(h));
}

async function stubMapStyle(page) {
  // 使用允許清單內的網域以同時相容 npm run test:e2e 與 npm run test:apache 真實 CSP。
  await page.route('https://tiles.openfreemap.org/styles/liberty', (route) => route.fulfill({
    json: {
      version: 8,
      sources: {},
      glyphs: 'https://tiles.openfreemap.org/{fontstack}/{range}.pbf',
      layers: [{ id: 'base', type: 'background' }],
    },
  }));
  await page.route('https://tiles.openfreemap.org/**/*.pbf', (route) => route.fulfill({ body: '' }));
}

async function waitCampusIdle(page, campus) {
  const map = page.locator('#map');
  await expect(map).toHaveAttribute('data-campus', campus, { timeout: 30_000 });
  await expect(map).toHaveAttribute('data-idle-campus', campus, { timeout: 30_000 });
}

async function assertMatsu3DView(page, expectLabelsVisible) {
  const map = page.locator('#map');
  const state = await map.evaluate((el) => ({
    datasetPitch: el.dataset.pitch,
    datasetBuildingsVisible: el.dataset.buildingsVisible,
    datasetCenter: el.dataset.center,
    pitch: el.mapDebug.pitch,
    buildingsVisible: el.mapDebug.buildingsVisible,
    buildingsFilter: el.mapDebug.buildingsFilter,
    buildingLabelsVisible: el.mapDebug.buildingLabelsVisible,
    buildingLabelsFilter: el.mapDebug.buildingLabelsFilter,
    center: el.mapDebug.center,
  }));
  expect(state.pitch).toBe(45);
  expect(state.datasetPitch).toBe('45');
  expect(state.buildingsVisible).toBe(true);
  expect(state.datasetBuildingsVisible).toBe('true');
  expect(state.buildingsFilter).toEqual(['==', ['get', 'campus'], 'matsu']);
  expect(state.buildingLabelsVisible).toBe(expectLabelsVisible);
  expect(state.buildingLabelsFilter).toEqual(['all', ['==', ['get', 'campus'], 'matsu'], ['!=', ['coalesce', ['get', 'name_zh'], ['get', 'name_en'], ''], '']]);
  expect(state.datasetCenter).toBe(`${state.center.lat.toFixed(6)},${state.center.lng.toFixed(6)}`);
  const distance = haversineMeters(state.center, BEIGAN_CAMPUS);
  expect(distance).toBeLessThan(2000);
  return { ...state, distance };
}

test('真實資料切到馬祖後為 3D 視圖、顯示馬祖建物圖層且中心距北竿校址 < 2 公里', async ({ page }) => {
  await stubMapStyle(page);
  await page.goto('/?lang=zh');
  await waitCampusIdle(page, 'keelung');
  await page.click('#matsu');
  await waitCampusIdle(page, 'matsu');
  await assertMatsu3DView(page, true);
});

test('馬祖 8 標記全數在可視範圍內，逐一點擊開卡片並以合成全景開啟', async ({ page }) => {
  test.setTimeout(120_000);
  expect(matsuSpots).toHaveLength(8);
  const injectedCoords = new Map(matsuSpots.map((f, i) => [f.properties.pos, TEST_GRID[i]]));

  await stubMapStyle(page);
  await fake(page);
  // 目前真實 spots.geojson 的馬祖 8 點皆缺座標，攔截回應後僅暫時注入北竿多邊形內測試座標。
  await page.route('**/data/spots.public.geojson', async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    for (const feature of json.features) {
      const coords = injectedCoords.get(feature.properties.pos);
      if (coords) feature.geometry = { type: 'Point', coordinates: coords };
    }
    await route.fulfill({ response, json });
  });

  await page.goto('/?lang=zh');
  await waitCampusIdle(page, 'keelung');
  await page.click('#matsu');
  await waitCampusIdle(page, 'matsu');

  const map = page.locator('#map');
  await expect(map).toHaveAttribute('data-markers', '8');
  await assertMatsu3DView(page, false);

  const box = await map.boundingBox();
  expect(box).not.toBeNull();
  for (const feature of matsuSpots) {
    const [lng, lat] = injectedCoords.get(feature.properties.pos);
    const check = await map.evaluate((el, [x, y]) => ({
      inBounds: el.mapDebug.inBounds(x, y),
      projected: el.mapDebug.project(x, y),
    }), [lng, lat]);
    expect(check.inBounds, `${feature.properties.pos} inBounds`).toBe(true);
    expect(check.projected.x, `${feature.properties.pos} x >= 0`).toBeGreaterThanOrEqual(0);
    expect(check.projected.x, `${feature.properties.pos} x <= width`).toBeLessThanOrEqual(box.width);
    expect(check.projected.y, `${feature.properties.pos} y >= 0`).toBeGreaterThanOrEqual(0);
    expect(check.projected.y, `${feature.properties.pos} y <= height`).toBeLessThanOrEqual(box.height);
  }

  for (let i = 0; i < matsuSpots.length; i++) {
    const { pos, name_zh } = matsuSpots[i].properties;
    const [lng, lat] = injectedCoords.get(pos);
    await test.step(`${pos} ${name_zh}`, async () => {
      if (i > 0) {
        await page.click('#keelung');
        await waitCampusIdle(page, 'keelung');
        await page.click('#matsu');
        await waitCampusIdle(page, 'matsu');
        await expect(map).toHaveAttribute('data-markers', '8');
      }
      const currentBox = await map.boundingBox();
      const projected = await map.evaluate((el, [x, y]) => el.mapDebug.project(x, y), [lng, lat]);
      await page.mouse.click(currentBox.x + projected.x, currentBox.y + projected.y);
      await expect(page.locator('#card-name')).toHaveText(name_zh);
      await page.click('#card-pano');
      await expect(page.locator('#pano-view canvas').first()).toBeVisible();
      await expect(page.locator('#pano-error')).toBeHidden();
      await expect(page.locator('#pano-note')).toContainText('2019');
      await page.click('#pano-back');
      await expect(page.locator('#pano')).toBeHidden();
      await page.click('#close');
      await expect(page.locator('#card')).toBeHidden();
    });
  }
});
