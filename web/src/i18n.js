export const LANGS = ['zh', 'en'];

export const UI = {
  zh: {
    campuses: '切換校區', keelung: '基隆', matsu: '馬祖',
    address: '馬祖校區 · 連江縣北竿鄉坂里村 59 號',
    title: '海大校園導覽', search: '搜尋景點', switchTo: 'English', noResult: '找不到符合的景點',
    badSpot: '找不到該景點', noWebgl: '此瀏覽器無法顯示地圖，改以清單呈現。', mapError: '地圖載入失敗，改以清單呈現。', mapSlow: '底圖載入緩慢，可能暫時看不到街道；建物與景點仍可使用。',
    pano: '全景整理中', enter: '進入全景', back: '返回地圖', retry: '重試', panoError: '全景載入失敗', shot: '年拍攝，現況可能不同', holderUnknown: '著作權人待確認', noCoord: '座標待定位', unverified: '座標尚未複核', close: '關閉',
    levels: n => `地上 ${n} 層`, floorSource: '樓層來源 ↗',
    legend: '圖例', legendVerified: '已查證樓層', legendLowerBound: '至少 N 層（實際可能更高）', legendUnknownDefault: '樓層未查證（以預設高度示意，非實際）', legendPier: '碼頭／水上平台（平面）', legendMinor: '廁所等附屬設施（平面，不擠出）', legendUnderground: '地下設施：空蝕水槽（地下2層，地上4層）',
    preview: '預覽版：景點位置尚未複核，建物高度尚未查證。',
    campus: { xiangfeng: '祥豐校區', beining: '北寧校區', binhai: '濱海校區', matsu: '馬祖校區' },
  },
  en: {
    campuses: 'Switch campus', keelung: 'Keelung', matsu: 'Matsu',
    address: 'Matsu Campus · No. 59, Banli Vil., Beigan Township, Lienchiang County',
    title: 'NTOU Campus Guide', search: 'Search places', switchTo: '中文', noResult: 'No matching place',
    badSpot: 'Place not found', noWebgl: 'This browser cannot show the map. Showing a list instead.',
    mapError: 'The map failed to load. Showing a list instead.', mapSlow: 'The base map is slow to load; streets may be missing for now. Buildings and places still work.', pano: 'Panorama in preparation', enter: 'View panorama', back: 'Back to map', retry: 'Retry', panoError: 'The panorama failed to load', shot: 'photo; the site may have changed', holderUnknown: 'rights holder to be confirmed',
    noCoord: 'Location not yet surveyed', unverified: 'Location not yet verified', close: 'Close',
    levels: n => `${n} above-ground ${n === 1 ? 'floor' : 'floors'}`, floorSource: 'Source ↗',
    legend: 'Legend', legendVerified: 'Verified floors', legendLowerBound: 'At least N floors (may be taller)', legendUnknownDefault: 'Floors unverified (default height, illustrative)', legendPier: 'Pier / floating platform (flat)', legendMinor: 'Restrooms and minor structures (flat)', legendUnderground: 'Underground facility: Cavitation Tunnel (2 floors below ground, 4 above)',
    preview: 'Preview: place locations are unverified and building heights are not yet confirmed.',
    campus: { xiangfeng: 'Hsiang-Feng Campus', beining: 'Beining Campus', binhai: 'Binhai Campus', matsu: 'Matsu Campus' },
  },
};

export function pickLang(queryValue, stored) {
  return [queryValue, stored].find((v) => LANGS.includes(v)) ?? 'zh';
}

export const spotName = (props, lang) => (lang === 'en' ? props.name_en : props.name_zh);
