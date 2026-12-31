import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { searchSpots } from '../web/src/search.js';

const spots = JSON.parse(readFileSync('data/spots.geojson', 'utf8')).features;
const hits = (q) => searchSpots(spots, q).map((f) => f.properties.pos);
const sample = (list, n) => Array.from({ length: n }, (_, i) => list[Math.floor((i * list.length) / n)]);

test('AC4：中文名、英文名、別名各 10 筆', () => {
  for (const { properties: p } of sample(spots, 10)) {
    assert.ok(hits(p.name_zh).includes(p.pos), p.name_zh);
    assert.ok(hits(p.name_en.toUpperCase()).includes(p.pos), p.name_en);
  }
  for (const { properties: p } of sample(spots.filter((f) => f.properties.aliases.length), 10)) {
    assert.ok(hits(p.aliases[0]).includes(p.pos), p.aliases[0]);
  }
});

test('全形輸入與空白查詢', () => {
  assert.deepEqual(hits('　'), []);
  const p = spots[0].properties;
  const fullWidth = p.name_en.replace(/[!-~]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0xfee0));
  assert.ok(hits(fullWidth).includes(p.pos));
});

test('祥豐校區院所別名可命中綜合一館與生命科學院', () => {
  for (const q of ['應用地球科學所', '應用地球科學研究所', '地球科學研究所', '海洋資源研究所', '海洋事務與資源管理研究所']) {
    assert.ok(hits(q).includes('p09'), q);
  }
  for (const q of ['水產養殖學系', '海洋中心']) {
    assert.ok(hits(q).includes('p11'), q);
  }
});
