import './style.css';
import { hotspots } from './bearing.js';
import { campusOf, resolveView } from './campus.js';
import { UI, pickLang, spotName } from './i18n.js';
import { searchSpots } from './search.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const state = { lang: pickLang(params.get('lang'), readStored()), selected: null, spots: [], map: null, notice: null, panos: {}, links: { nodes: {}, edges: [] }, pano: null };
let viewer = null;
let viewerKey = null;

function readStored() {
  try { return localStorage.getItem('lang'); } catch { return null; }
}

function hasWebgl() {
  return Boolean(document.createElement('canvas').getContext('webgl2'));
}

const byPos = (pos) => state.spots.find((f) => f.properties.pos === pos);

function spotButton(feature) {
  const li = document.createElement('li');
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.pos = feature.properties.pos;
  button.textContent = spotName(feature.properties, state.lang);
  button.addEventListener('click', () => select(feature.properties.pos));
  li.append(button);
  return li;
}

function renderList() {
  const t = UI[state.lang];
  $('list').replaceChildren(...Object.keys(t.campus).flatMap((campus) => {
    const heading = document.createElement('h2');
    heading.textContent = t.campus[campus];
    const ul = document.createElement('ul');
    ul.append(...state.spots.filter((f) => f.properties.campus === campus).map(spotButton));
    heading.hidden = ul.hidden = campusOf(campus) !== state.campus;
    return [heading, ul];
  }));
}

function renderResults() {
  const query = $('search').value;
  const results = $('results');
  results.hidden = !query.trim();
  const found = searchSpots(state.spots, query);
  if (found.length) results.replaceChildren(...found.map(spotButton));
  else {
    const li = document.createElement('li');
    li.textContent = UI[state.lang].noResult;
    results.replaceChildren(li);
  }
}

function renderCard() {
  const feature = state.selected && byPos(state.selected);
  $('card').hidden = !feature;
  if (!feature) return;
  const t = UI[state.lang];
  const p = feature.properties;
  $('card-name').textContent = spotName(p, state.lang);
  $('card-campus').textContent = t.campus[p.campus];
  $('building').hidden = !p.building;
  if (p.building) {
    $('levels').textContent = t.levels(p.building.levels);
    $('level-source').textContent = t.floorSource;
    $('level-source').href = p.building.source;
  } else {
    $('levels').textContent = '';
    $('level-source').removeAttribute('href');
  }
  const desc = p.desc_status === 'approved' ? p[`desc_${state.lang}`] : null;
  $('card-desc').textContent = desc ?? '';
  $('card-desc').hidden = !desc;
  const coordNote = !feature.geometry ? t.noCoord : p.coord_status === 'verified' ? '' : t.unverified;
  $('card-coord').textContent = coordNote;
  $('card-coord').hidden = !coordNote;
  $('card-pano').disabled = !state.panos[state.selected];
  // 只有該景點確實有全景時，才在景點卡開啟後預取 PSV 區塊（不抓任何圖片、不在首屏）。
  if (state.panos[state.selected]) import('./pano.js').catch(() => {});
  $('card-pano').textContent = state.panos[state.selected] ? t.enter : t.pano;
}

function render() {
  const t = UI[state.lang];
  document.documentElement.lang = state.lang === 'en' ? 'en' : 'zh-Hant';
  document.title = t.title;
  $('title').textContent = t.title;
  $('campuses').setAttribute('aria-label', t.campuses);
  for (const campus of ['keelung', 'matsu']) {
    $(campus).textContent = t[campus];
    $(campus).setAttribute('aria-pressed', String(state.campus === campus));
  }
  $('address').hidden = state.campus !== 'matsu';
  $('address').textContent = t.address;
  state.map?.setCampus(state.campus);
  $('search').placeholder = t.search;
  $('search').setAttribute('aria-label', t.search);
  $('lang').textContent = t.switchTo;
  $('close').setAttribute('aria-label', t.close);
  const preview = state.spots.some((f) => f.properties.coord_status !== 'verified') ? t.preview : '';
  const message = [state.notice && t[state.notice], preview].filter(Boolean).join(' ');
  $('notice').textContent = message;
  $('notice').hidden = !message;
  renderList();
  renderResults();
  renderCard();
  renderPano();
  state.map?.setLang(state.lang);
}

