// 第三方授權盤點：讀 package-lock.json 與 node_modules/<pkg>/package.json 的 license 欄。
// 用法：
//   node scripts/license-check.mjs            檢查並輸出表格（有違規 exit 1）
//   node scripts/license-check.mjs --all      同時列出 dev 依賴明細
//   node scripts/license-check.mjs --write    重新產生 docs/compliance/THIRD_PARTY_LICENSES.md
//
// 「production」定義：會被 Vite 打包進 dist/ 的套件，也就是 web/src 實際 import 的套件
// 及其遞移依賴。package.json 把所有套件都放在 devDependencies（靜態站由 Vite 打包），
// 所以不能用 lock 的 `dev` 旗標區分，改由 import 掃描決定。其餘一律視為 dev（建置、測試期工具）。
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** 會隨發布產出散布的套件：只接受寬鬆授權（理由見 docs/compliance/data-and-assets.md 與 THIRD_PARTY_LICENSES.md）。 */
export const PRODUCTION_ALLOWED = new Set([
  'MIT', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC', 'Apache-2.0', '0BSD', 'BlueOak-1.0.0',
]);

/**
 * 只在建置／測試期執行、不進 dist/ 的套件：另外允許
 * - MPL-2.0（lightningcss，Vite 的 CSS 工具）
 * - LGPL-3.0-or-later（@img/sharp-libvips-*，sharp 的預編譯 libvips，僅 scripts/build-panoramas.mjs 使用）
 * 這兩者若出現在 production 會立刻失敗，必須重新評估。
 */
export const DEV_ALLOWED = new Set([...PRODUCTION_ALLOWED, 'MPL-2.0', 'LGPL-3.0-or-later']);

const THIRD_PARTY_PATH = 'docs/compliance/THIRD_PARTY_LICENSES.md';

// ---------- SPDX 表達式 ----------
function tokenize(expr) {
  return String(expr).match(/\(|\)|[^\s()]+/g) ?? [];
}

/** 支援 AND / OR / 括號；不認得的寫法（WITH、SEE LICENSE IN…）一律視為不允許。 */
export function isAllowed(expr, allowed) {
  if (typeof expr !== 'string' || !expr.trim()) return false;
  const tokens = tokenize(expr);
  let i = 0;
  const parseOr = () => {
    let v = parseAnd();
    while (tokens[i] === 'OR') { i++; const r = parseAnd(); v = v || r; }
    return v;
  };
  const parseAnd = () => {
    let v = parseAtom();
    while (tokens[i] === 'AND') { i++; const r = parseAtom(); v = v && r; }
    return v;
  };
  const parseAtom = () => {
    const t = tokens[i++];
    if (t === '(') { const v = parseOr(); if (tokens[i++] !== ')') throw new SyntaxError('missing )'); return v; }
    if (t === undefined || ['AND', 'OR', ')', 'WITH'].includes(t)) throw new SyntaxError('bad token');
    return allowed.has(t);
  };
  try {
    const v = parseOr();
    return i === tokens.length ? v : false;
  } catch {
    return false;
  }
}

// ---------- 掃描 ----------
function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(m?js|ts|vue)$/.test(name)) out.push(p);
  }
  return out;
}

const pkgRoot = spec => {
  const parts = spec.split('/');
  return spec.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
};

/** 掃描 web/src 的 bare import，回傳被打包的套件根名稱（排序）。 */
export function findRuntimeImports(dirs = ['web/src']) {
  const found = new Set();
  const re = /(?:\bfrom\s*|\bimport\s*\(?\s*)['"]([^'"]+)['"]/g;
  for (const d of dirs) {
    for (const f of walk(d)) {
      for (const m of readFileSync(f, 'utf8').matchAll(re)) {
        const s = m[1];
        if (s.startsWith('.') || s.startsWith('/') || s.startsWith('node:')) continue;
        found.add(pkgRoot(s));
      }
    }
  }
  return [...found].sort();
}

const nameOf = path => path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length);

function resolveDep(packages, fromPath, dep) {
  let base = fromPath;
  for (;;) {
    const cand = base ? `${base}/node_modules/${dep}` : `node_modules/${dep}`;
    if (packages[cand]) return cand;
    if (!base) return null;
    const idx = base.lastIndexOf('/node_modules/');
    base = idx === -1 ? '' : base.slice(0, idx);
  }
}

function licenseOf(pkgJson) {
  if (!pkgJson) return undefined;
  const l = pkgJson.license;
  if (typeof l === 'string') return l.trim() || undefined;
  if (l && typeof l.type === 'string') return l.type;
  if (Array.isArray(pkgJson.licenses) && pkgJson.licenses.length) {
    return `(${pkgJson.licenses.map(x => x.type ?? x).join(' OR ')})`;
  }
  return undefined;
}

