import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';

const DIR = 'docs/gate0';
export const REQUIRED_HEADINGS = ['要確認的事', '為什麼需要', '詢問對象', '需要的書面證據', '若不通過', '函稿'];
const README_COLUMNS = ['G0', '要確認的事', '詢問對象', '需要的書面證據', '建議回覆期限', '被擋住的 change 與任務', '不通過時的退場方案'];

// ---- 檢查函式（下方以假資料驗證它們自己會失敗） ----

export function h2List(md) {
  return [...md.matchAll(/^## (.+?)\s*$/gm)].map(m => m[1]);
}

/** 六個標題必須「恰好」依序出現，無缺漏、重複、多餘或亂序。 */
export function checkHeadings(md) {
  const got = h2List(md);
  return JSON.stringify(got) === JSON.stringify(REQUIRED_HEADINGS)
    ? [] : [`二級標題應為 ${REQUIRED_HEADINGS.join('／')}，實際為 ${got.join('／') || '（無）'}`];
}

export function section(md, title) {
  const m = md.match(new RegExp(`^## ${title}\\s*$([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm'));
  return m ? m[1] : '';
}

/** 函稿須有主旨、說明、擬辦或請求事項，且以【】留收件單位等待填欄位。 */
export function checkLetter(md) {
  const s = section(md, '函稿');
  const errs = [];
  if (!/主旨/.test(s)) errs.push('函稿缺少「主旨」');
  if (!/說明/.test(s)) errs.push('函稿缺少「說明」');
  if (!/擬辦|請求事項/.test(s)) errs.push('函稿缺少「擬辦」或「請求事項」');
  if (!/【[^】]+】/.test(s)) errs.push('函稿缺少【】標示的待填欄位');
  return errs;
}

export const FORBIDDEN_WORDS = [/TODO/i, /待補/, /lorem/i];
export function checkForbiddenWords(text) {
  return FORBIDDEN_WORDS.filter(r => r.test(text)).map(r => `不得出現 ${r}`);
}

export const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/;
export const PHONE_RES = [
  /(?<![\d.])\+?886[-\s]?\d/,                       // +886 國碼
  /(?<![\d-])09\d{2}[-\s]?\d{3}[-\s]?\d{3}(?!\d)/,  // 手機
  /(?<![\d-])(?:\(0\d{1,2}\)[-\s]?|0\d{1,2}[-\s])\d{3,4}[-\s]?\d{4}(?!\d)/, // 市話含區碼，如 02-1234-5678
  /(?<![\d-])0\d{1,2}\d{7,8}(?!\d)/,                // 連寫市話
  /(?:電話|分機|手機|傳真|Tel|Fax)\s*[:：]?\s*[\d(（+]/i,
];
export function checkPii(text) {
  const errs = [];
  if (EMAIL_RE.test(text)) errs.push('疑似 email');
  if (PHONE_RES.some(r => r.test(text))) errs.push('疑似電話號碼');
  return errs;
}

export const CHANGE_RE = /\badd-[a-z0-9]+(?:-[a-z0-9]+)+/g;
export function listChanges() {
  return readdirSync('openspec/changes')
    .filter(n => n !== 'archive' && statSync(`openspec/changes/${n}`).isDirectory());
}
/** 回傳引用的 change 名稱；若無引用或引用不存在的目錄則回報錯誤。 */
export function checkChangeRefs(text, existing) {
  const refs = [...new Set(text.match(CHANGE_RE) ?? [])];
  const errs = [];
  if (refs.length === 0) errs.push('未引用任何 change');
  for (const r of refs) if (!existing.includes(r)) errs.push(`引用了不存在的 change：${r}`);
  return errs;
}

/** 解析 README 總表；回傳 {header, rows}，rows 為以欄名索引的物件。 */
export function parseTable(md) {
  const lines = md.split('\n').filter(l => /^\s*\|/.test(l));
  if (lines.length < 3) return { header: [], rows: [] };
  const cells = l => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
  const header = cells(lines[0]);
  const rows = lines.slice(2).map(l => Object.fromEntries(cells(l).map((c, i) => [header[i], c])));
  return { header, rows };
}
export function checkReadmeTable(md, ids) {
  const { header, rows } = parseTable(md);
  const errs = [];
  for (const c of README_COLUMNS) if (!header.includes(c)) errs.push(`總表缺欄位：${c}`);
  for (const id of ids) {
    const row = rows.find(r => r['G0']?.replace(/[\[\]`]/g, '').startsWith(id));
    if (!row) { errs.push(`總表缺少 ${id}`); continue; }
    for (const c of README_COLUMNS) if (!row[c]) errs.push(`${id} 的「${c}」為空`);
    if (row['不通過時的退場方案'] && row['不通過時的退場方案'].length < 6) errs.push(`${id} 退場方案過短`);
  }
  return errs;
}