async function renderPano() {
  const info = state.pano && state.panos[state.pano];
  const key = info ? `${state.pano}:${state.lang}` : null;
  $('pano').hidden = !info;
  if (info) {
    const t = UI[state.lang];
    $('pano-back').textContent = t.back;
    $('pano-note').textContent = `${info.year} ${t.shot} · © ${info.holder ?? t.holderUnknown}`;
    $('pano-error').querySelector('p').textContent = t.panoError;
    $('pano-retry').textContent = t.retry;
  }
  if (key === viewerKey) return;
  viewerKey = key;
  viewer?.destroy();
  viewer = null;
  $('pano-error').hidden = true;
  if (!key) return;
  try {
    // 2k 圖與 PSV 區塊並行下載；2k 失敗時交回 PSV 自行請求（沿用原本的錯誤與重試流程）。
    const pos = state.pano;
    const twoK = fetch(`./pano/${pos}-2k.webp`).then((r) => (r.ok ? r.blob() : null)).then((b) => (b ? URL.createObjectURL(b) : undefined), () => undefined);
    const { openPanorama } = await import('./pano.js');
    if (key !== viewerKey) {
      twoK.then((u) => u && URL.revokeObjectURL(u));
      return;
    }
    viewer = openPanorama({
      preloaded2k: twoK,
      container: $('pano-view'),
      pos: state.pano,
      caption: spotName(byPos(state.pano).properties, state.lang),
      links: hotspots(state.links, state.spots, state.pano).filter((l) => state.panos[l.pos]),
      nameOf: (pos) => spotName(byPos(pos).properties, state.lang),
      onLink: openPano,
      onError: () => { $('pano-error').hidden = false; },
    });
  } catch (error) {
    console.error(error);
    $('pano-error').hidden = false;
  }
}

function openPano(pos) {
  select(pos, true);
}

function updateUrl() {
  const url = new URL(location.href);
  url.searchParams.delete('pos');
  url.searchParams.set('campus', state.campus);
  if (state.selected) url.searchParams.set('spot', state.selected);
  else url.searchParams.delete('spot');
  if (state.pano) url.searchParams.set('pano', state.pano);
  else url.searchParams.delete('pano');
  if (url.searchParams.has('lang')) url.searchParams.set('lang', state.lang);
  history.replaceState(null, '', url);
}

function select(pos, panorama = false) {
  state.pano = panorama ? pos : null;
  state.campus = campusOf(byPos(pos).properties.campus);
  state.selected = pos;
  state.notice = state.notice === 'badSpot' ? null : state.notice;
  $('search').value = '';
  render();
  updateUrl();
  state.map?.focus(byPos(pos));
}

function showList(reason) {
  state.notice = reason;
  $('map').hidden = true;
  $('list').hidden = false;
  render();
}

async function start() {
  const response = await fetch('./data/spots.public.geojson');
  state.spots = (await response.json()).features;
  Object.assign(state, resolveView(params, state.spots));
  const optional = async (path, fallback) => fetch(path).then((r) => (r.ok ? r.json() : fallback)).catch(() => fallback);
  [state.panos, state.links] = await Promise.all([optional('./pano/index.json', {}), optional('./data/links.json', state.links)]);
  const requestedPano = byPos(params.get('pano'));
  if (requestedPano) {
    state.selected = requestedPano.properties.pos;
    state.campus = campusOf(requestedPano.properties.campus);
    if (state.panos[state.selected]) state.pano = state.selected;
  }
  $('card-pano').addEventListener('click', () => openPano(state.selected));
  $('pano-back').addEventListener('click', () => {
    state.pano = null;
    render();
    updateUrl();
    state.map?.focus(byPos(state.selected));
  });
  $('pano-retry').addEventListener('click', () => { viewerKey = null; renderPano(); });
  if (params.has('campus') || params.has('pos') || state.selected) updateUrl();
  for (const campus of ['keelung', 'matsu']) {
    $(campus).addEventListener('click', () => {
      if (state.campus === campus) return;
      state.campus = campus;
      state.pano = null;
      state.selected = null;
      if (state.notice === 'badSpot') state.notice = null;
      $('search').value = '';
      $('list').scrollTop = 0;
      render();
      updateUrl();
    });
  }
  $('search').addEventListener('input', renderResults);
  $('close').addEventListener('click', () => { state.selected = null; render(); updateUrl(); });
  $('lang').addEventListener('click', () => {
    state.lang = state.lang === 'zh' ? 'en' : 'zh';
    try { localStorage.setItem('lang', state.lang); } catch { /* 無法儲存時僅本次有效 */ }
    render();
    updateUrl();
  });
  render();

  if (!hasWebgl()) return showList('noWebgl');
  try {
    const { createMap } = await import('./map.js');
    state.map = await createMap({ container: $('map'), spots: state.spots, campus: state.campus, lang: state.lang, onSelect: select });
    state.map.setLang(state.lang);
    state.map.setCampus(state.campus);
    if (state.selected) state.map.focus(byPos(state.selected));
  } catch (error) {
    console.error(error);
    showList('mapError');
  }
}

start();
