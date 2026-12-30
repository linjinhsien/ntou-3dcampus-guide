import { test, expect } from '@playwright/test';

test('基隆切換至北竿的新增傳輸量不超過 1 MB', async ({ page }) => {
  await page.goto('/');
  const map = page.locator('#map');
  await expect(map).toHaveAttribute('data-campus', 'keelung', { timeout: 60000 });
  await page.waitForLoadState('networkidle');

  // CDP 可計入未開放 Resource Timing 的跨來源圖磚。
  const session = await page.context().newCDPSession(page);
  await session.send('Network.enable');
  let bytes = 0;
  session.on('Network.loadingFinished', event => { bytes += event.encodedDataLength; });
  await page.click('#matsu');
  await expect(map).toHaveAttribute('data-campus', 'matsu');
  await expect(map).toHaveAttribute('data-idle-campus', 'matsu', { timeout: 20000 });
  await page.waitForLoadState('networkidle');
  console.log(`基隆 → 馬祖：${bytes} bytes`);
  expect(bytes).toBeLessThanOrEqual(1_000_000);
  await page.screenshot({ path: 'docs/screenshots/w4-matsu.png' });
});
