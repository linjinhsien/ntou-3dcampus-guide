import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sanitizeSpotsForPublicBuild } from '../scripts/export-public-spots.mjs';

const read = path => JSON.parse(readFileSync(path));
const spots = read('data/spots.geojson');
const buildings = read('data/campus-buildings.geojson');
const drafts = read('tools/locator/drafts.json');

const BAD_ZH = /missing|Felo|待確認|本文不做推測|故不在此推定|不作推測|不推定|查不到|未載明|候選為|中信心|床位不適用/i;
const BAD_EN = /missing|pending confirmation|left blank|tentatively matched|not verified|not inferred|not applicable|no verified|could not be verified|none are claimed|none are given|medium-confidence/i;

test('30 筆雙語草稿已同步至 spots.geojson 為 draft、符合文案規範，且未核准不匯出', () => {
  const exported = sanitizeSpotsForPublicBuild(spots, buildings);
  const statusCount = { missing: 0, draft: 0, approved: 0 };
  for (const f of spots.features) statusCount[f.properties.desc_status]++;
  assert.deepEqual(statusCount, { missing: 39, draft: 38, approved: 0 });

  let matsu = 0;
  for (const [pos, draft] of Object.entries(drafts)) {
    const rawSpot = spots.features.find(f => f.properties.pos === pos).properties;
    const pubSpot = exported.features.find(f => f.properties.pos === pos).properties;
    if (rawSpot.campus === 'matsu') matsu++;
    assert.ok(draft.zh && draft.en && draft.sources.length, pos);
    assert.equal(rawSpot.desc_status, 'draft', pos);
    assert.equal(rawSpot.desc_zh, draft.zh, pos);
    assert.equal(rawSpot.desc_en, draft.en, pos);
    assert.deepEqual(rawSpot.desc_sources.map(s => s.url), draft.sources, pos);
    for (const s of rawSpot.desc_sources) {
      assert.equal(new URL(s.url).protocol, 'https:', pos);
      assert.match(s.checked_on, /^\d{4}-\d{2}-\d{2}$/, pos);
    }
    assert.ok(draft.zh.length >= 50 && draft.zh.length <= 220, `${pos} zh=${draft.zh.length}`);
    const enWords = draft.en.trim().split(/\s+/).length;
    assert.ok(enWords >= 35 && enWords <= 160, `${pos} en=${enWords}`);
    assert.doesNotMatch(draft.zh, BAD_ZH, `${pos} zh meta term`);
    assert.doesNotMatch(draft.en, BAD_EN, `${pos} en meta term`);
    assert.equal(pubSpot.desc_zh, null, pos);
    assert.equal(pubSpot.desc_en, null, pos);
  }
  assert.equal(Object.keys(drafts).length, 30);
  assert.equal(matsu, 8);
  assert.equal(exported.features.filter(f => f.properties.desc_zh || f.properties.desc_en).length, 0);
});

test('樓層卡採嚴格雙向 1 對 1 對應（18 筆）並拒絕多景點共用同一棟建物', () => {
  const exported = sanitizeSpotsForPublicBuild(spots, buildings);
  const withBuilding = exported.features.filter(f => f.properties.building !== null);
  assert.equal(withBuilding.length, 18);

  const get = pos => exported.features.find(f => f.properties.pos === pos).properties.building;
  // 精確同名
  assert.equal(get('g03').levels, 6);
  assert.equal(get('p42').levels, 5);
  assert.equal(get('p21').levels, 4);
  // 雙向唯一別名
  assert.equal(get('p24').levels, 7);
  assert.equal(get('p33').levels, 7);
  assert.equal(get('p01').levels, 5);
  // 綜合一館：官方清潔分區表列「一至四樓」並有 401 室（medium，見 docs/fact-check/patch-b2.md）
  assert.equal(get('p09').levels, 4);

  const copy = structuredClone(buildings);
  const find = pos => sanitizeSpotsForPublicBuild(spots, copy).features
    .find(f => f.properties.pos === pos).properties.building;
  // 海事大樓同時對應 p04 / p53 / p56，填入樓層後仍不得誤配
  const maritime = copy.features.find(f => f.properties.osm_id === 'way/367832837');
  maritime.properties.levels = 6;
  maritime.properties.levels_source_url = 'https://ga.ntou.edu.tw/';
  assert.equal(find('p04'), null);
  assert.equal(find('p53'), null);
  assert.equal(find('p56'), null);

  const lab = copy.features.find(f => f.properties.osm_id === 'way/367832853');
  lab.properties.levels = null;
  assert.equal(find('p62'), null);
  const ivy = copy.features.find(f => f.properties.osm_id === 'way/367681570');
  copy.features.push(structuredClone(ivy));
  assert.equal(find('g03'), null);
  copy.features.pop();
  ivy.properties.levels_source_url = null;
  assert.equal(find('g03'), null);
  ivy.properties.levels_source_url = 'https://example.org/';
  ivy.properties.name_zh = '正門';
  assert.equal(find('m02'), null);
  const faculty = copy.features.find(f => f.properties.osm_id === 'way/238452371');
  faculty.properties.levels = 2;
  faculty.properties.levels_source_url = 'https://matsu.ntou.edu.tw/';
  assert.deepEqual(find('m08'), { levels: 2, source: 'https://matsu.ntou.edu.tw/' });
});
