# 地下設施標示與第五宿舍 3D

## Why
- 大型空蝕水槽（`way/367832853`）官方為地下 2 層、地上 4 層（<https://se.ntou.edu.tw/p/405-1058-69347,c8037.php?Lang=zh-tw>），地圖上與一般建物同色，看不出是地下設施。
- 第五宿舍（國際學生宿舍，祥豐街 277、279 號，地上 5 層）在 OSM 只有門牌點，沒有多邊形，地圖上沒有 3D。

## What Changes
- 資料：空蝕水槽加 `underground_levels: 2`（與 `underground_source_url`）。`levels` 維持 4。
- 渲染：`underground_levels` 為正整數且有 `levels` 時分類為 `underground`，高度仍為地上層數 × 3.5 m。以深藍半透明擠出、亮青外光暈、亮青邊框與白色虛線水紋呈現。圖例新增「地下設施：空蝕水槽（地下2層，地上4層）」。
- 資料：新增估計外形 `estimate/keelung-dorm5`（5 層），標 `footprint_source: "estimated"`。OSM 補繪後應改用 OSM way。
- 標籤：同名設施點已有建物多邊形時不再另畫點與標籤。

## Impact
- `data/campus-buildings.geojson`（66 個 Feature）、`web/src/building-model.js`、`web/src/map.js`、`web/index.html`、`web/src/i18n.js`、`web/src/style.css`、相關測試。
