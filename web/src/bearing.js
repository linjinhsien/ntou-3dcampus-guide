const rad = (d) => (d * Math.PI) / 180;

export function bearing([lng1, lat1], [lng2, lat2]) {
  const y = Math.sin(rad(lng2 - lng1)) * Math.cos(rad(lat2));
  const x = Math.cos(rad(lat1)) * Math.sin(rad(lat2)) - Math.sin(rad(lat1)) * Math.cos(rad(lat2)) * Math.cos(rad(lng2 - lng1));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

// northOffset = 全景正中央（yaw 0）所面向的羅盤方位。未校準的全景不顯示熱點。
export function hotspots(links, spots, pos) {
  const byPos = new Map(spots.map((f) => [f.properties.pos, f]));
  const from = byPos.get(pos);
  const node = links.nodes[pos];
  if (!node || !from?.geometry) return [];
  return links.edges.flatMap((edge) => {
    const ends = Array.isArray(edge) ? edge : [edge.from, edge.to];
    if (!ends.includes(pos)) return [];
    const target = byPos.get(ends[0] === pos ? ends[1] : ends[0]);
    if (!target?.geometry) return [];
    // yawOverride 只適用於 edge.from 這一端。
    const override = !Array.isArray(edge) && edge.from === pos ? edge.yawOverride : undefined;
    const yaw = override ?? (bearing(from.geometry.coordinates, target.geometry.coordinates) - node.northOffset + 360) % 360;
    return [{ pos: target.properties.pos, yaw }];
  });
}
