import { test, expect } from '@playwright/test';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';

const LAYERS = ['campus-building-labels', 'campus-facility-labels'];
const VIEWPORTS = { desktop: { width: 1100, height: 760, minZoom: 17 }, mobile: { width: 390, height: 844, minZoom: 18 } };
const buildings = JSON.parse(readFileSync('data/campus-buildings.geojson', 'utf8')).features;
const facilities = JSON.parse(readFileSync('data/campus-facilities.geojson', 'utf8')).features;
const MULAN = '木蘭海洋海事教育大樓';
const DORM5 = '第五宿舍（國際學生宿舍）';
const matsuNames = [...new Set(buildings.filter((f) => f.properties.campus === 'matsu' && f.properties.name_zh).map((f) => f.properties.name_zh))];
const centre = (ring) => { const r = ring.slice(0, -1); return [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length]; };
const coordOf = (name) => {
  const b = buildings.find((f) => f.properties.name_zh === name);
  if (b) return centre(b.geometry.coordinates[0]);
  return facilities.find((f) => f.properties.name_zh === name).geometry.coordinates;
};

const settle = (page) => page.evaluate(() => new Promise((resolve) => { window.__map.once('idle', resolve); window.__map.triggerRepaint(); }));
const drawn = (page) => page.evaluate((layers) => [...new Set(window.__map.queryRenderedFeatures({ layers }).map((f) => f.properties.name_zh))], LAYERS);

async function open(page, query = '') {
  await page.goto(`/?debug=1&lang=zh${query}`);
  await page.waitForFunction(() => window.__map && document.querySelector('#map').dataset.idleCampus, null, { timeout: 60_000 });
  await settle(page);
}

const table = [];
test.afterAll(() => {
  mkdirSync('docs/screenshots', { recursive: true });
  writeFileSync('docs/screenshots/label-visibility.md', ['| 視窗 | 校區 | 條件 | zoom | 目標標籤 | 是否畫出 |', '|---|---|---|---|---|---|', ...table.map((r) => `| ${r.join(' | ')} |`), ''].join('\n'));
});

test('沒有 ?debug=1 時不暴露 window.__map', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#map')).toHaveAttribute('data-markers', /\d+/, { timeout: 60_000 });
  expect(await page.evaluate(() => typeof window.__map)).toBe('undefined');
});

for (const [vp, { width, height, minZoom }] of Object.entries(VIEWPORTS)) {
  test.describe(`${vp} ${width}×${height}`, () => {
    test.use({ viewport: { width, height } });

    test('基隆預設視角畫出木蘭與第五宿舍', async ({ page }) => {
      await open(page, '&campus=keelung');
      const zoom = await page.evaluate(() => window.__map.getZoom());
      const names = await drawn(page);
      for (const n of [MULAN, DORM5]) table.push([vp, '基隆', '預設視角', zoom.toFixed(2), n, names.includes(n) ? '是' : '否']);
      expect(names).toContain(MULAN);
      expect(names).toContain(DORM5);
    });

    test('馬祖預設視角畫出所有建物名稱', async ({ page }) => {
      await open(page, '&campus=matsu');
      const zoom = await page.evaluate(() => window.__map.getZoom());
      const names = await drawn(page);
      for (const n of matsuNames) table.push([vp, '馬祖', '預設視角', zoom.toFixed(2), n, names.includes(n) ? '是' : '否']);
      expect(matsuNames.length).toBeGreaterThan(0);
      for (const n of matsuNames) expect(names, n).toContain(n);
    });

    for (const [campus, targets] of [['keelung', [MULAN, DORM5]], ['matsu', matsuNames]]) {
      for (const zoomLevel of [minZoom, minZoom + 1]) {
        test(`${campus} 置中於標籤、zoom ${zoomLevel} 時標籤被畫出`, async ({ page }) => {
          await open(page, `&campus=${campus}`);
          for (const n of targets) {
            await page.evaluate(([c, z]) => window.__map.jumpTo({ center: c, zoom: z }), [coordOf(n), zoomLevel]);
            await settle(page);
            const names = await drawn(page);
            table.push([vp, campus === 'matsu' ? '馬祖' : '基隆', `置中 zoom ${zoomLevel}`, String(zoomLevel), n, names.includes(n) ? '是' : '否']);
            expect(names, `${n} @ z${zoomLevel}`).toContain(n);
          }
        });
      }
    }
  });
}

