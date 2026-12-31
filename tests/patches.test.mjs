import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  planBuildingPatches,
  planSpotPatches,
  isOfficialUrl,
  detectFormat,
  serializeLike,
} from '../scripts/lib/patches.mjs';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CLI = join(REPO, 'scripts/apply-patches.mjs');
const DATA_FILES = [
  'data/campus-buildings.geojson',
  'data/spots.geojson',
  'data/campus-boundaries.geojson',
  'data/source/spots.json',
  'data/schema/spot.schema.json',
];

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
const buildings = readJson(join(REPO, 'data/campus-buildings.geojson'));
const spots = readJson(join(REPO, 'data/spots.geojson'));
const boundaries = readJson(join(REPO, 'data/campus-boundaries.geojson'));

// 以真實資料挑選的目標（levels 與名稱為 null、已有名稱、已有樓層）
const B_EMPTY = 'way/1495010199'; // keelung, levels null, name null
const B_EMPTY2 = 'way/1495028535';
const B_NAMED = 'way/1002847587'; // levels null, name_zh 7-Eleven
const B_LEVELED = 'relation/20275576'; // levels 5
const S_XF = 'p54'; // xiangfeng, geometry null
const S_MATSU = 'm02';
const XF_POINT = [121.773512, 25.149123];
const MATSU_POINT = [119.974512, 26.215123];
const NANGAN_POINT = [119.940123, 26.158123];

const ev = (over = {}) => ({ url: 'https://www.ntou.edu.tw/a', quote: '共五層', checked_on: '2026-12-31', ...over });
const bEntry = (over = {}) => ({
  osm_id: B_EMPTY,
  name_zh: null,
  name_en: null,
  name_evidence: [],
  levels: 4,
  levels_source: 'official',
  levels_checked_on: '2026-12-31',
  levels_source_url: 'https://li.ntou.edu.tw/p/1.php',
  evidence: [ev()],
  confidence: 'high',
  note: '',
  ...over,
});
const sEntry = (over = {}) => ({
  pos: S_XF,
  coordinates: XF_POINT,
  coord_status: 'candidate',
  coord_source: 'overpass-candidate',
  match: { type: 'way', id: 1, name: '創校紀念公園', method: '官方地圖編號確認' },
  evidence: [ev()],
  confidence: 'high',
  note: '',
  ...over,
});
const file = (entries, group = 'x', name = `${group}.json`) => ({ file: name, group, entries });

const planB = (...entries) => planBuildingPatches(buildings, [file(entries)]);
const planS = (...entries) => planSpotPatches(spots, boundaries, [file(entries)]);
const only = (plan) => plan.decisions[0];
const expectReject = (plan, re) => {
  const d = only(plan);
  assert.equal(d.action, 'reject', JSON.stringify(d));
  assert.match(d.reasons.join('\n'), re);
};
const featB = (c, id) => c.features.find((f) => f.properties.osm_id === id).properties;
const featS = (c, pos) => c.features.find((f) => f.properties.pos === pos);

describe('isOfficialUrl', () => {
  test('ntou.edu.tw、子網域、.gov.tw 通過', () => {
    for (const u of ['https://ntou.edu.tw/x', 'https://li.ntou.edu.tw/x', 'https://www.moe.gov.tw/x', 'https://a.b.gov.tw/']) {
      assert.equal(isOfficialUrl(u), true, u);
    }
  });
  test('其他網域、http、偽裝網域被拒', () => {
    for (const u of ['https://example.com/', 'http://www.ntou.edu.tw/', 'https://evilntou.edu.tw/', 'https://ntou.edu.tw.evil.com/', 'https://ntou.edu.tw@evil.com/', 'https://gov.tw.evil.com/', 'not a url', null]) {
      assert.equal(isOfficialUrl(u), false, String(u));
    }
  });
});

