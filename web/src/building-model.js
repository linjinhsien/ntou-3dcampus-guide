// 建物渲染的純函式：不得 import maplibre 或碰 DOM，才能用 node:test 測。
export const METERS_PER_LEVEL = 3.5;
export const LABEL_DEDUP_METERS = 25;
// 缺樓層資料的建物以此預設層數擠出，只供顯示，不得寫回 data 的 levels。
export const DEFAULT_UNKNOWN_LEVELS = 3;
export const COLORS = { verified: '#8fb3c9', 'lower-bound': '#d9b86c', 'unknown-default': '#c58fd6', pier: '#9fc3d1', minor: '#b8b8c0', underground: '#0b3a8c' };
// 地下設施（例：空蝕水槽）的亮青邊框與水紋線色。
export const WATER_EDGE = '#22e5ff';

const hasLevels = (p) => p.levels !== null && p.levels !== undefined;
const validMin = (n) => Number.isInteger(n) && n >= 1 && n <= 15;

export function classifyBuilding(props) {
  if (props.kind === 'pier') return 'pier';
  // 廁所等附屬設施與疑似誤標的多邊形：只畫平面，不擠出，也不以預設高度示意。
  if (props.kind === 'minor') return 'minor';
  // 地下設施：地上層數照常擠出，另以深藍半透明與亮青水紋邊框標示其地下部分（underground_levels）。
  if (hasLevels(props) && Number.isInteger(props.underground_levels) && props.underground_levels > 0) return 'underground';
  if (hasLevels(props)) return 'verified';
  if (validMin(props.levels_min)) return 'lower-bound';
  return 'unknown-default';
}

export function renderHeightMeters(props) {
  const kind = classifyBuilding(props);
  if (kind === 'pier' || kind === 'minor') return 0;
  if (typeof props.height_m === 'number' && Number.isFinite(props.height_m)) return props.height_m;
  if (kind === 'verified' || kind === 'underground') return props.levels * METERS_PER_LEVEL;
  if (kind === 'lower-bound') return props.levels_min * METERS_PER_LEVEL;
  return DEFAULT_UNKNOWN_LEVELS * METERS_PER_LEVEL;
}

export function prepareBuildings(collection) {
  return {
    ...collection,
    features: (collection.features ?? []).map((f) => ({
      ...f,
      properties: { ...f.properties, render_height_m: renderHeightMeters(f.properties), render_kind: classifyBuilding(f.properties) },
    })),
  };
}

// 標籤文字：lower-bound 附註「≥N 層」（英文「≥N F」），其餘不附註。缺目前語言名稱時退回另一語言。
export function buildingLabelText(props, lang) {
  const name = (lang === 'en' ? props.name_en || props.name_zh : props.name_zh || props.name_en) || '';
  if (!name || classifyBuilding(props) !== 'lower-bound') return name;
  return `${name}\n≥${props.levels_min} ${lang === 'en' ? 'F' : '層'}`;
}

export function buildingLabelField(lang) {
  return lang === 'en'
    ? ['coalesce', ['get', 'label_en'], ['get', 'label_zh'], '']
    : ['coalesce', ['get', 'label_zh'], ['get', 'label_en'], ''];
}

export function buildingLabelSize(lang) {
  return lang === 'en' ? 10 : 11;
}

export function ringCentroid(geometry) {
  const ring = geometry.type === 'MultiPolygon' ? geometry.coordinates[0][0] : geometry.coordinates[0];
  const open = ring.length > 1 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]
    ? ring.slice(0, -1)
    : ring;
  return [
    open.reduce((sum, p) => sum + p[0], 0) / open.length,
    open.reduce((sum, p) => sum + p[1], 0) / open.length,
  ];
}

export function distanceMeters(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b[1] - a[1]) * 111_320;
  const dLng = (b[0] - a[0]) * 111_320 * Math.cos(((a[1] + b[1]) / 2) * rad);
  return Math.hypot(dLat, dLng);
}

function withLabels(props) {
  return { ...props, label_zh: buildingLabelText(props, 'zh'), label_en: buildingLabelText(props, 'en') };
}

// 只沿用匯出時雙向唯一配對的建物。距離近或共用別名都不代表是同一棟。
export function spotLabelFeatures(buildingsData, viewFeatures, campus) {
  const lower = new Map();
  for (const { properties: p } of buildingsData.features) {
    if (p.campus === campus && p.osm_id && classifyBuilding(p) === 'lower-bound') {
      lower.set(p.osm_id, p.levels_min);
    }
  }
  return viewFeatures.map(f => {
    const p = f.properties;
    const levels_min = lower.get(p.building_id);
    return { ...f, properties: withLabels(levels_min ? { ...p, levels_min } : p) };
  });
}

export function buildingLabelData(buildingsData, facilities, viewFeatures, campus) {
  const annotated = new Set();
  const spotNames = new Set();
  const spotCoords = [];
  for (const f of viewFeatures) {
    const p = f.properties;
    if (p.building_id && validMin(p.levels_min)) annotated.add(p.building_id);
    if (p.name_zh) spotNames.add(p.name_zh);
    for (const alias of p.aliases ?? []) {
      if (alias) spotNames.add(alias);
    }
    if (f.geometry?.coordinates) spotCoords.push(f.geometry.coordinates);
  }
  const features = [];
  // 已有建物多邊形的設施點不再另畫點與標籤，避免同名重複。
  const polygonNames = new Set((buildingsData.features ?? []).filter((f) => f.properties.campus === campus).map((f) => f.properties.name_zh));
  for (const f of buildingsData.features ?? []) {
    const p = f.properties;
    if (p.campus !== campus || (!p.name_zh && !p.name_en)) continue;
    const centre = ringCentroid(f.geometry);
    // 下限只能在資訊已轉移至景點時去重，否則保留獨立建物標籤。
    if (classifyBuilding(p) === 'lower-bound') {
      if (annotated.has(p.osm_id)) continue;
    } else if ((p.name_zh && spotNames.has(p.name_zh)) || spotCoords.some((c) => distanceMeters(centre, c) < LABEL_DEDUP_METERS)) {
      continue;
    }
    features.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: centre },
      properties: {
        osm_id: p.osm_id,
        campus: p.campus,
        name_zh: p.name_zh,
        name_en: p.name_en,
        label_zh: buildingLabelText(p, 'zh'),
        label_en: buildingLabelText(p, 'en'),
        priority: hasLevels(p) ? 1 : 2,
        facility: false,
      },
    });
  }
  for (const f of facilities.features ?? []) {
    const p = f.properties;
    if (p.campus !== campus || polygonNames.has(p.name_zh)) continue;
    features.push({
      type: 'Feature',
      geometry: f.geometry,
      properties: { ...withLabels(p), priority: 1, facility: true },
    });
  }
  return { type: 'FeatureCollection', features };
}
