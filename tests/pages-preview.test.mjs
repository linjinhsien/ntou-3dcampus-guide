import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('Pages 離線預覽命令拒絕在 Cloudflare 自動建置中執行', () => {
  const result = spawnSync(process.execPath, ['scripts/build-pages-preview.mjs'], {
    encoding: 'utf8', env: { ...process.env, CF_PAGES: '1', CF_PAGES_BRANCH: 'main' },
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /離線預覽包/);
});

test('Pages 設定檔不含 Apache 規則，掃描命令攔下 HTTP 圖片', t => {
  const dir = mkdtempSync(join(tmpdir(), 'pages-preview-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const run = (script, ...args) => spawnSync(process.execPath, ['scripts/' + script, dir, ...args], { encoding: 'utf8' });
  assert.equal(run('gen-deploy-files.mjs', '--pages-only').status, 0);
  assert.deepEqual(readdirSync(dir).sort(), ['404.html', '_headers', '_redirects']);
  assert.equal(run('scan-mixed-content.mjs').status, 0);
  writeFileSync(join(dir, 'index.html'), '<img src="http://example.invalid/spot.jpg">');
  const result = run('scan-mixed-content.mjs');
  assert.equal(result.status, 1);
  writeFileSync(join(dir, 'index.html'), '<img src="https://example.invalid/spot.jpg">');
  assert.equal(run('scan-mixed-content.mjs').status, 0);
});