describe('建物規則', () => {
  test('正例：合規條目被套用，並只改四個樓層欄位', () => {
    const p = planB(bEntry());
    assert.equal(only(p).action, 'apply');
    const after = featB(p.next, B_EMPTY);
    assert.equal(after.levels, 4);
    assert.equal(after.levels_source, 'official');
    assert.equal(after.levels_checked_on, '2026-12-31');
    assert.equal(after.levels_source_url, 'https://li.ntou.edu.tw/p/1.php');
    assert.deepEqual({ ...after, levels: null, levels_source: null, levels_checked_on: null, levels_source_url: null },
      { ...featB(buildings, B_EMPTY), levels: null, levels_source: null, levels_checked_on: null, levels_source_url: null });
    assert.equal(featB(buildings, B_EMPTY).levels, null, '輸入資料不得被就地修改');
  });
  test('正例：medium 可套用', () => {
    assert.equal(only(planB(bEntry({ confidence: 'medium' }))).action, 'apply');
  });
  test('反例：osm_id 不存在', () => expectReject(planB(bEntry({ osm_id: 'way/1' })), /不存在/));
  test('反例：缺 osm_id', () => expectReject(planB(bEntry({ osm_id: undefined })), /osm_id/));
  for (const bad of [0, 16, 2.5, '5', -1]) {
    test(`反例：levels=${JSON.stringify(bad)}`, () => expectReject(planB(bEntry({ levels: bad })), /levels/));
  }
  test('正例：levels 邊界 1 與 15', () => {
    assert.equal(only(planB(bEntry({ levels: 1 }))).action, 'apply');
    assert.equal(only(planB(bEntry({ levels: 15 }))).action, 'apply');
  });
  for (const src of ['osm', 'survey', 'wikipedia', undefined]) {
    test(`反例：levels_source=${src} 被拒（official 之外）`, () => expectReject(planB(bEntry({ levels_source: src })), /official/));
  }
  for (const url of ['https://example.com/a', 'http://li.ntou.edu.tw/a', 'https://evilntou.edu.tw/', undefined]) {
    test(`反例：levels_source_url=${url} 被拒（非 ntou/gov 網域或非 https）`, () => expectReject(planB(bEntry({ levels_source_url: url })), /levels_source_url/));
  }
  test('正例：.gov.tw 來源', () => {
    assert.equal(only(planB(bEntry({ levels_source_url: 'https://www.tcc.gov.tw/x' }))).action, 'apply');
  });
  test('反例：levels_checked_on 格式', () => {
    expectReject(planB(bEntry({ levels_checked_on: '2026/12/31' })), /levels_checked_on/);
    expectReject(planB(bEntry({ levels_checked_on: '2026-13-40' })), /levels_checked_on/);
  });
  test('反例：evidence 為空或欄位不完整', () => {
    expectReject(planB(bEntry({ evidence: [] })), /evidence/);
    expectReject(planB(bEntry({ evidence: [ev({ url: undefined })] })), /url/);
    expectReject(planB(bEntry({ evidence: [ev({ quote: '' })] })), /quote/);
    expectReject(planB(bEntry({ evidence: [ev({ checked_on: 'x' })] })), /checked_on/);
  });
  test('quote 30 字通過、31 字被拒（以字元計）', () => {
    assert.equal(only(planB(bEntry({ evidence: [ev({ quote: '樓'.repeat(30) })] }))).action, 'apply');
    expectReject(planB(bEntry({ evidence: [ev({ quote: '樓'.repeat(31) })] })), /30/);
  });
  test('反例：confidence 缺漏或非法（有 levels 時）', () => {
    expectReject(planB(bEntry({ confidence: undefined })), /confidence/);
    expectReject(planB(bEntry({ confidence: 'certain' })), /confidence/);
  });
  test('low 一律略過並列入未解決，即使 levels 看似合規', () => {
    const p = planB(bEntry({ confidence: 'low' }));
    assert.equal(only(p).action, 'skip');
    assert.equal(only(p).unresolved, true);
    assert.equal(featB(p.next, B_EMPTY).levels, null);
  });
  test('levels 為 null 且無名稱：略過、未解決', () => {
    const p = planB(bEntry({ levels: null, confidence: 'low' }), bEntry({ osm_id: B_EMPTY2, levels: null, confidence: 'high' }));
    assert.deepEqual(p.decisions.map((d) => [d.action, d.unresolved]), [['skip', true], ['skip', true]]);
  });
  test('已有 levels：相同值略過；不同值為衝突被拒', () => {
    const same = planB(bEntry({ osm_id: B_LEVELED, levels: 5 }));
    assert.equal(only(same).action, 'skip');
    expectReject(planB(bEntry({ osm_id: B_LEVELED, levels: 6 })), /衝突.*levels/);
  });
  test('多個修補檔同 id 值不同：全部拒絕並列出', () => {
    const p = planBuildingPatches(buildings, [file([bEntry({ levels: 3 })], 'b1'), file([bEntry({ levels: 4 })], 'b2')]);
    assert.deepEqual(p.decisions.map((d) => d.action), ['reject', 'reject']);
    for (const d of p.decisions) assert.match(d.reasons.join(), /衝突.*b1\.json.*b2\.json|衝突.*b2\.json.*b1\.json/);
    assert.equal(featB(p.next, B_EMPTY).levels, null);
  });
  test('多個修補檔同 id 值相同：只套用一次，另一筆略過', () => {
    const p = planBuildingPatches(buildings, [file([bEntry()], 'b1'), file([bEntry()], 'b2')]);
    assert.deepEqual(p.decisions.map((d) => d.action), ['apply', 'skip']);
  });
  test('同 id 的 low 與有值條目不構成衝突', () => {
    const p = planBuildingPatches(buildings, [file([bEntry({ levels: 3, confidence: 'low' })], 'b1'), file([bEntry()], 'b2')]);
    assert.deepEqual(p.decisions.map((d) => d.action), ['skip', 'apply']);
  });
  test('命名正例：name_zh 為 null 且有 name_evidence', () => {
    const p = planB(bEntry({ levels: null, name_zh: '新館', name_en: 'New Hall', name_evidence: [ev({ quote: '新館' })] }));
    assert.equal(only(p).action, 'apply');
    assert.equal(featB(p.next, B_EMPTY).name_zh, '新館');
    assert.equal(featB(p.next, B_EMPTY).name_en, 'New Hall');
    assert.equal(featB(p.next, B_EMPTY).levels, null);
  });
  test('命名反例：缺 name_evidence', () => {
    expectReject(planB(bEntry({ levels: null, name_zh: '新館', name_evidence: [] })), /name_evidence/);
  });
  test('命名反例：已有名稱的建物不得改名', () => {
    expectReject(planB(bEntry({ osm_id: B_NAMED, levels: null, name_zh: '便利商店', name_evidence: [ev()] })), /不得改已有名稱/);
    expectReject(planB(bEntry({ osm_id: B_NAMED, levels: null, name_en: 'Shop', name_evidence: [ev()] })), /不得改已有名稱/);
  });
  test('已有名稱且修補值相同：略過', () => {
    const p = planB(bEntry({ osm_id: B_NAMED, levels: null, name_zh: '7-Eleven', name_evidence: [ev()] }));
    assert.equal(only(p).action, 'skip');
  });
  test('命名與樓層同一筆，樓層不合規則整筆拒絕（不部分套用）', () => {
    const p = planB(bEntry({ levels_source: 'osm', name_zh: '新館', name_evidence: [ev()] }));
    assert.equal(only(p).action, 'reject');
    assert.equal(featB(p.next, B_EMPTY).name_zh, null);
  });
  test('檔案層級錯誤被記為拒絕', () => {
    const p = planBuildingPatches(buildings, [{ file: 'bad.json', error: 'JSON 解析失敗' }]);
    assert.equal(only(p).action, 'reject');
  });
});

