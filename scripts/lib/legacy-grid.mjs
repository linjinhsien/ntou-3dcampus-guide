// 舊站 web720/map.js 格網解析（純函式，不連網）。
// 判讀：每個 `var floor_<name> = { ..., map:[ [row0], [row1], ... ] }` 是一張 2D 陣列，
// map[y][x] = pos（空字串 = 無全景）。相鄰 = 上下左右 4 鄰（假設，見 docs/fact-check/legacy-grid-islands.md）。
export const GRID_CAMPUS = {
  Xiangfeng_school: 'xiangfeng',
  sea_school: 'beining',
  engineering_school: 'binhai',
  mazu_school: 'matsu',
};

export function parseGrids(source) {
  const grids = {};
  const re = /var\s+floor_(\w+)\s*=\s*\{([\s\S]*?)\n\};/g;
  let m;
  while ((m = re.exec(source))) {
    const [, name, body] = m;
    const mapStart = body.indexOf('map:');
    if (mapStart < 0) continue;
    const rows = [...body.slice(mapStart).matchAll(/\[([^\[\]]*)\]/g)].map((r) =>
      [...r[1].matchAll(/"([^"]*)"/g)].map((c) => c[1].trim()));
    const num = (k) => Number(new RegExp(`${k}\\s*:\\s*(\\d+)`).exec(body.slice(0, mapStart))?.[1]);
    grids[name] = { width: num('width'), height: num('height'), rows };
  }
  return grids;
}

export function checkDimensions(grids) {
  const problems = [];
  for (const [name, g] of Object.entries(grids)) {
    if (g.rows.length !== g.height) problems.push(`${name}: height ${g.height} != rows ${g.rows.length}`);
    g.rows.forEach((r, y) => { if (r.length !== g.width) problems.push(`${name}: row ${y} has ${r.length} cells, width ${g.width}`); });
  }
  return problems;
}

// diagonal=true 僅供敏感度分析
export function gridToGraph(rows, { diagonal = false, exclude = [] } = {}) {
  const at = (x, y) => { const v = rows[y]?.[x]; return v && !exclude.includes(v) ? v : null; };
  const nodes = [];
  const edges = [];
  const steps = diagonal ? [[1, 0], [0, 1], [1, 1], [1, -1]] : [[1, 0], [0, 1]];
  rows.forEach((r, y) => r.forEach((_, x) => {
    const a = at(x, y);
    if (!a) return;
    nodes.push(a);
    for (const [dx, dy] of steps) {
      const b = at(x + dx, y + dy);
      if (b) edges.push([a, b].sort());
    }
  }));
  return { nodes: nodes.sort(), edges: edges.sort((p, q) => p.join().localeCompare(q.join())) };
}

export function components(nodes, edges) {
  const parent = new Map(nodes.map((n) => [n, n]));
  const find = (p) => { while (parent.get(p) !== p) p = parent.get(p); return p; };
  for (const [a, b] of edges) parent.set(find(a), find(b));
  const groups = new Map();
  for (const n of nodes) groups.set(find(n), [...(groups.get(find(n)) ?? []), n]);
  return [...groups.values()].map((c) => c.sort()).sort((a, b) => a[0].localeCompare(b[0]));
}
