#!/usr/bin/env node
/**
 * 修補檔套用與檢查工具。用法與規則見 docs/patches.md。
 *
 *   node scripts/apply-patches.mjs [--root <dir>] [--dry-run] [--strict]
 */
import { readFileSync, writeFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  planBuildingPatches,
  planSpotPatches,
  detectFormat,
  serializeLike,
  levelsCoverage,
  spotsWithoutCoordinates,
  countActions,
} from './lib/patches.mjs';
import { validateProjectSpots, validateSpotDataset } from './validate-data.mjs';
import { validateBuildings } from './validate-buildings.mjs';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BUILDINGS = 'data/campus-buildings.geojson';
const SPOTS = 'data/spots.geojson';

function listJson(dir) {
  const out = [];
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...listJson(p));
    else if (name.endsWith('.json')) out.push(p);
  }
  return out;
}

export function loadPatchFiles(root) {
  const base = join(root, 'data/patches');
  const files = { building: [], spot: [], other: [] };
  for (const p of listJson(base)) {
    const rel = relative(base, p).split(sep).join('/');
    const kind = rel.startsWith('buildings/') ? 'building' : rel.startsWith('spots/') ? 'spot' : 'other';
    let entry;
    try {
      const j = JSON.parse(readFileSync(p, 'utf8'));
      if (!j || typeof j !== 'object' || !Array.isArray(j.entries)) entry = { file: rel, error: 'JSON 結構錯誤：缺少 entries 陣列' };
      else entry = { file: rel, group: typeof j.group === 'string' ? j.group : null, entries: j.entries };
    } catch (e) {
      entry = { file: rel, error: `JSON 解析失敗：${e.message}` };
    }
    files[kind].push(entry);
  }
  return files;
}

function validateAll(root, buildings, spots) {
  const errors = [];
  for (const e of validateBuildings(buildings, { release: false })) errors.push(`buildings ${e.id}: ${e.rule}`);
  const sp = resolve(root) === REPO_ROOT
    ? validateProjectSpots(spots, 'draft')
    : validateSpotDataset({
        spotsGeoJSON: spots,
        sourceSpots: JSON.parse(readFileSync(join(root, 'data/source/spots.json'), 'utf8')),
        campusBoundaries: JSON.parse(readFileSync(join(root, 'data/campus-boundaries.geojson'), 'utf8')),
        schemaJson: JSON.parse(readFileSync(join(root, 'data/schema/spot.schema.json'), 'utf8')),
        mode: 'draft',
      });
  if (!sp.valid) for (const e of sp.errors) errors.push(`spots [${e.pos}] (${e.rule} @ ${e.field}): ${e.message}`);
  return errors;
}