describe('景點規則', () => {
  test('正例：套用並寫入 geometry、candidate、coord_note', () => {
    const p = planS(sEntry());
    assert.equal(only(p).action, 'apply', JSON.stringify(only(p)));
    const f = featS(p.next, S_XF);
    assert.deepEqual(f.geometry, { type: 'Point', coordinates: XF_POINT });
    assert.equal(f.properties.coord_status, 'candidate');
    assert.equal(f.properties.coord_source, 'overpass-candidate');
    assert.equal(f.properties.coord_by, null);
    assert.equal(f.properties.coord_checked_by, null);
    assert.match(f.properties.coord_note, /way\/1/);
    assert.match(f.properties.coord_note, /創校紀念公園/);
    assert.match(f.properties.coord_note, /官方地圖編號確認/);
    assert.match(f.properties.coord_note, /https:\/\/www\.ntou\.edu\.tw\/a/);
    assert.equal(featS(spots, S_XF).geometry, null, '輸入資料不得被就地修改');
  });
  test('正例：馬祖座標落在馬祖邊界內', () => {
    assert.equal(only(planS(sEntry({ pos: S_MATSU, coordinates: MATSU_POINT }))).action, 'apply');
  });
  test('反例：pos 不存在', () => expectReject(planS(sEntry({ pos: 'zz99' })), /不存在/));
  test('反例：景點已有座標（不同）', () => expectReject(planS(sEntry({ pos: 'p12' })), /已有座標/));
  for (const bad of [[121.78, 25.15], [121.7735, 25.1491234], [121.773512], '121.773512,25.149123', [25.149123, 121.773512]]) {
    test(`反例：coordinates=${JSON.stringify(bad)}`, () => expectReject(planS(sEntry({ coordinates: bad })), /coordinates/));
  }
  test('反例：校區外座標', () => {
    expectReject(planS(sEntry({ coordinates: [121.790123, 25.160123] })), /邊界外/);
  });
  test('反例：祥豐景點座標落在別校區也算外（北寧校區中心）', () => {
    expectReject(planS(sEntry({ coordinates: [121.779012, 25.149512] })), /邊界外/);
  });
  test('反例：南竿座標套到馬祖（北竿邊界）被拒', () => {
    expectReject(planS(sEntry({ pos: S_MATSU, coordinates: NANGAN_POINT })), /邊界外/);
  });
  test('緩衝 30 m：邊界外約 20 m 通過、約 100 m 被拒', () => {
    // 祥豐西邊界 lng=121.77175；0.00002° 約 2 m，0.0002° 約 20 m，0.001° 約 100 m
    assert.equal(only(planS(sEntry({ coordinates: [121.771551, 25.150001] }))).action, 'apply');
    expectReject(planS(sEntry({ coordinates: [121.770751, 25.150001] })), /邊界外/);
  });
  for (const st of ['placed', 'verified', 'missing', undefined]) {
    test(`反例：coord_status=${st}`, () => expectReject(planS(sEntry({ coord_status: st })), /coord_status/));
  }
  test('反例：coord_source 非 overpass-candidate', () => {
    expectReject(planS(sEntry({ coord_source: 'manual-imagery' })), /coord_source/);
  });
  for (const k of ['coord_by', 'coord_checked_by']) {
    for (const v of [null, 'someone']) {
      test(`反例：出現 ${k}=${v}`, () => expectReject(planS(sEntry({ [k]: v })), new RegExp(k)));
    }
  }
  test('禁止欄位優先於 low／null 座標略過', () => {
    expectReject(planS(sEntry({ coord_by: 'x', confidence: 'low', coordinates: null })), /coord_by/);
    expectReject(planS(sEntry({ coord_status: 'verified', confidence: 'low' })), /verified/);
  });
  test('反例：match 或 evidence 不完整', () => {
    expectReject(planS(sEntry({ match: undefined })), /match/);
    expectReject(planS(sEntry({ match: { type: 'way', id: 1, name: 'x' } })), /match\.method/);
    expectReject(planS(sEntry({ evidence: [] })), /evidence/);
    expectReject(planS(sEntry({ evidence: [ev({ quote: 'x'.repeat(31) })] })), /30/);
  });
  test('low 或 coordinates 為 null：略過並列未解決', () => {
    for (const e of [sEntry({ confidence: 'low' }), sEntry({ coordinates: null })]) {
      const p = planS(e);
      assert.equal(only(p).action, 'skip');
      assert.equal(only(p).unresolved, true);
      assert.equal(featS(p.next, S_XF).geometry, null);
    }
  });
  test('已套用相同座標：略過（冪等）', () => {
    const once = planS(sEntry());
    const twice = planSpotPatches(once.next, boundaries, [file([sEntry()])]);
    assert.equal(only(twice).action, 'skip');
    assert.deepEqual(twice.next, once.next);
  });
  test('多個修補檔座標不同：全部拒絕', () => {
    const p = planSpotPatches(spots, boundaries, [file([sEntry()], 'c1'), file([sEntry({ coordinates: [121.773612, 25.149123] })], 'c2')]);
    assert.deepEqual(p.decisions.map((d) => d.action), ['reject', 'reject']);
    assert.match(p.decisions[0].reasons.join(), /衝突/);
  });
});