// ---- 實際文件 ----

const gate = JSON.parse(readFileSync('gate0.json', 'utf8'));
const ids = Object.keys(gate);
const read = f => readFileSync(`${DIR}/${f}`, 'utf8');
const existingChanges = listChanges();
const allFiles = () => (existsSync(DIR) ? readdirSync(DIR).filter(f => f.endsWith('.md')) : []);

test('gate0.json 有 8 個 key，且每個 key 都有 docs/gate0/<key>.md', () => {
  assert.equal(ids.length, 8);
  for (const id of ids) assert.ok(existsSync(`${DIR}/${id}.md`), `缺少 ${DIR}/${id}.md`);
});

test('README.md 與 EVIDENCE.md 存在', () => {
  for (const f of ['README.md', 'EVIDENCE.md']) assert.ok(existsSync(`${DIR}/${f}`), `缺少 ${f}`);
});

test('每份 G0 文件的二級標題恰為六個固定標題且順序正確', () => {
  for (const id of ids) assert.deepEqual(checkHeadings(read(`${id}.md`)), [], id);
});

test('每份 G0 文件的六個段落都有實質內容', () => {
  for (const id of ids) {
    const md = read(`${id}.md`);
    for (const t of REQUIRED_HEADINGS) assert.ok(section(md, t).replace(/\s/g, '').length >= 30, `${id} 的「${t}」過短`);
  }
});

test('函稿格式：主旨、說明、擬辦或請求事項、【】欄位', () => {
  for (const id of ids) assert.deepEqual(checkLetter(read(`${id}.md`)), [], id);
});

test('README 總表涵蓋全部項目，每列欄位齊全且有退場方案', () => {
  assert.deepEqual(checkReadmeTable(read('README.md'), ids), []);
});

test('docs/gate0 內不得有 TODO、待補、lorem', () => {
  for (const f of allFiles()) assert.deepEqual(checkForbiddenWords(read(f)), [], f);
});

test('docs/gate0 內不得有像真實電話或 email 的字串', () => {
  for (const f of allFiles()) assert.deepEqual(checkPii(read(f)), [], f);
});

test('每份 G0 文件與 README 引用的 change 都存在於 openspec/changes/', () => {
  for (const id of ids) assert.deepEqual(checkChangeRefs(read(`${id}.md`), existingChanges), [], id);
  assert.deepEqual(checkChangeRefs(read('README.md'), existingChanges), [], 'README.md');
  assert.deepEqual(checkChangeRefs(read('EVIDENCE.md'), existingChanges).filter(e => e.startsWith('引用了')), [], 'EVIDENCE.md');
});

test('內容具體性：各項的關鍵詞', () => {
  const need = {
    'G0-1': [/77/, /2019/, /著作權/, /轉檔/, /降階/, /熱點/],
    'G0-2': [/人臉/, /車牌/, /遮蔽/, /同意/],
    'G0-3': [/校徽/, /名稱/, /舊站/],
    'G0-4': [/資訊安全/, /校外託管/, /Cloudflare/, /校內靜態主機/],
    'G0-5': [/3dcampusguide\.ntou\.edu\.tw/, /DNS/, /CNAME/, /選項 A/, /選項 B/, /選項 C/],
    'G0-6': [/Apache/, /301/, /選項 A/, /選項 B/, /選項 C/],
    'G0-7': [/圖磚/, /署名/, /OpenFreeMap/, /Protomaps/, /MapTiler/],
    'G0-8': [/ODbL/, /campus-buildings\.geojson/, /OpenStreetMap/],
  };
  for (const [id, res] of Object.entries(need)) {
    const md = read(`${id}.md`);
    for (const r of res) assert.match(md, r, `${id} 缺少 ${r}`);
  }
});

test('EVIDENCE.md 說明 gate0.json 欄位、檔名規則、日期格式與 ROADMAP §3', () => {
  const md = read('EVIDENCE.md');
  for (const r of [/gate0\.json/, /status/, /evidence/, /date/, /YYYY-MM-DD/, /ROADMAP/, /§3/, /passed/, /fallback_on_campus/, /檔名/])
    assert.match(md, r, `EVIDENCE.md 缺少 ${r}`);
});

// ---- 反例：確認檢查函式本身會失敗 ----

const GOOD = `# t\n\n${REQUIRED_HEADINGS.map(h => `## ${h}\n\n內容\n`).join('\n')}`.replace(
  '## 函稿\n\n內容', '## 函稿\n\n主旨：【機關】\n說明：一\n擬辦：二');

