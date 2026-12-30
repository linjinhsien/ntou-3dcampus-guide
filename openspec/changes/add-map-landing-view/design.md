# Design

## Context

舊站效能與 bug 見 `openspec/ROADMAP.md` §1.1、§1.8；OSM 建物品質見 §1.6。景點資料來自 change 1 的 `spots.geojson`。

## Goals / Non-Goals

**Goals:**
- 首屏數秒內可互動，傳輸量 < 舊站 1%。
- 建物高度正確且有來源，資料授權清楚。

**Non-Goals:**
- 不做建物點擊資訊（只做景點）；建物只作為視覺參考。
- 不支援 IE 與不支援 ES2020 的瀏覽器。

## Decisions

### D1：地圖函式庫用 MapLibre GL JS

用 `fill-extrusion` 圖層以 `levels × 每層高度` 拉伸建物（預設 3.5 公尺/層，可由 `height_m` 覆蓋）。屬性驅動高度的寫法與版本需查證（F-08）。

替代方案：
- Leaflet：無原生 3D 拉伸。
- Cesium：功能過大，首屏 JS 遠超 350 KB 預算。
- Mapbox GL JS v2+：需要金鑰與計費。

### D2：底圖

向量底圖候選：OpenFreeMap、Protomaps（PMTiles 自行託管）、MapTiler（需金鑰）。選擇依 G0-7 與 F-09 查證結果決定。若選自行託管 PMTiles，只裁切基隆與北竿範圍，每個檔案必須 < 25 MiB（Cloudflare Pages 上限，F-01），否則改用校內主機或 R2。底圖選擇不影響 spec，只影響 tasks 3.x 的實作細節。

### D3：campus-buildings.geojson 建置流程

1. 以 Overpass 匯出 relation/5473923 內 `building=*`（56 棟），保留 OSM ID。
2. 排除海大附中建物（以附中範圍多邊形判斷）。
3. 依禁用清單（`Amungus`、`綜合2管` 等）與樓層上限檢查，人工修正名稱。
4. 補樓層：12 棟已有 `building:levels` 的值也要人工確認；44 棟缺值的以 Felo search / web search 查校方資料或現場觀察補上，每棟記錄來源 URL 或「現場觀察 + 日期」。
5. 修正同步回饋 OSM（選做，以個人帳號依 OSM 規範編輯），但站內資料以 repo 檔案為準。

Properties：`osm_id`、`name_zh`、`name_en`、`levels`、`height_m`（選填）、`levels_source`、`levels_checked_on`、`levels_source_url`。

### D4：標記與搜尋

- 77 點資料量小（< 100 KB），直接打包成 GeoJSON source，以 symbol 圖層顯示；縮小時以 cluster 避免重疊。
- 搜尋在前端以正規化字串（NFKC、小寫、去空白）比對，不引入搜尋函式庫。
- 分享網址格式：`/?spot=<pos>`；語言 `?lang=en`，並存在 localStorage。

### D5：效能預算量測

CI 以 Lighthouse CI 跑行動版預設節流，設定 `total-byte-weight ≤ 2.5 MB`、`script` gzip ≤ 350 KB、`largest-contentful-paint ≤ 4000 ms`。地圖函式庫本身 gzip 大小需實測後確認仍在預算內（若超出，先調整預算並在 PR 說明，不得靜默放寬）。

## Risks / Trade-offs

- [樓層查不到官方資料] → 允許「現場觀察」為來源，但需日期與觀察者；此類建物在驗收報告中單獨列出。
- [第三方底圖服務中止或改條款] → 底圖網址集中在一個設定檔，可替換；長期考慮自行託管 PMTiles。
- [3D 拉伸在低階手機效能差] → 偵測到低效能時改為 2D 平面建物（fill），標記與搜尋不受影響。

## Open Questions

- 每層高度預設 3.5 公尺是否需要依建物類型調整（不影響 spec，只影響視覺）。
