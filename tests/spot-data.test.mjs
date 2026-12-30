import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildSkeletonGeoJSON } from '../scripts/convert-spots.mjs';
import { sanitizeSpotsForPublicBuild } from '../scripts/export-public-spots.mjs';
import { isPointInGeometry, isPointWithinBufferedGeometry } from '../scripts/lib/geo.mjs';
import {
  createSpotSchemaValidator,
  formatProgressTable,
  validateSpotDataset,
} from '../scripts/validate-data.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

const sourceSpots = JSON.parse(readFileSync(resolve(ROOT, 'data/source/spots.json'), 'utf8'));
const campusBoundaries = JSON.parse(
  readFileSync(resolve(ROOT, 'data/campus-boundaries.geojson'), 'utf8'),
);
const schemaJson = JSON.parse(readFileSync(resolve(ROOT, 'data/schema/spot.schema.json'), 'utf8'));

const SAMPLE_COORDS_BY_CAMPUS = {
  xiangfeng: [121.773045, 25.150759],
  beining: [121.776092, 25.15014],
  binhai: [121.781162, 25.150531],
  matsu: [119.97453, 26.21554],
};

function makeValidVerifiedFeature(overrides = {}) {
  const base = {
    type: 'Feature',
    geometry: {
      type: 'Point',
      coordinates: [121.776092, 25.15014],
    },
    properties: {
      pos: 'p21',
      campus: 'beining',
      name_zh: '行政大樓',
      name_en: 'Administration Building',
      aliases: ['海大行政大樓'],
      desc_zh: '國立臺灣海洋大學主要行政服務中心，設有多處校級行政單位。',
      desc_en: 'The primary administrative center of National Taiwan Ocean University.',
      desc_status: 'approved',
      pano: {
        source_url: 'https://3dcampusguide.ntou.edu.tw/web720/Panorama_Figures/school/p21.jpg',
        id: 'p21',
      },
      coord_status: 'verified',
      coord_source: 'manual-imagery',
      coord_by: 'locator_a',
      coord_checked_by: 'reviewer_b',
      coord_note: '行政大樓正門前方步道中央',
      desc_sources: [
        {
          url: 'https://www.ntou.edu.tw/',
          checked_on: '2026-12-30',
        },
      ],
      legacy: {
        npc_tlabel: 1,
      },
    },
  };
  return {
    ...base,
    ...overrides,
    properties: {
      ...base.properties,
      ...(overrides.properties ?? {}),
    },
  };
}

test('Task 1.3: data/source/spots.json contains 77 unique spots with 26/31/12/8 campus split', () => {
  assert.equal(sourceSpots.length, 77);
  const posSet = new Set(sourceSpots.map((s) => s.pos));
  assert.equal(posSet.size, 77);
  assert.ok(posSet.has('p68'), 'p68 must be included');
  assert.ok(posSet.has('g01'), 'g01 must be included');
  assert.ok(!posSet.has('p08'), 'p08 must be excluded');
});

test('Task 2.1: spot.schema.json accepts 1 valid feature and rejects 5 deliberately invalid features', () => {
  const { validateFeature } = createSpotSchemaValidator(schemaJson);

  // 1 valid example
  const validFeature = makeValidVerifiedFeature();
  assert.equal(validateFeature(validFeature), true, JSON.stringify(validateFeature.errors));

  // Invalid #1: unknown campus enum
  const badCampus = makeValidVerifiedFeature({ properties: { campus: 'nangan' } });
  assert.equal(validateFeature(badCampus), false);

  // Invalid #2: empty / whitespace-padded name_en
  const badNameEn = makeValidVerifiedFeature({ properties: { name_en: '' } });
  assert.equal(validateFeature(badNameEn), false);

  // Invalid #3: http:// URL in pano.source_url
  const badHttpPano = makeValidVerifiedFeature({
    properties: {
      pano: {
        source_url: 'http://3dcampusguide.ntou.edu.tw/web720/Panorama_Figures/school/p21.jpg',
        id: 'p21',
      },
    },
  });
  assert.equal(validateFeature(badHttpPano), false);

  // Invalid #4: coord_status=verified with overpass-candidate source (auto-candidate cannot be verified)
  const badAutoVerified = makeValidVerifiedFeature({
    properties: { coord_source: 'overpass-candidate' },
  });
  assert.equal(validateFeature(badAutoVerified), false);

  // Invalid #5: desc_status=approved without desc_sources
  const badApprovedNoSources = makeValidVerifiedFeature({
    properties: { desc_sources: [] },
  });
  assert.equal(validateFeature(badApprovedNoSources), false);
});

