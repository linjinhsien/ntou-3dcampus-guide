import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

// 在暫存目錄以合成照片執行實際指令，不存取舊站或修改專案資料。
function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'ntou-pano-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = name => join(dir, name);
  const write = (name, data) => writeFileSync(path(name), JSON.stringify(data));
  mkdirSync(path('data'));
  mkdirSync(path('pano/source'), { recursive: true });
  write('data/spots.geojson', { features: [{ properties: { pos: 'p12', aliases: [], pano: {} }, geometry: null }] });
  write('data/links.json', { nodes: {}, edges: [] });
  write('data/campus-buildings.geojson', {});
  write('data/LICENSE-ODbL.md', '');
  write('gate0.json', {});
  const manifest = 'data/panorama-manifest.json';
  function run(script, args = [], expectedError) {
    const result = spawnSync(process.execPath, [resolve('scripts', script), ...args], {
      cwd: dir, encoding: 'utf8', env: { ...process.env, PANO_PREVIEW: '1' },
    });
    if (expectedError) {
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, expectedError);
    } else assert.equal(result.status, 0, result.stderr);
  }
  return {
    path, write,
    async build(background) {
      await sharp({ create: { width: 128, height: 64, channels: 3, background } }).jpeg().toFile(path('pano/source/p12.jpg'));
      run('build-panoramas.mjs');
      return JSON.parse(readFileSync(path(manifest))).items[0];
    },
    approve(item) {
      write(manifest, { items: [{ ...item, rights_holder: 'test', license_scope: 'test', masking_status: 'checked' }] });
    },
    prepare: (...args) => run('prepare-web-data.mjs', ...args),
  };
}

test('相同圖片保留審核，原圖變更撤銷授權與遮蔽審核', async t => {
  const f = fixture(t);
  f.approve(await f.build('red'));
  const same = await f.build('red');
  assert.equal(same.masking_status, 'checked');
  assert.equal(same.rights_holder, 'test');
  same.derivatives.thumb.sha256 = 'previously-reviewed-thumbnail';
  f.approve(same);
  const regenerated = await f.build('red');
  assert.equal(regenerated.masking_status, 'pending');
  assert.equal(regenerated.rights_holder, 'test');
  f.approve(regenerated);
  const changed = await f.build('blue');
  assert.equal(changed.masking_status, 'pending');
  assert.equal(changed.rights_holder, null);
  assert.equal(changed.license_scope, null);
});

test('發布模式忽略預覽設定，阻擋未授權或被替換的衍生圖', async t => {
  const f = fixture(t);
  const item = await f.build('red');
  const files = () => readdirSync(f.path('web/public/pano')).filter(name => name.endsWith('.webp'));
  f.prepare();
  assert.equal(files().length, 3);
  f.approve(item);
  f.prepare(['--release'], /G0-1/);
  assert.deepEqual(files(), []);
  f.write('gate0.json', { 'G0-1': { status: 'passed' }, 'G0-2': { status: 'passed' } });
  f.prepare(['--release']);
  assert.equal(files().length, 3);
  writeFileSync(f.path('pano/derived/p12-thumb.webp'), 'changed');
  f.prepare(['--release'], /checksum/);
  assert.deepEqual(files(), []);
});
