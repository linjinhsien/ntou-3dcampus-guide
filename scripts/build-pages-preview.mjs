import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { build } from 'vite';

// 此命令只製作離線驗收包，不能作為 Pages 的自動部署命令。
if (process.env.CF_PAGES) throw new Error('請在本機或 GitHub CI 製作離線預覽包');

const outDir = '.cache/pages-preview';
const run = (...args) => execFileSync(process.execPath, args, { stdio: 'inherit' });
run('scripts/validate-data.mjs', '--draft');
run('scripts/validate-buildings.mjs');
run('scripts/validate-panoramas.mjs');
run('scripts/prepare-web-data.mjs', '--no-panoramas');
await build({ build: { outDir: '../' + outDir, emptyOutDir: true } });
run('scripts/gen-deploy-files.mjs', outDir, '--pages-only');
run('scripts/scan-mixed-content.mjs', outDir);
if (readdirSync(outDir + '/pano').join() !== 'index.json' ||
    readFileSync(outDir + '/pano/index.json', 'utf8') !== '{}') {
  throw new Error('預覽包不可含全景素材');
}
console.log('離線預覽包通過檢查：' + outDir);
