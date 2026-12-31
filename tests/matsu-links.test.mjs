import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { edgeEnds, validateLinks } from '../scripts/lib/links.mjs';

const spots = JSON.parse(readFileSync('data/spots.geojson', 'utf8')).features;
const links = JSON.parse(readFileSync('data/links.json', 'utf8'));
const region = (campus) => (campus === 'matsu' ? 'matsu' : 'keelung');

test('真實 links.json 與 spots.geojson 的跨區邊數為 0', () => {
  const campusByPos = new Map(spots.map((f) => [f.properties.pos, region(f.properties.campus)]));
  const crossRegionEdges = links.edges.filter((edge) => {
    const [a, b] = edgeEnds(edge);
    return campusByPos.has(a) && campusByPos.has(b) && campusByPos.get(a) !== campusByPos.get(b);
  });
  assert.equal(crossRegionEdges.length, 0);

  const errors = validateLinks(links, spots);
  assert.deepEqual(errors.filter((e) => e.rule === 'cross-region'), []);
});

test('注入跨區邊 [p01, m02] 時 validateLinks 回報 cross-region 錯誤', () => {
  const mutated = { ...links, edges: [...links.edges, ['p01', 'm02']] };
  const errors = validateLinks(mutated, spots);
  const crossErrors = errors.filter((e) => e.rule === 'cross-region');
  assert.deepEqual(crossErrors, [{ rule: 'cross-region', detail: 'm02~p01' }]);
});