test('Task 3.2: skeleton spots.geojson passes --draft (0/77 verified) and fails --release', () => {
  const skeleton = buildSkeletonGeoJSON(sourceSpots);
  assert.equal(skeleton.features.length, 77);

  // Errata check: p37 must NOT carry typo "學生運動中心" in aliases or name_zh
  const p37 = skeleton.features.find((f) => f.properties.pos === 'p37');
  assert.equal(p37.properties.name_zh, '學生活動中心');
  assert.ok(!p37.properties.aliases.includes('學生運動中心'));

  const draftRes = validateSpotDataset({
    spotsGeoJSON: skeleton,
    sourceSpots,
    campusBoundaries,
    schemaJson,
    mode: 'draft',
  });
  assert.equal(draftRes.valid, true, JSON.stringify(draftRes.errors));
  const table = formatProgressTable(draftRes.summary);
  assert.match(table, /0\/77 verified/);

  const releaseRes = validateSpotDataset({
    spotsGeoJSON: skeleton,
    sourceSpots,
    campusBoundaries,
    schemaJson,
    mode: 'release',
  });
  assert.equal(releaseRes.valid, false);
  assert.ok(releaseRes.errors.some((e) => e.rule === 'release-verified'));
});

test('Task 3.1: every cross-record validation rule fails on a dedicated broken fixture', () => {
  // Base passing dataset (all 77 verified)
  const makeFullVerified = () => {
    const geo = buildSkeletonGeoJSON(sourceSpots);
    for (const f of geo.features) {
      f.geometry = {
        type: 'Point',
        coordinates: [...SAMPLE_COORDS_BY_CAMPUS[f.properties.campus]],
      };
      f.properties.coord_status = 'verified';
      f.properties.coord_source = 'manual-imagery';
      f.properties.coord_by = 'alice';
      f.properties.coord_checked_by = 'bob';
      f.properties.coord_note = '全景路口地標對照定位';
    }
    return geo;
  };

  // Baseline passes --release
  const baseline = makeFullVerified();
  const baseRes = validateSpotDataset({
    spotsGeoJSON: baseline,
    sourceSpots,
    campusBoundaries,
    schemaJson,
    mode: 'release',
  });
  assert.equal(baseRes.valid, true, JSON.stringify(baseRes.errors));

  // Rule 1: Duplicate pos ID
  {
    const broken = makeFullVerified();
    broken.features[1].properties.pos = broken.features[0].properties.pos;
    const res = validateSpotDataset({
      spotsGeoJSON: broken,
      sourceSpots,
      campusBoundaries,
      schemaJson,
      mode: 'draft',
    });
    assert.equal(res.valid, false);
    assert.ok(res.errors.some((e) => e.rule === 'unique-pos'));
  }

  // Rule 2: Mismatch with source spots.json (missing / extra pos)
  {
    const broken = makeFullVerified();
    broken.features[0].properties.pos = 'p99';
    const res = validateSpotDataset({
      spotsGeoJSON: broken,
      sourceSpots,
      campusBoundaries,
      schemaJson,
      mode: 'draft',
    });
    assert.equal(res.valid, false);
    assert.ok(res.errors.some((e) => e.rule === 'source-correspondence'));
  }

  // Rule 3: Wrong campus counts (26 / 31 / 12 / 8)
  {
    const broken = makeFullVerified();
    // Move one xiangfeng spot into beining (with beining coords so boundary passes)
    const xf = broken.features.find((f) => f.properties.campus === 'xiangfeng');
    xf.properties.campus = 'beining';
    xf.geometry.coordinates = [...SAMPLE_COORDS_BY_CAMPUS.beining];
    const res = validateSpotDataset({
      spotsGeoJSON: broken,
      sourceSpots,
      campusBoundaries,
      schemaJson,
      mode: 'draft',
    });
    assert.equal(res.valid, false);
    assert.ok(res.errors.some((e) => e.rule === 'campus-counts'));
  }

  // Rule 4: http:// URL anywhere in record
  {
    const broken = makeFullVerified();
    broken.features[0].properties.pano.source_url =
      'http://3dcampusguide.ntou.edu.tw/web720/Panorama_Figures/school/p12.jpg';
    const res = validateSpotDataset({
      spotsGeoJSON: broken,
      sourceSpots,
      campusBoundaries,
      schemaJson,
      mode: 'draft',
    });
    assert.equal(res.valid, false);
    assert.ok(res.errors.some((e) => e.rule === 'https-only'));
  }

  // Rule 5: desc_zh / desc_en equals legacy info_zh / info_en
  {
    const broken = makeFullVerified();
    const p02 = broken.features.find((f) => f.properties.pos === 'p02');
    p02.properties.desc_status = 'draft';
    p02.properties.desc_zh = '夢泉商場'; // exact legacy info_zh for p02
    const res = validateSpotDataset({
      spotsGeoJSON: broken,
      sourceSpots,
      campusBoundaries,
      schemaJson,
      mode: 'draft',
    });
    assert.equal(res.valid, false);
    assert.ok(res.errors.some((e) => e.rule === 'no-legacy-info'));
  }

  // Rule 6: Placer == Reviewer (coord_by === coord_checked_by)
  {
    const broken = makeFullVerified();
    broken.features[0].properties.coord_by = 'same_user';
    broken.features[0].properties.coord_checked_by = 'same_user';
    const res = validateSpotDataset({
      spotsGeoJSON: broken,
      sourceSpots,
      campusBoundaries,
      schemaJson,
      mode: 'draft',
    });
    assert.equal(res.valid, false);
    assert.ok(res.errors.some((e) => e.rule === 'distinct-reviewer'));
  }

  // Rule 7: Swapped [lat, lng] coordinate order
  {
    const broken = makeFullVerified();
    broken.features[0].geometry.coordinates = [25.150759, 121.773045];
    const res = validateSpotDataset({
      spotsGeoJSON: broken,
      sourceSpots,
      campusBoundaries,
      schemaJson,
      mode: 'draft',
    });
    assert.equal(res.valid, false);
    assert.ok(res.errors.some((e) => e.rule === 'coordinate-order'));
  }
});

