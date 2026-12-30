import { readFileSync } from 'node:fs';
import { checkGate0 } from './lib/deploy.mjs';

const arg = process.argv.find(a => a.startsWith('--target='));
const target = arg?.split('=')[1];
if (!target) { console.error('用法：node scripts/check-gate0.mjs --target=cloudflare|on-campus'); process.exit(2); }
const { ok, failures } = checkGate0(JSON.parse(readFileSync('gate0.json', 'utf8')), target);
if (!ok) { console.error(`Gate 0 未通過（目標 ${target}）：\n- ${failures.join('\n- ')}`); process.exit(1); }
console.log(`Gate 0 通過（目標 ${target}）`);
