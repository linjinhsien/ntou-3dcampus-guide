import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runReview } from '../scripts/review-spots.mjs';

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'ntou-review-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, 'spots.geojson');
  const data = JSON.parse(readFileSync('data/spots.geojson'));
  const spot = data.features.find(f => f.properties.pos === 'm02');
  spot.geometry = null;
  Object.assign(spot.properties, {
    coord_status: 'missing', coord_source: null, coord_by: null, coord_checked_by: null, coord_note: null,
  });
  writeFileSync(path, JSON.stringify(data));
  return path;
}

const point = ['matsu', 'm02', '119.974530', '26.215540'];
const place = ['place', ...point, 'alice', 'manual-survey', '測試定位依據'];
const verify = ['verify', ...point, 'bob'];

test('校區清單只讀，涵蓋 26/31/12/8 個全景來源', t => {
  const path = fixture(t);
  const before = readFileSync(path, 'utf8');
  for (const [campus, count] of Object.entries({ xiangfeng: 26, beining: 31, binhai: 12, matsu: 8 })) {
    const rows = runReview(path, ['list', campus]).split('\n');
    assert.equal(rows.length, count);
    assert.ok(rows.every(row => row.split('\t').at(-1).startsWith('https://') || row.split('\t').at(-1).startsWith('/')));
  }
  assert.equal(readFileSync(path, 'utf8'), before);
});

test('人工定位、獨立複核，重新定位撤銷舊複核', t => {
  const path = fixture(t);
  const read = () => JSON.parse(readFileSync(path)).features;
  const before = read();
  assert.match(runReview(path, place), /placed/);
  assert.match(runReview(path, ['list', 'matsu']), /119\.974530, 26\.215540/);
  assert.match(runReview(path, verify), /verified/);
  const spot = () => read().find(f => f.properties.pos === 'm02');
  assert.equal(spot().properties.coord_checked_by, 'bob');
  runReview(path, place);
  assert.equal(spot().properties.coord_checked_by, null);
  assert.equal(spot().properties.coord_status, 'placed');
  const others = f => f.properties.pos !== 'm02';
  assert.deepEqual(read().filter(others), before.filter(others));
});

test('拒絕跳過定位、錯校區、低精度、越界、自審及過期座標，不寫入失敗結果', t => {
  const path = fixture(t);
  function reject(args, pattern) {
    const before = readFileSync(path, 'utf8');
    assert.throws(() => runReview(path, args), pattern);
    assert.equal(readFileSync(path, 'utf8'), before);
  }
  reject(verify, /placed/);
  reject(place.with(1, 'binhai'), /找不到景點/);
  reject(place.with(3, '119.97'), /六位/);
  reject(place.with(4, '26.160000'), /geometry.coordinates/);
  reject(place.with(6, 'overpass-candidate'), /coord_source/);
  reject(place.with(7, ' '), /coord_note/);
  runReview(path, place);
  reject(verify.with(5, 'alice'), /同一人/);
  reject(verify.with(3, '119.974531'), /不符/);
});
