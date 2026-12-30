import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkLinks, classify, overdue } from '../scripts/check-external-links.mjs';

const { links } = JSON.parse(readFileSync('data/external-links.json', 'utf8'));

test('舊站 33 個入口及兩張地圖逐一登錄，未確認的目標有註記', () => {
  assert.equal(links.length, 35);
  assert.equal(new Set(links.map(l => l.legacy_url)).size, links.length);
  assert.equal(links.filter(l => l.kind === 'map').length, 2);
  assert.equal(links.filter(l => l.kind === 'site' && l.legacy_url.startsWith('http:')).length, 30);
  for (const link of links) {
    assert.match(link.url, /^https:\/\//);
    assert.ok(link.sources.length);
    assert.equal(overdue(link.checked_on, link.checked_on), false);
    if (link.https_available === true) assert.equal(link.status, 200);
    else assert.ok(link.note);
    assert.ok(!link.registered_http);
  }
});

test('清單超過 180 天、日期無效或在未來時提示更新', () => {
  assert.equal(overdue('2026-01-01', '2026-06-30'), false);
  assert.equal(overdue('2026-01-01', '2026-07-01'), true);
  for (const date of [undefined, '2026-02-30', '2027-01-01']) assert.equal(overdue(date, '2026-07-01'), true);
});

test('拒絕 HTML 假圖片、錯誤狀態與轉址降級', () => {
  assert.equal(classify('map', { status: 200, type: 'image/jpeg' }), 'ok');
  assert.equal(classify('map', { status: 200, type: 'text/html' }), 'unexpected-content');
  assert.equal(classify('site', { status: 404 }), 'http-error');
  assert.equal(classify('site', { status: 301, exit: 1 }), 'connection-error');
});

test('網路錯誤保留於報告，其他項目仍繼續檢查；不改寫基準日期', async () => {
  const request = async url => url === links[0].url
    ? { exit: 28, status: null } : { status: 200, type: 'text/html; charset=utf-8' };
  const rows = await checkLinks(links, '2030-01-01', request);
  assert.equal(rows.length, links.length);
  assert.equal(rows[0].result, 'connection-error');
  assert.equal(rows.at(-1).result, 'ok');
  assert.equal(rows[0].previous_check, links[0].checked_on);
  assert.ok(rows[0].overdue);
  await assert.rejects(checkLinks([{ url: 'http://www.ntou.edu.tw/' }], '2030-01-01', request));
});
