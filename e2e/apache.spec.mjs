import { fake } from './pano-fixture.mjs';
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { LEGACY_ASSET_DIRS } from '../scripts/lib/deploy.mjs';

test.skip(!process.env.APACHE_TEST_URL, '由 npm run test:apache 驗證 HTTPS 容器');

const { paths } = JSON.parse(readFileSync('data/legacy-mapping.json'));
const { headers } = JSON.parse(readFileSync('deploy/headers.json'));

test('根路徑無轉址迴圈，實際回應含設定的安全標頭', async ({ request }) => {
  const response = await request.get('/', { maxRedirects: 0 });
  expect(response.status()).toBe(200);
  for (const [name, value] of Object.entries(headers)) {
    expect(response.headers()[name.toLowerCase()]).toBe(value);
  }
  for (const path of ['/assets/missing.js', '/data/missing.json', '/pano/missing.webp']) {
    expect((await request.get(path, { maxRedirects: 0 })).status(), path).toBe(404);
  }
});

test('逐條驗證 301、Location 與瀏覽器最終網址', async ({ request, page, baseURL }) => {
  const rules = Object.entries(paths).filter(([from]) => from !== '/');
  for (const dir of LEGACY_ASSET_DIRS) rules.push(['/' + dir, '/'], [`/${dir}/old.data`, '/']);
  const id = randomUUID();
  rules.push([`/${id}`, '/'], [`/old/${id}/index.html`, '/'], [`/old/${id}.php?pos=60`, '/']);
  rules.push(['/index2.html?pos=60', '/?campus=matsu&pos=60', '/?campus=keelung&spot=p60']);
  for (const [from, to, final = to] of rules) {
    await test.step(from, async () => {
      const first = await request.get(from, { maxRedirects: 0 });
      expect(first.status()).toBe(301);
      expect(new URL(first.headers().location, baseURL).href).toBe(new URL(to, baseURL).href);
      const response = await page.goto(from);
      expect(response.status()).toBe(200);
      await expect(page.locator('#list button')).toHaveCount(77);
      await expect(page).toHaveURL(final);
    });
  }
});

test('HTTPS 首頁、兩校區、77 個景點與合成全景均無混合內容', async ({ page }) => {
  test.setTimeout(420_000);
  const issues = [];
  page.on('console', message => {
    if (/mixed content/i.test(message.text())) issues.push(message.text());
  });
  page.on('request', request => {
    if (request.url().startsWith('http:')) issues.push(request.url());
  });
  const session = await page.context().newCDPSession(page);
  session.on('Audits.issueAdded', ({ issue }) => {
    if (issue.code === 'MixedContentIssue') issues.push(issue.details.mixedContentIssueDetails);
  });
  await session.send('Audits.enable');
  for (const path of ['/', '/?campus=keelung', '/?campus=matsu']) {
    await page.goto(path);
    await expect(page.locator('#map')).toHaveAttribute('data-idle-campus',
      path.endsWith('matsu') ? 'matsu' : 'keelung', { timeout: 45000 });
    expect(issues, path).toEqual([]);
  }

  // 校區已使用真實底圖，逐點測試改用固定樣式，避免重複下載圖磚。
  await page.route('https://tiles.openfreemap.org/styles/liberty', route => route.fulfill({
    json: { version: 8, sources: {}, glyphs: 'https://tiles.openfreemap.org/{fontstack}/{range}.pbf',
      layers: [{ id: 'base', type: 'background' }] },
  }));
  await page.route('https://tiles.openfreemap.org/**/*.pbf', route => route.fulfill({ body: '' }));
  await fake(page);
  const { features } = JSON.parse(readFileSync('data/spots.geojson'));
  expect(features).toHaveLength(77);
  for (const { properties: { pos, name_zh } } of features) {
    await test.step(pos, async () => {
      await page.goto('/?spot=' + pos);
      await expect(page.locator('#card-name')).toHaveText(name_zh);
      const image = page.waitForResponse('**/pano/' + pos + '-2k.webp');
      await page.click('#card-pano');
      expect((await image).ok()).toBe(true);
      await expect(page.locator('#pano-view canvas').first()).toBeVisible();
      await expect(page.locator('#pano-error')).toBeHidden();
      expect(issues, pos).toEqual([]);
    });
  }
  await page.waitForLoadState('networkidle');
  expect(issues).toEqual([]);
});
