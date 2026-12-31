// 使用 v5：v6 的主程式與 worker 各含一份共用碼，gzip 合計約 407 KB，超過 350 KB 預算。
import { campusOf } from './campus.js';
import boundaries from '../../data/campus-boundaries.geojson?raw';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

const { LngLatBounds, Map, NavigationControl } = maplibregl;

const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
const METERS_PER_LEVEL = 3.5;
// 底圖自帶的 OSM 建物與 POI 圖層一律移除：建物只能來自站內 campus-buildings.geojson。
const DROPPED_SOURCE_LAYERS = new Set(['building', 'poi']);

function campusView(spots, campus) {
  const features = spots.filter(f => f.geometry && campusOf(f.properties.campus) === campus);
  const bounds = new LngLatBounds();
  for (const f of features) bounds.extend(f.geometry.coordinates);
  // 未完成定位時使用已查證的校區範圍，不製造景點座標。
  if (features.length < 2) {
    for (const f of JSON.parse(boundaries).features) {
      if (campusOf(f.properties.campus) !== campus) continue;
      for (const point of f.geometry.coordinates[0]) bounds.extend(point);
    }
  }
  return { data: { type: 'FeatureCollection', features }, bounds, pitch: 45 };
}

function buildingLabelField(lang) {
  return lang === 'en'
    ? ['coalesce', ['get', 'name_en'], ['get', 'name_zh'], '']
    : ['coalesce', ['get', 'name_zh'], ['get', 'name_en'], ''];
}

function buildingLabelFilter(campus) {
  return ['all', ['==', ['get', 'campus'], campus], ['!=', ['coalesce', ['get', 'name_zh'], ['get', 'name_en'], ''], '']];
}

function addBuildings(map, campus, lang) {
  map.addSource('buildings', { type: 'geojson', data: './data/campus-buildings.geojson' });
  map.addLayer({
    id: 'campus-buildings',
    type: 'fill-extrusion',
    source: 'buildings',
    filter: ['==', ['get', 'campus'], campus],
    paint: {
      // 未查證樓層的建物不拉伸，只畫出輪廓面。
      'fill-extrusion-height': ['coalesce', ['get', 'height_m'], ['*', ['coalesce', ['get', 'levels'], 0], METERS_PER_LEVEL]],
      'fill-extrusion-color': ['case', ['==', ['get', 'levels'], null], '#c9c9c9', '#8fb3c9'],
      'fill-extrusion-opacity': 0.85,
    },
  }, 'clusters');
  map.addLayer({
    id: 'campus-building-labels',
    type: 'symbol',
    source: 'buildings',
    filter: buildingLabelFilter(campus),
    layout: {
      'text-field': buildingLabelField(lang),
      'text-font': ['Noto Sans Regular'],
      'text-size': 11,
      'text-max-width': 8,
      'text-optional': true,
    },
    paint: {
      'text-color': '#1f3b4d',
      'text-halo-color': '#ffffff',
      'text-halo-width': 1.5,
    },
  }, 'clusters');
}

export async function createMap({ container, spots, campus, lang, onSelect }) {
  const response = await fetch(STYLE_URL);
  if (!response.ok) throw new Error(`style HTTP ${response.status}`);
  const style = await response.json();
  style.layers = style.layers.filter((l) => !DROPPED_SOURCE_LAYERS.has(l['source-layer']));

  const initial = campusView(spots, campus);
  const map = new Map({
    container,
    style,
    bounds: initial.bounds,
    fitBoundsOptions: { padding: 40 },
    pitch: initial.pitch,
    attributionControl: false,
  });
  map.addControl(new NavigationControl());
  await new Promise((resolve) => map.once('load', resolve));

  map.addSource('spots', { type: 'geojson', data: initial.data, cluster: true, clusterRadius: 30, clusterMaxZoom: 16 });
  map.addLayer({ id: 'clusters', type: 'circle', source: 'spots', filter: ['has', 'point_count'], paint: { 'circle-color': '#053a5f', 'circle-radius': 16 } });
  map.addLayer({
    id: 'cluster-count', type: 'symbol', source: 'spots', filter: ['has', 'point_count'],
    layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Regular'], 'text-size': 13, 'text-allow-overlap': true },
    paint: { 'text-color': '#fff' },
  });
  map.addLayer({
    id: 'spots', type: 'circle', source: 'spots', filter: ['!', ['has', 'point_count']],
    paint: {
      'circle-color': ['case', ['==', ['get', 'coord_status'], 'verified'], '#d6451f', '#e8a317'],
      'circle-radius': 8, 'circle-stroke-width': 2, 'circle-stroke-color': '#fff',
    },
  });
  map.addLayer({
    id: 'spot-labels', type: 'symbol', source: 'spots', filter: ['!', ['has', 'point_count']],
    layout: { 'text-field': ['get', `name_${lang}`], 'text-font': ['Noto Sans Regular'], 'text-size': 12, 'text-offset': [0, 1.2], 'text-anchor': 'top' },
    paint: { 'text-halo-color': '#fff', 'text-halo-width': 1.5 },
  });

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
      buildingLabelsFilter: map.getLayer('campus-building-labels') ? map.getFilter('campus-building-labels') : null,
      inBounds: (lng, lat) => map.getBounds().contains([lng, lat]),
      project: (lng, lat) => { const p = map.project([lng, lat]); return { x: p.x, y: p.y }; },
    }),
  });

  function applyView(view) {
    map.setMaxPitch(60);
    if (!map.getLayer('campus-buildings')) addBuildings(map, campus, lang);
    map.setFilter('campus-buildings', ['==', ['get', 'campus'], campus]);
    map.setLayoutProperty('campus-buildings', 'visibility', 'visible');
    map.setFilter('campus-building-labels', buildingLabelFilter(campus));
    // 該校區尚無景點座標時顯示建物名稱；已有景點標記時隱藏，避免與圓點及景點標籤重疊重複。
    map.setLayoutProperty('campus-building-labels', 'visibility', view.data.features.length === 0 ? 'visible' : 'none');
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
      const view = campusView(spots, campus);
      applyView(view);
      map.getSource('spots').setData(view.data);
      map.fitBounds(view.bounds, { padding: 40, pitch: view.pitch, duration: 0 });
    },
    setLang: (next) => {
      lang = next;
      map.setLayoutProperty('spot-labels', 'text-field', ['get', `name_${next}`]);
      if (map.getLayer('campus-building-labels')) {
        map.setLayoutProperty('campus-building-labels', 'text-field', buildingLabelField(next));
      }
    },
    focus: (feature) => feature.geometry && map.easeTo({ center: feature.geometry.coordinates, zoom: 18 }),
  };
}