// ---- 假資料：levels_min 與 pier ----
const sq = (lng, lat, d = 0.00012) => ({ type: 'Polygon', coordinates: [[[lng, lat], [lng + d, lat], [lng + d, lat + d], [lng, lat + d], [lng, lat]]] });
const FAKE_AT = [121.7712, 25.1495];
const fake = (extra = []) => ({
  type: 'FeatureCollection',
  features: [
    { type: 'Feature', geometry: sq(FAKE_AT[0], FAKE_AT[1]), properties: { osm_id: 'way/9001', campus: 'keelung', name_zh: '測試下限館', name_en: 'Test Lower Hall', levels: null, levels_min: 6 } },
    { type: 'Feature', geometry: sq(FAKE_AT[0] + 0.0006, FAKE_AT[1]), properties: { osm_id: 'way/9002', campus: 'keelung', name_zh: '測試確切館', name_en: 'Test Verified Hall', levels: 3 } },
    { type: 'Feature', geometry: sq(FAKE_AT[0] + 0.0012, FAKE_AT[1]), properties: { osm_id: 'way/9003', campus: 'keelung', name_zh: '測試平面館', name_en: 'Test Flat Hall', levels: null } },
    { type: 'Feature', geometry: sq(FAKE_AT[0], FAKE_AT[1] + 0.0006, 0.0003), properties: { osm_id: 'way/9004', campus: 'keelung', kind: 'pier', name_zh: '測試碼頭', name_en: 'Test Pier', levels: null, levels_min: 4 } },
    ...extra,
  ],
});

