import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { distanceToGeometryMeters } from '../scripts/lib/geo.mjs';

const rd = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const rdJson = (p) => JSON.parse(rd(p));
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ID_RE = /^(way|relation)\/\d+$/;
const BUFFER_M = 30;
const NEAR_M = 40;
const PIER_ID = 'way/704093649';
const FAKE_MATSU = 'way/900000001';
const FAKE_PIER = 'way/900000002';
// OSM API 0.6 way/704093649/full.json（查核 2026-12-31）的 8 個節點，依 way 節點順序。
const PIER_NODES = [
  [121.7753765, 25.152134], [121.7750859, 25.1518231], [121.7758097, 25.1513273],
  [121.7764219, 25.1520449], [121.7757193, 25.1525326], [121.7756168, 25.1523972],
  [121.775826, 25.1522102], [121.7756344, 25.1519505],
];
// 專案負責人於 2026-12-31 提供的下限（綜合一館已有確切 4 層，不在內）。
const SURVEY_GIVEN = {
  'way/367832837': 6, // 海事大樓
  'way/367681567': 6, // 商船學系系館
  'way/1484287274': 5, // 綜合二館
  'way/367681562': 2, // 綜合三館
  'way/1488646510': 4, // 機械A館
  'way/367681568': 4, // 機械B館和圖資處
};

// ===================== (a) 下限修補檔規則 =====================
export function hostOk(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:') return false;
    const h = u.hostname.toLowerCase();
    return h === 'ntou.edu.tw' || h.endsWith('.ntou.edu.tw') || h === 'gov.tw' || h.endsWith('.gov.tw');
  } catch { return false; }
}

const nonEmpty = (s) => typeof s === 'string' && s.trim() !== '';

/** buildings: Map<osm_id, properties>；回傳錯誤字串陣列。 */
export function checkMinEntry(e, buildings) {
  const errs = [];
  const b = buildings.get(e.osm_id);
  if (!ID_RE.test(e.osm_id ?? '')) errs.push('osm_id 格式錯誤');
  if (ID_RE.test(e.osm_id ?? '') && !b) errs.push('osm_id 不在建物檔');
  if (b) {
    if (b.campus !== 'keelung') errs.push('只處理基隆校區建物');
    if (b.kind === 'pier') errs.push('pier 不得有下限');
    if (b.levels !== null) errs.push('建物檔已有 levels，不得再給下限');
  }
  if (e.levels !== null) errs.push('levels 須為 null');
  if (!Number.isInteger(e.levels_min) || e.levels_min < 1 || e.levels_min > 15) errs.push('levels_min 須為 1~15 整數');
  if (!nonEmpty(e.levels_min_basis)) errs.push('levels_min_basis 必填');
  if (!DATE_RE.test(e.levels_min_checked_on ?? '')) errs.push('levels_min_checked_on 格式錯誤');
  if (!['high', 'medium'].includes(e.confidence)) errs.push('confidence 須為 high/medium（不得為 low）');
  if (!nonEmpty(e.note)) errs.push('note 不得為空');
  if (!Array.isArray(e.evidence)) errs.push('evidence 須為陣列');
  if (!['official', 'survey'].includes(e.levels_min_source)) {
    errs.push('levels_min_source 須為 official 或 survey');
    return errs;
  }
  for (const ev of e.evidence ?? []) {
    if (!hostOk(ev.url)) errs.push('evidence.url 須為 ntou.edu.tw/.gov.tw 的 https');
    if (!nonEmpty(ev.quote)) errs.push('quote 不得為空');
    else if ([...ev.quote].length > 30) errs.push('quote 超過 30 字');
    if (!DATE_RE.test(ev.checked_on ?? '')) errs.push('evidence.checked_on 格式錯誤');
  }
  if (e.levels_min_source === 'official') {
    if (!hostOk(e.levels_min_source_url)) errs.push('official 的 levels_min_source_url 網域/協定不合');
    if (!Array.isArray(e.evidence) || e.evidence.length < 1) errs.push('official 至少 1 筆 evidence');
    else if (!e.evidence.some((ev) => ev.url === e.levels_min_source_url)) errs.push('levels_min_source_url 須出現在 evidence');
    if ('provided_by' in e || 'provided_on' in e) errs.push('official 不應有 provided_by/provided_on');
  } else {
    if (e.levels_min_source_url !== null) errs.push('survey 的 levels_min_source_url 須為 null');
    if (!nonEmpty(e.provided_by)) errs.push('survey 須有 provided_by');
    if (!DATE_RE.test(e.provided_on ?? '')) errs.push('survey 須有 provided_on（日期）');
    if (e.confidence === 'high') errs.push('survey 的 confidence 最高 medium');
    if ((e.evidence ?? []).some((ev) => !hostOk(ev.url))) errs.push('survey 的 evidence 若有須為官方網域');
  }
  return errs;
}