describe('格式保持（lib）', () => {
  test('真實資料檔可逐位元組重現', () => {
    for (const f of ['data/campus-buildings.geojson', 'data/spots.geojson']) {
      const raw = readFileSync(join(REPO, f), 'utf8');
      const fmt = detectFormat(raw);
      assert.equal(fmt.reproducible, true, f);
      assert.equal(serializeLike(JSON.parse(raw), fmt), raw);
    }
  });
  test('CRLF、tab、無結尾換行', () => {
    const raw = JSON.stringify({ a: [1, 2], b: { c: 1 } }, null, '\t').replace(/\n/g, '\r\n');
    const fmt = detectFormat(raw);
    assert.deepEqual([fmt.indent, fmt.eol, fmt.trailing, fmt.reproducible], ['\t', '\r\n', false, true]);
    assert.equal(serializeLike(JSON.parse(raw), fmt), raw);
  });
  test('無法重現的格式（緊湊陣列）標為 reproducible=false', () => {
    assert.equal(detectFormat('{\n "a": [1,2]\n}\n').reproducible, false);
  });
});

/* ---------------------------- CLI ---------------------------- */

function mkRoot() {
  const root = mkdtempSync(join(tmpdir(), 'apply-patches-'));
  for (const f of DATA_FILES) {
    mkdirSync(dirname(join(root, f)), { recursive: true });
    cpSync(join(REPO, f), join(root, f));
  }
  return root;
}
function putPatch(root, kind, group, entries, raw) {
  const p = join(root, 'data/patches', kind, `${group}.json`);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, raw ?? JSON.stringify({ group, generated_on: '2026-12-31', entries }, null, 2));
}
const run = (root, ...args) =>
  spawnSync(process.execPath, [CLI, '--root', root, ...args], { encoding: 'utf8', cwd: tmpdir() });
const rd = (root, f) => readFileSync(join(root, f), 'utf8');
const B = 'data/campus-buildings.geojson';
const S = 'data/spots.geojson';

