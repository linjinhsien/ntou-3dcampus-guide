import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { isPointWithinBufferedGeometry } from './lib/geo.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

export const EXPECTED_CAMPUS_COUNTS = {
  xiangfeng: 26,
  beining: 31,
  binhai: 12,
  matsu: 8,
};

export const REQUIRED_DIFFERENCE_SPOTS = ['p68', 'g01'];
export const BOUNDARY_BUFFER_METERS = 30;

export function createSpotSchemaValidator(schemaJson) {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  ajv.addSchema(schemaJson);
  const validateFeature = ajv.compile(schemaJson);
  const validateCollection = ajv.getSchema(`${schemaJson.$id}#/$defs/SpotFeatureCollection`);
  return { validateFeature, validateCollection };
}

function scanForHttpUrls(value, pathPrefix, pos, errors) {
  if (typeof value === 'string') {
    if (/http:\/\/\S+/i.test(value)) {
      errors.push({
        pos,
        field: pathPrefix,
        rule: 'https-only',
        message: `發現非加密 http:// URL（欄位 ${pathPrefix}）：${value}`,
      });
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, idx) => scanForHttpUrls(item, `${pathPrefix}[${idx}]`, pos, errors));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      scanForHttpUrls(v, pathPrefix ? `${pathPrefix}.${k}` : k, pos, errors);
    }
  }
}

/**
 * Validate spots GeoJSON against JSON Schema and all cross-record OpenSpec rules.
 * @param {object} params
 * @param {object} params.spotsGeoJSON
 * @param {Array}  params.sourceSpots
 * @param {object} params.campusBoundaries
 * @param {object} params.schemaJson
 * @param {'draft'|'release'} [params.mode='draft']
 */