export function checkMinFile(file, buildings) {
  const errs = [];
  if (file.group !== 'levels-min') errs.push('group 須為 levels-min');
  if (!DATE_RE.test(file.generated_on ?? '')) errs.push('generated_on 格式錯誤');
  if (!Array.isArray(file.entries) || file.entries.length === 0) return [...errs, 'entries 須為非空陣列'];
  const seen = new Set();
  for (const e of file.entries) {
    if (seen.has(e.osm_id)) errs.push(`osm_id 重複：${e.osm_id}`);
    seen.add(e.osm_id);
    for (const m of checkMinEntry(e, buildings)) errs.push(`${e.osm_id}: ${m}`);
  }
  return errs;
}

export function checkSurveyEntries(file) {
  const errs = [];
  const by = new Map(file.entries.map((e) => [e.osm_id, e]));
  if (by.has('way/367832839')) errs.push('綜合一館已有確切樓層，不得納入');
  for (const [id, given] of Object.entries(SURVEY_GIVEN)) {
    const e = by.get(id);
    if (!e) { errs.push(`${id} 缺專案負責人下限`); continue; }
    if (e.levels_min < given) errs.push(`${id} 下限 ${e.levels_min} 小於負責人提供的 ${given}`);
    if (e.levels_min_source === 'survey') {
      if (e.levels_min !== given) errs.push(`${id} survey 值須等於 ${given}`);
      if (e.provided_by !== '專案負責人' || e.provided_on !== '2026-12-31') errs.push(`${id} provided_by/provided_on 不符`);
    } else if (!/專案負責人/.test(`${e.levels_min_basis} ${e.note}`)) {
      errs.push(`${id} 取官方較大值時，basis 與 note 須提到專案負責人的值`);
    }
  }
  return errs;
}

// ===================== (b) 碼頭 Feature 規則 =====================
export function checkPier(features, boundaries) {
  const errs = [];
  const piers = features.filter((f) => f.properties.kind === 'pier');
  if (piers.length !== 1) { errs.push(`pier 須恰有 1 個，實際 ${piers.length}`); if (!piers.length) return errs; }
  const f = piers[0];
  const p = f.properties;
  if (p.osm_id !== PIER_ID) errs.push('osm_id 須為 way/704093649');
  if (features.filter((x) => x.properties.osm_id === p.osm_id).length !== 1) errs.push('osm_id 重複');
  if (p.campus !== 'keelung') errs.push('campus 須為 keelung');
  if (p.name_zh !== '海洋大學小艇碼頭') errs.push('name_zh 須為 OSM 名稱');
  for (const k of ['name_en', 'levels', 'height_m', 'levels_source', 'levels_checked_on', 'levels_source_url', 'osm_levels_hint']) {
    if (p[k] !== null) errs.push(`${k} 須為 null`);
  }
  for (const k of ['levels_min', 'levels_min_basis', 'levels_min_source']) if (k in p) errs.push(`pier 不得有 ${k}`);
  const g = f.geometry;
  if (g?.type !== 'Polygon' || g.coordinates.length !== 1) { errs.push('須為單一外環 Polygon'); return errs; }
  const ring = g.coordinates[0];
  const [a, z] = [ring[0], ring[ring.length - 1]];
  if (ring.length < 4 || a[0] !== z[0] || a[1] !== z[1]) errs.push('外環未閉合');
  else {
    const key = (c) => c.join(',');
    const got = new Set(ring.slice(0, -1).map(key));
    const want = new Set(PIER_NODES.map(key));
    if (got.size !== want.size || [...want].some((k) => !got.has(k))) errs.push('頂點與 OSM 節點不符');
  }
  const near = boundaries.features
    .filter((b) => ['beining', 'xiangfeng'].includes(b.properties.campus))
    .some((b) => ring.every((c) => distanceToGeometryMeters(c, b.geometry) <= BUFFER_M));
  if (!near) errs.push('不在北寧或祥豐校區邊界（含 30 m 緩衝）內');
  return errs;
}