describe('CLI', () => {
  test('沒有修補檔：成功、不寫檔、印出覆蓋率摘要', () => {
    const root = mkRoot();
    const before = [rd(root, B), rd(root, S)];
    const r = run(root);
    assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.deepEqual([rd(root, B), rd(root, S)], before);
    assert.match(r.stdout, /套用 0/);
    assert.match(r.stdout, /keelung/);
    assert.match(r.stdout, /仍無座標/);
    rmSync(root, { recursive: true, force: true });
  });

  test('--dry-run 不寫檔，但印出逐項決策', () => {
    const root = mkRoot();
    putPatch(root, 'buildings', 'b1', [bEntry()]);
    putPatch(root, 'spots', 'c1', [sEntry()]);
    const before = [rd(root, B), rd(root, S)];
    const r = run(root, '--dry-run');
    assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.deepEqual([rd(root, B), rd(root, S)], before);
    assert.match(r.stdout, /套用 2/);
    assert.match(r.stdout, new RegExp(`apply.*${B_EMPTY.replace('/', '\\/')}|${B_EMPTY.replace('/', '\\/')}.*apply`, 'i'));
    rmSync(root, { recursive: true, force: true });
  });

  test('實際套用、格式保持：未被修補的部分逐位元組相同，且冪等', () => {
    const root = mkRoot();
    putPatch(root, 'buildings', 'b1', [bEntry()]);
    putPatch(root, 'spots', 'c1', [sEntry()]);
    const [b0, s0] = [rd(root, B), rd(root, S)];
    const r1 = run(root);
    assert.equal(r1.status, 0, r1.stderr + r1.stdout);
    const [b1, s1] = [rd(root, B), rd(root, S)];
    assert.notEqual(b1, b0);
    assert.notEqual(s1, s0);

    // 還原被修補的欄位後應與原檔逐位元組相同
    const bj = JSON.parse(b1);
    Object.assign(featB(bj, B_EMPTY), { levels: null, levels_source: null, levels_checked_on: null, levels_source_url: null });
    const bFmt = detectFormat(b0);
    assert.equal(serializeLike(bj, bFmt), b0);
    const sj = JSON.parse(s1);
    const sf = featS(sj, S_XF);
    sf.geometry = null;
    Object.assign(sf.properties, { coord_status: 'missing', coord_source: null, coord_note: null });
    assert.equal(serializeLike(sj, detectFormat(s0)), s0);

    // 行層級：只有預期的行有差異
    const changedLines = (a, b) => {
      const al = a.split('\n'), bl = b.split('\n');
      return bl.filter((l) => !al.includes(l)).length;
    };
    assert.ok(changedLines(b0, b1) <= 4, 'buildings 只應有 4 個欄位行不同');

    // 冪等
    const r2 = run(root);
    assert.equal(r2.status, 0, r2.stderr + r2.stdout);
    assert.equal(rd(root, B), b1);
    assert.equal(rd(root, S), s1);
    rmSync(root, { recursive: true, force: true });
  });

  test('有被拒絕條目：預設非零結束，但合規條目仍套用', () => {
    const root = mkRoot();
    putPatch(root, 'buildings', 'b1', [bEntry(), bEntry({ osm_id: B_EMPTY2, levels_source: 'osm' })]);
    const r = run(root);
    assert.notEqual(r.status, 0);
    assert.match(r.stdout + r.stderr, /拒絕 1/);
    const after = JSON.parse(rd(root, B));
    assert.equal(featB(after, B_EMPTY).levels, 4);
    assert.equal(featB(after, B_EMPTY2).levels, null);
    rmSync(root, { recursive: true, force: true });
  });

  test('--strict：有任何違規就完全不寫檔', () => {
    const root = mkRoot();
    putPatch(root, 'buildings', 'b1', [bEntry(), bEntry({ osm_id: B_EMPTY2, levels_source: 'osm' })]);
    putPatch(root, 'spots', 'c1', [sEntry()]);
    const before = [rd(root, B), rd(root, S)];
    const r = run(root, '--strict');
    assert.notEqual(r.status, 0);
    assert.deepEqual([rd(root, B), rd(root, S)], before);
    rmSync(root, { recursive: true, force: true });
  });

  test('--strict：全部合規時照常套用', () => {
    const root = mkRoot();
    putPatch(root, 'buildings', 'b1', [bEntry()]);
    const r = run(root, '--strict');
    assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.equal(featB(JSON.parse(rd(root, B)), B_EMPTY).levels, 4);
    rmSync(root, { recursive: true, force: true });
  });

  test('衝突的修補檔：兩者都不套用，輸出列出衝突', () => {
    const root = mkRoot();
    putPatch(root, 'buildings', 'b1', [bEntry({ levels: 3 })]);
    putPatch(root, 'buildings', 'b2', [bEntry({ levels: 4 })]);
    const before = rd(root, B);
    const r = run(root);
    assert.notEqual(r.status, 0);
    assert.equal(rd(root, B), before);
    assert.match(r.stdout + r.stderr, /衝突/);
    rmSync(root, { recursive: true, force: true });
  });

  test('placed／verified／coord_by 的景點修補被擋下，檔案不變', () => {
    const root = mkRoot();
    putPatch(root, 'spots', 'c1', [
      sEntry({ coord_status: 'placed' }),
      sEntry({ pos: 'p14', coord_status: 'verified' }),
      sEntry({ pos: 'g02', coord_by: 'agent' }),
    ]);
    const before = rd(root, S);
    const r = run(root);
    assert.notEqual(r.status, 0);
    assert.equal(rd(root, S), before);
    assert.match(r.stdout, /拒絕 3/);
    rmSync(root, { recursive: true, force: true });
  });

  test('壞掉的 JSON 修補檔：視為拒絕、非零結束', () => {
    const root = mkRoot();
    putPatch(root, 'buildings', 'bad', null, '{ not json');
    const r = run(root, '--dry-run');
    assert.notEqual(r.status, 0);
    assert.match(r.stdout + r.stderr, /bad\.json/);
    rmSync(root, { recursive: true, force: true });
  });

  test('摘要列出未解決建物與仍無座標的景點', () => {
    const root = mkRoot();
    putPatch(root, 'buildings', 'b1', [bEntry({ levels: null, confidence: 'low', note: '查無' })]);
    putPatch(root, 'spots', 'c1', [sEntry({ confidence: 'low' })]);
    const r = run(root, '--dry-run');
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /未解決/);
    assert.match(r.stdout, new RegExp(B_EMPTY.replace('/', '\\/')));
    assert.match(r.stdout, /p54/);
    rmSync(root, { recursive: true, force: true });
  });

  test('套用後驗證失敗：不寫檔並非零結束', () => {
    const root = mkRoot();
    // 讓驗證必定失敗：把 root 的 source spots 弄壞（景點集合不符）
    const src = JSON.parse(rd(root, 'data/source/spots.json'));
    writeFileSync(join(root, 'data/source/spots.json'), JSON.stringify(Array.isArray(src) ? src.slice(1) : { ...src, spots: [] }, null, 2));
    putPatch(root, 'spots', 'c1', [sEntry()]);
    const before = rd(root, S);
    const r = run(root);
    assert.notEqual(r.status, 0);
    assert.equal(rd(root, S), before);
    assert.ok(existsSync(join(root, S)));
    rmSync(root, { recursive: true, force: true });
  });

  test('在 repo 實際資料上 --dry-run 正常結束且不寫檔', () => {
    const before = [rd(REPO, B), rd(REPO, S)];
    const r = spawnSync(process.execPath, [CLI, '--dry-run'], { encoding: 'utf8', cwd: REPO });
    assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.deepEqual([rd(REPO, B), rd(REPO, S)], before);
  });
});