export function validateSpotDataset({
  spotsGeoJSON,
  sourceSpots,
  campusBoundaries,
  schemaJson,
  mode = 'draft',
}) {
  const errors = [];
  const { validateFeature } = createSpotSchemaValidator(schemaJson);

  if (!spotsGeoJSON || spotsGeoJSON.type !== 'FeatureCollection' || !Array.isArray(spotsGeoJSON.features)) {
    errors.push({
      pos: '(collection)',
      field: 'type',
      rule: 'geojson-collection',
      message: 'spots.geojson 必須為 GeoJSON FeatureCollection 且包含 features 陣列',
    });
    return { valid: false, mode, errors, summary: null };
  }

  const boundaryByCampus = new Map();
  for (const b of campusBoundaries.features ?? []) {
    boundaryByCampus.set(b.properties.campus, b.geometry);
  }

  const sourceByPos = new Map();
  for (const src of sourceSpots) {
    sourceByPos.set(src.pos, src);
  }

  const seenPos = new Map();
  const duplicatePos = new Set();
  const actualCampusCounts = {
    xiangfeng: 0,
    beining: 0,
    binhai: 0,
    matsu: 0,
  };

  const progress = {
    xiangfeng: { total: 0, coord: { missing: 0, candidate: 0, placed: 0, verified: 0 }, desc: { missing: 0, draft: 0, approved: 0 } },
    beining: { total: 0, coord: { missing: 0, candidate: 0, placed: 0, verified: 0 }, desc: { missing: 0, draft: 0, approved: 0 } },
    binhai: { total: 0, coord: { missing: 0, candidate: 0, placed: 0, verified: 0 }, desc: { missing: 0, draft: 0, approved: 0 } },
    matsu: { total: 0, coord: { missing: 0, candidate: 0, placed: 0, verified: 0 }, desc: { missing: 0, draft: 0, approved: 0 } },
  };

  const unverifiedPos = [];

  spotsGeoJSON.features.forEach((feature, index) => {
    const props = feature?.properties ?? {};
    const pos = typeof props.pos === 'string' && props.pos ? props.pos : `(feature#${index})`;

    // 1. Check http:// URLs BEFORE or ALONGSIDE schema so explicit https-only diagnostics always surface
    scanForHttpUrls(props, 'properties', pos, errors);

    // 2. JSON Schema per-feature validation
    const schemaOk = validateFeature(feature);
    if (!schemaOk && validateFeature.errors) {
      for (const err of validateFeature.errors) {
        errors.push({
          pos,
          field: err.instancePath || '(feature)',
          rule: 'schema',
          message: `Schema 驗證失敗 (${err.instancePath || '/'})：${err.message}`,
        });
      }
    }

    // 3. Duplicate pos check
    if (typeof props.pos === 'string' && props.pos) {
      if (seenPos.has(props.pos)) {
        duplicatePos.add(props.pos);
      } else {
        seenPos.set(props.pos, feature);
      }
    }

    // 4. Campus counts & progress tracking
    if (Object.hasOwn(actualCampusCounts, props.campus)) {
      actualCampusCounts[props.campus] += 1;
      const p = progress[props.campus];
      p.total += 1;
      if (Object.hasOwn(p.coord, props.coord_status)) {
        p.coord[props.coord_status] += 1;
      }
      if (Object.hasOwn(p.desc, props.desc_status)) {
        p.desc[props.desc_status] += 1;
      }
    }

    // 5. Reviewer != Placer & auto-candidate cannot be verified
    if (
      typeof props.coord_by === 'string' &&
      props.coord_by.trim() !== '' &&
      typeof props.coord_checked_by === 'string' &&
      props.coord_checked_by.trim() !== '' &&
      props.coord_by.trim() === props.coord_checked_by.trim()
    ) {
      errors.push({
        pos,
        field: 'properties.coord_checked_by',
        rule: 'distinct-reviewer',
        message: `定位者（coord_by="${props.coord_by}"）與複核者（coord_checked_by="${props.coord_checked_by}"）不得為同一人`,
      });
    }

    if (props.coord_status === 'verified' && props.coord_source === 'overpass-candidate') {
      errors.push({
        pos,
        field: 'properties.coord_source',
        rule: 'no-auto-verified',
        message: '自動比對候選座標（overpass-candidate）未經人工確認，不得標為 verified',
      });
    }

    // 6. Legacy info_zh / info_en reuse forbidden
    const src = sourceByPos.get(props.pos);
    if (src) {
      const legacyTexts = new Set(
        [src.info_zh, src.info_en]
          .filter((s) => typeof s === 'string' && s.trim() !== '')
          .map((s) => s.trim().toLowerCase()),
      );
      if (typeof props.desc_zh === 'string' && legacyTexts.has(props.desc_zh.trim().toLowerCase())) {
        errors.push({
          pos,
          field: 'properties.desc_zh',
          rule: 'no-legacy-info',
          message: `desc_zh 不得沿用舊站 info 文字（"${props.desc_zh}"）`,
        });
      }
      if (typeof props.desc_en === 'string' && legacyTexts.has(props.desc_en.trim().toLowerCase())) {
        errors.push({
          pos,
          field: 'properties.desc_en',
          rule: 'no-legacy-info',
          message: `desc_en 不得沿用舊站 info 文字（"${props.desc_en}"）`,
        });
      }
    }

    // 7. Approved copy must cite at least one source
    if (
      props.desc_status === 'approved' &&
      (!Array.isArray(props.desc_sources) || props.desc_sources.length === 0)
    ) {
      errors.push({
        pos,
        field: 'properties.desc_sources',
        rule: 'approved-desc-sources',
        message: 'desc_status 為 approved 時，desc_sources 必須至少有一筆查證來源紀錄',
      });
    }

    // 8. Coordinate order & campus boundary check when geometry is present
    if (feature?.geometry && feature.geometry.type === 'Point' && Array.isArray(feature.geometry.coordinates)) {
      const [first, second] = feature.geometry.coordinates;
      if (typeof first === 'number' && typeof second === 'number') {
        if (first >= 20 && first <= 27 && second >= 118 && second <= 123) {
          errors.push({
            pos,
            field: 'geometry.coordinates',
            rule: 'coordinate-order',
            message: `座標 [${first}, ${second}] 疑似經緯顛倒；GeoJSON 規範順序須為 [經度, 緯度]`,
          });
        } else if (boundaryByCampus.has(props.campus)) {
          const targetBoundary = boundaryByCampus.get(props.campus);
          const check = isPointWithinBufferedGeometry(
            [first, second],
            targetBoundary,
            BOUNDARY_BUFFER_METERS,
          );
          if (!check.inside) {
            // Also compute nearest Keelung boundary distance if applicable
            let extraHint = '';
            if (props.campus === 'matsu' && second >= 26.13 && second <= 26.18 && first >= 119.90 && first <= 119.97) {
              extraHint = '（座標落在南竿範圍，馬祖校區應位於北竿鄉坂里村）';
            }
            errors.push({
              pos,
              field: 'geometry.coordinates',
              rule: 'campus-boundary',
              message: `座標 [${first}, ${second}] 超出 ${props.campus} 校區邊界（距邊界 ${check.distanceMeters.toFixed(1)} 公尺，超過 ${BOUNDARY_BUFFER_METERS} 公尺緩衝）${extraHint}`,
            });
          }
        }
      }
    }

    // 9. Release mode check
    if (mode === 'release') {
      if (
        props.coord_status !== 'verified' ||
        !feature?.geometry ||
        feature.geometry.type !== 'Point'
      ) {
        unverifiedPos.push(pos);
      }
    }
  });

  // Cross-record Rule A: Duplicate pos
  if (duplicatePos.size > 0) {
    for (const dup of duplicatePos) {
      errors.push({
        pos: dup,
        field: 'properties.pos',
        rule: 'unique-pos',
        message: `重複的景點 ID pos="${dup}"`,
      });
    }
  }

  // Cross-record Rule B: 1-to-1 match with source spots.json
  const missingFromGeo = [];
  for (const srcPos of sourceByPos.keys()) {
    if (!seenPos.has(srcPos)) {
      missingFromGeo.push(srcPos);
    }
  }
  const extraInGeo = [];
  for (const geoPos of seenPos.keys()) {
    if (!sourceByPos.has(geoPos)) {
      extraInGeo.push(geoPos);
    }
  }
  if (missingFromGeo.length > 0 || extraInGeo.length > 0) {
    errors.push({
      pos: missingFromGeo[0] ?? extraInGeo[0] ?? '(collection)',
      field: 'properties.pos',
      rule: 'source-correspondence',
      message: `與 data/source/spots.json 不一致 — 遺失：[${missingFromGeo.join(', ')}]，多出：[${extraInGeo.join(', ')}]`,
    });
  }

  // Cross-record Rule C: p68 & g01 explicitly present
  for (const reqPos of REQUIRED_DIFFERENCE_SPOTS) {
    const feat = seenPos.get(reqPos);
    if (!feat) {
      errors.push({
        pos: reqPos,
        field: 'properties.pos',
        rule: 'required-difference-spots',
        message: `缺少必納差異景點 ${reqPos}`,
      });
    }
  }

  // Cross-record Rule D: Campus counts (26 / 31 / 12 / 8)
  for (const [campus, expected] of Object.entries(EXPECTED_CAMPUS_COUNTS)) {
    const actual = actualCampusCounts[campus] ?? 0;
    if (actual !== expected) {
      errors.push({
        pos: `(campus:${campus})`,
        field: 'properties.campus',
        rule: 'campus-counts',
        message: `校區筆數不符（${campus} 實際 ${actual} 筆，預期 ${expected} 筆；各校區實際=${JSON.stringify(actualCampusCounts)}，預期=${JSON.stringify(EXPECTED_CAMPUS_COUNTS)}）`,
      });
    }
  }

  // Cross-record Rule E: Release mode requires 77/77 verified
  if (mode === 'release' && unverifiedPos.length > 0) {
    errors.push({
      pos: unverifiedPos[0],
      field: 'properties.coord_status',
      rule: 'release-verified',
      message: `--release 模式要求全部景點為 verified 且具備 Point 座標，尚未完成（共 ${unverifiedPos.length} 筆）：${unverifiedPos.join(', ')}`,
    });
  }

  return {
    valid: errors.length === 0,
    mode,
    errors,
    summary: {
      total: spotsGeoJSON.features.length,
      campusCounts: actualCampusCounts,
      progress,
    },
  };
}

