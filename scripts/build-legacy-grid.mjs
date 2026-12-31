// 下載舊站 web720/map.js → 解析 → 寫出衍生鄰接資料與候選連線。原檔不寫入 repo。
// 用法：node scripts/build-legacy-grid.mjs [本機 map.js 路徑]
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { parseGrids, checkDimensions, gridToGraph, components, GRID_CAMPUS } from './lib/legacy-grid.mjs';

const URL_ = 'https://3dcampusguide.ntou.edu.tw/web720/map.js';
const buf = process.argv[2] ? readFileSync(process.argv[2]) : Buffer.from(await (await fetch(URL_)).arrayBuffer());
const sha256 = createHash('sha256').update(buf).digest('hex');
const grids = parseGrids(buf.toString('utf8'));
const problems = checkDimensions(grids);
if (problems.length) throw new Error(problems.join('\n'));

const spots = JSON.parse(readFileSync('data/spots.geojson', 'utf8')).features.map((f) => f.properties);
const spotCampus = new Map(spots.map((s) => [s.pos, s.campus]));

// 同一 pos 出現在多張格網時，只歸屬 spots.geojson 所屬校區；其餘視為跨校區傳送格並排除。
const exclusions = {};
const campuses = {};
const diagonalSensitivity = {};
for (const [name, campus] of Object.entries(GRID_CAMPUS)) {
  const g = grids[name];
  const exclude = [...new Set(g.rows.flat())].filter((p) => p && spotCampus.get(p) && spotCampus.get(p) !== campus);
  if (exclude.length) exclusions[campus] = exclude.map((pos) => ({ pos, spotsCampus: spotCampus.get(pos), reason: `格網 ${name} 含 ${pos}，但 spots.geojson 屬 ${spotCampus.get(pos)}；視為跨校區入口格，排除` }));
  const { nodes, edges } = gridToGraph(g.rows, { exclude });
  campuses[campus] = { nodes, edges };
  const d = gridToGraph(g.rows, { exclude, diagonal: true });
  diagonalSensitivity[campus] = { edges: d.edges.length, components: components(d.nodes, d.edges) };
}

writeFileSync('data/source/legacy-grid.json', JSON.stringify({
  _note: '衍生鄰接資料（來自舊站 map.js 格網，4 鄰假設）。不含原始碼。參考用，非真實路網。',
  source: { url: URL_, downloadedAt: new Date().toISOString().slice(0, 10), sha256 },
  adjacency: '4-neighbour (up/down/left/right), assumption — movement code not in map.js',
  gridToCampus: GRID_CAMPUS,
  exclusions,
  diagonalSensitivity,
  campuses,
}, null, 2) + '\n');

// 候選連線：同一校區內，連接不同元件的「最近格距」配對（曼哈頓距離最小）。僅供 task 4.2 人工參考。
const candidates = {};
for (const [name, campus] of Object.entries(GRID_CAMPUS)) {
  const g = grids[name];
  const { nodes, edges } = campuses[campus];
  const comps = components(nodes, edges);
  const comp = new Map(comps.flatMap((c, i) => c.map((p) => [p, i])));
  const pts = [];
  g.rows.forEach((r, y) => r.forEach((p, x) => { if (comp.has(p)) pts.push({ p, x, y }); }));
  const best = new Map();
  for (const a of pts) for (const b of pts) {
    if (a.p >= b.p || comp.get(a.p) === comp.get(b.p)) continue;
    const key = [comp.get(a.p), comp.get(b.p)].sort().join('-');
    const dist = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
    const cur = best.get(key);
    if (!cur || dist < cur.gridDistance || (dist === cur.gridDistance && [a.p, b.p].join() < cur.edge.join())) best.set(key, { edge: [a.p, b.p], gridDistance: dist });
  }
  candidates[campus] = [...best.values()].sort((p, q) => p.edge.join().localeCompare(q.edge.join()))
    .map((c) => ({ ...c, status: 'reference-only' }));
}
writeFileSync('data/source/legacy-grid-candidate-edges.json', JSON.stringify({
  status: 'reference-only',
  _note: '僅供 add-panorama-viewer task 4.2 人工參考：以舊站格網各元件間「格距最近」的配對產生。不是真實路網，未經現場/全景確認，禁止直接寫入 data/links.json。',
  sourceSha256: sha256,
  candidates,
}, null, 2) + '\n');
for (const [c, v] of Object.entries(campuses)) console.log(c, v.nodes.length, v.edges.length, JSON.stringify(components(v.nodes, v.edges)));
console.log(JSON.stringify(candidates));
