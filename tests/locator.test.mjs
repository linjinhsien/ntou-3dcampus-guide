import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { locatorServer } from '../tools/locator/server.mjs';

const place = { action: 'place', campus: 'matsu', pos: 'm02', coordinates: ['119.974530', '26.215540'],
  actor: 'alice', source: 'manual-survey', note: '測試用定位依據' };

async function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'locator-'));
  mkdirSync(join(dir, 'data'));
  const file = join(dir, 'data/spots.geojson');
  const data = JSON.parse(readFileSync('data/spots.geojson'));
  const spot = data.features.find(f => f.properties.pos === place.pos);
  spot.geometry = null;
  Object.assign(spot.properties, { coord_status: 'missing', coord_by: null, coord_source: null,
    coord_checked_by: null, coord_note: null });
  writeFileSync(file, JSON.stringify(data));
  const server = locatorServer(dir);
  t.after(() => {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  });
  await once(server, 'listening');
  assert.equal(server.address().address, '127.0.0.1');
  const origin = 'http://127.0.0.1:' + server.address().port;
  const url = origin + '/spots';
  const { revision } = await (await fetch(url)).json();
  const post = (body, from = origin) => fetch(url, { method: 'POST',
    headers: { origin: from, 'content-type': 'application/json' },
    body: JSON.stringify({ revision, ...place, ...body }) });
  return { post, dir, read: () => readFileSync(file, 'utf8') };
}

test('只綁定本機，拒絕跨站與過期寫入，保留原檔並要求獨立複核', async t => {
  const { post, read, dir } = await fixture(t);
  const before = read();
  assert.equal((await post({}, 'https://example.invalid')).status, 403);
  const placed = await (await post({})).json();
  const backup = join(dir, '.cache');
  assert.equal(readFileSync(join(backup, readdirSync(backup)[0]), 'utf8'), before);
  const saved = read();
  assert.match((await (await post({})).json()).error, /更新/);
  const verify = { action: 'verify', revision: placed.revision };
  assert.match((await (await post({ ...verify, actor: ' alice ' })).json()).error, /同一人/);
  assert.equal(read(), saved);
  const verified = await (await post({ ...verify, actor: 'bob' })).json();
  const p = verified.features.find(f => f.properties.pos === place.pos).properties;
  assert.equal(p.coord_status, 'verified');
  assert.equal(p.coord_checked_by, 'bob');
});

for (const [coordinates, reason] of [
  [['121.772481', '25.150825'], /超出 matsu 校區邊界/],
  [['119.950000', '26.160000'], /南竿/],
]) {
  test('拒絕' + reason.source + '，不改原檔', async t => {
    const { post, read } = await fixture(t);
    const before = read();
    const response = await post({ coordinates });
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, reason);
    assert.equal(read(), before);
  });
}
