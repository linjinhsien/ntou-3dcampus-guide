import './style.css';
import { campusOf, resolveView } from './campus.js';
import { UI, pickLang, spotName } from './i18n.js';
import { searchSpots } from './search.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const state = { lang: pickLang(params.get('lang'), readStored()), selected: null, spots: [], map: null, notice: null };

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
  const desc = p.desc_status === 'approved' ? p[`desc_${state.lang}`] : null;
  $('card-desc').textContent = desc ?? '';
  $('card-desc').hidden = !desc;
  const coordNote = !feature.geometry ? t.noCoord : p.coord_status === 'verified' ? '' : t.unverified;
  $('card-coord').textContent = coordNote;
  $('card-coord').hidden = !coordNote;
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
  $('card-pano').textContent = t.pano;
  const preview = state.spots.some((f) => f.properties.coord_status !== 'verified') ? t.preview : '';
  const message = [state.notice && t[state.notice], preview].filter(Boolean).join(' ');
  $('notice').textContent = message;
  $('notice').hidden = !message;
  renderList();
  renderResults();
  renderCard();
  state.map?.setLang(state.lang);
}

function updateUrl() {
  const url = new URL(location.href);
  url.searchParams.delete('pos');
  url.searchParams.set('campus', state.campus);
  if (state.selected) url.searchParams.set('spot', state.selected);
  else url.searchParams.delete('spot');
  if (url.searchParams.has('lang')) url.searchParams.set('lang', state.lang);
  history.replaceState(null, '', url);
}

function select(pos) {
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
  if (params.has('campus') || params.has('pos') || state.selected) updateUrl();
  for (const campus of ['keelung', 'matsu']) {
    $(campus).addEventListener('click', () => {
      if (state.campus === campus) return;
      state.campus = campus;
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