// ===================== 狀態與統計 =====================
export function minOf(props, entries) {
  if (props.levels !== null) return null;
  if (Number.isInteger(props.levels_min)) return props.levels_min;
  const e = entries.find((x) => x.osm_id === props.osm_id && x.confidence !== 'low');
  return e ? e.levels_min : null;
}

export function statusOf(props, entries) {
  if (props.kind === 'pier') return '碼頭外形（不適用樓層）';
  if (props.levels !== null) return `已查證 ${props.levels} 層`;
  const m = minOf(props, entries);
  return m !== null ? `下限 ≥${m} 層` : '平面無資料';
}

export function buildingStats(features, entries) {
  const out = { 已查證: { keelung: 0, matsu: 0 }, 下限: { keelung: 0, matsu: 0 }, 平面無資料: { keelung: 0, matsu: 0 }, 碼頭: { keelung: 0, matsu: 0 } };
  for (const { properties: p } of features) {
    const s = statusOf(p, entries);
    const key = s.startsWith('已查證') ? '已查證' : s.startsWith('下限') ? '下限' : s.startsWith('碼頭') ? '碼頭' : '平面無資料';
    out[key][p.campus] += 1;
  }
  return out;
}

// ===================== (c)(d) 覆蓋率文件 =====================
const STAT_LABELS = { 已查證: '已查證', 下限: '下限', 平面無資料: '平面無資料', 碼頭: '碼頭外形' };

function cells(line) {
  return line.split('|').slice(1, -1).map((c) => c.trim());
}