export function formatProgressTable(summary) {
  if (!summary) return '';
  const labels = {
    xiangfeng: '祥豐 (xiangfeng)',
    beining: '北寧 (beining)  ',
    binhai: '濱海 (binhai)   ',
    matsu: '馬祖 (matsu)    ',
  };
  const lines = [
    '校區               | 總數 | 座標 missing / candidate / placed / verified | 文案 missing / draft / approved',
    '-------------------|------|---------------------------------------------|-------------------------------',
  ];
  let tot = 0;
  const totC = { missing: 0, candidate: 0, placed: 0, verified: 0 };
  const totD = { missing: 0, draft: 0, approved: 0 };

  for (const campus of ['xiangfeng', 'beining', 'binhai', 'matsu']) {
    const p = summary.progress[campus];
    tot += p.total;
    for (const k of Object.keys(totC)) totC[k] += p.coord[k];
    for (const k of Object.keys(totD)) totD[k] += p.desc[k];
    lines.push(
      `${labels[campus]} | ${String(p.total).padStart(4)} | ${String(p.coord.missing).padStart(7)} / ${String(p.coord.candidate).padStart(9)} / ${String(p.coord.placed).padStart(6)} / ${String(p.coord.verified).padStart(8)} | ${String(p.desc.missing).padStart(7)} / ${String(p.desc.draft).padStart(5)} / ${String(p.desc.approved).padStart(8)}`,
    );
  }
  lines.push(
    '-------------------|------|---------------------------------------------|-------------------------------',
  );
  lines.push(
    `合計 (Total)       | ${String(tot).padStart(4)} | ${String(totC.missing).padStart(7)} / ${String(totC.candidate).padStart(9)} / ${String(totC.placed).padStart(6)} / ${String(totC.verified).padStart(8)} | ${String(totD.missing).padStart(7)} / ${String(totD.draft).padStart(5)} / ${String(totD.approved).padStart(8)}`,
  );
  lines.push(`Verified coordinates: ${totC.verified}/${tot} verified`);
  return lines.join('\n');
}

