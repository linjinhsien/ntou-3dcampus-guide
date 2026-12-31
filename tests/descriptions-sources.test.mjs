import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(resolve(ROOT, p), 'utf8');

const spots = JSON.parse(read('data/spots.geojson')).features.map((f) => f.properties);
const legacy = JSON.parse(read('data/source/spots.json'));
const factCheck = read('docs/fact-check/add-spot-data-layer.md');

// 字數範圍，出處：docs/content-guide.md 第 15 行（desc_zh）、第 16 行（desc_en）。
// 下限取「建議長度」下限，上限取括號內的硬上限。
const ZH_MIN = 50; // content-guide.md:15 建議 50–150 字
const ZH_MAX = 220; // content-guide.md:15 上限 220 字
const EN_MIN = 35; // content-guide.md:16 建議 35–110 words
const EN_MAX = 160; // content-guide.md:16 上限 160 words

const ALLOWED_DOMAIN = 'ntou.edu.tw';
const hasDesc = (p) => p.desc_status === 'draft' || p.desc_status === 'approved';
const described = spots.filter(hasDesc);

export function isNtouHttps(url) {
  let u;
  try { u = new URL(url); } catch { return false; }
  return u.protocol === 'https:' && (u.hostname === ALLOWED_DOMAIN || u.hostname.endsWith(`.${ALLOWED_DOMAIN}`));
}
export function isValidDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
export const zhLen = (s) => [...s.replace(/\s/g, '')].length;
export const enWords = (s) => s.trim().split(/\s+/).filter(Boolean).length;

