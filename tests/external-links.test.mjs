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

// ---- WP-F 外連收尾：資料規則。可離線執行，不發出任何網路請求。----
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const PENDING = '待校方確認';

// 回傳違規描述陣列；空陣列代表合格。反例測試直接餵入偽造資料驗證規則本身。
export function lintLink(link) {
  const problems = [];
  if (link.https_available === true && !String(link.url).startsWith('https://')) problems.push('https_available 為 true 但 url 不是 https');
  if (!DATE.test(link.checked_on ?? '') || overdue(link.checked_on, link.checked_on)) problems.push('checked_on 不是有效的 YYYY-MM-DD');
  if (link.https_available !== true) {
    if (!link.note) problems.push('未確認的項目缺少 note');
    // 前端語意：只有 https_available === true 且有 name 的項目可成為可點擊外連
    if (link.kind === 'site' && link.name !== null) problems.push('未確認的單位網址必須 name 為 null，以免被當成可點擊外連');
    if (link.kind === 'site' && !String(link.note ?? '').includes(PENDING)) problems.push(`未確認的單位網址 note 須註明「${PENDING}」`);
  } else if (link.kind === 'site' && !link.name) {
    problems.push('可點擊的單位外連必須有 name');
  }
  if (link.kind === 'site') {
    const host = new URL(link.url).hostname;
    if (host !== 'ntou.edu.tw' && !host.endsWith('.ntou.edu.tw')) problems.push('單位網址不在 ntou.edu.tw 網域');
  }
  return problems;
}

test('(a)(b)(c)(d) 每筆外連都符合規則', () => {
  for (const link of links) assert.deepEqual(lintLink(link), [], link.legacy_url);
});

test('(e) legacy_url 不重複', () => {
  const seen = new Set();
  for (const { legacy_url } of links) {
    assert.ok(!seen.has(legacy_url), `重複：${legacy_url}`);
    seen.add(legacy_url);
  }
});

test('規則反例：違規資料必須被偵測', () => {
  const ok = { kind: 'site', url: 'https://ies.ntou.edu.tw/', name: '地球科學研究所', checked_on: '2026-12-31', https_available: true, status: 200 };
  assert.deepEqual(lintLink(ok), []);
  assert.ok(lintLink({ ...ok, url: 'http://ies.ntou.edu.tw/' }).length, 'http 網址');
  assert.ok(lintLink({ ...ok, checked_on: '2026/12/31' }).length, '日期格式');
  assert.ok(lintLink({ ...ok, checked_on: undefined }).length, '缺日期');
  assert.ok(lintLink({ ...ok, url: 'https://ies.example.com/' }).length, '非校方網域');
  assert.ok(lintLink({ ...ok, url: 'https://evilntou.edu.tw/' }).length, '尾綴相似的網域');
  assert.ok(lintLink({ ...ok, name: null }).length, '可點擊卻無名稱');
  const pending = { ...ok, https_available: null, status: 503, name: null, note: '舊站網址待校方確認，暫不提供外連' };
  assert.deepEqual(lintLink(pending), []);
  assert.ok(lintLink({ ...pending, note: undefined }).length, '待確認缺 note');
  assert.ok(lintLink({ ...pending, note: '503' }).length, '待確認 note 未註明');
  assert.ok(lintLink({ ...pending, name: '某系' }).length, '待確認卻有 name');
});

test('四個舊單位網址已有結論：改為現行官方網址（來源見 docs/fact-check）', () => {
  const byLegacy = new Map(links.map(l => [l.legacy_url, l]));
  const expected = {
    'http://www.ios.ntou.edu.tw/': 'https://omt.ntou.edu.tw/',
    'http://www.iag.ntou.edu.tw/bin/home.php': 'https://ies.ntou.edu.tw/',
    'https://www.ntou.edu.tw/files/11-1000-996.php?Lang=zh-tw': 'https://ioc.ntou.edu.tw/',
    'https://www.ntou.edu.tw/files/11-1000-97.php?Lang=zh-tw': 'https://www.ntou.edu.tw/administration',
  };
  for (const [legacy, url] of Object.entries(expected)) {
    const link = byLegacy.get(legacy);
    assert.equal(link.url, url, legacy);
    assert.equal(link.https_available, true, legacy);
    assert.equal(link.status, 200, legacy);
    assert.ok(link.name, legacy);
    assert.equal(link.checked_on, '2026-12-31', legacy);
  }
});

test('兩張舊地圖維持待確認，且不納入網站', () => {
  const maps = links.filter(l => l.kind === 'map');
  assert.equal(maps.length, 2);
  for (const m of maps) {
    assert.notEqual(m.https_available, true);
    assert.match(m.note, /不納入網站/);
    assert.match(m.note, /憑證/);
  }
});
