import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const gate0 = JSON.parse(readFileSync('gate0.json', 'utf8'));
const contributing = readFileSync('CONTRIBUTING.md', 'utf8');
const prTemplate = readFileSync('.github/PULL_REQUEST_TEMPLATE.md', 'utf8');
const assets = readFileSync('docs/compliance/data-and-assets.md', 'utf8');

// ---- (d) ----
test('CONTRIBUTING.md 提到的每個 npm run <script> 都存在於 package.json', () => {
  const used = [...contributing.matchAll(/npm run ([A-Za-z0-9:_-]+)/g)].map(m => m[1]);
  assert.ok(used.length >= 6, `只找到 ${used.length} 個指令`);
  for (const s of used) assert.ok(pkg.scripts[s], `package.json 沒有 script：${s}`);
  if (/npm test\b/.test(contributing)) assert.ok(pkg.scripts.test);
});

test('CONTRIBUTING.md 提到的 repo 內路徑都存在', () => {
  const paths = [...contributing.matchAll(/`((?:scripts|docs|data|tests|openspec|\.github)\/[A-Za-z0-9_./-]+)`/g)].map(m => m[1]);
  assert.ok(paths.length >= 5);
  for (const p of paths) assert.ok(existsSync(p.replace(/\/$/, '')), `不存在：${p}`);
});

test('CONTRIBUTING.md 涵蓋必要規則，且禁提交路徑與 .gitignore 一致', () => {
  for (const kw of ['gh api', 'gh pr create', 'pano/', '.cache/', 'Gate 0', 'gate0.json', '複核', 'verified', 'TDD', '紅', '綠', 'license-check']) {
    assert.ok(contributing.includes(kw), `缺少：${kw}`);
  }
  const ignore = readFileSync('.gitignore', 'utf8');
  for (const p of ['pano/', '.cache/', 'web/public/pano/']) assert.ok(ignore.includes(p), `.gitignore 缺 ${p}`);
});

// ---- (e) ----
test('PR 範本含紅、綠、全景、verified 與 Gate 0 欄位', () => {
  for (const kw of ['紅', '綠', '全景', 'verified', 'Gate 0', '驗收標準']) {
    assert.ok(prTemplate.includes(kw), `缺少：${kw}`);
  }
  assert.ok((prTemplate.match(/- \[ \]/g) ?? []).length >= 4, '需要勾選項');
});

// ---- (f) ----
test('data-and-assets.md 提到的每個 G0 編號都存在於 gate0.json，且 G0-1/2/3/7/8 皆有出現', () => {
  const ids = new Set(assets.match(/G0-\d+/g));
  for (const id of ids) assert.ok(id in gate0, `gate0.json 沒有 ${id}`);
  for (const id of ['G0-1', 'G0-2', 'G0-3', 'G0-7', 'G0-8']) assert.ok(ids.has(id), `缺 ${id}`);
});

test('data-and-assets.md 逐項列出資料與素材，每項有授權/狀態、義務、Gate 0、履行狀況（AC2）', () => {
  for (const item of ['campus-buildings.geojson', 'spots.geojson', 'OpenFreeMap', 'OpenMapTiles', '2019 全景圖', '舊站名稱與文字', '舊地圖圖片']) {
    assert.ok(assets.includes(item), `缺項目：${item}`);
  }
  const sections = assets.split(/^### /m).slice(1);
  assert.ok(sections.length >= 6);
  for (const s of sections) {
    const title = s.split('\n')[0];
    for (const f of ['授權或狀態', '需履行的義務', '對應 Gate 0', '目前是否已履行']) {
      assert.ok(s.includes(f), `「${title}」缺欄位：${f}`);
    }
  }
});

test('不提供法律結論：需法律判斷項目標示「需人工／法務確認」，且不出現結論式措辭（AC3）', () => {
  assert.match(assets, /需人工／法務確認/);
  const osmCand = assets.split(/^### /m).find(s => s.startsWith('spots.geojson'));
  assert.ok(osmCand && osmCand.includes('需人工／法務確認'));
  for (const bad of ['不構成衍生', '無需署名', '已合法', '沒有法律風險', '合規無虞']) {
    assert.ok(!assets.includes(bad), `不得出現結論式措辭：${bad}`);
  }
});

test('data-and-assets.md 的事實有來源 URL、查核日期、信心等級', () => {
  assert.match(assets, /https:\/\/www\.openstreetmap\.org\/copyright/);
  assert.match(assets, /https:\/\/openfreemap\.org\//);
  assert.match(assets, /查核日期/);
  assert.match(assets, /信心/);
});

test('全景圖不可進 repo：文件聲明不涉及提交任何全景檔', () => {
  assert.match(assets, /不得公開/);
  assert.ok(gate0['G0-1'].status === 'pending');
});