// 取得 fact-check 文件中某 pos 的小節：標題為三級標題且含該 pos（例如「### p04 …」），
// 內容到下一個 1–3 級標題為止。
export function factSection(pos) {
  const lines = factCheck.split('\n');
  const start = lines.findIndex((l) => /^###\s/.test(l) && new RegExp(`\\b${pos}\\b`).test(l));
  if (start < 0) return null;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    if (/^#{1,3}\s/.test(lines[i])) { end = i; break; }
  }
  return lines.slice(start, end).join('\n');
}

// ---- 各規則的檢查函式（回傳違規清單，空陣列代表通過）----
export function checkSources(list) {
  const bad = [];
  for (const p of list.filter(hasDesc)) {
    const src = p.desc_sources ?? [];
    if (src.length < 1) { bad.push(`${p.pos}: 無 desc_sources`); continue; }
    for (const s of src) {
      if (!isNtouHttps(s.url)) bad.push(`${p.pos}: 非 ntou.edu.tw https URL ${s.url}`);
      if (!isValidDate(s.checked_on)) bad.push(`${p.pos}: checked_on 不合法 ${s.checked_on}`);
    }
  }
  return bad;
}
export function checkLength(list) {
  const bad = [];
  for (const p of list.filter(hasDesc)) {
    const z = zhLen(p.desc_zh ?? '');
    const w = enWords(p.desc_en ?? '');
    if (z < ZH_MIN || z > ZH_MAX) bad.push(`${p.pos}: desc_zh ${z} 字`);
    if (w < EN_MIN || w > EN_MAX) bad.push(`${p.pos}: desc_en ${w} words`);
  }
  return bad;
}
export function checkBilingual(list) {
  const bad = [];
  for (const p of list) {
    const zh = !!(p.desc_zh && p.desc_zh.trim());
    const en = !!(p.desc_en && p.desc_en.trim());
    if (hasDesc(p) && !(zh && en)) bad.push(`${p.pos}: ${p.desc_status} 但缺中文或英文`);
    if (p.desc_status === 'missing' && (zh || en || (p.desc_sources ?? []).length)) bad.push(`${p.pos}: missing 卻有內容`);
  }
  return bad;
}
export function checkNotLegacy(list, legacyList) {
  const infos = new Map(legacyList.map((l) => [l.pos, l]));
  const bad = [];
  for (const p of list.filter(hasDesc)) {
    const l = infos.get(p.pos) ?? {};
    const olds = new Set([l.info_zh, l.info_en, ...(p.aliases ?? [])].filter(Boolean).map((s) => s.trim()));
    if (olds.has(p.desc_zh.trim()) || olds.has(p.desc_en.trim())) bad.push(p.pos);
  }
  return bad;
}
export const checkNoApproved = (list) => list.filter((p) => p.desc_status === 'approved').map((p) => p.pos);
export function checkYears(list, sectionOf) {
  const bad = [];
  for (const p of list.filter(hasDesc)) {
    const years = new Set(`${p.desc_zh} ${p.desc_en}`.match(/\b(?:19|20)\d{2}\b/g) ?? []);
    if (!years.size) continue;
    const sec = sectionOf(p.pos);
    if (!sec) { bad.push(`${p.pos}: 含年份 ${[...years]} 但 fact-check 無該 pos 小節`); continue; }
    for (const y of years) if (!sec.includes(y)) bad.push(`${p.pos}: 年份 ${y} 不在查證小節`);
  }
  return bad;
}

// ---- 實際資料 ----
test('(a) 每筆 draft/approved 必有 ≥1 筆 ntou.edu.tw https 來源與合法 checked_on', () => {
  assert.deepEqual(checkSources(spots), []);
});
test('(b) 字數符合 content-guide 範圍', () => {
  assert.deepEqual(checkLength(spots), []);
});
test('(c) desc_zh 與 desc_en 同時存在；missing 時兩者皆為空', () => {
  assert.deepEqual(checkBilingual(spots), []);
});
test('(d) 不等於舊站 info 或 aliases', () => {
  assert.deepEqual(checkNotLegacy(spots, legacy), []);
});
test('(e) 沒有任何景點為 approved（核准須由非撰稿人審閱後另行變更）', () => {
  assert.deepEqual(checkNoApproved(spots), []);
});
test('(f) 文案中的西元年份須出現在 fact-check 該 pos 小節', () => {
  assert.deepEqual(checkYears(spots, factSection), []);
});

// ---- 反例：確認每條規則真的會擋下不合規輸入 ----
const okSpot = {
  pos: 'x01', desc_status: 'draft', aliases: ['舊'],
  desc_zh: '字'.repeat(60), desc_en: Array(40).fill('word').join(' '),
  desc_sources: [{ url: 'https://a.ntou.edu.tw/p', checked_on: '2026-12-31' }],
};
test('反例：每條規則都能偵測違規', () => {
  assert.deepEqual(checkSources([okSpot]), []);
  assert.equal(checkSources([{ ...okSpot, desc_sources: [] }]).length, 1);
  assert.equal(checkSources([{ ...okSpot, desc_sources: [{ url: 'http://a.ntou.edu.tw/', checked_on: '2026-12-31' }] }]).length, 1);
  assert.equal(checkSources([{ ...okSpot, desc_sources: [{ url: 'https://evilntou.edu.tw/', checked_on: '2026-12-31' }] }]).length, 1);
  assert.equal(checkSources([{ ...okSpot, desc_sources: [{ url: 'https://a.ntou.edu.tw/', checked_on: '2026-02-30' }] }]).length, 1);
  assert.equal(checkLength([{ ...okSpot, desc_zh: '短' }]).length, 1);
  assert.equal(checkLength([{ ...okSpot, desc_zh: '字'.repeat(221) }]).length, 1);
  assert.equal(checkLength([{ ...okSpot, desc_en: 'too short' }]).length, 1);
  assert.equal(checkLength([{ ...okSpot, desc_en: Array(161).fill('w').join(' ') }]).length, 1);
  assert.equal(checkBilingual([{ ...okSpot, desc_en: null }]).length, 1);
  assert.equal(checkBilingual([{ pos: 'x', desc_status: 'missing', desc_zh: 'a', desc_en: null, desc_sources: [] }]).length, 1);
  assert.equal(checkNotLegacy([{ ...okSpot, aliases: [okSpot.desc_zh] }], []).length, 1);
  assert.equal(checkNotLegacy([okSpot], [{ pos: 'x01', info_en: okSpot.desc_en }]).length, 1);
  assert.deepEqual(checkNoApproved([{ ...okSpot, desc_status: 'approved' }]), ['x01']);
  const withYear = { ...okSpot, desc_zh: `${'字'.repeat(60)} 1999 年` };
  assert.equal(checkYears([withYear], () => null).length, 1);
  assert.equal(checkYears([withYear], () => '### x01\n2000').length, 1);
  assert.deepEqual(checkYears([withYear], () => '### x01\n1999 年'), []);
});

test('輔助函式拒絕反例', () => {
  assert.equal(isNtouHttps('http://www.ntou.edu.tw/x'), false);
  assert.equal(isNtouHttps('https://evilntou.edu.tw/x'), false);
  assert.equal(isNtouHttps('https://ntou.edu.tw.evil.com/x'), false);
  assert.equal(isNtouHttps('https://stu.ntou.edu.tw/x'), true);
  assert.equal(isValidDate('2026-02-30'), false);
  assert.equal(isValidDate('2026-12-31'), true);
  assert.equal(zhLen('短'), 1);
  assert.equal(enWords('a b  c'), 3);
});
