# 馬祖校區切換查核紀錄

## 北竿校址與底圖

- 查核日期：2026-12-30
- 校址與座標：沿用 [F-11 查核紀錄](add-spot-data-layer.md#f-11馬祖校區地址與地理座標)。[校區官網](https://matsu.ntou.edu.tw/p/412-1046-11164.php?Lang=zh-tw) 與 [OSM 校區範圍](https://www.openstreetmap.org/way/237174204) 對應北竿鄉坂里村 59 號。信心等級高。
- 底圖來源：[OpenFreeMap Liberty](https://tiles.openfreemap.org/styles/liberty)。Chromium 實測切換後可見北竿大道、支路及東南側海岸線。信心等級高，限截圖當時的可見範圍。
- 測量方式：執行 `npm run test:e2e -- campus-live.spec.mjs`，基隆首屏網路閒置後開始計算 Chromium CDP 的 `Network.loadingFinished.encodedDataLength`，切到馬祖後等待地圖與網路閒置。1280 × 720 視窗啟用 3D 建物後實測新增 62,651 bytes（Vite 預覽）／62,652 bytes（HTTPS Apache，原 2D 版為 62,469 bytes），遠低於 1 MB 上限。未進行後續平移或縮放。8 個拍攝點仍未定位，補齊後須再測。

![北竿校區實測底圖與 3D 建物](../screenshots/w4-matsu.png)

## 馬祖校區 OSM 建物與樓層查核（2026-12-31）

- **查核工具**：OpenStreetMap API 0.6（`way/237174204` 範圍內 `way["building"]` 與 `relation["building"]`）、海大馬祖校區官網《海大馬祖校區地圖》（中文／英文版下載頁：<https://matsu.ntou.edu.tw/p/405-1046-94774,c6772.php?Lang=zh-tw>）、《王光祥暨海大校友國際學舍》專頁、馬祖日報新聞，並對照 Esri World Imagery 正射影像確認多邊形位置。
- **結論**：舊盤點誤記馬祖校區 OSM 建築 0 棟；實測 `way/237174204` 內現有 **7 棟** `building=yes` 多邊形（其中 3 棟為 2025-11-08 新增），皆無 OSM 名稱與樓層標籤。其中 **2 棟**已查得官方或可驗證之地上總樓層數（信心等級「高」），其餘 **5 棟**保守維持 `levels: null`（僅繪灰色平面輪廓），列入 [building-levels-todo.md](building-levels-todo.md)。

| OSM ID | 中文名稱（英文名稱） | 中心座標（`lat, lng`） | 面積 | 地上樓層 | OSM 更新日 | 來源 URL／查核說明 | 信心等級 |
|---|---|---|---|---|---|---|---|
| `way/1448325164` | （未命名） | `26.215282, 119.974189` | 44 m² | `null` | 2025-11-08 | 校區西南角附屬小建物；官方地圖未標示名稱，無樓層來源 | —（待查） |
| `way/1448325165` | 教學大樓（Teaching Complex Building） | `26.215752, 119.974346` | 924 m² | **2** | 2025-11-08 | [馬祖日報 2017-07-15](https://www.matsu-news.gov.tw/news/article/9155) 明載於操場處新建一棟 2 層樓高教學大樓（總樓地板面積 1,239 m²：一樓 640 m²、二樓 598 m²）；位置與形狀（沿北竿大道 L 形）吻合官方地圖② | 高 |
| `way/1448325166` | 餐廳及自習室（Restaurant & Study Room） | `26.215747, 119.974716` | 217 m² | `null` | 2025-11-08 | 對照官方地圖⑥位置；無明載地上總樓層數之官方來源，保守留 `null` | —（待查） |
| `way/238452369` | 行政辦公室（Administration Building） | `26.215498, 119.974132` | 181 m² | `null` | 2013-09-18 | 對照官方地圖①位置（原坂里國小保留校舍）；無明載地上總樓層數來源 | —（待查） |
| `way/238452370` | 王光祥暨海大校友國際學舍（Wang Kuang-Hsiang & NTOU Alumni International Dormitory） | `26.215422, 119.974428` | 716 m² | **3** | 2017-06-11 | [海大馬祖校區官網](https://matsu.ntou.edu.tw/p/412-1046-11166.php?Lang=zh-tw) 明載「三層樓的閩東式建築」（2023-05-21 落成），另見[馬祖日報 2021-07-07](https://www.matsu-news.gov.tw/news/article/60375)「地上 3 層建築主體工程」與[2023-09-06](https://www.matsu-news.gov.tw/news/article/214322)。**幾何提醒**：本多邊形為 2017 年原老舊教室輪廓（v3），覆蓋 2023 年新建國際學舍之原址（[馬祖日報 2019-11-30](https://www.matsu-news.gov.tw/news/article/63743) 證實於原坂里國小老舊教室拆除新建），待未來 OSM 更新後同步 | 高（樓層）／中（輪廓需隨 OSM 更新） |
| `way/238452371` | 教職員宿舍（Faculty Housing） | `26.215227, 119.974331` | 324 m² | `null` | 2013-09-18 | 對照官方地圖③位置（原坂里國小保留校舍）；無明載地上總樓層數來源 | —（待查） |
| `way/238452373` | 學生活動大樓（Student Activity Building） | `26.215778, 119.974566` | 420 m² | `null` | 2013-09-18 | 對照官方地圖⑤位置（原坂里國小保留校舍）；無明載地上總樓層數來源 | —（待查） |

- **缺輪廓項目**：官方地圖「⑧ 海洋實驗室」於 OSM `way/237174204` 內目前尚無多邊形；依 OpenSpec 規範不憑空自建幾何。
- **使用之參考空拍影片（使用者提供，2026-12-31 記錄）**：
  - [國立臺灣海洋大學基隆校園海岸｜Google Earth 空拍 45秒](https://www.youtube.com/watch?v=WFvNPPvPh4w)
  - [國立臺灣海洋大學馬祖校區｜北竿坂里 Google Earth 空拍 45秒](https://www.youtube.com/watch?v=bAFXQrGWHK4)
  - 說明：已透過公開資訊取得標題與說明欄；因影片平台驗證限制，遠端瀏覽器未能直接播放影格畫面，未作為建物樓層數之判讀依據。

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

