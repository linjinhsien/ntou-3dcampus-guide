import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sanitizeSpotsForPublicBuild } from '../scripts/export-public-spots.mjs';

const read = path => JSON.parse(readFileSync(path));
const spots = read('data/spots.geojson');
const buildings = read('data/campus-buildings.geojson');
const drafts = read('tools/locator/drafts.json');

test('本機雙語稿對應 22 個基隆、8 個馬祖景點，來源完整，未核准不匯出', () => {
  const exported = sanitizeSpotsForPublicBuild(spots, buildings);
  let matsu = 0;
  for (const [pos, draft] of Object.entries(drafts)) {
    const spot = exported.features.find(f => f.properties.pos === pos).properties;
    if (spot.campus === 'matsu') matsu++;
    assert.ok(draft.zh && draft.en && draft.sources.length, pos);
    for (const url of draft.sources) assert.equal(new URL(url).protocol, 'https:');
    if (spot.desc_status !== 'approved') {
      assert.equal(spot.desc_zh, null);
      assert.equal(spot.desc_en, null);
    }
  }
  assert.equal(Object.keys(drafts).length, 30);
  assert.equal(matsu, 8);
});

test('樓層卡只顯示有來源且唯一對應的基隆建物', () => {
  const copy = structuredClone(buildings);
  const find = pos => sanitizeSpotsForPublicBuild(spots, copy).features
    .find(f => f.properties.pos === pos).properties.building;
  assert.equal(find('g03').levels, 6);
  assert.equal(find('p42').levels, 5);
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
});
