// 轉址、標頭、部署閘門的純函式。同一份來源產生 Cloudflare 與 Apache 兩種格式。

import { readFileSync } from 'node:fs';

// 舊站資源目錄（Unity 的 Build、Build2、TemplateData，以及舊全景頁的 web720）：
// 不再提供檔案，一律 301 到首頁（_redirects 不能回 410，F-15）。來源為 data/legacy-mapping.json 的 assetDirs。
// Cloudflare Pages 的轉址優先於靜態檔案且不支援萬用 /*，所以只能列出明確前綴；
// 這些前綴不得與新站的 assets、data、pano、.well-known 重名（tests/deploy.test.mjs 驗證）。
export const LEGACY_ASSET_DIRS = JSON.parse(
  readFileSync(new URL('../../data/legacy-mapping.json', import.meta.url), 'utf8'),
).assetDirs;

/** @returns {{from:string,to:string}[]} 精確路徑轉址（不含根路徑與資源目錄） */
export function redirectRules(mapping) {
  return Object.entries(mapping.paths)
    .filter(([from, to]) => from !== '/' && to !== from)
    .map(([from, to]) => ({ from, to }));
}

export function toCloudflareRedirects(mapping) {
  const lines = ['# 由 scripts/gen-deploy-files.mjs 從 data/legacy-mapping.json 產生，請勿手改。'];
  for (const { from, to } of redirectRules(mapping)) lines.push(`${from} ${to} 301`);
  for (const dir of LEGACY_ASSET_DIRS) {
    lines.push(`/${dir} / 301`);
    lines.push(`/${dir}/* / 301`);
  }
  return lines.join('\n') + '\n';
}

const escapeRegex = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function toHtaccess(mapping, headers) {
  const lines = [
    '# 由 scripts/gen-deploy-files.mjs 產生，請勿手改。',
    'RewriteEngine On',
  ];
  for (const { from, to } of redirectRules(mapping)) {
    const rel = from.replace(/^\//, '');
    // THE_REQUEST 防止 DirectoryIndex 將 / 內部轉發至 index.html 時觸發 301 迴圈。
    lines.push(`RewriteCond %{THE_REQUEST} "\\s/+${escapeRegex(rel)}[\\s?]"`);
    lines.push(`RewriteRule "^${escapeRegex(rel)}$" "${to}" [R=301,L,QSA]`);
  }
  for (const dir of LEGACY_ASSET_DIRS) {
    lines.push(`RewriteRule "^${dir}(/.*)?$" "/" [R=301,L]`);
  }
  // 缺少的新站資源保留 404；舊書籤直接轉址，避免先送 404 再由瀏覽器跳轉。
  lines.push(
    'RewriteCond %{REQUEST_FILENAME} !-f',
    'RewriteCond %{REQUEST_FILENAME} !-d',
    'RewriteRule "^(?!(?:assets|data|pano|\\.well-known)(?:/|$)).+" "/" [R=301,L,QSD]',
    '',
  );
  lines.push('<IfModule mod_headers.c>');
  for (const [k, v] of Object.entries(headers)) lines.push(`  Header always set ${k} "${v.replace(/"/g, '\\"')}"`);
  lines.push('</IfModule>');
  return lines.join('\n') + '\n';
}

export function toCloudflareHeaders(headers) {
  const lines = ['# 由 scripts/gen-deploy-files.mjs 產生，請勿手改。', '/*'];
  for (const [k, v] of Object.entries(headers)) lines.push(`  ${k}: ${v}`);
  return lines.join('\n') + '\n';
}

// 未知舊網址：以 404.html 立即導回首頁（Pages 備援）。
export const NOT_FOUND_HTML = `<!doctype html>
<html lang="zh-Hant"><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=/"><title>海大 3D 校園導覽</title></head>
<body><p><a href="/">前往海大 3D 校園導覽首頁</a></p></body></html>
`;

const ALWAYS = ['G0-1', 'G0-2', 'G0-3', 'G0-5', 'G0-6', 'G0-7', 'G0-8'];

/**
 * 部署閘門。target: 'cloudflare' | 'on-campus'
 * @returns {{ok:boolean, failures:string[]}}
 */
export function checkGate0(gate, target) {
  if (!['cloudflare', 'on-campus'].includes(target)) throw new Error(`未知部署目標：${target}`);
  const failures = [];
  for (const id of ALWAYS) if (gate[id]?.status !== 'passed') failures.push(`${id}（${gate[id]?.status ?? '缺少'}）`);
  const g4 = gate['G0-4']?.status;
  const okG4 = target === 'cloudflare' ? g4 === 'passed' : g4 === 'passed' || g4 === 'fallback_on_campus';
  if (!okG4) failures.push(`G0-4（${g4 ?? '缺少'}）`);
  return { ok: failures.length === 0, failures };
}

const TEXT_EXT = /\.(html|js|mjs|css|json|geojson|svg|txt|xml|webmanifest)$/i;
// XML 命名空間與規範網址不是子資源請求。
const NAMESPACE_ALLOW = [/^http:\/\/www\.w3\.org\//, /^http:\/\/localhost[:/]/];

/** 掃描文字內容中的 http:// ，回傳 {line, url}[]。allowUrls 為已登錄外連。 */
export function findHttpUrls(text, allowUrls = []) {
  const hits = [];
  text.split('\n').forEach((line, i) => {
    for (const m of line.matchAll(/http:\/\/[^\s"'<>)\\`]+/g)) {
      const url = m[0];
      if (NAMESPACE_ALLOW.some(r => r.test(url))) continue;
      if (allowUrls.includes(url)) continue;
      hits.push({ line: i + 1, url });
    }
  });
  return hits;
}
export { TEXT_EXT };
