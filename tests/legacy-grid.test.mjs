import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateLinks } from '../scripts/lib/links.mjs';
import { parseGrids, checkDimensions, gridToGraph, components } from '../scripts/lib/legacy-grid.mjs';

const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const grid = read('data/source/legacy-grid.json');
const cand = read('data/source/legacy-grid-candidate-edges.json');
const spots = read('data/spots.geojson').features;
const spotsOf = (campus) => spots.filter((f) => f.properties.campus === campus);
const CAMPUSES = ['xiangfeng', 'beining', 'binhai', 'matsu'];

// 實測結果（來源 map.js SHA-256 見 legacy-grid.json）
const EXPECTED_COMPONENTS = {
  xiangfeng: 1,
  beining: 1,
  binhai: [['p39', 'p43', 'p44', 'p45', 'p46', 'p47', 'p48'], ['p40', 'p41'], ['p42', 'p61', 'p62']],
  matsu: [['m02', 'm03', 'm08', 'm09', 'm10', 'm13', 'm14'], ['m26']],
};
// 已知差異：舊格網 sea_school 內的 g02 屬 spots 的 xiangfeng，被排除於 beining 節點。
const KNOWN_DIFF = { xiangfeng: { missing: [], extra: [] }, beining: { missing: [], extra: [] }, binhai: { missing: [], extra: [] }, matsu: { missing: [], extra: [] } };

const links = { nodes: {}, edges: [] };
const disconnected = (errs) => errs.filter((e) => e.rule === 'disconnected');

test('legacy-grid.json 有來源 URL、日期、SHA-256，且不含原始碼', () => {
  assert.match(grid.source.url, /^https:\/\/3dcampusguide\.ntou\.edu\.tw\/web720\/map\.js$/);
  assert.match(grid.source.downloadedAt, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(grid.source.sha256, /^[0-9a-f]{64}$/);
  assert.doesNotMatch(JSON.stringify(grid), /function|document\.querySelector/);
  for (const c of CAMPUSES) assert.ok(grid.campuses[c].nodes.length > 0);
});

test('節點集合與 spots.geojson 同校區 pos 集合的差異等於已知差異', () => {
  for (const c of CAMPUSES) {
    const a = new Set(grid.campuses[c].nodes);
    const b = new Set(spotsOf(c).map((f) => f.properties.pos));
    const missing = [...b].filter((p) => !a.has(p)).sort();
    const extra = [...a].filter((p) => !b.has(p)).sort();
    assert.deepEqual({ missing, extra }, KNOWN_DIFF[c], c);
  }
  assert.deepEqual(grid.exclusions.beining.map((e) => e.pos), ['g02']);
});

test('邊的端點都是該校區節點，無自環、無重複', () => {
  for (const c of CAMPUSES) {
    const nodes = new Set(grid.campuses[c].nodes);
    const seen = new Set();
    for (const [a, b] of grid.campuses[c].edges) {
      assert.ok(nodes.has(a) && nodes.has(b), `${c} ${a}-${b}`);
      assert.notEqual(a, b);
      const id = [a, b].sort().join('~');
      assert.ok(!seen.has(id), `dup ${id}`);
      seen.add(id);
    }
  }
});

test('validateLinks（release）對各校區真實鄰接：binhai 3 元件、matsu 2 元件，其餘連通', () => {
  for (const c of CAMPUSES) {
    const edges = grid.campuses[c].edges;
    const errs = disconnected(validateLinks({ nodes: {}, edges }, spotsOf(c), { release: true }));
    const exp = EXPECTED_COMPONENTS[c];
    if (typeof exp === 'number') { assert.equal(errs.length, 0, `${c} 應連通`); continue; }
    assert.equal(errs.length, 1, c);
    const listed = [...errs[0].detail.matchAll(/\[([^\]]*)\]/g)].map((m) => m[1].split(',').sort());
    assert.deepEqual(listed.sort((x, y) => x[0].localeCompare(y[0])), exp, c);
    assert.deepEqual(components(grid.campuses[c].nodes, edges), exp);
  }
});

test('validateLinks（release）對基隆區整體（無跨校區邊）與馬祖回報 disconnected', () => {
  const keelungSpots = spots.filter((f) => f.properties.campus !== 'matsu');
  const keelungEdges = ['xiangfeng', 'beining', 'binhai'].flatMap((c) => grid.campuses[c].edges);
  const k = disconnected(validateLinks({ nodes: {}, edges: keelungEdges }, keelungSpots, { release: true }));
  assert.equal(k.length, 1);
  assert.equal([...k[0].detail.matchAll(/\[/g)].length, 5); // 1 + 1 + 3
  const m = disconnected(validateLinks({ nodes: {}, edges: grid.campuses.matsu.edges }, spotsOf('matsu'), { release: true }));
  assert.equal(m.length, 1);
  assert.equal([...m[0].detail.matchAll(/\[/g)].length, 2);
});

test('反例：補上孤島間的一條邊後，binhai 變成 2 元件', () => {
  const edges = [...grid.campuses.binhai.edges, ['p40', 'p48']];
  const errs = disconnected(validateLinks({ nodes: {}, edges }, spotsOf('binhai'), { release: true }));
  assert.equal([...errs[0].detail.matchAll(/\[/g)].length, 2);
});

test('候選連線：標示 reference-only、端點存在、無自環、無重複，且確實連接不同元件', () => {
  assert.equal(cand.status, 'reference-only');
  for (const c of CAMPUSES) {
    const nodes = new Set(grid.campuses[c].nodes);
    const comps = components(grid.campuses[c].nodes, grid.campuses[c].edges);
    const seen = new Set();
    for (const item of cand.candidates[c]) {
      assert.equal(item.status, 'reference-only');
      const [a, b] = item.edge;
      assert.ok(nodes.has(a) && nodes.has(b), `${c} ${a}-${b}`);
      assert.notEqual(a, b);
      const id = [a, b].sort().join('~');
      assert.ok(!seen.has(id), `dup ${id}`);
      seen.add(id);
      assert.notEqual(comps.findIndex((x) => x.includes(a)), comps.findIndex((x) => x.includes(b)));
    }
  }
  assert.equal(cand.candidates.binhai.length, 3);
  assert.equal(cand.candidates.matsu.length, 1);
  assert.equal(cand.candidates.xiangfeng.length, 0);
});

test('候選連線加入後，validateLinks 對 binhai / matsu 不再 disconnected', () => {
  for (const c of ['binhai', 'matsu']) {
    const edges = [...grid.campuses[c].edges, ...cand.candidates[c].map((x) => x.edge)];
    assert.equal(disconnected(validateLinks({ nodes: {}, edges }, spotsOf(c), { release: true })).length, 0, c);
  }
});

test('解析器：尺寸不符會被偵測；斜向相鄰會改變元件數（敏感度）', () => {
  const src = 'var floor_x = {\n width: 3,\n height: 1,\n map:[\n ["a","b"]\n ],\n};';
  assert.ok(checkDimensions(parseGrids(src)).length > 0);
  const rows = [['a', ''], ['', 'b']];
  const o = gridToGraph(rows); const d = gridToGraph(rows, { diagonal: true });
  assert.equal(components(o.nodes, o.edges).length, 2);
  assert.equal(components(d.nodes, d.edges).length, 1);
});

test('links.json 與 repo 內不含原始 map.js', () => {
  assert.throws(() => readFileSync(new URL('../data/source/map.js', import.meta.url)));
  assert.ok(!JSON.stringify(read('data/links.json')).includes('legacy-grid'));
});
