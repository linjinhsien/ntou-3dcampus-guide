import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { TEXT_EXT, findHttpUrls } from './lib/deploy.mjs';

const dir = process.argv[2] ?? 'dist';
if (!existsSync(dir)) { console.error(`找不到 ${dir}，請先 npm run build`); process.exit(2); }
// 已登錄外連（僅限只支援 http 且已標註者）。清單不存在視為空。
const allow = existsSync('data/external-links.json')
  ? JSON.parse(readFileSync('data/external-links.json', 'utf8')).links?.filter(l => l.registered_http).map(l => l.url) ?? []
  : [];
const walk = d => readdirSync(d).flatMap(n => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
let bad = 0;
for (const f of walk(dir).filter(f => TEXT_EXT.test(f))) {
  for (const h of findHttpUrls(readFileSync(f, 'utf8'), allow)) {
    console.error(`${f}:${h.line}  ${h.url}`);
    bad++;
  }
}
if (bad) { console.error(`發現 ${bad} 個 http:// 參照`); process.exit(1); }
console.log('mixed-content scan：0 個 http:// 參照');
