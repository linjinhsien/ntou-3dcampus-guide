import { readFileSync } from 'node:fs';
import { sanitizeSpotsForPublicBuild } from '../scripts/export-public-spots.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  METERS_PER_LEVEL, DEFAULT_UNKNOWN_LEVELS, LABEL_DEDUP_METERS, COLORS,
  classifyBuilding, renderHeightMeters, buildingLabelField, buildingLabelText,
  spotLabelFeatures, buildingLabelData, prepareBuildings,
} from '../web/src/building-model.js';

const square = (lng, lat, d = 0.0001) => ({
  type: 'Polygon',
  coordinates: [[[lng, lat], [lng + d, lat], [lng + d, lat + d], [lng, lat + d], [lng, lat]]],
});
const bld = (props, lng = 121.77, lat = 25.15) => ({
  type: 'Feature', geometry: square(lng, lat),
  properties: { osm_id: 'way/1', campus: 'keelung', name_zh: '甲', name_en: 'A', levels: null, ...props },
});

test('classifyBuilding：四種分類', () => {
  assert.equal(classifyBuilding({ levels: 5 }), 'verified');
  assert.equal(classifyBuilding({ levels: null, levels_min: 6 }), 'lower-bound');
  assert.equal(classifyBuilding({ levels: null }), 'unknown-default');
  assert.equal(classifyBuilding({}), 'unknown-default');
  assert.equal(classifyBuilding({ kind: 'pier', levels: null }), 'pier');
  assert.equal(classifyBuilding({ kind: 'minor', levels: null }), 'minor');
});

test('classifyBuilding：levels 與 levels_min 並存以 levels 為準；碼頭優先於樓層', () => {
  assert.equal(classifyBuilding({ levels: 4, levels_min: 6 }), 'verified');
  assert.equal(classifyBuilding({ kind: 'pier', levels: 2, levels_min: 3 }), 'pier');
  assert.equal(classifyBuilding({ kind: 'building', levels: null, levels_min: 3 }), 'lower-bound');
});

test('classifyBuilding：無效的 levels_min（0、16、小數、字串）視為平面', () => {
  for (const bad of [0, 16, 2.5, '6', -1, NaN]) assert.equal(classifyBuilding({ levels: null, levels_min: bad }), 'unknown-default', String(bad));
});

test('renderHeightMeters：各類高度', () => {
  assert.equal(METERS_PER_LEVEL, 3.5);
  assert.equal(renderHeightMeters({ levels: 4 }), 14);
  assert.equal(renderHeightMeters({ levels: null, levels_min: 6 }), 21);
  assert.equal(DEFAULT_UNKNOWN_LEVELS, 3);
  assert.equal(renderHeightMeters({ levels: null }), 10.5);
  assert.equal(renderHeightMeters({}), 10.5);
  assert.equal(renderHeightMeters({ kind: 'pier', levels: null }), 0);
  assert.equal(renderHeightMeters({ kind: 'minor', levels: null }), 0);
});

test('renderHeightMeters：levels 與 levels_min 並存取 levels；height_m 優先', () => {
  assert.equal(renderHeightMeters({ levels: 2, levels_min: 9 }), 7);
  assert.equal(renderHeightMeters({ levels: 2, height_m: 30 }), 30);
  assert.equal(renderHeightMeters({ levels: null, levels_min: 6, height_m: 12 }), 12);
});

test('renderHeightMeters：碼頭永遠 0（即使有 levels、levels_min、height_m）', () => {
  assert.equal(renderHeightMeters({ kind: 'pier' }), 0);
  assert.equal(renderHeightMeters({ kind: 'pier', levels: 3, levels_min: 4, height_m: 20 }), 0);
});