export function validateProjectSpots(spotsGeoJSON, mode = 'draft') {
  const sourceSpots = JSON.parse(readFileSync(resolve(ROOT, 'data/source/spots.json'), 'utf8'));
  const campusBoundaries = JSON.parse(readFileSync(resolve(ROOT, 'data/campus-boundaries.geojson'), 'utf8'));
  const schemaJson = JSON.parse(readFileSync(resolve(ROOT, 'data/schema/spot.schema.json'), 'utf8'));

  return validateSpotDataset({
    spotsGeoJSON,
    sourceSpots,
    campusBoundaries,
    schemaJson,
    mode,
  });
}

function main() {
  const args = process.argv.slice(2);
  const mode = args.includes('--release') ? 'release' : 'draft';
  const spotsArg = args.find((a) => a.startsWith('--spots='));
  const spotsPath = spotsArg ? resolve(process.cwd(), spotsArg.split('=')[1]) : resolve(ROOT, 'data/spots.geojson');

  const spotsGeoJSON = JSON.parse(readFileSync(spotsPath, 'utf8'));
  const result = validateProjectSpots(spotsGeoJSON, mode);

  console.log(`[validate-data] mode=--${mode} file=${spotsPath}`);
  if (result.summary) {
    console.log(formatProgressTable(result.summary));
  }

  if (!result.valid) {
    console.error(`\n驗證失敗，共 ${result.errors.length} 項錯誤：`);
    for (const err of result.errors) {
      console.error(`  - [${err.pos}] (${err.rule} @ ${err.field}): ${err.message}`);
    }
    process.exit(1);
  }

  console.log(`\n驗證通過（--${mode}）。`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
