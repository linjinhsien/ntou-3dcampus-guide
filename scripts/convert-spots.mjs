import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

/**
 * Documented errata overrides (see data/source/errata.md).
 * Raw snapshot data/source/spots.json remains untouched.
 */
const ERRATA_OVERRIDES = {
  p37: {
    excludeAliases: ['學生運動中心'],
  },
  p16: {
    name_en: 'General Purpose Building 2',
  },
  p65: {
    name_en: 'Marine Science Square',
  },
  g02: {
    name_en: 'Crossroads',
  },
};

/**
 * Common campus aliases used for search and OSM/Overpass matching.
 */
const EXTRA_ALIASES = {
  g01: ['海大(濱海校門)'],
  g03: ['沛華航運大樓'],
  p01: ['男一舍', '男生第一宿舍', '龍岡生態園區'],
  p02: ['第一餐廳', '第一餐廳FRB', '夢泉商場'],
  p04: ['海事大樓'],
  p05: ['女生第一宿舍'],
  p06: ['海洋環境與生態研究所', '海洋環境化學與生態研究所'],
  p07: ['海洋環境資訊系', '海洋環境資訊系系館'],
  p10: ['環境生物與漁業科學學系', '環漁系館'],
  p11: ['生科院', '生命科學院館'],
  p14: ['食品安全與風險管理研究所'],
  p15: ['食品科學系', '食品科學學系館'],
  p16: ['綜合2館'],
  p18: ['五南文化廣場', '海洋書坊'],
  p20: ['海洋大學郵局'],
  p23: ['展示廳', '會議中心'],
  p24: ['人文大樓', '人社院'],
  p25: ['機械B館', '電算中心', '圖書暨資訊處', '機械B館和圖資處'],
  p28: ['商船學系', '商船學系系館'],
  p29: ['延平技術大樓'],
  p30: ['男生第二宿舍'],
  p31: ['游泳池'],
  p33: ['航運管理學系', '航管大樓'],
  p34: ['輪機工程學系工廠'],
  p36: ['體育館'],
  p39: ['水生動物實驗中心'],
  p43: ['海洋工程綜合試驗館'],
  p45: ['系統工程暨造船學系'],
  p46: ['工學院', '第三餐廳'],
  p48: ['資訊工程學系', '電機二館'],
  p52: ['海洋大學小艇碼頭'],
  p53: ['海事大樓'],
  p56: ['海事大樓'],
  p63: ['第二餐廳', '勇泉商場'],
  p67: ['陸生動物實驗中心'],
};

export function buildSkeletonGeoJSON(sourceSpots) {
  const features = sourceSpots.map((spot) => {
    const override = ERRATA_OVERRIDES[spot.pos] ?? {};
    const nameZh = (override.name_zh ?? spot.name_zh).trim();
    const nameEn = (override.name_en ?? spot.name_en).trim();
    const excluded = new Set(override.excludeAliases ?? []);

    const candidateAliases = [
      spot.name_zh?.trim(),
      spot.name_en?.trim(),
      spot.info_zh?.trim(),
      spot.info_en?.trim(),
      ...(EXTRA_ALIASES[spot.pos] ?? []),
    ];

    const aliases = [];
    const seen = new Set([nameZh, nameEn]);
    for (const alias of candidateAliases) {
      if (!alias || excluded.has(alias) || seen.has(alias)) continue;
      seen.add(alias);
      aliases.push(alias);
    }

    const httpsPanoUrl = spot.pano_url.replace(/^http:\/\//i, 'https://');

    return {
      type: 'Feature',
      geometry: null,
      properties: {
        pos: spot.pos,
        campus: spot.campus,
        name_zh: nameZh,
        name_en: nameEn,
        aliases,
        desc_zh: null,
        desc_en: null,
        desc_status: 'missing',
        pano: {
          source_url: httpsPanoUrl,
          id: spot.pos,
        },
        coord_status: 'missing',
        coord_source: null,
        coord_by: null,
        coord_checked_by: null,
        coord_note: null,
        desc_sources: [],
        legacy: {
          npc_tlabel: spot.npc_tlabel ?? null,
        },
      },
    };
  });

  return {
    type: 'FeatureCollection',
    features,
  };
}

function main() {
  const sourcePath = resolve(ROOT, 'data/source/spots.json');
  const targetPath = resolve(ROOT, 'data/spots.geojson');
  const sourceSpots = JSON.parse(readFileSync(sourcePath, 'utf8'));
  const geojson = buildSkeletonGeoJSON(sourceSpots);
  writeFileSync(targetPath, `${JSON.stringify(geojson, null, 2)}\n`, 'utf8');
  console.log(`Converted ${geojson.features.length} spots -> data/spots.geojson`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