test('prepareBuildings：加上 render_height_m / render_kind，不修改輸入', () => {
  const input = { type: 'FeatureCollection', features: [bld({ levels: 3 }), bld({ levels_min: 6 }), bld({}), bld({ kind: 'pier', name_zh: '碼頭' })] };
  const snapshot = structuredClone(input);
  const out = prepareBuildings(input);
  assert.deepEqual(input, snapshot);
  assert.notEqual(out, input);
  assert.deepEqual(out.features.map((f) => f.properties.render_kind), ['verified', 'lower-bound', 'unknown-default', 'pier']);
  assert.deepEqual(out.features.map((f) => f.properties.render_height_m), [10.5, 21, 10.5, 0]);
  assert.equal(out.features[0].properties.name_zh, '甲');
  assert.equal('render_kind' in input.features[0].properties, false);
});

test('COLORS：六種顏色互不相同且符合規格', () => {
  assert.deepEqual(COLORS, { verified: '#8fb3c9', 'lower-bound': '#d9b86c', 'unknown-default': '#c58fd6', pier: '#9fc3d1', minor: '#b8b8c0', underground: '#0b3a8c' });
  assert.equal(new Set(Object.values(COLORS)).size, 6);
});

test('預設高度只供顯示：prepareBuildings 不寫回 levels，且不影響已查證與下限', () => {
  const out = prepareBuildings({ type: 'FeatureCollection', features: [bld({})] });
  assert.equal(out.features[0].properties.levels, null);
  assert.equal('levels_min' in out.features[0].properties, false);
  assert.equal(out.features[0].properties.render_height_m, DEFAULT_UNKNOWN_LEVELS * METERS_PER_LEVEL);
});

test('真實資料：基隆 23／馬祖 2 已查證、14 下限、20 未查證預設高度、5 附屬設施（平面）、1 碼頭；data levels 不被填補', () => {
  const data = JSON.parse(readFileSync(new URL('../data/campus-buildings.geojson', import.meta.url), 'utf8'));
  const counts = {};
  for (const f of data.features) counts[classifyBuilding(f.properties)] = (counts[classifyBuilding(f.properties)] ?? 0) + 1;
  assert.deepEqual(counts, { verified: 25, underground: 1, 'lower-bound': 14, 'unknown-default': 20, minor: 5, pier: 1 });
  const unknown = data.features.filter((f) => classifyBuilding(f.properties) === 'unknown-default');
  assert.ok(unknown.every((f) => f.properties.levels === null && renderHeightMeters(f.properties) > 0));
});

test('buildingLabelText：lower-bound 附註 ≥N 層／≥N F，其餘不附註', () => {
  const lb = { name_zh: '電機二館', name_en: 'EE2', levels: null, levels_min: 6 };
  assert.match(buildingLabelText(lb, 'zh'), /^電機二館\s*≥6 層$/);
  assert.match(buildingLabelText(lb, 'en'), /^EE2\s*≥6 F$/);
  assert.equal(buildingLabelText({ name_zh: '甲', name_en: 'A', levels: 3 }, 'zh'), '甲');
  assert.equal(buildingLabelText({ name_zh: '甲', name_en: 'A', levels: null }, 'en'), 'A');
  assert.equal(buildingLabelText({ name_zh: '碼頭', kind: 'pier', levels_min: 4 }, 'zh'), '碼頭');
  assert.equal(buildingLabelText({ name_zh: '甲', levels: 3, levels_min: 5 }, 'zh'), '甲');
});

test('buildingLabelText：缺英文名稱時退回中文，缺中文時退回英文；皆無則空字串', () => {
  assert.equal(buildingLabelText({ name_zh: '甲', name_en: null }, 'en'), '甲');
  assert.equal(buildingLabelText({ name_zh: null, name_en: 'A' }, 'zh'), 'A');
  assert.equal(buildingLabelText({ name_zh: null, name_en: 'A', levels_min: 3 }, 'zh'), 'A ≥3 層'.replace(' ', '\n'));
  assert.equal(buildingLabelText({}, 'zh'), '');
});

test('buildingLabelField：維持原本的 coalesce 運算式語意（先目前語言，再另一語言）', () => {
  assert.deepEqual(buildingLabelField('zh'), ['coalesce', ['get', 'label_zh'], ['get', 'label_en'], '']);
  assert.deepEqual(buildingLabelField('en'), ['coalesce', ['get', 'label_en'], ['get', 'label_zh'], '']);
});

