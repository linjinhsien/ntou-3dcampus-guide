// 使用 v5：v6 的主程式與 worker 各含一份共用碼，gzip 合計約 407 KB，超過 350 KB 預算。
import { campusOf } from './campus.js';
import { COLORS, WATER_EDGE, spotLabelFeatures, buildingLabelData, buildingLabelField, buildingLabelSize, prepareBuildings } from './building-model.js';
import boundaries from '../../data/campus-boundaries.geojson?raw';
import facilitiesRaw from '../../data/campus-facilities.geojson?raw';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

const { LngLatBounds, Map, NavigationControl } = maplibregl;

const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
// 底圖自帶的 OSM 建物與 POI 圖層一律移除：建物只能來自站內 campus-buildings.geojson。
const DROPPED_SOURCE_LAYERS = new Set(['building', 'poi']);
const facilitiesData = JSON.parse(facilitiesRaw);

// 傾斜 45° 時 fitBounds 以未傾斜計算，近處邊角的點會被擠出畫面；逐步拉遠直到必須顯示的點都在畫面內。
// 設施點（需要顯示文字標籤）留較大的水平邊界，讓標籤不被畫面邊緣截掉。
function fitVisible(map, view) {
  map.fitBounds(view.bounds, { padding: 40, pitch: view.pitch, duration: 0 });
  const { clientWidth: w, clientHeight: h } = map.getCanvas();
  const inside = ([lng, lat], mx, my) => {
    const p = map.project([lng, lat]);
    return p.x >= mx && p.x <= w - mx && p.y >= my && p.y <= h - my;
  };
  const required = [
    ...view.data.features.map((f) => [f.geometry.coordinates, 16, 16]),
    ...view.facilities.map((f) => [f.geometry.coordinates, 60, 30]),
  ];
  for (let i = 0; i < 20 && required.some(([c, mx, my]) => !inside(c, mx, my)); i++) {
    map.jumpTo({ zoom: map.getZoom() - 0.1 });
  }
}

function campusView(spots, campus, buildingsData) {
  const located = spots.filter(f => f.geometry && campusOf(f.properties.campus) === campus);
  const features = spotLabelFeatures(buildingsData, located, campus);
  const bounds = new LngLatBounds();
  for (const f of features) bounds.extend(f.geometry.coordinates);
  // 初始視角也要涵蓋該校區的設施點（例如第五宿舍離其他景點較遠，否則預設畫面外看不到）。
  const facilities = facilitiesData.features.filter((f) => f.geometry && campusOf(f.properties.campus) === campus);
  for (const f of facilities) bounds.extend(f.geometry.coordinates);
  // 未完成定位時使用已查證的校區範圍，不製造景點座標。
  if (features.length < 2) {
    for (const f of JSON.parse(boundaries).features) {
      if (campusOf(f.properties.campus) !== campus) continue;
      for (const point of f.geometry.coordinates[0]) bounds.extend(point);
    }
  }
  return { data: { type: 'FeatureCollection', features }, bounds, facilities, pitch: 45 };
}

