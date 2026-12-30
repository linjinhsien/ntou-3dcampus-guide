import { execFile } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { promisify } from 'node:util';
import { pathToFileURL } from 'node:url';

const curl = promisify(execFile);

export function overdue(date, today) {
  const time = Date.parse(date);
  return !Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== date ||
    date > today || Date.parse(today) - time > 180 * 86400000;
}

export function classify(kind, { status, type, exit }) {
  if (exit) return 'connection-error';
  if (status < 200 || status >= 300) return 'http-error';
  const expected = kind === 'map' ? 'image/jpeg' : 'text/html';
  return type.split(';')[0].trim().toLowerCase() === expected ? 'ok' : 'unexpected-content';
}

async function probe(url) {
  const args = ['--silent', '--show-error', '--location', '--proto', '=https',
    '--max-redirs', '5', '--connect-timeout', '8', '--max-time', '20',
    '--output', '/dev/null', '--write-out', '%{http_code}\n%{content_type}\n%{url_effective}', url];
  let result;
  try {
    result = await curl('curl', args);
  } catch (error) {
    if (!Number.isInteger(error.code)) throw error;
    result = error;
  }
  const [code, type, final_url] = result.stdout.split('\n');
  return { status: Number(code) || null, type, final_url, exit: result.code ?? 0 };
}

export async function checkLinks(links, today, request = probe) {
  const rows = [];
  for (let i = 0; i < links.length; i += 4) {
    const batch = await Promise.all(links.slice(i, i + 4).map(async link => {
      const url = new URL(link.url);
      if (url.protocol !== 'https:' || !url.hostname.endsWith('.ntou.edu.tw') || url.username || url.password) {
        throw new Error(`非校方 HTTPS 網址：${link.url}`);
      }
      const response = await request(url.href);
      return {
        url: link.url, checked_on: today, previous_check: link.checked_on,
        overdue: overdue(link.checked_on, today), ...response,
        result: classify(link.kind, response),
      };
    }));
    rows.push(...batch);
  }
  return rows;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { links } = JSON.parse(readFileSync('data/external-links.json', 'utf8'));
  const rows = await checkLinks(links, new Date().toISOString().slice(0, 10));
  const ok = rows.filter(r => r.result === 'ok').length;
  const stale = rows.filter(r => r.overdue).length;
  const summary = `HTTPS 實測通過 ${ok}/${rows.length}，清單日期逾期或異常 ${stale} 筆`;
  const details = rows.filter(r => r.result !== 'ok' || r.overdue).map(r =>
    `- ${r.url} — ${r.result}（HTTP ${r.status ?? '無回應'}，curl ${r.exit}）${r.overdue ? '，需更新查核日期' : ''}`);
  const report = [summary, ...details, ''].join('\n');
  console.log(report);
  writeFileSync('external-links-report.json', JSON.stringify({ summary, rows }, null, 2) + '\n');
  if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, report, { flag: 'a' });
  if (ok < rows.length || stale) console.log('::warning::' + summary);
  if (!ok) process.exitCode = 1;
}