const view = (coords = [], names = []) => coords.map((c, i) => ({ geometry: { coordinates: c }, properties: { name_zh: names[i], aliases: [] } }));

test('buildingLabelData：無名稱不產生標籤；campus 篩選', () => {
  const data = { features: [bld({ name_zh: null, name_en: null }), bld({ campus: 'matsu' }), bld({})] };
  const out = buildingLabelData(data, { features: [] }, [], 'keelung');
  assert.equal(out.features.length, 1);
  assert.equal(out.features[0].properties.name_zh, '甲');
});

test('buildingLabelData：lower-bound 與 pier 的標籤文字與 priority', () => {
  const data = { features: [bld({ levels_min: 6 }, 121.77, 25.15), bld({ kind: 'pier', name_zh: '小艇碼頭', name_en: 'Dock' }, 121.78, 25.15), bld({ levels: 3, name_zh: '丙' }, 121.79, 25.15)] };
  const out = buildingLabelData(data, { features: [] }, [], 'keelung');
  const byName = Object.fromEntries(out.features.map((f) => [f.properties.name_zh, f.properties]));
  assert.equal(byName['甲'].label_zh, '甲\n≥6 層');
  assert.equal(byName['甲'].label_en, 'A\n≥6 F');
  assert.equal(byName['小艇碼頭'].label_zh, '小艇碼頭');
  assert.equal(byName['丙'].priority, 1);
  assert.equal(byName['甲'].priority, 2);
});

test('buildingLabelData：去重規則（同名景點、25 m 內景點）維持原行為', () => {
  assert.equal(LABEL_DEDUP_METERS, 25);
  const b = bld({}, 121.77, 25.15);
  const c = ringCentre(b);
  const near = [c[0], c[1] + 20 / 111_320];
  const far = [c[0], c[1] + 40 / 111_320];
  const run = (spots) => buildingLabelData({ features: [b] }, { features: [] }, spots, 'keelung').features.length;
  assert.equal(run(view([near], ['別名'])), 0);
  assert.equal(run(view([far], ['別名'])), 1);
  assert.equal(run(view([far], ['甲'])), 0);
  assert.equal(run([{ geometry: { coordinates: far }, properties: { name_zh: 'x', aliases: ['甲'] } }]), 0);
});

test('buildingLabelData：facility 保留且 priority 1、帶 label', () => {
  const facilities = { features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [121.766473, 25.144371] }, properties: { campus: 'keelung', name_zh: '第五宿舍（國際學生宿舍）', name_en: 'Dormitory 5' } }, { type: 'Feature', geometry: { type: 'Point', coordinates: [0, 0] }, properties: { campus: 'matsu', name_zh: 'x' } }] };
  const out = buildingLabelData({ features: [] }, facilities, [], 'keelung');
  assert.equal(out.features.length, 1);
  assert.equal(out.features[0].properties.facility, true);
  assert.equal(out.features[0].properties.priority, 1);
  assert.equal(out.features[0].properties.label_zh, '第五宿舍（國際學生宿舍）');
});

function ringCentre(f) {
  const r = f.geometry.coordinates[0].slice(0, -1);
  return [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];
}

test('真實下限建物各有一份雙語下限標籤，別名配對不改景點名稱', () => {
  const buildings = JSON.parse(readFileSync('data/campus-buildings.geojson'));
  const raw = JSON.parse(readFileSync('data/spots.geojson'));
  const spots = sanitizeSpotsForPublicBuild(raw, buildings);
  const visible = spots.features.filter(f => f.geometry && f.properties.campus !== 'matsu');
  const points = spotLabelFeatures(buildings, visible, 'keelung');
  const labels = buildingLabelData(buildings, {}, points, 'keelung');
  const fishery = points.find(f => f.properties.pos === 'p10').properties;
  assert.equal(fishery.label_zh, '漁學館\n≥4 層');
  assert.equal(fishery.name_zh, '漁學館');
  for (const { properties: p } of buildings.features) {
    if (p.campus !== 'keelung' || classifyBuilding(p) !== 'lower-bound') continue;
    const matches = [
      ...points.filter(f => f.properties.building_id === p.osm_id),
      ...labels.features.filter(f => f.properties.osm_id === p.osm_id),
    ];
    assert.equal(matches.length, 1, p.name_zh);
    const { label_zh, label_en } = matches[0].properties;
    assert.ok(label_zh.endsWith(`\n≥${p.levels_min} 層`), p.name_zh);
    assert.ok(label_en.endsWith(`\n≥${p.levels_min} F`), p.name_zh);
  }
});