function addBuildings(map, buildingsData, initialLabels, campus, lang) {
  // 碼頭（kind: pier）與附屬設施／非建物（kind: minor）高度固定 0，另放在 piers 來源，以 fill 圖層畫平面外形，不進 fill-extrusion。
  const prepared = prepareBuildings(buildingsData);
  const isFlat = (f) => ['pier', 'minor'].includes(f.properties.render_kind);
  const isUnderground = (f) => f.properties.render_kind === 'underground';
  map.addSource('buildings', { type: 'geojson', data: { ...prepared, features: prepared.features.filter((f) => !isFlat(f) && !isUnderground(f)) } });
  // 地下設施（空蝕水槽）獨立來源與圖層，樣式不同於一般建物。
  map.addSource('underground', { type: 'geojson', data: { ...prepared, features: prepared.features.filter(isUnderground) } });
  map.addSource('piers', { type: 'geojson', data: { ...prepared, features: prepared.features.filter(isFlat) } });
  map.addSource('building-labels', { type: 'geojson', data: initialLabels });
  map.addLayer({
    id: 'campus-buildings',
    type: 'fill-extrusion',
    source: 'buildings',
    filter: ['==', ['get', 'campus'], campus],
    paint: {
      // 高度與顏色由 prepareBuildings 算好：已查證、至少 N 層（下限）、未查證（預設高度）三類。
      'fill-extrusion-height': ['get', 'render_height_m'],
      'fill-extrusion-color': ['match', ['get', 'render_kind'], 'verified', COLORS.verified, 'lower-bound', COLORS['lower-bound'], COLORS['unknown-default']],
      'fill-extrusion-opacity': 0.85,
    },
  }, 'spots');
  // 地下設施（空蝕水槽）：同樣依樓層擠出，但用深藍半透明，外加亮青水紋邊框，與一般建物一眼可分。
  map.addLayer({
    id: 'campus-underground',
    type: 'fill-extrusion',
    source: 'underground',
    filter: ['==', ['get', 'campus'], campus],
    paint: {
      'fill-extrusion-height': ['get', 'render_height_m'],
      'fill-extrusion-color': COLORS.underground,
      'fill-extrusion-opacity': 0.72,
    },
  }, 'spots');
  const undergroundFilter = ['==', ['get', 'campus'], campus];
  map.addLayer({ id: 'campus-underground-glow', type: 'line', source: 'underground', filter: undergroundFilter, layout: { 'line-join': 'round' }, paint: { 'line-color': WATER_EDGE, 'line-width': 9, 'line-blur': 6, 'line-opacity': 0.45 } }, 'spots');
  map.addLayer({ id: 'campus-underground-edge', type: 'line', source: 'underground', filter: undergroundFilter, layout: { 'line-join': 'round' }, paint: { 'line-color': WATER_EDGE, 'line-width': 2.5 } }, 'spots');
  map.addLayer({ id: 'campus-underground-ripple', type: 'line', source: 'underground', filter: undergroundFilter, layout: { 'line-join': 'round' }, paint: { 'line-color': '#e8fdff', 'line-width': 1.2, 'line-offset': -3, 'line-dasharray': [3, 2] } }, 'spots');
  map.addLayer({
    id: 'campus-piers',
    type: 'fill',
    source: 'piers',
    filter: ['==', ['get', 'campus'], campus],
    paint: { 'fill-color': ['match', ['get', 'render_kind'], 'minor', COLORS.minor, COLORS.pier], 'fill-opacity': 0.9, 'fill-outline-color': '#4b7a96' },
  }, 'spots');
  map.addLayer({
    id: 'campus-facility-points',
    type: 'circle',
    source: 'building-labels',
    filter: ['==', ['get', 'facility'], true],
    paint: {
      'circle-color': '#4b7a96',
      'circle-radius': 6,
      'circle-stroke-width': 1.5,
      'circle-stroke-color': '#fff',
    },
  }, 'spots');
  map.addLayer({
    id: 'campus-building-labels',
    type: 'symbol',
    source: 'building-labels',
    filter: ['!=', ['get', 'facility'], true],
    layout: {
      'text-field': buildingLabelField(lang),
      'text-font': ['Noto Sans Regular'],
      'text-size': buildingLabelSize(lang),
      'text-max-width': 9,
      'text-line-height': 1.1,
      'text-variable-anchor': ['center', 'bottom', 'top', 'left', 'right', 'bottom-left', 'bottom-right', 'top-left', 'top-right'],
      'text-radial-offset': 1.5,
      'text-padding': 0,
      'symbol-sort-key': ['coalesce', ['get', 'priority'], 2],
      'text-allow-overlap': false,
    },
    paint: {
      'text-color': '#1f3b4d',
      'text-halo-color': '#ffffff',
      'text-halo-width': 1.5,
    },
  }, 'spot-labels');
  map.addLayer({
    id: 'campus-facility-labels',
    type: 'symbol',
    source: 'building-labels',
    filter: ['==', ['get', 'facility'], true],
    layout: {
      'text-field': buildingLabelField(lang),
      'text-font': ['Noto Sans Regular'],
      'text-size': buildingLabelSize(lang),
      'text-max-width': 9,
      'text-line-height': 1.1,
      'text-variable-anchor': ['top', 'bottom', 'left', 'right', 'top-left', 'top-right', 'bottom-left', 'bottom-right'],
      'text-radial-offset': 0.9,
      'text-padding': 0,
      'text-allow-overlap': false,
    },
    paint: {
      'text-color': '#1f3b4d',
      'text-halo-color': '#ffffff',
      'text-halo-width': 1.5,
    },
  }, 'spot-labels');
}