function repoUrl(name, version, pkgJson) {
  let u = typeof pkgJson?.repository === 'string' ? pkgJson.repository : pkgJson?.repository?.url;
  if (u) {
    u = u.replace(/^git\+/, '').replace(/^git:\/\//, 'https://').replace(/^ssh:\/\/git@/, 'https://').replace(/\.git$/, '');
    if (/^github:/.test(u)) u = `https://github.com/${u.slice(7)}`;
    else if (/^[\w.-]+\/[\w.-]+$/.test(u)) u = `https://github.com/${u}`;
    if (/^https:\/\//.test(u)) return u;
  }
  if (/^https?:\/\//.test(pkgJson?.homepage ?? '')) return pkgJson.homepage;
  return `https://www.npmjs.com/package/${name}/v/${version}`;
}

const defaultReadPkg = (_name, path) => {
  const f = join(path, 'package.json');
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
};

/** 對 lock 內每個套件標 scope（production / dev）、授權與來源（node_modules / lock）。 */
export function classify(lock, roots, readPkg = defaultReadPkg) {
  const { packages } = lock;
  const prod = new Set();
  const stack = roots.map(r => resolveDep(packages, '', r)).filter(Boolean);
  while (stack.length) {
    const p = stack.pop();
    if (prod.has(p)) continue;
    prod.add(p);
    const e = packages[p];
    for (const field of ['dependencies', 'optionalDependencies', 'peerDependencies']) {
      for (const dep of Object.keys(e[field] ?? {})) {
        const r = resolveDep(packages, p, dep);
        if (r) stack.push(r);
      }
    }
  }
  return Object.entries(packages)
    .filter(([path]) => path !== '')
    .map(([path, e]) => {
      const name = nameOf(path);
      const pj = readPkg(name, path);
      const fromModules = licenseOf(pj);
      const license = fromModules ?? licenseOf(e);
      return {
        name, path, version: e.version,
        license,
        source: fromModules ? 'node_modules' : 'lock',
        scope: prod.has(path) ? 'production' : 'dev',
        url: repoUrl(name, e.version, pj ?? {}),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version));
}

export function buildReport(lock, roots, readPkg) {
  const rows = classify(lock, roots, readPkg);
  const violations = [];
  for (const r of rows) {
    const allowed = r.scope === 'production' ? PRODUCTION_ALLOWED : DEV_ALLOWED;
    if (!r.license) violations.push({ ...r, reason: '缺授權欄位（package.json 與 lock 都沒有 license）' });
    else if (!isAllowed(r.license, allowed)) {
      violations.push({ ...r, reason: `授權 ${r.license} 不在允許清單（${r.scope}）` });
    }
  }
  return { rows, violations, roots };
}

// ---------- 輸出 ----------
export function renderThirdParty(report) {
  const seen = new Set();
  const prod = report.rows.filter(r => r.scope === 'production' && !seen.has(`${r.name}@${r.version}`) && seen.add(`${r.name}@${r.version}`));
  const lines = [
    '# 第三方軟體授權（production 依賴）',
    '',
    '本檔由 `node scripts/license-check.mjs --write` 依 `package-lock.json` 與 `node_modules/<pkg>/package.json` 產生，請勿手改；`tests/license-check.test.mjs` 會比對是否過期。',
    '',
    '「production」指會被 Vite 打包進 `dist/` 的套件：`web/src` 直接 import 的套件與其遞移依賴。建置與測試工具（vite、sharp、playwright 等）不在此列，其授權檢查見 `docs/compliance/data-and-assets.md` 與腳本的 dev 允許清單。',
    '',
    `直接 import 的套件：${report.roots.map(r => `\`${r}\``).join('、')}。`,
    '',
    `共 ${prod.length} 個不重複的「套件@版本」（遞移閉包為保守上界：只要 lock 的依賴樹可達即列入，不論 Vite tree-shaking 後是否實際進入 bundle）。允許清單：${[...PRODUCTION_ALLOWED].join('、')}。`,
    '',
    '| 套件 | 版本 | 授權 | 來源 |',
    '|---|---|---|---|',
    ...prod.map(r => `| ${r.name} | ${r.version} | ${r.license} | ${r.url} |`),
    '',
  ];
  return lines.join('\n');
}

function table(rows) {
  const w = [0, 0, 0];
  const data = rows.map(r => [r.name, r.version, r.license ?? '(缺)']);
  for (const d of data) d.forEach((c, i) => { w[i] = Math.max(w[i], c.length); });
  return data.map(d => d.map((c, i) => c.padEnd(w[i])).join('  ')).join('\n');
}

function main(argv) {
  const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
  const roots = findRuntimeImports();
  const report = buildReport(lock, roots);
  const prod = report.rows.filter(r => r.scope === 'production');
  const dev = report.rows.filter(r => r.scope === 'dev');

  console.log(`production（打包進 dist/，${prod.length} 個；直接 import：${roots.join(', ')}）`);
  console.log(table(prod));
  const byLic = new Map();
  for (const r of dev) byLic.set(r.license ?? '(缺)', (byLic.get(r.license ?? '(缺)') ?? 0) + 1);
  console.log(`\ndev（建置／測試期，${dev.length} 個）依授權統計：` +
    [...byLic].map(([l, n]) => `${l}×${n}`).join('、'));
  if (argv.includes('--all')) console.log(table(dev));

  if (argv.includes('--write')) {
    writeFileSync(THIRD_PARTY_PATH, renderThirdParty(report));
    console.log(`\n已寫入 ${THIRD_PARTY_PATH}`);
  }
  if (report.violations.length) {
    console.error(`\n授權檢查失敗（${report.violations.length}）：`);
    for (const v of report.violations) console.error(`- ${v.name}@${v.version}：${v.reason}`);
    return 1;
  }
  console.log('\n授權檢查通過：production 全數在允許清單內，dev 全數在 dev 允許清單內。');
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