export function run(argv, { out = (s) => console.log(s), err = (s) => console.error(s) } = {}) {
  const args = argv.slice();
  let root = REPO_ROOT;
  const ri = args.indexOf('--root');
  if (ri >= 0) {
    if (!args[ri + 1]) { err('--root 需要路徑'); return 2; }
    root = resolve(args[ri + 1]);
  }
  const dryRun = args.includes('--dry-run');
  const strict = args.includes('--strict');
  for (const a of args) {
    if (!['--root', '--dry-run', '--strict'].includes(a) && a !== args[ri + 1]) { err(`未知參數：${a}`); return 2; }
  }

  const rawB = readFileSync(join(root, BUILDINGS), 'utf8');
  const rawS = readFileSync(join(root, SPOTS), 'utf8');
  const buildings = JSON.parse(rawB);
  const spots = JSON.parse(rawS);
  const boundaries = JSON.parse(readFileSync(join(root, 'data/campus-boundaries.geojson'), 'utf8'));

  const files = loadPatchFiles(root);
  const bPlan = planBuildingPatches(buildings, files.building);
  const sPlan = planSpotPatches(spots, boundaries, files.spot);
  const decisions = [
    ...bPlan.decisions,
    ...sPlan.decisions,
    ...files.other.map((f) => ({
      kind: 'file', file: f.file, group: null, key: '(file)', action: 'reject',
      reasons: ['修補檔必須放在 data/patches/buildings/ 或 data/patches/spots/ 之下'],
    })),
  ];

  out(`[apply-patches] root=${root}${dryRun ? ' --dry-run' : ''}${strict ? ' --strict' : ''}`);
  out(`讀取修補檔：建物 ${files.building.length}、景點 ${files.spot.length}`);
  for (const d of decisions) {
    const tag = { apply: '套用', skip: '略過', reject: '拒絕' }[d.action];
    out(`  [${d.action}] ${tag} ${d.kind} ${d.key} (${d.file})${d.reasons.length ? `：${d.reasons.join('；')}` : ''}`);
  }

  const counts = countActions(decisions);
  const nextB = bPlan.next;
  const nextS = sPlan.next;

  out('');
  out(`摘要：套用 ${counts.apply}、略過 ${counts.skip}、拒絕 ${counts.reject}`);
  out(`下限套用 ${decisions.filter((d) => d.action === 'apply' && d.lowerBound).length} 筆`);
  const unresolved = decisions.filter((d) => d.unresolved);
  const stillMissing = spotsWithoutCoordinates(nextS);
  out(`樓層覆蓋率（已查證 N/總數${counts.apply ? '，套用後' : ''}）：`);
  for (const [campus, c] of Object.entries(levelsCoverage(nextB))) out(`  ${campus}: ${c.done}/${c.total}`);
  out(`未解決（low／無可套用內容）：${unresolved.length}`);
  for (const d of unresolved) out(`  - ${d.kind} ${d.key} (${d.file})：${d.reasons.join('；')}`);
  out(`仍無座標的景點：${stillMissing.length}`);
  for (const s of stillMissing) out(`  - ${s.pos} ${s.campus} ${s.name_zh}`);

  let status = 0;
  if (counts.reject > 0) {
    status = 1;
    err(`有 ${counts.reject} 個條目被拒絕。`);
  }
  if (strict && counts.reject > 0) {
    err('--strict：有違規，不寫入任何檔案。');
    return 1;
  }

  const changedB = counts.apply > 0 && bPlan.decisions.some((d) => d.action === 'apply');
  const changedS = sPlan.decisions.some((d) => d.action === 'apply');
  if (!changedB && !changedS) {
    out('沒有需要寫入的變更。');
    return status;
  }

  const errors = validateAll(root, nextB, nextS);
  if (errors.length) {
    err(`套用後驗證失敗（${errors.length} 項），不寫入任何檔案：`);
    for (const e of errors.slice(0, 30)) err(`  - ${e}`);
    return 1;
  }

  const writes = [];
  if (changedB) writes.push([BUILDINGS, rawB, nextB]);
  if (changedS) writes.push([SPOTS, rawS, nextS]);
  const texts = [];
  for (const [f, raw, data] of writes) {
    const fmt = detectFormat(raw);
    if (!fmt.reproducible) {
      err(`${f} 的現有格式無法被無損重現（縮排／換行／陣列排版），為避免大範圍 diff 而拒絕寫入。`);
      return 1;
    }
    texts.push(serializeLike(data, fmt));
  }

  if (dryRun) {
    out(`--dry-run：不寫檔（將變更 ${writes.map(([f]) => f).join('、')}）。`);
    return status;
  }

  const done = [];
  try {
    writes.forEach(([f], i) => {
      writeFileSync(join(root, f), texts[i]);
      done.push(i);
    });
  } catch (e) {
    for (const i of done) writeFileSync(join(root, writes[i][0]), writes[i][1]);
    err(`寫檔失敗，已還原：${e.message}`);
    return 1;
  }
  out(`已寫入：${writes.map(([f]) => f).join('、')}`);
  return status;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = run(process.argv.slice(2));
}