test('多個景點共用別名或僅距離接近，保留建物下限，不誤標景點', () => {
  const b = bld({ levels_min: 6 });
  const buildings = { features: [b] };
  const spots = view([ringCentre(b), ringCentre(b), ringCentre(b)], ['乙', '丙', '丁']);
  spots.forEach((f, i) => Object.assign(f.properties, { pos: 'p' + i, aliases: i < 2 ? ['甲'] : [] }));
  const exported = sanitizeSpotsForPublicBuild({ features: spots }, buildings);
  const points = spotLabelFeatures(buildings, exported.features, 'keelung');
  assert.ok(points.every(f => f.properties.label_zh === f.properties.name_zh));
  const labels = buildingLabelData(buildings, {}, points, 'keelung');
  assert.deepEqual(labels.features.map(f => f.properties.label_zh), ['甲\n≥6 層']);
});

test('真實資料：4 間廁所與誤標於壘球場內的 way/1520837769 為 minor，且 levels 仍為 null', () => {
  const data = JSON.parse(readFileSync('data/campus-buildings.geojson', 'utf8'));
  const minor = data.features.filter((f) => f.properties.kind === 'minor');
  assert.deepEqual(
    minor.map((f) => f.properties.osm_id).sort(),
    ['way/1519743828', 'way/1519743829', 'way/1519743830', 'way/1519743831', 'way/1520837769'],
  );
  for (const f of minor) assert.equal(f.properties.levels, null);
  for (const f of prepareBuildings({ features: minor }).features) assert.equal(f.properties.render_height_m, 0);
});

test('地下設施：underground_levels 為正整數才分 underground，高度仍依地上層數', () => {
  assert.equal(classifyBuilding({ levels: 4, underground_levels: 2 }), 'underground');
  assert.equal(renderHeightMeters({ levels: 4, underground_levels: 2 }), 4 * METERS_PER_LEVEL);
  assert.equal(classifyBuilding({ levels: 4, underground_levels: 0 }), 'verified');
  assert.equal(classifyBuilding({ levels: null, underground_levels: 2 }), 'unknown-default');
});

test('真實資料：空蝕水槽 underground_levels=2、地上 4 層；國際學舍為 5 層估計外形且不重複標籤', () => {
  const data = JSON.parse(readFileSync('data/campus-buildings.geojson', 'utf8'));
  const lab = data.features.find((f) => f.properties.osm_id === 'way/367832853').properties;
  assert.equal(lab.underground_levels, 2);
  assert.equal(lab.levels, 4);
  assert.equal(classifyBuilding(lab), 'underground');
  const dorm = data.features.filter((f) => f.properties.name_zh === '第五宿舍（國際學生宿舍）');
  assert.equal(dorm.length, 1);
  assert.equal(dorm[0].properties.levels, 5);
  assert.equal(dorm[0].properties.footprint_source, 'estimated');
  assert.equal(renderHeightMeters(dorm[0].properties), 5 * METERS_PER_LEVEL);
  const facilities = JSON.parse(readFileSync('data/campus-facilities.geojson', 'utf8'));
  const labels = buildingLabelData(data, facilities, [], 'keelung').features.filter((f) => f.properties.name_zh === '第五宿舍（國際學生宿舍）');
  assert.equal(labels.length, 1);
  assert.equal(labels[0].properties.facility, false);
});
