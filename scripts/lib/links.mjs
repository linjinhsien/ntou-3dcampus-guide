// links.json：nodes[pos] = { northOffset, calibration, calibrated_by, checked_by }；edges = [a, b] 或 { from, to, yawOverride, reason }。
export const edgeEnds = (e) => (Array.isArray(e) ? e : [e.from, e.to]);
const region = (campus) => (campus === 'matsu' ? 'matsu' : 'keelung');

export function validateLinks(links, spots, { release = false } = {}) {
  const errors = [];
  const campusByPos = new Map(spots.map((f) => [f.properties.pos, region(f.properties.campus)]));
  const parent = new Map([...campusByPos.keys()].map((p) => [p, p]));
  const find = (p) => { while (parent.get(p) !== p) p = parent.get(p); return p; };
  const seen = new Set();
  for (const edge of links.edges) {
    const [a, b] = edgeEnds(edge);
    const id = [a, b].sort().join('~');
    if (!campusByPos.has(a) || !campusByPos.has(b)) { errors.push({ rule: 'unknown-target', detail: id }); continue; }
    if (a === b) errors.push({ rule: 'self-loop', detail: id });
    if (seen.has(id)) errors.push({ rule: 'duplicate-edge', detail: id });
    seen.add(id);
    if (campusByPos.get(a) !== campusByPos.get(b)) { errors.push({ rule: 'cross-region', detail: id }); continue; }
    if (!Array.isArray(edge) && edge.yawOverride !== undefined && !edge.reason) errors.push({ rule: 'override-without-reason', detail: id });
    parent.set(find(a), find(b));
  }
  for (const [pos, node] of Object.entries(links.nodes)) {
    if (!campusByPos.has(pos)) errors.push({ rule: 'unknown-node', detail: pos });
    if (!Number.isFinite(node.northOffset) || node.northOffset < 0 || node.northOffset >= 360) {
      errors.push({ rule: 'invalid-north-offset', detail: pos });
    }
    if (!node.calibration || !node.calibrated_by) errors.push({ rule: 'incomplete-calibration', detail: pos });
    if (node.checked_by && node.checked_by === node.calibrated_by) errors.push({ rule: 'same-checker', detail: pos });
  }
  if (!release) return errors;
  for (const pos of campusByPos.keys()) if (!links.nodes[pos]?.checked_by) errors.push({ rule: 'uncalibrated', detail: pos });
  for (const name of ['keelung', 'matsu']) {
    const components = new Map();
    for (const [pos, r] of campusByPos) if (r === name) components.set(find(pos), [...(components.get(find(pos)) ?? []), pos]);
    if (components.size > 1) errors.push({ rule: 'disconnected', detail: `${name}: ${[...components.values()].map((c) => `[${c.join(',')}]`).join(' ')}` });
  }
  return errors;
}