// 逾時或失敗必須讓呼叫端看得到，不能永遠停在空白畫面。
export const MAP_TIMEOUT_MS = 20000;

function fetchWithTimeout(url, ms = MAP_TIMEOUT_MS) {
  return fetch(url, { signal: AbortSignal.timeout(ms) });
}

// 等到 load。單一圖磚錯誤不應中止；逾時才失敗，並把最後一個 error 事件的原因帶進訊息。
function whenLoaded(map, ms = MAP_TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    let lastError = null;
    let styleReady = false;
    map.once('style.load', () => { styleReady = true; });
    const onError = (e) => { lastError = e?.error?.message ?? 'unknown'; };
    const timer = setTimeout(() => {
      map.off('error', onError);
      // style 已就緒但底圖圖磚遲遲未到：建物與景點來自站內資料，照常顯示，並告知底圖緩慢。
      if (styleReady) return resolve('slow');
      reject(new Error(`map load timeout ${ms}ms${lastError ? `: ${lastError}` : ''}`));
    }, ms);
    map.on('error', onError);
    map.once('load', () => {
      clearTimeout(timer);
      map.off('error', onError);
      resolve();
    });
  });
}

export async function createMap({ container, spots, campus, lang, onSelect, onWarn, styleData, buildingsPromise }) {
  // 呼叫端（main.js）通常已提前平行發出請求並傳入 promise；未提供時才在此自行平行抓取。
  const getJson = (url) => fetchWithTimeout(url).then((r) => {
    if (!r.ok) throw new Error(`${url} HTTP ${r.status}`);
    return r.json();
  });
  const [style, buildingsData] = await Promise.all([styleData ?? getJson(STYLE_URL), buildingsPromise ?? getJson('./data/campus-buildings.geojson')]);
  style.layers = style.layers.filter((l) => !DROPPED_SOURCE_LAYERS.has(l['source-layer']));

  const initial = campusView(spots, campus, buildingsData);
  const map = new Map({
    container,
    style,
    bounds: initial.bounds,
    fitBoundsOptions: { padding: 40 },
    pitch: initial.pitch,
    attributionControl: false,
  });
  map.addControl(new NavigationControl());
  // 僅供測試：?debug=1 才暴露 map，一般使用不會有 window.__map。
  if (new URLSearchParams(location.search).get('debug') === '1') window.__map = map;
  try {
    if (await whenLoaded(map) === 'slow') onWarn?.('mapSlow');
  } catch (error) {
    map.remove();
    throw error;
  }
  // 建構時的 bounds 以未傾斜計算；傾斜 45° 後邊角的點（如第五宿舍）會被擠出畫面，載入後以 pitch 重新取景。
  fitVisible(map, initial);

  map.addSource('spots', { type: 'geojson', data: initial.data, cluster: true, clusterRadius: 30, clusterMaxZoom: 16 });
  map.addLayer({
    id: 'spots', type: 'circle', source: 'spots', filter: ['!', ['has', 'point_count']],
    paint: {
      'circle-color': ['case', ['==', ['get', 'coord_status'], 'verified'], '#d6451f', '#e8a317'],
      'circle-radius': 8, 'circle-stroke-width': 2, 'circle-stroke-color': '#fff',
    },
  });
  map.addLayer({ id: 'clusters', type: 'circle', source: 'spots', filter: ['has', 'point_count'], paint: { 'circle-color': '#053a5f', 'circle-radius': 16 } });
  map.addLayer({
    id: 'spot-labels', type: 'symbol', source: 'spots', filter: ['!', ['has', 'point_count']],
    layout: { 'text-field': buildingLabelField(lang), 'text-font': ['Noto Sans Regular'], 'text-size': 12, 'text-offset': [0, 1.2], 'text-anchor': 'top' },
    paint: { 'text-halo-color': '#fff', 'text-halo-width': 1.5 },
  });
  map.addLayer({
    id: 'cluster-count', type: 'symbol', source: 'spots', filter: ['has', 'point_count'],
    layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Regular'], 'text-size': 13, 'text-padding': 10, 'text-allow-overlap': true },
    paint: { 'text-color': '#fff' },
  });

  let currentLabelCount = 0;
  function buildingsVisible() {
    return Boolean(map.getLayer('campus-buildings') && map.getLayoutProperty('campus-buildings', 'visibility') !== 'none');
  }
  function syncDebug() {
    const c = map.getCenter();
    container.dataset.pitch = String(Math.round(map.getPitch() * 1000) / 1000);
    container.dataset.buildingsVisible = String(buildingsVisible());
    container.dataset.center = `${c.lat.toFixed(6)},${c.lng.toFixed(6)}`;
  }
  Object.defineProperty(container, 'mapDebug', {
    configurable: true,
    get: () => ({
      pitch: map.getPitch(),
      center: (() => { const c = map.getCenter(); return { lat: c.lat, lng: c.lng }; })(),
      buildingsVisible: buildingsVisible(),
      buildingsFilter: map.getLayer('campus-buildings') ? map.getFilter('campus-buildings') : null,
      buildingLabelsVisible: Boolean(map.getLayer('campus-building-labels') && map.getLayoutProperty('campus-building-labels', 'visibility') !== 'none'),
      buildingLabelsCount: currentLabelCount,
      inBounds: (lng, lat) => map.getBounds().contains([lng, lat]),
      project: (lng, lat) => { const p = map.project([lng, lat]); return { x: p.x, y: p.y }; },
    }),
  });

  function applyView(view) {
    map.setMaxPitch(60);
    const labels = buildingLabelData(buildingsData, facilitiesData, view.data.features, campus);
    currentLabelCount = labels.features.length;
    if (!map.getLayer('campus-buildings')) addBuildings(map, buildingsData, labels, campus, lang);
    else map.getSource('building-labels').setData(labels);
    map.setFilter('campus-buildings', ['==', ['get', 'campus'], campus]);
    map.setFilter('campus-piers', ['==', ['get', 'campus'], campus]);
    for (const id of ['campus-underground', 'campus-underground-glow', 'campus-underground-edge', 'campus-underground-ripple']) map.setFilter(id, ['==', ['get', 'campus'], campus]);
    map.setLayoutProperty('campus-buildings', 'visibility', 'visible');
    map.setLayoutProperty('campus-building-labels', 'visibility', 'visible');
    map.setLayoutProperty('campus-facility-labels', 'visibility', 'visible');
    container.dataset.markers = view.data.features.length;
    container.dataset.campus = campus;
    syncDebug();
  }
  applyView(initial);
  map.on('moveend', syncDebug);
  map.on('idle', () => {
    container.dataset.idleCampus = campus;
    syncDebug();
  });

  map.on('click', 'spots', (e) => onSelect(e.features[0].properties.pos));
  map.on('click', 'clusters', async (e) => {
    const clickedCampus = campus;
    const [cluster] = e.features;
    const zoom = await map.getSource('spots').getClusterExpansionZoom(cluster.properties.cluster_id);
    if (clickedCampus !== campus) return;
    map.easeTo({ center: cluster.geometry.coordinates, zoom });
  });

  return {
    setCampus(next) {
      if (campus === next) return;
      map.stop();
      campus = next;
      const view = campusView(spots, campus, buildingsData);
      applyView(view);
      map.getSource('spots').setData(view.data);
      fitVisible(map, view);
    },
    setLang: (next) => {
      lang = next;
      map.setLayoutProperty('spot-labels', 'text-field', buildingLabelField(next));
      for (const layer of ['campus-building-labels', 'campus-facility-labels']) {
        if (!map.getLayer(layer)) continue;
        map.setLayoutProperty(layer, 'text-field', buildingLabelField(next));
        map.setLayoutProperty(layer, 'text-size', buildingLabelSize(next));
      }
    },
    focus: (feature) => feature.geometry && map.easeTo({ center: feature.geometry.coordinates, zoom: 18 }),
  };
}