/* ------------------------ 下限樓層修補 ------------------------ */

const MIN_KEYS = ['levels_min', 'levels_min_basis', 'levels_min_source', 'levels_min_source_url', 'levels_min_checked_on'];
const mEntry = (over = {}) => ({
  osm_id: B_EMPTY,
  levels: null,
  levels_min: 6,
  levels_min_basis: '電機系官方分機表最高房號 EE2-632 → 地上至少 6 層',
  levels_min_source: 'official',
  levels_min_source_url: 'https://ee.ntou.edu.tw/p/412-1062-7888.php?Lang=zh-tw',
  levels_min_checked_on: '2026-12-31',
  evidence: [ev({ quote: 'EE2-632' })],
  confidence: 'medium',
  note: '',
  ...over,
});
const sMinEntry = (over = {}) => mEntry({
  levels_min_source: 'survey',
  levels_min_source_url: null,
  provided_by: '專案負責人',
  provided_on: '2026-12-31',
  evidence: [],
  ...over,
});
const withMin = (id, v = 6) => {
  const c = structuredClone(buildings);
  Object.assign(featB(c, id), {
    levels_min: v, levels_min_basis: '舊依據', levels_min_source: 'survey', levels_min_source_url: null, levels_min_checked_on: '2026-01-01',
  });
  return c;
};

