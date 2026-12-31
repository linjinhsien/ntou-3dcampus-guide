import maplibre from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Viewer } from '@photo-sphere-viewer/core';
import '@photo-sphere-viewer/core/index.css';
import boundaries from '../../data/campus-boundaries.geojson?raw';
import buildings from '../../data/campus-buildings.geojson?raw';

import drafts from './drafts.json';

const $ = selector => document.querySelector(selector);
const areas = JSON.parse(boundaries).features;
const campus = $('#campus');
for (const { properties: p } of areas) campus.add(new Option(p.name_zh, p.campus));
const states = { missing: '待定位', candidate: '候選', placed: '待複核', verified: '已複核' };
const copyStates = { missing: '未撰寫', draft: '草稿 · 尚未核准', approved: '已核准' };
const format = xy => xy.map(n => Number(n.toFixed(6)) === n ? n.toFixed(6) : String(n));
let data, current, draft, viewer, marker, pin, busy = false;
const group = () => data.features.filter(f => f.properties.campus === campus.value);
const area = () => areas.find(f => f.properties.campus === campus.value);
function fit() {
  const bounds = new maplibre.LngLatBounds();
  for (const point of area().geometry.coordinates[0]) bounds.extend(point);
  map.fitBounds(bounds, { padding: 28, duration: 0 });
}

async function baseStyle() {
  try {
    const style = await (await fetch('https://tiles.openfreemap.org/styles/liberty',
      { signal: AbortSignal.timeout(5000) })).json();
    style.layers = style.layers.filter(l => !['building', 'poi'].includes(l['source-layer']));
    return style;
  } catch {
    $('#legend').prepend('底圖離線，僅顯示校區與建物。');
    return { version: 8, sources: {}, layers: [] };
  }
}

const style = await baseStyle();
const map = new maplibre.Map({ container: 'map', style, attributionControl: false });
map.addControl(new maplibre.NavigationControl({ showCompass: false }));
map.addControl(new maplibre.AttributionControl({ compact: true, customAttribution: style.layers.length ? undefined :
  '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>' }));
map.once('style.load', () => {
  map.addSource('areas', { type: 'geojson', data: JSON.parse(boundaries) });
  map.addSource('buildings', { type: 'geojson', data: JSON.parse(buildings) });
  map.addLayer({ id: 'footprints', source: 'buildings', type: 'fill',
    paint: { 'fill-color': '#83afbd', 'fill-outline-color': '#407489', 'fill-opacity': 0.72 } });
  map.addLayer({ id: 'border', source: 'areas', type: 'line',
    paint: { 'line-color': '#087d72', 'line-width': 2, 'line-dasharray': [3, 2] } });
});
$('#fit').onclick = fit;

function renderList() {
  const rows = group();
  const done = rows.filter(f => f.properties.coord_status === 'verified').length;
  $('#progress').textContent = `已複核 ${done} / ${rows.length} 個景點`;
  $('#next').disabled = rows.length === done;
  $('nav').replaceChildren(...rows.map(f => {
    const p = f.properties;
    const button = document.createElement('button');
    button.textContent = p.pos + '　' + p.name_zh;
    const status = document.createElement('small');
    status.textContent = states[p.coord_status];
    status.title = p.coord_status;
    button.append(status);
    button.setAttribute('aria-current', String(f === current));
    button.onclick = () => select(f);
    return button;
  }));
  $('[aria-current=true]').scrollIntoView({ block: 'nearest' });
}

function showCopy(feature) {
  const p = feature.properties;
  const note = drafts[p.pos];
  const hasCopy = Boolean(p.desc_zh || p.desc_en || note);
  $('#copy').hidden = !hasCopy;
  $('#copy-summary').textContent = `雙語文案 · ${copyStates[p.desc_status] ?? p.desc_status}`;
  $('#review').value = hasCopy ? p.pos : '';
  $('#zh').textContent = p.desc_zh ?? note?.zh ?? '';
  $('#en').textContent = p.desc_en ?? note?.en ?? '';
  $('#details').textContent = note?.details ?? '';
  const sources = p.desc_sources?.length
    ? p.desc_sources
    : (note?.sources ?? []).map(url => ({ url, checked_on: null }));
  $('#sources').replaceChildren(...sources.map(({ url, checked_on }, i) => {
    const link = document.createElement('a');
    link.href = url;
    const dateText = checked_on ? ` (${checked_on})` : '';
    link.textContent = `來源 ${i + 1} · ${new URL(url).hostname}${dateText} ↗`;
    link.target = '_blank';
    link.rel = 'noreferrer';
    return link;
  }));
}

