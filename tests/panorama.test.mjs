import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, publishablePositions, validateManifest } from '../scripts/lib/pano.mjs';
import { validateLinks } from '../scripts/lib/links.mjs';
import { hotspots } from '../web/src/bearing.js';

const derivatives = () => Object.fromEntries(Object.entries(LEVELS).map(([k, v]) => [k, { width: v.width, height: v.width / 2, bytes: 1000 }]));
const item = (over = {}) => ({ pos: 'a', source_url: 'https://x/a.jpg', source_sha256: 'h', year: 2019, device: 'd', rights_holder: 'r', license_scope: 's', masking_status: 'checked', derivatives: derivatives(), ...over });
const rules = (items, ids = ['a'], opts = { release: true }) => validateManifest({ items }, ids, opts).map((e) => e.rule);

test('素材規則各自會失敗', () => {
  assert.deepEqual(rules([item()]), []);
  assert.deepEqual(rules([item()], ['a', 'b']), ['missing-item']);
  const d = derivatives(); delete d['4k'];
  assert.deepEqual(rules([item({ derivatives: d })]), ['missing-4k']);
  assert.deepEqual(rules([item({ derivatives: { ...derivatives(), thumb: { width: 512, height: 512, bytes: 1 } } })]), ['ratio-thumb']);
  assert.deepEqual(rules([item({ derivatives: { ...derivatives(), '2k': { width: 2048, height: 1024, bytes: 500_000 } } })]), ['oversize-2k']);
  assert.deepEqual(rules([item({ rights_holder: null })]), ['missing-rights_holder']);
  assert.deepEqual(rules([item({ masking_status: 'pending' })]), ['masking-unchecked']);
});

test('Gate 0 未通過時不發布任何全景', () => {
  const manifest = { items: [item()] };
  const passed = { status: 'passed' };
  assert.deepEqual(publishablePositions(manifest, { 'G0-1': { status: 'pending' }, 'G0-2': passed }), []);
  assert.deepEqual(publishablePositions(manifest, { 'G0-1': passed, 'G0-2': passed }), ['a']);
  assert.deepEqual(publishablePositions({ items: [item({ masking_status: 'pending' })] }, { 'G0-1': passed, 'G0-2': passed }), []);
});

const spot = (pos, campus, coordinates) => ({ properties: { pos, campus }, geometry: { type: 'Point', coordinates } });
const spots = [spot('a', 'binhai', [121.78, 25.15]), spot('b', 'binhai', [121.78, 25.151]), spot('c', 'beining', [121.781, 25.15]), spot('m', 'matsu', [119.97, 26.21])];
const node = { northOffset: 90, calibration: '地標', calibrated_by: 'A', checked_by: 'B' };

test('連結規則與孤島', () => {
  const run = (edges, opts) => validateLinks({ nodes: {}, edges }, spots, opts).map((e) => e.rule);
  assert.deepEqual(run([['a', 'z']]), ['unknown-target']);
  assert.deepEqual(run([['a', 'a']]), ['self-loop']);
  assert.deepEqual(run([['a', 'b'], ['b', 'a']]), ['duplicate-edge']);
  assert.deepEqual(run([['a', 'm']]), ['cross-region']);
  const nodes = Object.fromEntries(spots.map((s) => [s.properties.pos, node]));
  const islands = validateLinks({ nodes, edges: [['a', 'b']] }, spots, { release: true });
  assert.deepEqual(islands.map((e) => e.rule), ['disconnected']);
  assert.match(islands[0].detail, /\[a,b\] \[c\]/);
});

test('熱點 yaw = 方位角 - northOffset', () => {
  const [north] = hotspots({ nodes: { a: node }, edges: [['a', 'b']] }, spots, 'a');
  assert.equal(north.pos, 'b');
  assert.equal(Math.round(north.yaw), 270);
  assert.deepEqual(hotspots({ nodes: {}, edges: [['a', 'b']] }, spots, 'a'), []);
});

test('northOffset 只允許 [0, 360) 的有限數值', () => {
  const errors = northOffset => validateLinks({ nodes: { a: { ...node, northOffset } }, edges: [] }, spots);
  for (const angle of [0, 359.999]) assert.deepEqual(errors(angle), []);
  for (const angle of [-1, 360, 361, NaN, Infinity, '90', null]) {
    assert.deepEqual(errors(angle), [{ rule: 'invalid-north-offset', detail: 'a' }]);
  }
});