test('Task 4.1 & 4.2: Matsu boundary contains Beigan campus (119.97453, 26.21554), excludes Nangan, and enforces 30m buffer', () => {
  const matsuBoundary = campusBoundaries.features.find(
    (f) => f.properties.campus === 'matsu',
  ).geometry;

  // Beigan NTOU address centroid [lng, lat] = [119.97453, 26.21554]
  assert.equal(isPointInGeometry([119.97453, 26.21554], matsuBoundary), true);

  // Nangan County Government area [119.9519, 26.1581] is > 6 km away
  const nanganCheck = isPointWithinBufferedGeometry([119.9519, 26.1581], matsuBoundary, 30);
  assert.equal(nanganCheck.inside, false);
  assert.ok(nanganCheck.distanceMeters > 5000);

  // Point ~15m outside northern edge (26.21665 + ~0.00013 deg ≈ 14.5m) passes 30m buffer
  const nearEdge = isPointWithinBufferedGeometry([119.97453, 26.21678], matsuBoundary, 30);
  assert.equal(nearEdge.inside, true);
  assert.ok(nearEdge.distanceMeters > 0 && nearEdge.distanceMeters <= 30);

  // Putting a Matsu spot on Nangan fails validateSpotDataset with campus-boundary rule
  const geo = buildSkeletonGeoJSON(sourceSpots);
  const m02 = geo.features.find((f) => f.properties.pos === 'm02');
  m02.geometry = { type: 'Point', coordinates: [119.9519, 26.1581] };
  m02.properties.coord_status = 'placed';
  m02.properties.coord_source = 'manual-imagery';
  m02.properties.coord_by = 'alice';
  m02.properties.coord_note = '刻意誤標至南竿之測試點';

  const res = validateSpotDataset({
    spotsGeoJSON: geo,
    sourceSpots,
    campusBoundaries,
    schemaJson,
    mode: 'draft',
  });
  assert.equal(res.valid, false);
  const boundaryErr = res.errors.find((e) => e.pos === 'm02' && e.rule === 'campus-boundary');
  assert.ok(boundaryErr, 'Expected campus-boundary error for Nangan test coordinate');
});

test('Task 6.3: public export omits desc_zh and desc_en unless desc_status is approved', () => {
  const geo = buildSkeletonGeoJSON(sourceSpots);
  const draftSpot = geo.features[0];
  draftSpot.properties.desc_status = 'draft';
  draftSpot.properties.desc_zh = '尚未審閱通過的草稿文案';
  draftSpot.properties.desc_en = 'Unapproved draft copy';

  const approvedSpot = geo.features[1];
  approvedSpot.properties.desc_status = 'approved';
  approvedSpot.properties.desc_zh = '已審閱核准的正式介紹文案。';
  approvedSpot.properties.desc_en = 'Reviewed and approved official description.';
  approvedSpot.properties.desc_sources = [
    { url: 'https://www.ntou.edu.tw/', checked_on: '2026-12-30' },
  ];

  const exported = sanitizeSpotsForPublicBuild(geo);
  const exportedDraft = exported.features[0];
  const exportedApproved = exported.features[1];

  assert.equal(exportedDraft.properties.desc_zh, null);
  assert.equal(exportedDraft.properties.desc_en, null);
  assert.ok(!JSON.stringify(exported).includes('尚未審閱通過的草稿文案'));
  assert.equal(exportedApproved.properties.desc_zh, '已審閱核准的正式介紹文案。');
  assert.equal(exportedApproved.properties.desc_en, 'Reviewed and approved official description.');
});
