import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import {
  PRODUCTION_ALLOWED, DEV_ALLOWED, isAllowed, classify, buildReport,
  renderThirdParty, findRuntimeImports,
} from '../scripts/license-check.mjs';

// ---- (a) 假資料 ----
const fakeLock = (extra = {}) => ({
  packages: {
    '': { name: 'fake', devDependencies: { app: '^1.0.0', tool: '^1.0.0' } },
    'node_modules/app': { version: '1.0.0', license: 'MIT', dependencies: { lib: '^1' } },
    'node_modules/lib': { version: '2.0.0', license: 'ISC' },
    'node_modules/tool': { version: '3.0.0', license: 'MPL-2.0' },
    ...extra,
  },
});
const pkgJsonOf = map => name => (name in map ? { license: map[name] } : null);

test('isAllowed：單一授權、AND、OR 與括號', () => {
  const allow = new Set(['MIT', 'ISC', 'Apache-2.0']);
  assert.equal(isAllowed('MIT', allow), true);
  assert.equal(isAllowed('GPL-3.0-only', allow), false);
  assert.equal(isAllowed('(MIT OR GPL-3.0-only)', allow), true);
  assert.equal(isAllowed('MIT AND GPL-3.0-only', allow), false, 'AND 需全部允許');
  assert.equal(isAllowed('MIT AND (ISC OR GPL-2.0-only)', allow), true);
  assert.equal(isAllowed('', allow), false);
  assert.equal(isAllowed(undefined, allow), false);
  assert.equal(isAllowed('SEE LICENSE IN LICENSE.txt', allow), false);
});

test('classify：production 取自 runtime 根的遞移閉包，其餘為 dev', () => {
  const rows = classify(fakeLock(), ['app'], pkgJsonOf({ app: 'MIT', lib: 'ISC', tool: 'MPL-2.0' }));
  const by = Object.fromEntries(rows.map(r => [r.name, r]));
  assert.equal(by.app.scope, 'production');
  assert.equal(by.lib.scope, 'production');
  assert.equal(by.tool.scope, 'dev');
});

test('buildReport：允許、不允許、缺授權欄位', () => {
  const ok = buildReport(fakeLock(), ['app'], pkgJsonOf({ app: 'MIT', lib: 'ISC', tool: 'MPL-2.0' }));
  assert.deepEqual(ok.violations, []);

  // 不允許：production 套件為 GPL
  const gpl = buildReport(fakeLock(), ['app'], pkgJsonOf({ app: 'MIT', lib: 'GPL-3.0-only', tool: 'MIT' }));
  assert.equal(gpl.violations.length, 1);
  assert.equal(gpl.violations[0].name, 'lib');
  assert.match(gpl.violations[0].reason, /不在允許清單/);

  // production 不接受 dev 才允許的 MPL-2.0
  const mpl = buildReport(fakeLock(), ['app'], pkgJsonOf({ app: 'MPL-2.0', lib: 'ISC', tool: 'MPL-2.0' }));
  assert.equal(mpl.violations.map(v => v.name).join(), 'app');

  // 缺授權欄位（package.json 與 lock 都沒有）
  const lock = fakeLock({ 'node_modules/nolic': { version: '0.0.1' } });
  lock.packages['node_modules/app'].dependencies.nolic = '*';
  const miss = buildReport(lock, ['app'], pkgJsonOf({ app: 'MIT', lib: 'ISC', tool: 'MIT', nolic: undefined }));
  assert.ok(miss.violations.some(v => v.name === 'nolic' && /缺授權/.test(v.reason)));
});

test('buildReport：node_modules 沒安裝時退回 lock 的 license 並標示來源', () => {
  const r = buildReport(fakeLock(), ['app'], () => null);
  assert.ok(r.rows.every(x => x.source === 'lock'));
  assert.deepEqual(r.violations, []);
});

test('production 允許清單不含 copyleft；dev 另允許 MPL-2.0 與 LGPL-3.0-or-later', () => {
  for (const l of ['MPL-2.0', 'LGPL-3.0-or-later', 'GPL-3.0-only', 'AGPL-3.0-only']) {
    assert.ok(!PRODUCTION_ALLOWED.has(l), l);
  }
  assert.ok(DEV_ALLOWED.has('MPL-2.0') && DEV_ALLOWED.has('LGPL-3.0-or-later'));
  for (const l of PRODUCTION_ALLOWED) assert.ok(DEV_ALLOWED.has(l));
});

// ---- (b) 對 repo 實際依賴 ----
const roots = findRuntimeImports();
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
const real = buildReport(lock, roots);

test('findRuntimeImports 由 web/src 找出實際打包的套件根', () => {
  for (const n of ['maplibre-gl', '@photo-sphere-viewer/core']) assert.ok(roots.includes(n), n);
  assert.ok(!roots.includes('sharp'));
});

test('repo：production 依賴全部有授權紀錄且在允許清單內（AC1）', () => {
  const prod = real.rows.filter(r => r.scope === 'production');
  assert.ok(prod.length >= 20, `production 套件數異常：${prod.length}`);
  for (const r of prod) {
    assert.ok(r.license, `${r.name} 缺授權`);
    assert.ok(isAllowed(r.license, PRODUCTION_ALLOWED), `${r.name} ${r.license}`);
  }
  assert.deepEqual(real.violations, []);
});

test('repo：sharp 與 @img/* 只屬 dev，不在 production', () => {
  const prodNames = real.rows.filter(r => r.scope === 'production').map(r => r.name);
  assert.ok(prodNames.includes('three'));
  assert.ok(!prodNames.some(n => n === 'sharp' || n.startsWith('@img/')));
  assert.ok(real.rows.some(r => r.name.startsWith('@img/sharp-libvips-') && r.scope === 'dev'));
});

test('repo：web/ 與 vite.config.mjs 不引用 sharp（建置期工具不進發布產出）', () => {
  const files = ['vite.config.mjs', 'web/index.html', ...['bearing', 'campus', 'i18n', 'main', 'map', 'pano', 'search'].map(n => `web/src/${n}.js`)];
  for (const f of files) assert.ok(!/sharp|libvips/i.test(readFileSync(f, 'utf8')), f);
});

// ---- (c) 文件不得過期 ----
test('THIRD_PARTY_LICENSES.md 與腳本重新產生的結果一致', () => {
  assert.ok(existsSync('docs/compliance/THIRD_PARTY_LICENSES.md'));
  assert.equal(readFileSync('docs/compliance/THIRD_PARTY_LICENSES.md', 'utf8'), renderThirdParty(real));
});

test('THIRD_PARTY_LICENSES.md 在無 node_modules（僅 lockfile）時輸出完全一致', () => {
  const lockOnly = buildReport(lock, roots, () => null);
  assert.equal(renderThirdParty(lockOnly), renderThirdParty(real));
  assert.equal(renderThirdParty(lockOnly), readFileSync('docs/compliance/THIRD_PARTY_LICENSES.md', 'utf8'));
});

test('CLI：實際依賴通過（exit 0）；--write 之外不改檔', () => {
  const r = spawnSync('node', ['scripts/license-check.mjs'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.match(r.stdout, /production/);
  assert.match(r.stdout, /maplibre-gl/);
});

test('renderThirdParty 只列 production，且輸出決定性（無時間戳）', () => {
  const md = renderThirdParty(real);
  assert.equal(md, renderThirdParty(real));
  assert.match(md, /\| maplibre-gl \| 5\./);
  assert.ok(!/\| sharp \|/.test(md));
  assert.ok(!/20\d\d-\d\d-\d\d/.test(md.split('\n').filter(l => l.startsWith('|')).join('\n')));
});