describe('下限修補', () => {
  test('正例：official 下限被套用，寫入 5 個欄位且 levels 維持 null', () => {
    const p = planB(mEntry());
    assert.equal(only(p).action, 'apply', JSON.stringify(only(p)));
    assert.equal(only(p).lowerBound, true);
    const after = featB(p.next, B_EMPTY);
    assert.equal(after.levels, null);
    assert.equal(after.levels_min, 6);
    assert.equal(after.levels_min_source, 'official');
    assert.equal(after.levels_min_source_url, 'https://ee.ntou.edu.tw/p/412-1062-7888.php?Lang=zh-tw');
    assert.equal(after.levels_min_checked_on, '2026-12-31');
    assert.match(after.levels_min_basis, /EE2-632/);
    assert.equal(featB(buildings, B_EMPTY).levels_min, undefined, '輸入資料不得被就地修改');
  });
  test('欄位順序：5 個新欄位緊接 levels_source_url 之後、osm_levels_hint 之前', () => {
    const keys = Object.keys(featB(planB(mEntry()).next, B_EMPTY));
    const i = keys.indexOf('levels_source_url');
    assert.deepEqual(keys.slice(i + 1, i + 6), MIN_KEYS);
    assert.equal(keys[i + 6], 'osm_levels_hint');
    assert.deepEqual(keys.filter((k) => !MIN_KEYS.includes(k)), Object.keys(featB(buildings, B_EMPTY)));
  });
  test('正例：survey（medium、有 provided_by/on、網址 null、evidence 可空）被套用，provided_* 不寫入', () => {
    const p = planB(sMinEntry());
    assert.equal(only(p).action, 'apply', JSON.stringify(only(p)));
    const after = featB(p.next, B_EMPTY);
    assert.equal(after.levels_min_source, 'survey');
    assert.equal(after.levels_min_source_url, null);
    assert.equal('provided_by' in after, false);
  });
  test('正例：邊界 1 與 15；official 的 high 可套用', () => {
    assert.equal(only(planB(mEntry({ levels_min: 1 }))).action, 'apply');
    assert.equal(only(planB(mEntry({ levels_min: 15 }))).action, 'apply');
    assert.equal(only(planB(mEntry({ confidence: 'high' }))).action, 'apply');
  });

  test('反例：levels 必須為 null（含 levels 與 levels_min 並存、缺 levels）', () => {
    expectReject(planB(mEntry({ levels: 5, levels_source: 'official', levels_checked_on: '2026-12-31', levels_source_url: 'https://li.ntou.edu.tw/p/1.php' })), /levels_min.*levels|levels.*null/);
    expectReject(planB(mEntry({ levels: undefined })), /levels/);
  });
  for (const bad of [0, 16, 2.5, '6', -1]) {
    test(`反例：levels_min=${JSON.stringify(bad)}`, () => expectReject(planB(mEntry({ levels_min: bad })), /levels_min/));
  }
  for (const [k, v] of [['levels_min_basis', undefined], ['levels_min_basis', ' '], ['levels_min_source', 'osm'], ['levels_min_source', undefined], ['levels_min_checked_on', '2026-02-30'], ['levels_min_checked_on', undefined]]) {
    test(`反例：${k}=${JSON.stringify(v)}`, () => expectReject(planB(mEntry({ [k]: v })), new RegExp(k)));
  }
  for (const u of ['https://ntou.edu.tw.evil.com/x', 'https://evilntou.edu.tw/x', 'http://ee.ntou.edu.tw/x', 'https://example.com/x', null]) {
    test(`反例：official 網址 ${u}`, () => expectReject(planB(mEntry({ levels_min_source_url: u })), /levels_min_source_url/));
  }
  test('反例：official 無 evidence 或引文超過 30 字', () => {
    expectReject(planB(mEntry({ evidence: [] })), /evidence/);
    expectReject(planB(mEntry({ evidence: [ev({ quote: '字'.repeat(31) })] })), /30/);
  });
  test('反例：survey 帶網址、缺 provided_by、缺 provided_on、provided_on 非日期', () => {
    expectReject(planB(sMinEntry({ levels_min_source_url: 'https://ee.ntou.edu.tw/x' })), /levels_min_source_url/);
    expectReject(planB(sMinEntry({ provided_by: undefined })), /provided_by/);
    expectReject(planB(sMinEntry({ provided_by: '' })), /provided_by/);
    expectReject(planB(sMinEntry({ provided_on: undefined })), /provided_on/);
    expectReject(planB(sMinEntry({ provided_on: 'yesterday' })), /provided_on/);
  });
  test('反例：survey 的 confidence 為 high 被拒（最高 medium）；正例 medium', () => {
    expectReject(planB(sMinEntry({ confidence: 'high' })), /medium/);
    assert.equal(only(planB(sMinEntry({ confidence: 'medium' }))).action, 'apply');
  });
  test('反例：confidence 缺或非法', () => {
    expectReject(planB(mEntry({ confidence: undefined })), /confidence/);
    expectReject(planB(mEntry({ confidence: 'certain' })), /confidence/);
  });
  test('low 一律略過且列入未解決，建物不變', () => {
    const p = planB(mEntry({ confidence: 'low' }));
    assert.equal(only(p).action, 'skip');
    assert.equal(only(p).unresolved, true);
    assert.equal(featB(p.next, B_EMPTY).levels_min, undefined);
    const q = planB(sMinEntry({ confidence: 'low' }));
    assert.equal(only(q).action, 'skip');
  });
  test('反例：目標已有 levels 一律拒絕', () => expectReject(planB(mEntry({ osm_id: B_LEVELED })), /已有 levels/));
  test('已有相同 levels_min：略過（冪等）；不同：拒絕並列出衝突', () => {
    const c = withMin(B_EMPTY, 6);
    const same = planBuildingPatches(c, [file([mEntry({ levels_min: 6 })])]);
    assert.equal(only(same).action, 'skip');
    assert.deepEqual(featB(same.next, B_EMPTY), featB(c, B_EMPTY));
    for (const v of [3, 8]) {
      const diff = planBuildingPatches(c, [file([mEntry({ levels_min: v })])]);
      expectReject(diff, /衝突/);
      assert.match(only(diff).reasons.join(), /6/);
      assert.equal(featB(diff.next, B_EMPTY).levels_min, 6, '不得自動覆蓋');
    }
  });
  test('兩個修補檔對同一棟提出不同下限：都拒絕；相同則只套用一筆', () => {
    const p = planBuildingPatches(buildings, [file([mEntry({ levels_min: 6 })], 'a'), file([mEntry({ levels_min: 7 })], 'b')]);
    assert.deepEqual(p.decisions.map((d) => d.action), ['reject', 'reject']);
    assert.match(p.decisions[0].reasons.join(), /衝突/);
    const q = planBuildingPatches(buildings, [file([mEntry()], 'a'), file([mEntry()], 'b')]);
    assert.deepEqual(q.decisions.map((d) => d.action), ['apply', 'skip']);
  });
  test('冪等：把結果當輸入再套用一次，全部略過且資料相同', () => {
    const p1 = planB(mEntry());
    const p2 = planBuildingPatches(p1.next, [file([mEntry()])]);
    assert.equal(only(p2).action, 'skip');
    assert.deepEqual(p2.next, p1.next);
  });
  test('同時命名與下限：已有名稱者名稱不同仍被拒絕；整筆不部分套用', () => {
    const p = planB(mEntry({ osm_id: B_NAMED, name_zh: '別名', name_evidence: [ev()] }));
    expectReject(p, /不得改已有名稱/);
    assert.equal(featB(p.next, B_NAMED).levels_min, undefined);
  });
  test('既有下限的建物之後取得確切樓層：levels ≥ 下限則套用並將 5 個下限欄位清為 null；小於下限則拒絕', () => {
    const c = withMin(B_EMPTY, 6);
    const ok = planBuildingPatches(c, [file([bEntry({ levels: 7 })])]);
    assert.equal(only(ok).action, 'apply', JSON.stringify(only(ok)));
    const a = featB(ok.next, B_EMPTY);
    assert.equal(a.levels, 7);
    for (const k of MIN_KEYS) assert.equal(a[k], null, k);
    assert.deepEqual(Object.keys(a), Object.keys(featB(c, B_EMPTY)), '欄位順序不變');
    expectReject(planBuildingPatches(c, [file([bEntry({ levels: 4 })])]), /levels_min|下限/);
  });
  test('既有 levels 修補行為不變：不含 levels_min 的條目不會產生 levels_min 欄位', () => {
    assert.equal(Object.keys(featB(planB(bEntry()).next, B_EMPTY)).includes('levels_min'), false);
  });
});

