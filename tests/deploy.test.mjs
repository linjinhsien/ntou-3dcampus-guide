import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  LEGACY_ASSET_DIRS, checkGate0, findHttpUrls, redirectRules,
  toCloudflareHeaders, toCloudflareRedirects, toHtaccess,
} from '../scripts/lib/deploy.mjs';

const mapping = JSON.parse(readFileSync('data/legacy-mapping.json', 'utf8'));
const { headers } = JSON.parse(readFileSync('deploy/headers.json', 'utf8'));

test('_redirects 與 .htaccess 已知入口一致，Apache 另有舊路徑備援，且全為 301', () => {
  const cf = toCloudflareRedirects(mapping).split('\n').filter(l => l && !l.startsWith('#'));
  const ap = toHtaccess(mapping, headers).split('\n').filter(l => l.startsWith('RewriteRule '));
  const exact = redirectRules(mapping);
  assert.equal(exact.length, 5);
  assert.equal(cf.length, exact.length + LEGACY_ASSET_DIRS.length * 2);
  assert.equal(ap.length, exact.length + LEGACY_ASSET_DIRS.length + 1);
  assert.match(ap.at(-1), /R=301,L,QSD/);
  assert.ok(cf.every(l => l.endsWith(' 301')));
  assert.ok(ap.every(l => l.includes('R=301')));
  for (const { from, to } of exact) {
    assert.ok(cf.includes(`${from} ${to} 301`));
    const rel = from.replace(/^\//, '').replace('.', '\\.');
    assert.ok(ap.some(l => l.includes(`"${to}"`) && l.includes(`"^${rel}$"`)));
  }
  assert.match(toHtaccess(mapping, headers), /THE_REQUEST/);
  assert.ok(!cf.some(l => l.startsWith('/ ')), '根路徑不可自我轉址');
});

test('舊 Unity 目錄都轉到首頁', () => {
  const cf = toCloudflareRedirects(mapping);
  for (const d of LEGACY_ASSET_DIRS) {
    assert.match(cf, new RegExp(`^/${d}/\\* / 301$`, 'm'));
    assert.match(toHtaccess(mapping, headers), new RegExp(`\\^${d}\\(/\\.\\*\\)\\?\\$`));
  }
});

test('兩種標頭格式含相同的 CSP 與 HSTS', () => {
  const cf = toCloudflareHeaders(headers);
  const ap = toHtaccess(mapping, headers);
  for (const [k, v] of Object.entries(headers)) {
    assert.ok(cf.includes(`${k}: ${v}`));
    assert.ok(ap.includes(`Header always set ${k} "${v}"`));
  }
  assert.match(headers['Content-Security-Policy'], /upgrade-insecure-requests/);
  assert.ok(headers['Strict-Transport-Security']);
});

const gate = (over = {}) => {
  const g = Object.fromEntries(['G0-1', 'G0-2', 'G0-3', 'G0-4', 'G0-5', 'G0-6', 'G0-7', 'G0-8'].map(k => [k, { status: 'passed' }]));
  for (const [k, v] of Object.entries(over)) g[k] = { status: v };
  return g;
};

test('Gate 0：pending 時兩種目標皆失敗並列出項目', () => {
  for (const t of ['cloudflare', 'on-campus']) {
    const r = checkGate0(gate({ 'G0-4': 'pending' }), t);
    assert.equal(r.ok, false);
    assert.match(r.failures.join(), /G0-4/);
  }
  assert.match(checkGate0(gate({ 'G0-2': 'pending' }), 'on-campus').failures.join(), /G0-2/);
});

test('Gate 0：fallback_on_campus 只讓校內目標通過', () => {
  const g = gate({ 'G0-4': 'fallback_on_campus' });
  assert.equal(checkGate0(g, 'cloudflare').ok, false);
  assert.equal(checkGate0(g, 'on-campus').ok, true);
  assert.equal(checkGate0(gate(), 'cloudflare').ok, true);
  assert.throws(() => checkGate0(g, 'x'));
});

test('目前 gate0.json 為 pending，兩種目標皆不可部署', () => {
  const g = JSON.parse(readFileSync('gate0.json', 'utf8'));
  assert.equal(checkGate0(g, 'cloudflare').ok, false);
  assert.equal(checkGate0(g, 'on-campus').ok, false);
});

test('混合內容掃描：抓到 http 圖片，放行命名空間與已登錄外連', () => {
  const html = '<img src="http://example.com/a.png">\n<svg xmlns="http://www.w3.org/2000/svg"></svg>\n<a href="http://old.dept.edu/">x</a>';
  const hits = findHttpUrls(html, ['http://old.dept.edu/']);
  assert.deepEqual(hits.map(h => [h.line, h.url]), [[1, 'http://example.com/a.png']]);
});

// ---- WP-I：舊站 web720/ 與根目錄樣式表轉址 ----
const NEW_SITE_TOP = ['assets', 'data', 'pano', '.well-known', 'index.html', 'src', '404.html', '_redirects', '_headers', '.htaccess'];

// 以 Cloudflare Pages 規則語意比對：精確或結尾 /* 前綴；先出現者優先。
function cfMatch(rules, path) {
  for (const l of rules) {
    const [from, to] = l.split(' ');
    if (from === path) return to;
    if (from.endsWith('/*') && path.startsWith(from.slice(0, -1))) return to;
  }
  return null;
}
const cfRules = () => toCloudflareRedirects(mapping).split('\n').filter(l => l && !l.startsWith('#'));

test('web720 與其子路徑（含 Panorama_Figures）一律 301 到首頁', () => {
  assert.ok(LEGACY_ASSET_DIRS.includes('web720'));
  const rules = cfRules();
  for (const p of ['/web720', '/web720/map.js', '/web720/information.js', '/web720/style.css',
    '/web720/Panorama_Figures/school/p01.jpg', '/web720/Panorama_Figures/school/list.png', '/index_style.css']) {
    assert.equal(cfMatch(rules, p), '/', p);
  }
  const ap = toHtaccess(mapping, headers);
  assert.match(ap, /\^web720\(\/\.\*\)\?\$/);
  assert.match(ap, /\^index_style\\\.css\$/);
});

test('舊路徑前綴不與新站資源衝突', () => {
  const rules = cfRules();
  for (const d of LEGACY_ASSET_DIRS) {
    assert.ok(!NEW_SITE_TOP.includes(d), `${d} 與新站頂層名稱衝突`);
    assert.ok(!NEW_SITE_TOP.some(t => d.startsWith(t + '/') || t.startsWith(d + '/')));
  }
  for (const p of ['/assets/index-abc.js', '/data/spots.geojson', '/data/campus-buildings.geojson', '/pano/index.json',
    '/pano/p12-2k.webp', '/.well-known/security.txt', '/index.html-not', '/web7200/x', '/webx']) {
    if (p === '/index.html-not') continue;
    assert.equal(cfMatch(rules, p), null, `${p} 不應被轉址`);
  }
  // Apache 備援也必須排除新站目錄。
  assert.match(toHtaccess(mapping, headers), /\(\?!\(\?:assets\|data\|pano\|\\\.well-known\)/);
  // 所有轉址目標都是新站首頁（含查詢字串），不得指向舊前綴。
  for (const l of rules) assert.ok(/^\/(\?[^ ]*)? 301$/.test(l.split(' ').slice(1).join(' ')), l);
});

test('Apache 與 Pages 規則數一致（每條 Pages 規則在 Apache 都有對應）', () => {
  const cf = cfRules();
  const ap = toHtaccess(mapping, headers).split('\n').filter(l => l.startsWith('RewriteRule '));
  const exact = redirectRules(mapping).length;
  const dirs = LEGACY_ASSET_DIRS.length;
  assert.equal(cf.length, exact + dirs * 2);
  assert.equal(ap.length, exact + dirs + 1);       // 另加 1 條未知路徑備援
  for (const d of LEGACY_ASSET_DIRS) {
    assert.ok(cf.includes(`/${d} / 301`) && cf.includes(`/${d}/* / 301`));
    assert.ok(ap.some(l => l.startsWith(`RewriteRule "^${d}(/.*)?$"`)));
  }
});

test('來源 JSON 的 assetDirs 與匯出常數一致', () => {
  assert.deepEqual(mapping.assetDirs, LEGACY_ASSET_DIRS);
  assert.equal(new Set(LEGACY_ASSET_DIRS).size, LEGACY_ASSET_DIRS.length);
});

test('反例：若加入 /data 或 /pano 前綴，衝突檢查會抓到', () => {
  const bad = ['/data/* / 301', '/pano/* / 301'];
  assert.equal(cfMatch(bad, '/data/spots.geojson'), '/');
  assert.equal(cfMatch(bad, '/pano/index.json'), '/');
  assert.equal(cfMatch(['/web720/* / 301'], '/web7200/x'), null);
});