function select(feature) {
  current = feature;
  draft = null;
  pin?.remove();
  marker?.remove();
  viewer?.destroy();
  viewer = null;
  const p = current.properties;
  const xy = current.geometry?.coordinates;
  renderList();
  showCopy(current);
  $('#title').textContent = p.name_zh + ' · ' + p.pos + '　' + states[p.coord_status];
  $('#message').textContent = '';
  $('#original').href = p.pano.source_url;
  $('#photo').textContent = '';
  if (data.photos.includes(p.pos)) {
    viewer = new Viewer({ container: $('#photo'), panorama: '/photo/' + p.pos,
      navbar: ['zoom', 'fullscreen'] });
  } else {
    $('#photo').textContent = '本機尚無 ' + p.pos + '-2k.webp，請開啟下方原圖比對。';
  }
  fit();
  if (xy) {
    marker = new maplibre.Marker({ color: p.coord_status === 'candidate' ? '#d96c10' : '#195ba5' })
      .setLngLat(xy).addTo(map);
    map.jumpTo({ center: xy, zoom: Math.max(17, map.getZoom()) });
  }
  $('#record').textContent = [
    xy && (p.coord_status === 'candidate' ? 'OSM 候選（僅供參考）' : '原座標 ') + format(xy).join(', '),
    p.coord_by && '定位者 ' + p.coord_by, p.coord_note && '依據 ' + p.coord_note,
    p.coord_checked_by && '複核者 ' + p.coord_checked_by,
  ].filter(Boolean).join('　｜　') || '目前無座標，請依全景與現地資訊定位。';
  $('#place').reset();
  $('#verify').reset();
  $('#coords').textContent = '請在地圖點選拍攝位置';
  $('#place button').disabled = true;
  $('#verify').hidden = p.coord_status !== 'placed';
  $('#place').hidden = !$('#verify').hidden;
}

campus.onchange = () => select(group()[0]);
$('#next').onclick = () => {
  const rows = group();
  const start = rows.indexOf(current) + 1;
  select([...rows.slice(start), ...rows.slice(0, start)].find(f => f.properties.coord_status !== 'verified'));
};
$('#adjust').onclick = () => {
  $('#verify').hidden = true;
  $('#place').hidden = false;
};
map.on('click', ({ lngLat }) => {
  if (!current || busy || !$('#verify').hidden) return;
  draft = lngLat.wrap().toArray().map(n => n.toFixed(6));
  pin?.remove();
  pin = new maplibre.Marker({ color: '#00845e' }).setLngLat(draft.map(Number)).addTo(map);
  $('#coords').textContent = draft.join(', ');
  $('#place button').disabled = false;
  $('#message').textContent = '';
});

async function submit(event) {
  event.preventDefault();
  const action = event.target.id;
  const { pos, coord_status } = current.properties;
  if (busy || (action === 'place' && !draft)) return;
  if (coord_status === 'verified' && !confirm('重新定位會撤銷已完成的複核，確定儲存？')) return;
  const body = { ...Object.fromEntries(new FormData(event.target)), action, pos, campus: campus.value,
    revision: data.revision, coordinates: action === 'place' ? draft : format(current.geometry.coordinates) };
  busy = $('main').inert = true;
  try {
    const res = await fetch('/spots', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body) });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error);
    data = result;
    select(group().find(f => f.properties.pos === pos));
    $('#message').textContent = action === 'place' ? '已儲存定位，請由另一人複核。' : '已完成複核。';
  } catch (error) {
    $('#message').textContent = error.message;
  } finally {
    busy = $('main').inert = false;
  }
}
$('#place').onsubmit = $('#verify').onsubmit = submit;
data = await (await fetch('/spots')).json();
for (const { properties: p } of data.features) {
  if (p.desc_zh || p.desc_en || drafts[p.pos]) {
    $('#review').add(new Option(p.pos + ' · ' + p.name_zh, p.pos));
  }
}
$('#review').onchange = () => {
  const f = data.features.find(f => f.properties.pos === $('#review').value);
  if (!f) return;
  campus.value = f.properties.campus;
  select(f);
  $('#copy').open = true;
};
select(group()[0]);