describe('下限修補 CLI', () => {
  test('套用：格式保持（還原被修補欄位後逐位元組相同）、冪等、摘要列出下限套用筆數', () => {
    const root = mkRoot();
    putPatch(root, 'buildings', 'b1', [mEntry()]);
    const b0 = rd(root, B);
    const r1 = run(root);
    assert.equal(r1.status, 0, r1.stderr + r1.stdout);
    assert.match(r1.stdout, /下限套用 1 筆/);
    const b1 = rd(root, B);
    assert.notEqual(b1, b0);
    const bj = JSON.parse(b1);
    const props = featB(bj, B_EMPTY);
    for (const k of MIN_KEYS) delete props[k];
    assert.equal(serializeLike(bj, detectFormat(b0)), b0);
    const changed = b1.split('\n').filter((l) => !b0.split('\n').includes(l));
    assert.ok(changed.length <= 5 + 0, `只應多出 5 行：${changed.length}`);
    const r2 = run(root);
    assert.equal(r2.status, 0, r2.stderr + r2.stdout);
    assert.match(r2.stdout, /下限套用 0 筆/);
    assert.equal(rd(root, B), b1);
    rmSync(root, { recursive: true, force: true });
  });
  test('沒有下限修補時摘要顯示「下限套用 0 筆」', () => {
    const root = mkRoot();
    const r = run(root, '--dry-run');
    assert.match(r.stdout, /下限套用 0 筆/);
    rmSync(root, { recursive: true, force: true });
  });
  test('--dry-run 不寫檔但報告下限套用 1 筆', () => {
    const root = mkRoot();
    putPatch(root, 'buildings', 'b1', [sMinEntry()]);
    const before = rd(root, B);
    const r = run(root, '--dry-run');
    assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.match(r.stdout, /下限套用 1 筆/);
    assert.equal(rd(root, B), before);
    rmSync(root, { recursive: true, force: true });
  });
  test('--strict：有違規的下限條目使整批不寫檔；全部合規時照常套用', () => {
    const root = mkRoot();
    putPatch(root, 'buildings', 'b1', [mEntry(), mEntry({ osm_id: B_EMPTY2, levels_min_source_url: 'https://ntou.edu.tw.evil.com/x' })]);
    const before = rd(root, B);
    const r = run(root, '--strict');
    assert.notEqual(r.status, 0);
    assert.equal(rd(root, B), before);
    putPatch(root, 'buildings', 'b1', [mEntry()]);
    const ok = run(root, '--strict');
    assert.equal(ok.status, 0, ok.stderr + ok.stdout);
    assert.equal(featB(JSON.parse(rd(root, B)), B_EMPTY).levels_min, 6);
    rmSync(root, { recursive: true, force: true });
  });
  test('非 strict：合規條目套用、違規條目拒絕並非零結束', () => {
    const root = mkRoot();
    putPatch(root, 'buildings', 'b1', [mEntry(), mEntry({ osm_id: B_EMPTY2, levels_min: 0 })]);
    const r = run(root);
    assert.notEqual(r.status, 0);
    const after = JSON.parse(rd(root, B));
    assert.equal(featB(after, B_EMPTY).levels_min, 6);
    assert.equal(featB(after, B_EMPTY2).levels_min, undefined);
    rmSync(root, { recursive: true, force: true });
  });
  test('衝突（既有下限不同）：拒絕並在輸出列出，檔案不變', () => {
    const root = mkRoot();
    putPatch(root, 'buildings', 'b1', [mEntry({ levels_min: 6 })]);
    assert.equal(run(root).status, 0);
    const mid = rd(root, B);
    putPatch(root, 'buildings', 'b1', [mEntry({ levels_min: 8 })]);
    const r = run(root);
    assert.notEqual(r.status, 0);
    assert.match(r.stdout, /衝突/);
    assert.equal(rd(root, B), mid);
    rmSync(root, { recursive: true, force: true });
  });
});
