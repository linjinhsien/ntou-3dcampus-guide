// 專案負責人提供的樓層資料（2026-12-31）。確切數字記為 survey，「≥」下限不得當成總樓層。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const buildings = JSON.parse(readFileSync('data/campus-buildings.geojson', 'utf8')).features;
const byId = new Map(buildings.map((f) => [f.properties.osm_id, f.properties]));
const DOC = readFileSync('docs/fact-check/building-levels-user-input.md', 'utf8');

// 確切樓層（地上）。地下層另記於文件，不進 levels。
const EXACT = [
  ['way/367681569', '延平技術大樓', 11],
  ['way/367832853', '大型空蝕水槽實驗室', 4],
];
// 只有下限：levels 必須維持 null（不可把「≥6」當成「6」）。
const LOWER_BOUND_ONLY = [
  ['way/367832837', '海事大樓', 6],
  ['way/367681567', '商船學系系館', 6],
  ['way/1484287274', '綜合二館', 5],
  ['way/367681562', '綜合三館', 2],
  ['way/1488646510', '機械A館', 4],
  ['way/367681568', '機械B館和圖資處', 4],
];

test('確切樓層記為 survey，附日期，且與既有官方線索不矛盾', () => {
  for (const [id, name, levels] of EXACT) {
    const p = byId.get(id);
    assert.equal(p.name_zh, name, id);
    assert.equal(p.levels, levels, `${name} 地上樓層`);
    assert.equal(p.levels_source, 'survey', id);
    assert.match(p.levels_checked_on, /^\d{4}-\d{2}-\d{2}$/, id);
  }
});

test('圖書館既有的官方 5 層與使用者提供的 5F 一致，不被覆蓋', () => {
  const lib = byId.get('relation/20275576');
  assert.equal(lib.levels, 5);
  assert.equal(lib.levels_source, 'official');
});

test('綜合一館維持官方 medium 的 4 層（使用者提供的 ≥3 為下限，不矛盾）', () => {
  assert.equal(byId.get('way/367832839').levels, 4);
});

test('只有下限的建物 levels 維持 null，並在文件中記為下限', () => {
  for (const [id, name, min] of LOWER_BOUND_ONLY) {
    assert.equal(byId.get(id).levels, null, `${name} 不可把下限當成總樓層`);
    assert.ok(DOC.includes(name) && DOC.includes(`≥${min}`), `${name} ≥${min} 應記錄於文件`);
  }
});

test('每一筆 levels_source 為 survey 的建物，都要在來源說明文件中交代提供者', () => {
  const surveyed = buildings.filter((f) => f.properties.levels_source === 'survey');
  assert.ok(surveyed.length >= EXACT.length);
  for (const f of surveyed) {
    assert.ok(DOC.includes(f.properties.osm_id), `${f.properties.osm_id} 缺少來源說明`);
  }
  assert.match(DOC, /專案負責人/);
  assert.match(DOC, /未附官方來源/);
});

test('文件記錄地下層與連通結構，但不把它們寫進 levels', () => {
  assert.match(DOC, /B1/);
  assert.match(DOC, /B2/);
  assert.match(DOC, /輪機/);
  assert.match(DOC, /地下/);
});
