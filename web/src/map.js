// 使用 v5：v6 的主程式與 worker 各含一份共用碼，gzip 合計約 407 KB，超過 350 KB 預算。
import { campusOf } from './campus.js';
import boundaries from '../../data/campus-boundaries.geojson?raw';
import facilitiesRaw from '../../data/campus-facilities.geojson?raw';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

const { LngLatBounds, Map, NavigationControl } = maplibregl;

const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
const METERS_PER_LEVEL = 3.5;
const LABEL_DEDUP_METERS = 25;
// 底圖自帶的 OSM 建物與 POI 圖層一律移除：建物只能來自站內 campus-buildings.geojson。
const DROPPED_SOURCE_LAYERS = new Set(['building', 'poi']);
const facilitiesData = JSON.parse(facilitiesRaw);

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

function buildingLabelSize(lang) {
  return lang === 'en' ? 10 : 11;
}

function ringCentroid(geometry) {
  const ring = geometry.type === 'MultiPolygon' ? geometry.coordinates[0][0] : geometry.coordinates[0];
  const open = ring.length > 1 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]
    ? ring.slice(0, -1)
    : ring;
  return [
    open.reduce((sum, p) => sum + p[0], 0) / open.length,
    open.reduce((sum, p) => sum + p[1], 0) / open.length,
  ];
}

function distanceMeters(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b[1] - a[1]) * 111_320;
  const dLng = (b[0] - a[0]) * 111_320 * Math.cos(((a[1] + b[1]) / 2) * rad);
  return Math.hypot(dLat, dLng);
}

function buildingLabelData(buildingsData, facilities, viewFeatures, campus) {
  const spotNames = new Set();
  const spotCoords = [];
  for (const f of viewFeatures) {
    const p = f.properties;
    if (p.name_zh) spotNames.add(p.name_zh);
    for (const alias of p.aliases ?? []) {
      if (alias) spotNames.add(alias);
    }
    if (f.geometry?.coordinates) spotCoords.push(f.geometry.coordinates);
  }
  const features = [];
  for (const f of buildingsData.features ?? []) {
    const p = f.properties;
    if (p.campus !== campus || (!p.name_zh && !p.name_en)) continue;
    const centre = ringCentroid(f.geometry);
    if ((p.name_zh && spotNames.has(p.name_zh)) || spotCoords.some((c) => distanceMeters(centre, c) < LABEL_DEDUP_METERS)) {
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
        priority: p.levels ? 1 : 2,
        facility: false,
      },
    });
  }
  for (const f of facilities.features ?? []) {
    const p = f.properties;
    if (p.campus !== campus) continue;
    features.push({
      type: 'Feature',
      geometry: f.geometry,
      properties: { ...p, priority: 1, facility: true },
    });
  }
  return { type: 'FeatureCollection', features };
}

function addBuildings(map, buildingsData, initialLabels, campus, lang) {
  map.addSource('buildings', { type: 'geojson', data: buildingsData });
  map.addSource('building-labels', { type: 'geojson', data: initialLabels });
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
      'text-variable-anchor': ['top', 'bottom', 'left', 'right'],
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

export async function createMap({ container, spots, campus, lang, onSelect }) {
  const [response, buildingsResponse] = await Promise.all([
    fetch(STYLE_URL),
    fetch('./data/campus-buildings.geojson'),
  ]);
  if (!response.ok) throw new Error(`style HTTP ${response.status}`);
  if (!buildingsResponse.ok) throw new Error(`buildings HTTP ${buildingsResponse.status}`);
  const [style, buildingsData] = await Promise.all([response.json(), buildingsResponse.json()]);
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
    layout: { 'text-field': ['get', `name_${lang}`], 'text-font': ['Noto Sans Regular'], 'text-size': 12, 'text-offset': [0, 1.2], 'text-anchor': 'top' },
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
      const view = campusView(spots, campus);
      applyView(view);
      map.getSource('spots').setData(view.data);
      map.fitBounds(view.bounds, { padding: 40, pitch: view.pitch, duration: 0 });
    },
    setLang: (next) => {
      lang = next;
      map.setLayoutProperty('spot-labels', 'text-field', ['get', `name_${next}`]);
      for (const layer of ['campus-building-labels', 'campus-facility-labels']) {
        if (!map.getLayer(layer)) continue;
        map.setLayoutProperty(layer, 'text-field', buildingLabelField(next));
        map.setLayoutProperty(layer, 'text-size', buildingLabelSize(next));
      }
    },
    focus: (feature) => feature.geometry && map.easeTo({ center: feature.geometry.coordinates, zoom: 18 }),
  };
}
