// 使用 v5：v6 的主程式與 worker 各含一份共用碼，gzip 合計約 407 KB，超過 350 KB 預算。
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

const { LngLatBounds, Map, NavigationControl } = maplibregl;

const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
const METERS_PER_LEVEL = 3.5;
// 底圖自帶的 OSM 建物與 POI 圖層一律移除：建物只能來自站內 campus-buildings.geojson。
const DROPPED_SOURCE_LAYERS = new Set(['building', 'poi']);

export async function createMap({ container, spots, lang, onSelect }) {
  const response = await fetch(STYLE_URL);
  if (!response.ok) throw new Error(`style HTTP ${response.status}`);
  const style = await response.json();
  style.layers = style.layers.filter((l) => !DROPPED_SOURCE_LAYERS.has(l['source-layer']));

  const located = spots.filter((f) => f.geometry && f.properties.campus !== 'matsu');
  const bounds = new LngLatBounds();
  for (const f of located) bounds.extend(f.geometry.coordinates);

  const map = new Map({
    container,
    style,
    bounds,
    fitBoundsOptions: { padding: 40 },
    pitch: 45,
    attributionControl: false,
  });
  map.addControl(new NavigationControl());
  await new Promise((resolve) => map.once('load', resolve));

  map.addSource('buildings', { type: 'geojson', data: './data/campus-buildings.geojson' });
  map.addLayer({
    id: 'campus-buildings',
    type: 'fill-extrusion',
    source: 'buildings',
    paint: {
      // 未查證樓層的建物不拉伸，只畫出輪廓面。
      'fill-extrusion-height': ['coalesce', ['get', 'height_m'], ['*', ['coalesce', ['get', 'levels'], 0], METERS_PER_LEVEL]],
      'fill-extrusion-color': ['case', ['==', ['get', 'levels'], null], '#c9c9c9', '#8fb3c9'],
      'fill-extrusion-opacity': 0.85,
    },
  });

  map.addSource('spots', { type: 'geojson', data: { type: 'FeatureCollection', features: located }, cluster: true, clusterRadius: 30, clusterMaxZoom: 16 });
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

  map.on('click', 'spots', (e) => onSelect(e.features[0].properties.pos));
  map.on('click', 'clusters', async (e) => {
    const [cluster] = e.features;
    const zoom = await map.getSource('spots').getClusterExpansionZoom(cluster.properties.cluster_id);
    map.easeTo({ center: cluster.geometry.coordinates, zoom });
  });

  return {
    markerCount: located.length,
    setLang: (next) => map.setLayoutProperty('spot-labels', 'text-field', ['get', `name_${next}`]),
    focus: (feature) => feature.geometry && map.easeTo({ center: feature.geometry.coordinates, zoom: 18 }),
  };
}
