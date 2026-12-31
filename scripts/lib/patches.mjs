/**
 * 修補檔規劃與套用（純函式，不做任何檔案 I/O）。
 * 格式與規則見 docs/patches.md。
 *
 * 每個輸入檔：{ file, group, entries } 或 { file, error }（讀取／解析失敗）。
 * 每筆決策：{ kind, file, group, key, action: 'apply'|'skip'|'reject', reasons: string[], unresolved?: boolean }
 */
import { isPointWithinBufferedGeometry } from './geo.mjs';

export const BUFFER_METERS = 30;
export const MAX_LEVELS = 15;
export const MAX_QUOTE_CHARS = 30;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const APPLY_CONFIDENCE = ['high', 'medium'];
const ALL_CONFIDENCE = ['high', 'medium', 'low'];

export const LEVELS_MIN_FIELDS = ['levels_min', 'levels_min_basis', 'levels_min_source', 'levels_min_source_url', 'levels_min_checked_on'];
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const nonEmpty = (v) => typeof v === 'string' && v.trim() !== '';
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const nul = (v) => v === null || v === undefined;

export function isValidDate(s) {
  if (typeof s !== 'string' || !DATE_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function parseHttpsUrl(s) {
  if (typeof s !== 'string') return null;
  try {
    const u = new URL(s);
    return u.protocol === 'https:' ? u : null;
  } catch {
    return null;
  }
}

/** https 且主機為 ntou.edu.tw、其子網域，或 .gov.tw 之下的網域。 */
export function isOfficialUrl(s) {
  const u = parseHttpsUrl(s);
  if (!u) return false;
  const h = u.hostname.toLowerCase().replace(/\.$/, '');
  return h === 'ntou.edu.tw' || h.endsWith('.ntou.edu.tw') || h.endsWith('.gov.tw');
}

export function validateEvidenceList(list, label, { min = 1 } = {}) {
  const reasons = [];
  if (!Array.isArray(list) || list.length < min) {
    reasons.push(`${label} 至少需 ${min} 筆`);
    return reasons;
  }
  list.forEach((ev, i) => {
    const tag = `${label}[${i}]`;
    if (!isObj(ev)) return reasons.push(`${tag} 不是物件`);
    if (!parseHttpsUrl(ev.url)) reasons.push(`${tag}.url 必須為 https 網址`);
    if (!nonEmpty(ev.quote)) reasons.push(`${tag}.quote 缺漏`);
    else if ([...ev.quote].length > MAX_QUOTE_CHARS) reasons.push(`${tag}.quote 超過 ${MAX_QUOTE_CHARS} 字`);
    if (!isValidDate(ev.checked_on)) reasons.push(`${tag}.checked_on 必須為 YYYY-MM-DD`);
  });
  return reasons;
}

/** 回傳小數位數（以 JSON 數字的最短表示計）。 */
export function decimalPlaces(n) {
  const s = String(n);
  if (/e/i.test(s)) return 0;
  const i = s.indexOf('.');
  return i < 0 ? 0 : s.length - i - 1;
}

function sameJson(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** 找出同一 key 在多個條目中同欄位非空且值不同者；回傳要全部拒絕的條目集合。 */
function findConflicts(items, fields) {
  const byKey = new Map();
  for (const it of items) {
    if (!it.entry || it.entry.confidence === 'low') continue;
    const k = it.key;
    if (!byKey.has(k)) byKey.set(k, []);
    byKey.get(k).push(it);
  }
  const conflicts = new Map(); // item -> reasons
  for (const [key, list] of byKey) {
    if (list.length < 2) continue;
    const bad = [];
    for (const f of fields) {
      const vals = list.filter((it) => !nul(it.entry[f]));
      const distinct = new Set(vals.map((it) => JSON.stringify(it.entry[f])));
      if (distinct.size > 1) bad.push({ f, vals });
    }
    for (const { f, vals } of bad) {
      const desc = vals.map((it) => `${it.file}:${JSON.stringify(it.entry[f])}`).join(' vs ');
      for (const it of vals) {
        if (!conflicts.has(it)) conflicts.set(it, []);
        conflicts.get(it).push(`衝突：${key} 的 ${f} 在多個修補檔值不同（${desc}）`);
      }
    }
  }
  return conflicts;
}

function flatten(files, kind, keyField, decisions) {
  const items = [];
  for (const f of files) {
    if (f.error || !Array.isArray(f.entries)) {
      decisions.push({ kind, file: f.file, group: f.group ?? null, key: '(file)', action: 'reject', reasons: [f.error ?? 'entries 不是陣列'] });
      continue;
    }
    f.entries.forEach((entry, idx) => {
      const key = isObj(entry) && typeof entry[keyField] === 'string' ? entry[keyField] : null;
      items.push({ file: f.file, group: f.group ?? null, entry, key, idx });
    });
  }
  return items;
}

function decision(kind, it, action, reasons, extra = {}) {
  return { kind, file: it.file, group: it.group, key: it.key ?? `(entry #${it.idx})`, action, reasons, ...extra };
}

/* ------------------------------------------------------------------ */
/* 建物                                                                */
/* ------------------------------------------------------------------ */

function evalBuilding(entry, props) {
  const reject = [];
  const changes = {};
  const hasLevels = !nul(entry.levels);
  const names = ['name_zh', 'name_en'].filter((f) => !nul(entry[f]));

  if (entry.confidence !== undefined && !ALL_CONFIDENCE.includes(entry.confidence)) {
    reject.push('confidence 只允許 high／medium／low');
  }
  if (entry.confidence === 'low') return { action: 'skip', reasons: ['confidence 為 low，不套用'], unresolved: true };

  if (hasLevels) {
    if (!APPLY_CONFIDENCE.includes(entry.confidence)) reject.push('有 levels 時 confidence 必須為 high 或 medium');
    if (!Number.isInteger(entry.levels) || entry.levels < 1 || entry.levels > MAX_LEVELS) {
      reject.push(`levels 必須為 1~${MAX_LEVELS} 的整數或 null`);
    }
    if (entry.levels_source !== 'official') reject.push('levels_source 必須為 "official"');
    if (!isOfficialUrl(entry.levels_source_url)) reject.push('levels_source_url 必須為 https 且網域屬 ntou.edu.tw 或 .gov.tw');
    if (!isValidDate(entry.levels_checked_on)) reject.push('levels_checked_on 必須為 YYYY-MM-DD');
    reject.push(...validateEvidenceList(entry.evidence, 'evidence'));
    if (!nul(props.levels) && props.levels !== entry.levels) {
      reject.push(`衝突：目前 levels 已為 ${props.levels}，不得覆蓋為 ${entry.levels}`);
    }
    if (!nul(props.levels_min) && entry.levels < props.levels_min) {
      reject.push(`衝突：目前下限 levels_min 為 ${props.levels_min}，levels ${entry.levels} 小於下限，需人決定`);
    }
    if (reject.length === 0 && props.levels !== entry.levels) {
      // 確切樓層取代下限：5 個 levels_min* 欄位清為 null（欄位順序不變）
      if (!nul(props.levels_min)) for (const k of LEVELS_MIN_FIELDS) changes[k] = null;
      changes.levels = entry.levels;
      changes.levels_source = 'official';
      changes.levels_checked_on = entry.levels_checked_on;
      changes.levels_source_url = entry.levels_source_url;
    }
  }

  const isMin = !nul(entry.levels_min);
  let alreadyMin = false;
  if (isMin) {
    if (!APPLY_CONFIDENCE.includes(entry.confidence)) reject.push('下限修補的 confidence 必須為 high 或 medium');
    if (entry.levels !== null) reject.push('下限修補的 levels 必須為 null（levels 與 levels_min 不得並存）');
    if (!Number.isInteger(entry.levels_min) || entry.levels_min < 1 || entry.levels_min > MAX_LEVELS) {
      reject.push(`levels_min 必須為 1~${MAX_LEVELS} 的整數`);
    }
    if (!nonEmpty(entry.levels_min_basis)) reject.push('levels_min_basis 必須為非空字串');
    if (!isValidDate(entry.levels_min_checked_on)) reject.push('levels_min_checked_on 必須為 YYYY-MM-DD');
    if (entry.levels_min_source === 'official') {
      if (!isOfficialUrl(entry.levels_min_source_url)) reject.push('levels_min_source_url 必須為 https 且網域屬 ntou.edu.tw 或 .gov.tw');
      reject.push(...validateEvidenceList(entry.evidence, 'evidence'));
    } else if (entry.levels_min_source === 'survey') {
      if (!nul(entry.levels_min_source_url)) reject.push('survey 的 levels_min_source_url 必須為 null');
      if (!nonEmpty(entry.provided_by)) reject.push('survey 必須有 provided_by（非空字串）');
      if (!isValidDate(entry.provided_on)) reject.push('survey 的 provided_on 必須為 YYYY-MM-DD');
      if (entry.confidence === 'high') reject.push('survey 的 confidence 最高為 medium');
      if (!nul(entry.evidence)) reject.push(...validateEvidenceList(entry.evidence, 'evidence', { min: 0 }));
    } else {
      reject.push('levels_min_source 必須為 "official" 或 "survey"');
    }
    if (!nul(props.levels)) reject.push(`目標已有 levels（${props.levels}），不得再補下限`);
    if (!nul(props.levels_min)) {
      if (props.levels_min === entry.levels_min) alreadyMin = true;
      else reject.push(`衝突：目前 levels_min 已為 ${props.levels_min}，修補值 ${entry.levels_min} 不同，需人決定，工具不自動覆蓋`);
    }
    if (reject.length === 0 && !alreadyMin) {
      for (const k of LEVELS_MIN_FIELDS) changes[k] = entry[k] ?? null;
    }
  }

  if (names.length) {
    if (!APPLY_CONFIDENCE.includes(entry.confidence)) reject.push('命名時 confidence 必須為 high 或 medium');
    reject.push(...validateEvidenceList(entry.name_evidence, 'name_evidence'));
    for (const f of names) {
      if (!nonEmpty(entry[f])) reject.push(`${f} 必須為非空字串`);
      else if (nul(props.name_zh)) {
        if (props[f] !== entry[f]) changes[f] = entry[f];
      } else if (props[f] !== entry[f]) {
        reject.push(`不得改已有名稱：目前 name_zh=${JSON.stringify(props.name_zh)}，${f} 修補值 ${JSON.stringify(entry[f])} 不同`);
      }
    }
  }

  if (reject.length) return { action: 'reject', reasons: reject };
  if (Object.keys(changes).length) return { action: 'apply', reasons: [], changes, lowerBound: isMin && !alreadyMin };
  if (!hasLevels && !names.length && !isMin) return { action: 'skip', reasons: ['無可套用的欄位（levels 與名稱皆為 null）'], unresolved: true };
  return { action: 'skip', reasons: ['已套用（目前值與修補值相同）'] };
}

/** 套用變更並保持欄位順序：既有欄位原地更新；新的 levels_min* 欄位插在 osm_levels_hint 之前（無則附加在最後）。 */
function assignBuildingProps(props, changes) {
  const fresh = LEVELS_MIN_FIELDS.filter((k) => has(changes, k) && !has(props, k));
  const out = {};
  const flush = () => { for (const k of fresh) out[k] = changes[k]; };
  let flushed = false;
  for (const [k, v] of Object.entries(props)) {
    if (k === 'osm_levels_hint' && !flushed) { flush(); flushed = true; }
    out[k] = has(changes, k) ? changes[k] : v;
  }
  if (!flushed) flush();
  for (const [k, v] of Object.entries(changes)) if (!has(out, k)) out[k] = v;
  return out;
}

export function planBuildingPatches(collection, files) {
  const next = structuredClone(collection);
  const decisions = [];
  const items = flatten(files, 'building', 'osm_id', decisions);
  const byId = new Map(next.features.map((f) => [f.properties.osm_id, f]));
  const conflicts = findConflicts(items, ['levels', 'levels_min', 'name_zh', 'name_en']);
  const appliedSig = new Map();

  for (const it of items) {
    const { entry } = it;
    if (!isObj(entry)) { decisions.push(decision('building', it, 'reject', ['條目不是物件'])); continue; }
    if (!it.key) { decisions.push(decision('building', it, 'reject', ['缺少 osm_id'])); continue; }
    const feature = byId.get(it.key);
    if (!feature) { decisions.push(decision('building', it, 'reject', [`osm_id ${it.key} 不存在於 campus-buildings.geojson`])); continue; }
    if (conflicts.has(it)) { decisions.push(decision('building', it, 'reject', conflicts.get(it))); continue; }

    const r = evalBuilding(entry, feature.properties);
    if (r.action === 'apply') {
      const sig = JSON.stringify(r.changes);
      if (appliedSig.get(it.key) === sig) {
        decisions.push(decision('building', it, 'skip', ['與同一建物先前套用的條目相同（重複）']));
        continue;
      }
      appliedSig.set(it.key, sig);
      feature.properties = assignBuildingProps(feature.properties, r.changes);
    }
    decisions.push(decision('building', it, r.action, r.reasons, {
      ...(r.unresolved ? { unresolved: true } : {}),
      ...(r.action === 'apply' && r.lowerBound ? { lowerBound: true } : {}),
    }));
  }
  return { next, decisions };
}

/* ------------------------------------------------------------------ */
/* 景點                                                                */
/* ------------------------------------------------------------------ */

export function buildCoordNote(entry, group) {
  const m = entry.match;
  const ev = entry.evidence[0];
  return `修補檔 ${group ?? '?'}：比對 OSM ${m.type}/${m.id}「${m.name}」；方法：${m.method}；依據：${ev.url}「${ev.quote}」；候選座標，待人工依全景確認拍攝點`;
}

function evalSpot(entry, props, geometry, boundaryFeature, group) {
  const reject = [];
  // 禁止欄位一律先檢查（即使 low 或 coordinates 為 null）
  for (const f of ['coord_by', 'coord_checked_by']) {
    if (has(entry, f)) reject.push(`不得出現 ${f}`);
  }
  if (['placed', 'verified'].includes(entry.coord_status)) reject.push(`coord_status 不得為 ${entry.coord_status}`);
  if (reject.length) return { action: 'reject', reasons: reject };

  if (entry.confidence !== undefined && !ALL_CONFIDENCE.includes(entry.confidence)) {
    return { action: 'reject', reasons: ['confidence 只允許 high／medium／low'] };
  }
  if (entry.confidence === 'low' || nul(entry.coordinates)) {
    return { action: 'skip', reasons: [entry.confidence === 'low' ? 'confidence 為 low，不套用' : 'coordinates 為 null，不套用'], unresolved: true };
  }

  if (entry.coord_status !== 'candidate') reject.push('coord_status 必須為 "candidate"');
  if (entry.coord_source !== 'overpass-candidate') reject.push('coord_source 必須為 "overpass-candidate"');
  if (!APPLY_CONFIDENCE.includes(entry.confidence)) reject.push('confidence 必須為 high 或 medium');

  const c = entry.coordinates;
  let coordsOk = false;
  if (!Array.isArray(c) || c.length !== 2 || !c.every((n) => typeof n === 'number' && Number.isFinite(n))) {
    reject.push('coordinates 必須為 [lng, lat] 兩個數字');
  } else if (c[0] < -180 || c[0] > 180 || c[1] < -90 || c[1] > 90) {
    reject.push('coordinates 超出經緯度範圍（順序應為 [lng, lat]）');
  } else if (decimalPlaces(c[0]) < 6 || decimalPlaces(c[1]) < 6) {
    reject.push('coordinates 至少需 6 位小數');
  } else coordsOk = true;

  const m = entry.match;
  if (!isObj(m)) reject.push('match 缺漏');
  else {
    if (!nonEmpty(m.type)) reject.push('match.type 缺漏');
    if (!(Number.isInteger(m.id) || nonEmpty(m.id))) reject.push('match.id 缺漏');
    if (!nonEmpty(m.name)) reject.push('match.name 缺漏');
    if (!nonEmpty(m.method)) reject.push('match.method 缺漏');
  }
  reject.push(...validateEvidenceList(entry.evidence, 'evidence'));

  if (coordsOk) {
    if (!boundaryFeature) reject.push(`找不到校區 ${props.campus} 的邊界`);
    else if (!isPointWithinBufferedGeometry(c, boundaryFeature.geometry, BUFFER_METERS).inside) {
      const d = isPointWithinBufferedGeometry(c, boundaryFeature.geometry, BUFFER_METERS).distanceMeters;
      reject.push(`座標落在 ${props.campus} 校區邊界外（距離 ${d.toFixed(0)} m，緩衝 ${BUFFER_METERS} m）`);
    }
  }

  if (geometry !== null && geometry !== undefined) {
    const same = geometry.type === 'Point' && coordsOk && sameJson(geometry.coordinates, c) && props.coord_status === 'candidate';
    if (same && reject.length === 0) return { action: 'skip', reasons: ['已套用（目前座標與修補值相同）'] };
    reject.push('景點目前已有座標（geometry 非 null），不得覆蓋');
  }

  if (reject.length) return { action: 'reject', reasons: reject };
  return {
    action: 'apply',
    reasons: [],
    changes: {
      geometry: { type: 'Point', coordinates: [...c] },
      props: { coord_status: 'candidate', coord_source: 'overpass-candidate', coord_note: buildCoordNote(entry, group) },
    },
  };
}

export function planSpotPatches(spots, boundaries, files) {
  const next = structuredClone(spots);
  const decisions = [];
  const items = flatten(files, 'spot', 'pos', decisions);
  const byPos = new Map(next.features.map((f) => [f.properties.pos, f]));
  const conflicts = findConflicts(items, ['coordinates']);
  const applied = new Set();

  for (const it of items) {
    const { entry } = it;
    if (!isObj(entry)) { decisions.push(decision('spot', it, 'reject', ['條目不是物件'])); continue; }
    if (!it.key) { decisions.push(decision('spot', it, 'reject', ['缺少 pos'])); continue; }
    const feature = byPos.get(it.key);
    if (!feature) { decisions.push(decision('spot', it, 'reject', [`pos ${it.key} 不存在於 spots.geojson`])); continue; }
    if (conflicts.has(it)) { decisions.push(decision('spot', it, 'reject', conflicts.get(it))); continue; }

    const boundary = boundaries.features.find((b) => b.properties.campus === feature.properties.campus);
    const r = evalSpot(entry, feature.properties, feature.geometry, boundary, it.group);
    if (r.action === 'apply') {
      if (applied.has(it.key)) {
        decisions.push(decision('spot', it, 'skip', ['與同一景點先前套用的條目相同（重複）']));
        continue;
      }
      applied.add(it.key);
      feature.geometry = r.changes.geometry;
      Object.assign(feature.properties, r.changes.props);
    }
    decisions.push(decision('spot', it, r.action, r.reasons, r.unresolved ? { unresolved: true } : {}));
  }
  return { next, decisions };
}

/* ------------------------------------------------------------------ */
/* 格式保持                                                            */
/* ------------------------------------------------------------------ */

/** 由原始文字推得縮排、換行與結尾換行；若無法逐位元組重現則 reproducible=false。 */
export function detectFormat(raw) {
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const m = raw.match(/^[^\n]*\n([ \t]+)\S/);
  const indent = m ? (m[1].startsWith('\t') ? '\t' : m[1].length) : 2;
  const trailing = /\n$/.test(raw);
  const fmt = { indent, eol, trailing };
  fmt.reproducible = serializeLike(JSON.parse(raw), fmt) === raw;
  return fmt;
}

export function serializeLike(data, fmt) {
  let s = JSON.stringify(data, null, fmt.indent);
  if (fmt.eol !== '\n') s = s.replace(/\n/g, fmt.eol);
  return fmt.trailing ? s + fmt.eol : s;
}

/* ------------------------------------------------------------------ */
/* 摘要                                                                */
/* ------------------------------------------------------------------ */

export function levelsCoverage(collection) {
  const out = {};
  for (const f of collection.features) {
    const c = (out[f.properties.campus] ??= { done: 0, total: 0 });
    c.total += 1;
    if (!nul(f.properties.levels)) c.done += 1;
  }
  return out;
}

export function spotsWithoutCoordinates(spots) {
  return spots.features.filter((f) => !f.geometry).map((f) => ({ pos: f.properties.pos, campus: f.properties.campus, name_zh: f.properties.name_zh }));
}

export function countActions(decisions) {
  const n = { apply: 0, skip: 0, reject: 0 };
  for (const d of decisions) n[d.action] += 1;
  return n;
}