export function parseCoverageDoc(text) {
  const out = { buildingStats: {}, spotStats: {}, mapped: [], pier: [], nonBuilding: [], noPolygon: [], ids: [], pos: [] };
  let section = '';
  for (const line of text.split('\n')) {
    if (/^#{2,3} /.test(line)) { section = line; continue; }
    if (!line.startsWith('|')) continue;
    const c = cells(line);
    const label = c[0];
    for (const [k, v] of Object.entries(STAT_LABELS)) {
      if (label === `統計：${v}` || label === v) {
        if (/建物狀態統計/.test(section)) out.buildingStats[k] = { keelung: Number(c[1]), matsu: Number(c[2]), total: Number(c[3]) };
      }
    }
    if (label === '合計' && /建物狀態統計/.test(section)) out.buildingStats.合計 = { keelung: Number(c[1]), matsu: Number(c[2]), total: Number(c[3]) };
    if (/景點統計/.test(section) && c.length === 2 && /^\d+$/.test(c[1])) out.spotStats[label] = Number(c[1]);
    if (/^[pgm]\d{2}$/.test(label)) {
      if (/對應建物多邊形的景點/.test(section)) out.mapped.push({ pos: label, id: c[2], dist: Number(c[4]), status: c[5] });
      else if (/碼頭/.test(section)) out.pier.push({ pos: label, id: c[2], dist: Number(c[4]), status: c[5] });
      else if (/非建物/.test(section)) out.nonBuilding.push({ pos: label });
      else if (/無對應多邊形/.test(section)) out.noPolygon.push({ pos: label });
    }
  }
  out.ids = [...new Set(text.match(/\b(?:way|relation)\/\d+\b/g) ?? [])];
  out.pos = [...new Set(text.match(/\b[pgm]\d{2}\b/g) ?? [])];
  return out;
}

/** data: { features, entries, spots, boundaries }；回傳錯誤陣列。 */
export function checkCoverageDoc(text, data) {
  const errs = [];
  const doc = parseCoverageDoc(text);
  const byId = new Map(data.features.map((f) => [f.properties.osm_id, f]));
  const spotByPos = new Map(data.spots.map((s) => [s.properties.pos, s]));
  // (c) 提到的 id 與 pos 都真實存在
  for (const id of doc.ids) if (!byId.has(id)) errs.push(`文件提到不存在的 osm_id：${id}`);
  for (const pos of doc.pos) if (!spotByPos.has(pos)) errs.push(`文件提到不存在的 pos：${pos}`);
  // 景點分類完整且不重複
  const keelung = data.spots.filter((s) => s.properties.campus !== 'matsu');
  const withGeo = keelung.filter((s) => s.geometry);
  const withoutGeo = keelung.filter((s) => !s.geometry);
  const listed = [...doc.mapped, ...doc.pier, ...doc.nonBuilding, ...doc.noPolygon].map((r) => r.pos);
  if (new Set(listed).size !== listed.length) errs.push('有景點在多個表格重複出現');
  for (const s of keelung) if (!listed.includes(s.properties.pos)) errs.push(`景點未列入：${s.properties.pos}`);
  for (const r of [...doc.mapped, ...doc.pier]) {
    const s = spotByPos.get(r.pos);
    const f = byId.get(r.id);
    if (!s?.geometry) { errs.push(`${r.pos} 無座標卻列為對應建物`); continue; }
    if (!f) { errs.push(`${r.pos} 的 ${r.id} 不存在`); continue; }
    const d = distanceToGeometryMeters(s.geometry.coordinates, f.geometry);
    if (d > NEAR_M) errs.push(`${r.pos} 與 ${r.id} 距離 ${d.toFixed(1)} m > ${NEAR_M} m`);
    if (Math.round(d) !== r.dist) errs.push(`${r.pos} 距離應為 ${Math.round(d)}，文件寫 ${r.dist}`);
    const want = statusOf(f.properties, data.entries);
    if (r.status !== want) errs.push(`${r.pos} 狀態應為「${want}」，文件寫「${r.status}」`);
  }
  for (const r of doc.pier) if (byId.get(r.id)?.properties.kind !== 'pier') errs.push(`${r.pos} 碼頭列的不是 pier`);
  for (const r of doc.mapped) if (byId.get(r.id)?.properties.kind === 'pier') errs.push(`${r.pos} pier 應列在碼頭表`);
  for (const r of [...doc.nonBuilding, ...doc.noPolygon]) {
    if (!spotByPos.has(r.pos)) continue;
  }
  // 無座標的景點只能在 noPolygon / nonBuilding；有座標者在 nonBuilding 時不得與建物對應
  for (const s of withoutGeo) {
    const p = s.properties.pos;
    if (doc.mapped.some((r) => r.pos === p) || doc.pier.some((r) => r.pos === p)) errs.push(`${p} 無座標不可對應多邊形`);
  }
  // (d) 建物統計
  const st = buildingStats(data.features, data.entries);
  for (const k of Object.keys(st)) {
    const got = doc.buildingStats[k];
    if (!got) { errs.push(`缺建物統計列：${k}`); continue; }
    const want = { keelung: st[k].keelung, matsu: st[k].matsu, total: st[k].keelung + st[k].matsu };
    if (got.keelung !== want.keelung || got.matsu !== want.matsu || got.total !== want.total) {
      errs.push(`建物統計「${k}」應為 ${JSON.stringify(want)}，文件為 ${JSON.stringify(got)}`);
    }
  }
  const tot = doc.buildingStats.合計;
  const keelungN = data.features.filter((f) => f.properties.campus === 'keelung').length;
  if (!tot || tot.keelung !== keelungN || tot.matsu !== data.features.length - keelungN || tot.total !== data.features.length) {
    errs.push('建物合計與資料不符');
  }
  // (d) 景點統計
  const mappedStatus = (prefix) => doc.mapped.filter((r) => r.status.startsWith(prefix)).length;
  const expect = {
    基隆景點總數: keelung.length,
    有座標: withGeo.length,
    無座標: withoutGeo.length,
    對應建物多邊形: doc.mapped.length,
    碼頭外形: doc.pier.length,
    '非建物（有座標）': doc.nonBuilding.filter((r) => spotByPos.get(r.pos)?.geometry).length,
    '非建物（無座標）': doc.nonBuilding.filter((r) => !spotByPos.get(r.pos)?.geometry).length,
    '建物但無對應多邊形': doc.noPolygon.length,
    '對應建物：已查證': mappedStatus('已查證'),
    '對應建物：下限': mappedStatus('下限'),
    '對應建物：平面無資料': mappedStatus('平面無資料'),
  };
  for (const [k, v] of Object.entries(expect)) {
    if (doc.spotStats[k] !== v) errs.push(`景點統計「${k}」應為 ${v}，文件為 ${doc.spotStats[k]}`);
  }
  if (withGeo.length !== doc.mapped.length + doc.pier.length + expect['非建物（有座標）']) errs.push('有座標景點未全數分類');
  if (doc.noPolygon.some((r) => spotByPos.get(r.pos)?.geometry)) errs.push('「無對應多邊形」不應含有座標的景點（有座標者應對應建物或標非建物）');
  return errs;
}

// ===================== 載入資料 =====================
const geo = rdJson('data/campus-buildings.geojson');
const PATCH_REL = 'data/patches/buildings/levels-min.json';
const patch = existsSync(new URL(`../${PATCH_REL}`, import.meta.url)) ? rdJson(PATCH_REL) : { group: null, generated_on: null, entries: [] };
const spots = rdJson('data/spots.geojson').features;
const boundaries = rdJson('data/campus-boundaries.geojson');
const buildingMap = new Map(geo.features.map((f) => [f.properties.osm_id, f.properties]));
const data = { features: geo.features, entries: patch.entries, spots, boundaries };

const goodOfficial = () => structuredClone(patch.entries.find((e) => e.levels_min_source === 'official') ?? assert.fail('無 official 條目'));
const goodSurvey = () => structuredClone(patch.entries.find((e) => e.levels_min_source === 'survey') ?? assert.fail('無 survey 條目'));
const hasErr = (errs, re) => errs.some((m) => re.test(m));

// ---------- (a) 修補檔 ----------
test('(a) levels-min.json 與證據文件、覆蓋率文件存在', () => {
  for (const p of [PATCH_REL, 'docs/fact-check/patch-levels-min.md', 'docs/fact-check/3d-coverage.md']) {
    assert.ok(existsSync(new URL(`../${p}`, import.meta.url)), `缺檔案：${p}`);
  }
});

test('(a) levels-min.json 整體通過格式檢查', () => {
  assert.deepEqual(checkMinFile(patch, buildingMap), []);
});

test('(a) 專案負責人的六個下限正確記錄，綜合一館不在內', () => {
  assert.deepEqual(checkSurveyEntries(patch), []);
});

test('(a) 每個官方條目的 quote 與網址都記錄在 patch-levels-min.md', () => {
  const doc = rd('docs/fact-check/patch-levels-min.md');
  for (const e of patch.entries.filter((x) => x.levels_min_source === 'official')) {
    for (const ev of e.evidence) {
      assert.ok(doc.includes(ev.quote), `${e.osm_id} quote 未出現在證據文件：${ev.quote}`);
      assert.ok(doc.includes(ev.url), `${e.osm_id} 網址未出現在證據文件：${ev.url}`);
    }
  }
});

test('(a) 電機一、二館的 basis 寫明只證明至少 6 層', () => {
  for (const id of ['way/367832849', 'way/603542079']) {
    const e = patch.entries.find((x) => x.osm_id === id);
    assert.ok(e, `${id} 應納入`);
    assert.equal(e.levels_min, 6);
    assert.match(e.levels_min_basis, /不排除更高/);
  }
});

test('(a) 反例：每條規則都有假資料會失敗', () => {
  const ok = goodOfficial();
  const sv = goodSurvey();
  const cases = [
    [{ osm_id: 'way/999' }, /不在建物檔/],
    [{ osm_id: 'abc' }, /格式/],
    [{ osm_id: 'way/1495014006' }, /已有 levels/], // 木蘭大樓已有 7 層
    [{ osm_id: FAKE_MATSU }, /基隆校區/],
    [{ osm_id: FAKE_PIER }, /pier/],
    [{ levels: 5 }, /levels 須為 null/],
    [{ levels_min: 0 }, /1~15/],
    [{ levels_min: 16 }, /1~15/],
    [{ levels_min: 3.5 }, /1~15/],
    [{ levels_min_basis: '' }, /basis/],
    [{ levels_min_checked_on: '2026/12/31' }, /checked_on/],
    [{ confidence: 'low' }, /不得為 low/],
    [{ note: ' ' }, /note/],
    [{ levels_min_source: 'osm' }, /official 或 survey/],
    [{ levels_min_source_url: 'http://ee.ntou.edu.tw/x' }, /網域\/協定/],
    [{ levels_min_source_url: 'https://example.com/x' }, /網域\/協定/],
    [{ levels_min_source_url: 'https://evilntou.edu.tw/x' }, /網域\/協定/],
    [{ levels_min_source_url: 'https://ee.ntou.edu.tw/not-in-evidence' }, /出現在 evidence/],
    [{ evidence: [] }, /至少 1 筆/],
    [{ evidence: [{ url: 'https://example.com/a', quote: 'x', checked_on: '2026-12-31' }] }, /evidence.url/],
    [{ evidence: [{ url: ok.evidence[0].url, quote: '', checked_on: '2026-12-31' }] }, /quote 不得為空/],
    [{ evidence: [{ url: ok.evidence[0].url, quote: '字'.repeat(31), checked_on: '2026-12-31' }] }, /超過 30 字/],
    [{ evidence: [{ url: ok.evidence[0].url, quote: 'x', checked_on: 'yesterday' }] }, /evidence.checked_on/],
    [{ provided_by: '專案負責人' }, /不應有 provided_by/],
  ];
  const fakeMap = new Map(buildingMap);
  fakeMap.set(FAKE_MATSU, { ...[...buildingMap.values()].find((p) => p.campus === 'matsu'), osm_id: FAKE_MATSU });
  fakeMap.set(FAKE_PIER, { osm_id: FAKE_PIER, campus: 'keelung', kind: 'pier', levels: null });
  for (const [over, re] of cases) {
    const bad = { ...ok, ...over };
    assert.ok(hasErr(checkMinEntry(bad, fakeMap), re), `應偵測：${JSON.stringify(over).slice(0, 60)}`);
  }
  const svCases = [
    [{ levels_min_source_url: 'https://ga.ntou.edu.tw/x' }, /須為 null/],
    [{ provided_by: '' }, /provided_by/],
    [{ provided_on: null }, /provided_on/],
    [{ confidence: 'high' }, /最高 medium/],
    [{ evidence: [{ url: 'https://example.com/a', quote: 'x', checked_on: '2026-12-31' }] }, /官方網域/],
  ];
  for (const [over, re] of svCases) {
    assert.ok(hasErr(checkMinEntry({ ...sv, ...over }, fakeMap), re), `survey 應偵測：${JSON.stringify(over).slice(0, 60)}`);
  }
  // 檔案層級：重複 id、group 錯誤、空 entries
  assert.ok(hasErr(checkMinFile({ ...patch, entries: [ok, ok] }, buildingMap), /重複/));
  assert.ok(hasErr(checkMinFile({ ...patch, group: 'x' }, buildingMap), /group/));
  assert.ok(hasErr(checkMinFile({ ...patch, entries: [] }, buildingMap), /非空/));
  // 負責人下限：缺、偏小、survey 值被改、綜合一館被納入
  const without = { ...patch, entries: patch.entries.filter((e) => e.osm_id !== 'way/367832837') };
  assert.ok(hasErr(checkSurveyEntries(without), /缺專案負責人下限/));
  const small = structuredClone(patch);
  small.entries.find((e) => e.osm_id === 'way/367832837').levels_min = 3;
  assert.ok(hasErr(checkSurveyEntries(small), /小於/));
  const withOne = { ...patch, entries: [...patch.entries, { ...ok, osm_id: 'way/367832839' }] };
  assert.ok(hasErr(checkSurveyEntries(withOne), /綜合一館/));
  const svMod = structuredClone(patch);
  const seaAffairs = svMod.entries.find((e) => e.osm_id === 'way/367832837');
  if (seaAffairs.levels_min_source === 'survey') {
    seaAffairs.provided_on = '2026-01-01';
    assert.ok(hasErr(checkSurveyEntries(svMod), /provided_by\/provided_on/));
  }
});

// ---------- (b) 碼頭 ----------
test('(b) 碼頭 Feature 存在且符合規格', () => {
  assert.deepEqual(checkPier(geo.features, boundaries), []);
});

test('(b) 反例：碼頭規則都能偵測假資料', () => {
  const pier = geo.features.find((f) => f.properties.kind === 'pier');
  assert.ok(pier, '需要碼頭 Feature');
  const clone = () => structuredClone(pier);
  const others = geo.features.filter((f) => f !== pier);
  const run = (f, extra = []) => checkPier([...others, f, ...extra], boundaries);
  assert.ok(hasErr(checkPier(others, boundaries), /恰有 1 個/));
  let f = clone(); f.properties.kind = 'building';
  assert.ok(hasErr(run(f), /恰有 1 個/));
  f = clone(); f.properties.osm_id = 'way/1';
  assert.ok(hasErr(run(f), /osm_id 須為/));
  assert.ok(hasErr(run(clone(), [clone()]), /恰有 1 個|重複/));
  f = clone(); f.properties.levels = 2;
  assert.ok(hasErr(run(f), /levels 須為 null/));
  f = clone(); f.properties.height_m = 7;
  assert.ok(hasErr(run(f), /height_m/));
  f = clone(); f.properties.name_zh = '碼頭';
  assert.ok(hasErr(run(f), /name_zh/));
  f = clone(); f.properties.campus = 'matsu';
  assert.ok(hasErr(run(f), /campus/));
  f = clone(); f.properties.levels_min = 1;
  assert.ok(hasErr(run(f), /不得有 levels_min/));
  f = clone(); f.geometry.coordinates[0].pop();
  assert.ok(hasErr(run(f), /未閉合/));
  f = clone(); f.geometry.coordinates[0][2] = [121.7, 25.1];
  assert.ok(hasErr(run(f), /頂點與 OSM 節點不符/));
  f = clone(); f.geometry.coordinates[0] = f.geometry.coordinates[0].map(([x, y]) => [x + 0.01, y]);
  assert.ok(hasErr(run(f), /校區邊界/));
  f = clone(); f.geometry = { type: 'Point', coordinates: [121.775, 25.152] };
  assert.ok(hasErr(run(f), /Polygon/));
});

test('(b) 建物檔中 osm_id 唯一，且 pier 是唯一的 pier', () => {
  const ids = geo.features.map((f) => f.properties.osm_id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(geo.features.filter((f) => f.properties.kind === 'pier').length, 1);
});

test('(b) buildings-exclusions.md 說明為何納入碼頭', () => {
  const t = rd('data/buildings-exclusions.md');
  assert.match(t, /way\/704093649/);
  assert.match(t, /pier/);
  assert.match(t, /p52/);
  assert.match(t, /不是 `?building=\*`?/);
});

// ---------- (c)(d) 覆蓋率文件 ----------
test('(c)(d) 覆蓋率文件的 id、pos、距離、狀態與統計都和資料一致', () => {
  assert.deepEqual(checkCoverageDoc(rd('docs/fact-check/3d-coverage.md'), data), []);
});

test('(c)(d) 基隆 69 個景點全數分類（53 有座標 + 16 無座標）', () => {
  const k = spots.filter((s) => s.properties.campus !== 'matsu');
  assert.equal(k.length, 69);
  assert.equal(k.filter((s) => s.geometry).length, 53);
});

test('(c)(d) 反例：竄改文件的每一類內容都會被抓到', () => {
  const text = rd('docs/fact-check/3d-coverage.md');
  const doc = parseCoverageDoc(text);
  assert.ok(doc.mapped.length > 30, '文件應列出對應建物的景點');
  const row = doc.mapped.find((r) => /^已查證/.test(r.status));
  assert.ok(row);
  const mut = (fn) => checkCoverageDoc(fn(text), data);
  // 不存在的 osm_id / pos
  assert.ok(hasErr(mut((t) => `${t}\nway/1`), /不存在的 osm_id/));
  assert.ok(hasErr(mut((t) => `${t}\np99`), /不存在的 pos/));
  // 狀態被改
  assert.ok(hasErr(mut((t) => t.replace(row.status, '下限 ≥99 層')), /狀態應為/));
  // 距離被改
  const dRow = text.split('\n').find((l) => l.startsWith(`| ${row.pos} |`));
  assert.ok(hasErr(mut((t) => t.replace(dRow, dRow.replace(`| ${row.dist} |`, `| ${row.dist + 7} |`))), /距離/));
  // 對應到超過 40 m 的建物
  const far = data.features.find((f) => distanceToGeometryMeters(spots.find((s) => s.properties.pos === row.pos).geometry.coordinates, f.geometry) > 100);
  assert.ok(hasErr(mut((t) => t.replace(dRow, dRow.replace(row.id, far.properties.osm_id))), /> 40 m/));
  // 統計數字被改（建物與景點）
  const bLine = text.split('\n').find((l) => /^\| 已查證 \|/.test(l));
  assert.ok(bLine, '建物統計表需有「已查證」列');
  const c = cells(bLine);
  assert.ok(hasErr(mut((t) => t.replace(bLine, `| 已查證 | ${Number(c[1]) + 1} | ${c[2]} | ${Number(c[3]) + 1} |`)), /建物統計「已查證」/));
  const sLine = text.split('\n').find((l) => /^\| 有座標 \|/.test(l));
  assert.ok(sLine, '景點統計表需有「有座標」列');
  assert.ok(hasErr(mut((t) => t.replace(sLine, '| 有座標 | 99 |')), /景點統計「有座標」/));
  // 景點被移除、重複
  const dropped = text.split('\n').filter((l) => !l.startsWith(`| ${row.pos} |`)).join('\n');
  assert.ok(hasErr(checkCoverageDoc(dropped, data), /景點未列入/));
  assert.ok(hasErr(mut((t) => t.replace(dRow, `${dRow}\n${dRow}`)), /重複出現/));
  // 資料改變（例如 levels_min 更新）後文件過期要被抓到
  // 不論下限修補是否已套用進建物檔，都要能模擬「某棟下限消失」：同時清掉建物檔的值與修補條目。
  const stale = structuredClone(data);
  const target = stale.features.find((f) => minOf(f.properties, stale.entries) !== null);
  assert.ok(target, '資料中應至少有一棟有下限');
  target.properties.levels_min = null;
  stale.entries = stale.entries.filter((e) => e.osm_id !== target.properties.osm_id);
  assert.ok(checkCoverageDoc(text, stale).length > 0);
});