test('反例：標題檢查', () => {
  assert.deepEqual(checkHeadings(GOOD), []);
  assert.notDeepEqual(checkHeadings(GOOD.replace('## 若不通過', '## 其他')), [], '缺標題');
  const swapped = GOOD.replace('## 為什麼需要', '## @@').replace('## 詢問對象', '## 為什麼需要').replace('## @@', '## 詢問對象');
  assert.notDeepEqual(checkHeadings(swapped), [], '順序錯');
  assert.notDeepEqual(checkHeadings(GOOD + '\n## 多餘\n'), [], '多餘標題');
  assert.notDeepEqual(checkHeadings(GOOD + '\n## 函稿\n'), [], '重複標題');
  assert.notDeepEqual(checkHeadings(GOOD.replace('## 函稿', '### 函稿')), [], '標題層級錯');
});

test('反例：函稿檢查', () => {
  assert.deepEqual(checkLetter(GOOD), []);
  assert.ok(checkLetter(GOOD.replace('主旨', '標題')).length > 0);
  assert.ok(checkLetter(GOOD.replace('說明', '內文')).length > 0);
  assert.ok(checkLetter(GOOD.replace('擬辦', '備註')).length > 0);
  assert.ok(checkLetter(GOOD.replace('【機關】', '機關')).length > 0);
  assert.ok(checkLetter(GOOD.replace('主旨', '標題').replace(/## 函稿[\s\S]*/, '## 函稿\n')).length > 0);
  // 主旨若出現在函稿之外不算
  assert.ok(checkLetter(GOOD.replace('主旨：【機關】', '【機關】').replace('## 為什麼需要\n\n內容', '## 為什麼需要\n\n主旨')).length > 0);
});

test('反例：禁用字', () => {
  assert.deepEqual(checkForbiddenWords('正常文字'), []);
  for (const bad of ['TODO: x', 'todo', '此處待補', 'Lorem ipsum', 'lorem'])
    assert.ok(checkForbiddenWords(bad).length > 0, bad);
});

test('反例：電話與 email', () => {
  const bad = ['a@b.com', 'foo.bar+x@ntou.edu.tw', '02-2462-2192', '(02)2462-2192', '0224622192', '0912-345-678', '0912345678',
    '+886-2-2462-2192', '886224622192', '電話：2462', '分機 1234', '電話 (02)', 'Tel: 02', '傳真：02-1234-5678'];
  for (const b of bad) assert.ok(checkPii(`前文 ${b} 後文`).length > 0, b);
  const ok = ['2026-12-31', '6912x3456', '77 張', '中華民國 115 年 1 月 5 日', '25 MiB', '3dcampusguide.ntou.edu.tw', 'https://www.ntou.edu.tw/', '320,456,931 B', '第 1 至 8 項', 'G0-1', '300 秒'];
  for (const o of ok) assert.deepEqual(checkPii(`前文 ${o} 後文`), [], o);
});

test('反例：change 引用', () => {
  const ex = ['add-map-landing-view', 'add-panorama-viewer'];
  assert.deepEqual(checkChangeRefs('見 `add-map-landing-view`', ex), []);
  assert.ok(checkChangeRefs('見 `add-nonexistent-thing`', ex).length > 0, '不存在');
  assert.ok(checkChangeRefs('沒有引用', ex).length > 0, '無引用');
  assert.ok(checkChangeRefs('`add-map-landing-view` 與 `add-map-landing-views`', ex).length > 0, '近似名稱');
  assert.ok(!existingChanges.includes('archive'));
  assert.ok(existingChanges.includes('add-deploy-and-legacy-redirect'));
});

test('反例：README 總表', () => {
  const head = `| ${README_COLUMNS.join(' | ')} |\n|${README_COLUMNS.map(() => '---').join('|')}|\n`;
  const row = id => `| ${id} | ${README_COLUMNS.slice(1).map((c, i) => (i === 5 ? '改走校內靜態主機' : 'x')).join(' | ')} |\n`;
  const two = ['G0-1', 'G0-2'];
  assert.deepEqual(checkReadmeTable(head + two.map(row).join(''), two), []);
  assert.ok(checkReadmeTable(head + row('G0-1'), two).some(e => e.includes('G0-2')), '缺列');
  assert.ok(checkReadmeTable(head + row('G0-1') + row('G0-2').replace('改走校內靜態主機', ''), two).length > 0, '退場方案空白');
  assert.ok(checkReadmeTable(head + row('G0-1') + row('G0-2').replace('改走校內靜態主機', '無'), two).length > 0, '退場方案過短');
  const noCol = head.replace('建議回覆期限', '期限');
  assert.ok(checkReadmeTable(noCol + two.map(row).join(''), two).length > 0, '缺欄位');
  assert.ok(checkReadmeTable('沒有表格', two).length > 0);
});