test.describe('假資料：下限樓層與碼頭', () => {
  test.use({ viewport: { width: 1100, height: 760 } });

  test.beforeEach(async ({ page }) => {
    await page.route('**/data/campus-buildings.geojson', (route) => route.fulfill({ json: fake() }));
  });

  async function focusFake(page) {
    await open(page, '&campus=keelung');
    await page.evaluate((c) => window.__map.jumpTo({ center: [c[0] + 0.0006, c[1] + 0.0003], zoom: 18.5 }), FAKE_AT);
    await settle(page);
  }

  test('渲染屬性：高度、顏色分類；碼頭高度 0 且不在 extrusion 圖層', async ({ page }) => {
    await focusFake(page);
    const result = await page.evaluate(() => {
      const m = window.__map;
      const props = (source) => Object.fromEntries(m.querySourceFeatures(source).map((f) => [f.properties.osm_id, f.properties]));
      return { buildings: props('buildings'), piers: props('piers'), height: m.getPaintProperty('campus-buildings', 'fill-extrusion-height'), pierLayer: m.getLayer('campus-piers').type };
    });
    expect(result.height).toEqual(['get', 'render_height_m']);
    expect(result.buildings['way/9001']).toMatchObject({ render_kind: 'lower-bound', render_height_m: 21 });
    expect(result.buildings['way/9002']).toMatchObject({ render_kind: 'verified', render_height_m: 10.5 });
    expect(result.buildings['way/9003']).toMatchObject({ render_kind: 'unknown-default', render_height_m: 10.5 });
    expect(result.buildings['way/9004']).toBeUndefined();
    expect(result.piers['way/9004']).toMatchObject({ render_kind: 'pier', render_height_m: 0 });
    expect(result.pierLayer).toBe('fill');
  });

  test('標籤：lower-bound 附 ≥N 層、其他不附；英文為 ≥N F；碼頭有標籤', async ({ page }) => {
    await focusFake(page);
    const labels = () => page.evaluate(() => Object.fromEntries(window.__map.queryRenderedFeatures({ layers: ['campus-building-labels'] }).map((f) => [f.properties.name_zh, f.layer.layout['text-field'] && f.properties])));
    const zh = await labels();
    expect(zh['測試下限館'].label_zh).toBe('測試下限館\n≥6 層');
    expect(zh['測試確切館'].label_zh).toBe('測試確切館');
    expect(zh['測試平面館'].label_zh).toBe('測試平面館');
    expect(zh['測試碼頭'].label_zh).toBe('測試碼頭');
    expect(zh['測試下限館'].label_en).toBe('Test Lower Hall\n≥6 F');
    // 實際畫出的文字：英文模式下由 label_en 提供
    await page.click('#lang');
    await settle(page);
    const field = await page.evaluate(() => window.__map.getLayoutProperty('campus-building-labels', 'text-field'));
    expect(field).toEqual(['coalesce', ['get', 'label_en'], ['get', 'label_zh'], '']);
  });

  test('像素：下限建物是琥珀色、碼頭是平面淺藍（fill 圖層可見）', async ({ page }) => {
    await focusFake(page);
    // 隱藏其他圖層造成的干擾：只留我們的圖層與背景，再取樣畫面像素。
    const probe = await page.evaluate(async ([c]) => {
      const m = window.__map;
      for (const l of m.getStyle().layers) {
        if (!['campus-buildings', 'campus-piers', 'background'].includes(l.id)) m.setLayoutProperty(l.id, 'visibility', 'none');
      }
      m.setPitch(0);
      await new Promise((r) => { m.once('idle', r); m.triggerRepaint(); });
      const at = (lng, lat) => { const p = m.project([lng, lat]); return [Math.round(p.x), Math.round(p.y)]; };
      return { lower: at(c[0] + 0.00006, c[1] + 0.00006), verified: at(c[0] + 0.0006 + 0.00006, c[1] + 0.00006), flat: at(c[0] + 0.0012 + 0.00006, c[1] + 0.00006), pier: at(c[0] + 0.00015, c[1] + 0.0006 + 0.00015), empty: at(c[0] - 0.002, c[1] - 0.002) };
    }, [FAKE_AT]);
    const png = (await page.screenshot()).toString('base64');
    const rectOf = await page.locator('#map').boundingBox();
    // 在沒有 CSP 的空白分頁解碼 PNG（正式 CSP 的 connect-src 不允許 fetch data:）。
    const decoder = await page.context().newPage();
    await decoder.goto('about:blank');
    const px = await decoder.evaluate(async ([b64, pts, rect]) => {
      const img = await new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = `data:image/png;base64,${b64}`; });
      const cv = new OffscreenCanvas(img.naturalWidth, img.naturalHeight);
      const ctx = cv.getContext('2d');
      ctx.drawImage(img, 0, 0);
      // 地圖畫布在 header 下方，取得其偏移
      const out = {};
      for (const [k, [x, y]] of Object.entries(pts)) { const d = ctx.getImageData(Math.round(rect.x + x), Math.round(rect.y + y), 1, 1).data; out[k] = [d[0], d[1], d[2]]; }
      return out;
    }, [png, probe, rectOf]);
    await decoder.close();
    // fill-extrusion 有光照與 0.85 不透明度，不比對精確色碼，改比對色相關係；pier 用 fill 圖層，無光照，比對色碼。
    const [lr, lg, lb] = px.lower;
    expect(lr - lb, `lower ${px.lower}`).toBeGreaterThan(30);
    expect(lr, `lower ${px.lower}`).toBeGreaterThan(lg);
    expect(px.verified[2] - px.verified[0], `verified ${px.verified}`).toBeGreaterThan(20);
    expect(px.flat[0] + px.flat[2] - 2 * px.flat[1], `unknown-default ${px.flat}`).toBeGreaterThan(30);
    const hex = [0x9f, 0xc3, 0xd1];
    for (let i = 0; i < 3; i++) expect(Math.abs(px.pier[i] - hex[i]), `pier ${px.pier}`).toBeLessThanOrEqual(20);
    expect(px.empty, `empty ${px.empty}`).not.toEqual(px.pier);
  });

  test('圖例：預設收合，展開後各類說明；中英文；375px 不遮住導覽控制', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 740 });
    await open(page, '&campus=keelung');
    const legend = page.locator('#legend');
    await expect(legend).toBeVisible();
    await expect(legend).not.toHaveJSProperty('open', true);
    await expect(legend.locator('li').first()).toBeHidden();
    await expect(legend.locator('summary')).toHaveText('圖例');
    await legend.locator('summary').click();
    await expect(legend.locator('li')).toHaveText(['已查證樓層', '至少 N 層（實際可能更高）', '樓層未查證（以預設高度示意，非實際）', '碼頭／水上平台（平面）', '廁所等附屬設施（平面，不擠出）', '地下設施：空蝕水槽（地下2層，地上4層）']);
    const box = await legend.boundingBox();
    const nav = await page.locator('.maplibregl-ctrl-top-right').boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(nav.x);
    await page.screenshot({ path: 'docs/screenshots/legend-375-zh.png' });
    await page.click('#lang');
    await expect(legend.locator('summary')).toHaveText('Legend');
    await expect(legend.locator('li')).toHaveText(['Verified floors', 'At least N floors (may be taller)', 'Floors unverified (default height, illustrative)', 'Pier / floating platform (flat)', 'Restrooms and minor structures (flat)', 'Underground facility: Cavitation Tunnel (2 floors below ground, 4 above)']);
    await page.screenshot({ path: 'docs/screenshots/legend-375-en.png' });
  });

  test('截圖：下限樓層與碼頭', async ({ page }) => {
    await focusFake(page);
    await page.locator('#legend summary').click();
    await page.screenshot({ path: 'docs/screenshots/levels-min-pier-desktop.png' });
  });
});

test('真實下限標籤：漁學館沿用景點名稱，海事大樓保留獨立標籤', async ({ page }) => {
  await open(page, '&campus=keelung');
  for (const [name, layer, levels] of [
    ['環漁系館', 'spot-labels', 4],
    ['海事大樓', 'campus-building-labels', 6],
  ]) {
    await page.evaluate(center => window.__map.jumpTo({ center, zoom: 18 }), coordOf(name));
    await settle(page);
    for (const lang of ['zh', 'en']) {
      const result = await page.evaluate(layer => {
        const map = window.__map;
        const field = map.getLayoutProperty(layer, 'text-field');
        const labels = map.queryRenderedFeatures({ layers: [layer] }).map(f => f.properties);
        return { field, labels };
      }, layer);
      expect(result.field[1]).toEqual(['get', 'label_' + lang]);
      const target = result.labels.find(p => layer === 'spot-labels' ? p.pos === 'p10' : p.name_zh === name);
      expect(target?.['label_' + lang]).toContain(`≥${levels} ${lang === 'zh' ? '層' : 'F'}`);
      await page.click('#lang');
      await settle(page);
    }
  }
});
