# 馬祖校區切換查核紀錄

## 北竿校址與底圖

- 查核日期：2026-12-30
- 校址與座標：沿用 [F-11 查核紀錄](add-spot-data-layer.md#f-11馬祖校區地址與地理座標)。[校區官網](https://matsu.ntou.edu.tw/p/412-1046-11164.php?Lang=zh-tw) 與 [OSM 校區範圍](https://www.openstreetmap.org/way/237174204) 對應北竿鄉坂里村 59 號。信心等級高。
- 底圖來源：[OpenFreeMap Liberty](https://tiles.openfreemap.org/styles/liberty)。Chromium 實測切換後可見北竿大道、支路及東南側海岸線。信心等級高，限截圖當時的可見範圍。
- 測量方式：執行 `npm run test:e2e -- campus-live.spec.mjs`，基隆首屏網路閒置後開始計算 Chromium CDP 的 `Network.loadingFinished.encodedDataLength`，切到馬祖後等待地圖與網路閒置。1280 × 720 視窗實測新增 62,469 bytes，低於 1 MB。未進行後續平移或縮放。8 個拍攝點仍未定位，補齊後須再測。

![北竿校區實測底圖](../screenshots/w4-matsu.png)

## 舊站外部引用查核（2026-12-31）

- 查核範圍：搜尋外部網站對舊站 `3dcampusguide.ntou.edu.tw` 之 `index2.html`、`web720/`、`Build/`、`Build2/`、`TemplateData/`、`index_zh.html`、`index_en.html` 及帶 `?pos=` 等參數深層網址的公開引用。
- 使用工具：`google_search` 執行 **16 組**關鍵字查詢，並對 `cnce.ntou.edu.tw` 與 `www.ntou.edu.tw/campusguide` 實際瀏覽確認。
- 信心等級：**中**（搜尋引擎僅涵蓋公開且已索引頁面；未公開之內部系統、信件、LINE、PDF 內嵌連結、或受 `robots.txt`／純 JS 載入影響的引用仍可能未出現在索引中，待取得 G0-6 舊站主機權限後應再比對 Apache access log）。

### 搜尋關鍵字與結果（共 16 組）

| # | 搜尋關鍵字 | 結果 |
|---|---|---|
| 1 | `"3dcampusguide.ntou.edu.tw" "index2.html"` | 查無結果 |
| 2 | `"3dcampusguide.ntou.edu.tw" "web720"` | 查無結果 |
| 3 | `"3dcampusguide.ntou.edu.tw" "Build/" OR "Build2/" OR "TemplateData"` | 查無結果 |
| 4 | `"3dcampusguide.ntou.edu.tw" "index_zh.html" OR "index_en.html"` | 查無結果 |
| 5 | `"3dcampusguide.ntou.edu.tw" "pos="` | 查無結果 |
| 6 | `site:ntou.edu.tw "3dcampusguide.ntou.edu.tw"` | 找到舊站首頁 `https://3dcampusguide.ntou.edu.tw/` 與通訊與導航工程學系地理位置頁 `https://cnce.ntou.edu.tw/p/412-1010-6575.php?Lang=zh-tw`（經瀏覽確認內含 `https://3dcampusguide.ntou.edu.tw/`） |
| 7 | `"3dcampusguide.ntou.edu.tw" -site:3dcampusguide.ntou.edu.tw` | 找到 `https://www.dcard.tw/f/ntou/p/236134179`（2021-05-30，引用 `https://3dcampusguide.ntou.edu.tw/`）與上述 `cnce.ntou.edu.tw` |
| 8 | `"3dcampusguide" "ntou"` | 找到 YouTube 影片 `https://www.youtube.com/watch?v=DvBzmszDKqM`（2020-04-18，「國立臺灣海洋大學(NTOU)3D校園導覽3.0」，說明欄含 `https://3dcampusguide.ntou.edu.tw/index.html`） |
| 9 | `"3dcampusguide.ntou.edu.tw/index"` | 查無結果 |
| 10 | `"3dcampusguide.ntou.edu.tw/web720" OR "3dcampusguide.ntou.edu.tw/Build"` | 查無結果 |
| 11 | `"3dcampusguide.ntou.edu.tw" "馬祖" OR "matsu" OR "北竿"` | 僅找到舊站首頁本身（含「馬祖校區」文字），無外部引用 |
| 12 | `"3D校園導覽" "海洋大學" OR "海大"` | 找到 `https://www.ntou.edu.tw/campusguide`（經瀏覽確認選單含「3D校園導覽」入口）、`https://www.ntou.edu.tw/sitemap` 及數支 YouTube 影片（2021-05-03） |
| 13 | `"3dcampusguide.ntou.edu.tw/index.html"` | 查無結果 |
| 14 | `"3dcampusguide.ntou.edu.tw" "TemplateData" OR "index_zh" OR "index_en"` | 查無結果 |
| 15 | `"3dcampusguide.ntou.edu.tw" "p60" OR "pos=60" OR "lan=" OR "web720"` | 查無結果 |
| 16 | `site:ntou.edu.tw "index2.html" "3dcampusguide" OR "馬祖"` | 查無結果 |

### 發現的外部引用來源

| 來源 URL | 引用到的舊站網址 | 備註 |
|---|---|---|
| <https://cnce.ntou.edu.tw/p/412-1010-6575.php?Lang=zh-tw> | `https://3dcampusguide.ntou.edu.tw/` | 校內系所頁（通訊與導航工程學系），已瀏覽確認 |
| <https://www.ntou.edu.tw/campusguide> | （選單「3D校園導覽」連結） | 校方導覽入口頁（另見 `https://www.ntou.edu.tw/sitemap`） |
| <https://www.dcard.tw/f/ntou/p/236134179> | `https://3dcampusguide.ntou.edu.tw/` | 外部論壇貼文（2021-05-30） |
| <https://www.youtube.com/watch?v=DvBzmszDKqM> | `https://3dcampusguide.ntou.edu.tw/index.html` | YouTube 說明欄（2020-04-18） |

### 與 `data/legacy-mapping.json` 比對與建議（僅列建議，未修改該檔）

既有 `data/legacy-mapping.json` 已涵蓋 `/`、`/index.html`、`/index2.html`、`/index_zh.html`、`/index_en.html` 以及 `pos: { "60": "p60" }`。本次查到的全部公開外部引用網址（`/` 與 `/index.html`）**均已在對應表內**。

為防範未出現在搜尋索引中的歷史連結或爬蟲／書籤請求，建議 WP-C 或後續變更評估是否增列下列預防性路徑規則（註：帶 query 參數者須留意 Cloudflare Pages `_redirects` 不支援依 query 比對，見 F-15）：

- `/web720/` 與 `/web720/index.html`：建議導回 `/`（或由前端／舊站 Apache 依 `?pos=`／`?lan=` 轉向新站對應景點與語系）。
- `/Build/*`、`/Build2/*`、`/TemplateData/*`：舊 Unity WebGL 資源目錄；公開搜尋無引用，建議於部署／Apache 規則統一回傳 `410 Gone` 或導回 `/`（避免 SPA fallback 回傳 HTML 造成 JS/CSS 解析錯誤）。

