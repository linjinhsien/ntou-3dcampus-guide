# 外部事實查證紀錄：`add-map-landing-view`

依 `openspec/ROADMAP.md` §5。查核日期：2026-12-30。本次未使用 Felo search（此環境直接讀官方頁面並以 web search 備援）。

## F-08：MapLibre `fill-extrusion` 高度（信心：高）

- `fill-extrusion-height` 為 paint 屬性，單位公尺，支援 data-driven styling（GL JS 0.27.0 起）。
- 實作版本：maplibre-gl 5.24.2。量測 6.23.1 首屏 JS 約 407 KB (gzip)，超過 350 KB 預算；5.24.2 約 280 KB。
- 來源：<https://maplibre.org/maplibre-style-spec/layers/>、<https://github.com/maplibre/maplibre-gl-js/blob/main/docs/guides/v5-to-v6-migration-guide.md>

## F-09：免金鑰向量底圖（查核日期：2026-12-30～2026-12-31；決定屬 G0-7，由人負責）

> 註：OpenFreeMap 於 2026-12-30 查證完成，Protomaps（自行託管 PMTiles）與 MapTiler 於 2026-12-31 補齊。`protomaps.com/legal`、`raw.githubusercontent.com/protomaps/basemaps/main/LICENSE_DATA.md`、`maptiler.com/terms/cloud/` 與 `maptiler.com/terms/` 本次 `google:browse` 無法直接存取；已改以 GitHub 檢視頁、官方文件／定價／授權頁及 `google_search` 原文摘要交叉查證。

### 1. OpenFreeMap（信心：高，2026-12-30 已查證）

- OpenFreeMap 公共服務免費、免註冊、免金鑰、允許商用；必須署名。OpenMapTiles 與 OpenStreetMap 署名為必要，OpenFreeMap 署名選填。
- 服務以現狀提供、無 SLA，可能隨時中止；整合網站者須年滿 18 歲並有權代表組織接受條款。
- 條款：<https://openfreemap.org/tos/>；署名：<https://openfreemap.org/>

### 2. Protomaps（自行託管 PMTiles）（信心：授權與架構「高」／台灣切片精確大小「中」，2026-12-31）

- **條款與授權 URL**：
  - 資料授權：<https://github.com/protomaps/basemaps/blob/main/LICENSE_DATA.md>（repo：<https://github.com/protomaps/basemaps>）
  - 圖磚下載與容量說明：<https://docs.protomaps.com/basemaps/downloads>
  - Cloudflare 部署指南：<https://docs.protomaps.com/deploy/cloudflare>
  - PMTiles CLI 工具：<https://docs.protomaps.com/pmtiles/cli>
- **是否免金鑰**：**是**（自行託管時無須向 Protomaps 申請 API key）。
- **可否商用**：**是**。程式碼採 BSD-3-Clause、schema 與設計採 CC0，向量圖磚資料依來源採 ODbL（源自 OpenStreetMap 與 `osmdata.openstreetmap.de`）；若改作分叉或對外提供商用圖磚 API，須更改名稱，不得稱作「Protomaps」。
- **署名文字**：必列 `© OpenStreetMap`（ODbL 義務；Natural Earth 屬公有領域免署名）。若啟用 Daylight Landcover 圖層須加 ESA WorldCover（CC-BY 4.0）署名；若沿用預設 Light/Dark 樣式須保留 Tangram／Mapzen POI 圖示 MIT 聲明。
- **流量／請求限制與 F-01（Cloudflare Pages 單檔 25 MiB 上限）關聯**：
  - 自行託管無 Protomaps 端請求限制（官方不建議直接 hotlink `maps.protomaps.com/builds`，應複製至自有儲存空間）。
  - 全球 PMTiles（`z0`～`z15`）約 **120 GB**（官方文件指出每增 1 級縮放容量約倍增），遠超 Cloudflare Pages 單檔 25 MiB 上限（F-01）。
  - 台灣區域容量參考（<https://download.geofabrik.de/asia/taiwan/>，2026-12-27）：`taiwan-latest.osm.pbf` 為 **325 MB**，實驗性 Shortbread 向量圖磚包為 **177 MB**，仍超過 25 MiB。僅極小範圍裁切檔（例如基隆＋北竿 bbox 的 `pmtiles extract`）有機會壓在 25 MiB 內；且 Cloudflare Pages 靜態託管本身不適合高效服務 HTTP Range Requests（社群以 Service Worker 一次下載整檔替代：<https://thomasgauvin.com/writing/static-protomaps-on-cloudflare/>）。
  - 官方建議的 Cloudflare 自託管架構為 **R2 + Workers**（Web UI 單檔上傳上限 300 MB，更大須用 `rclone`；Workers 付費基準 \$5/月含 1,000 萬次請求、超額 \$0.30/百萬次；R2 無 egress 費，但文件提醒部分情境延遲可達 500ms+）。

### 3. MapTiler Cloud（信心：高，2026-12-31）

- **條款與授權 URL**：
  - Cloud 服務條款：<https://www.maptiler.com/terms/cloud/>（一般條款：<https://www.maptiler.com/terms/>；兩頁經 `google_search` 摘要確認）
  - 資料授權與署名：<https://www.maptiler.com/copyright/>
  - 方案定價與額度：<https://www.maptiler.com/cloud/pricing/>
  - 署名實作指南：<https://docs.maptiler.com/guides/map-design/attribution/add-attribution/>
- **是否免金鑰**：**否**。須註冊帳號取得專屬 API key（Free 方案免信用卡、1 組 key）。條款規定須由終端使用者直接呼叫 `https://api.maptiler.com/`，不得經自有代理伺服器轉發、批次下載或匯出至外部（僅允許單一終端使用者的瀏覽器暫存）。
- **可否商用**：**Free 方案（\$0）不可商用**（限非商業用途、測試、PoC、原型與商業產品研發；國立大學公開校務網站是否符合非商業須於 G0-7 確認）；**Flex（\$30/月 USD）與 Custom 方案可商用**。
- **署名文字**：`© MapTiler © OpenStreetMap contributors`（須附可點擊連結；MapTiler.com 託管依書面授權以 MapTiler 取代 OpenMapTiles 署名）。**Free 方案強制顯示 MapTiler logo**（Flex／Custom 除 3D session 外免 logo）。小螢幕裝置允許將署名收在單次點擊的彈出說明中。
- **流量／請求限制**：
  - **Free**：5,000 Map Sessions／月、**100,000 API 請求／月**、5 組自訂樣式、5 GB 儲存（1 檔）。**注意**：搭配 **MapLibre GL JS** 等第三方 SDK 時以 **API 圖磚請求數** 計費而非 Map Sessions（1 張向量圖磚＝1 次請求；Style/TileJSON/Fonts 免費；FAQ 稱一般檢視約 4 次請求，但隨縮放平移可能達約 15 張以上）。**超過免費額度會暫停地圖至次月**。
  - **Flex（\$30/月）**：25,000 sessions／月、500,000 API 請求／月（超額 \$2.50／千 sessions、\$0.15／千 API 請求）。
  - **Custom**：客製額度、軟上限、99.9% SLA。

### 三者比較表

| 項目 | OpenFreeMap | Protomaps（自託管 PMTiles） | MapTiler Cloud |
|---|---|---|---|
| 是否免金鑰 | 是（免註冊） | 是 | 否（須帳號與 API key） |
| 可否商用／校用 | 可商用 | 可商用（ODbL；改作 API 須更名） | Free 不可商用；Flex \$30/月起可商用 |
| 必要署名與 Logo | OpenMapTiles + OpenStreetMap（OpenFreeMap 選填） | `© OpenStreetMap`（依圖層加註 ESA WorldCover / MIT） | `© MapTiler © OpenStreetMap contributors`＋Free 強制 Logo |
| 流量／容量限制 | 無明訂配額，但現狀提供、無 SLA | 無第三方限制；全球約 120 GB，台灣 PBF 325 MB／Shortbread 177 MB（皆大於 Pages 25 MiB） | Free 100k API 請求／月（超額停擺至次月）；Flex 500k／月 |
| 託管與依賴 | 依賴外部公共服務（可能中止） | 零外部執行期依賴；最適 R2+Workers 或校內靜態主機（極小 bbox 可評估 <25 MiB） | 依賴 MapTiler 雲端（禁代理快取）；Custom 才有 99.9% SLA |
| 查核日期 | 2026-12-30 | 2026-12-31 | 2026-12-31 |
| 信心等級 | 高 | 高（台灣切片精確體積為中） | 高 |

### 建議（非最終決定）

- 若 G0-7 可接受公共服務無 SLA 與現狀條款，**OpenFreeMap** 最符合零預算純靜態部署需求。
- 若 G0-4 要求退回校內靜態主機、或需消除外部底圖停擺風險，**Protomaps 自行託管（基隆＋北竿裁切 PMTiles，或 R2 + Workers）** 為最佳備案（惟若直接放 Cloudflare Pages 須實測裁切檔 < 25 MiB 與 Range Request 行為）。
- **MapTiler** 因需 API key、Free 方案非商業限制、強制 Logo 與超額停擺機制，建議不列為預設首選，僅在需要商業 SLA（Custom）時考慮。
- **上述選擇屬 G0-7，由人決定**；本工作包未更動 `web/src/map.js`。

## F-13：ODbL 義務（信心：高）

本專案需履行：

1. 標示 OpenStreetMap 並說明資料以 ODbL 提供。
2. 公開散布衍生資料庫時沿用 ODbL，附授權全文或 URI，保留聲明（§4.2、§4.4）。
3. 提供機器可讀的完整衍生資料庫或修改檔（§4.6）。
4. 不得加上限制授權權利的技術措施（§4.7）。

來源：<https://www.openstreetmap.org/copyright>、<https://opendatacommons.org/licenses/odbl/1-0/>

## F-10：建物樓層（基隆 20/57、馬祖 2/7，合計 22/64 已查證、42/64 待查）

查核日期：2026-12-31。嚴格紀律：僅在官方或可驗證來源明確記載該建物「**地上總樓層數**」（例如「地上 5 層」、「共 10 層」或完整 1F～NF 配置）時填入 `levels`、`levels_source: "official"`、`levels_checked_on: "2026-12-31"`、`levels_source_url`。其餘僅有部分樓層線索、清潔表未涵蓋全棟、來源矛盾，或僅有 `osm_levels_hint` 者一律維持 `levels: null`，詳列於 [building-levels-todo.md](building-levels-todo.md)。

> 馬祖校區 `way/237174204` 內 7 棟建物之查核紀錄（已查證 **2/7 棟**：`way/1448325165` 教學大樓 2F、`way/238452370` 王光祥暨海大校友國際學舍 3F；尚餘 5 棟待查）另詳見 [add-matsu-campus-switch.md](add-matsu-campus-switch.md#馬祖校區-osm-建物與樓層查核2026-12-31)。

### 基隆校區：已填入官方／可驗證地上總樓層數（20/57 棟，含校外主校區圖 #54 木蘭大樓）

> 以下 16 棟以 `ntou.edu.tw` 官方頁面為主要來源；另 4 棟（育樂館、海空大樓、男三女二舍、生命科學院館）以設計建築師事務所、承造商或合建專用單位國立空中大學官方頁面為主要來源，並已於備註列明交叉佐證來源。

| OSM ID | 建物名稱 | 地上樓層 | 主要來源 URL | 性質／交叉佐證 |
|---|---|---|---|---|
| `relation/20275576` | 圖書館 | 5 | <https://li.ntou.edu.tw/p/412-1029-6837.php?Lang=zh-tw> | 海大圖書館官方；`oia.ntou.edu.tw` 指南 p.12（五層樓＋地下閱覽室）及總務處清潔表、飲水機表佐證（信心：高） |
| `way/1344684435` | 電資暨綜合教學大樓 | 9 | <https://mprp.ntou.edu.tw/p/404-1017-82200.php?Lang=zh-tw> | 海大官方新聞「地上9層、地下1層」；與 `osm_levels_hint: 9` 相符（信心：高） |
| `way/1488866464` | 海洋生物培育館 | 2 | <https://ceo.ntou.edu.tw/p/412-1120-13178.php> | 海大官方「2層樓高的鋼筋混凝土造建築物」；與 `osm_levels_hint: 2` 相符（信心：高） |
| `way/1495014006` | 木蘭海洋海事教育大樓 | 7 | <https://stu.ntou.edu.tw/p/404-1023-97417.php?Lang=zh-tw> | 校外建物，列於海大官方基隆主校區地圖 #54；學務處明載「地下 1 層、地上 7 層」，英文名依 `?Lang=en` 頁為 `Mulan Maritime Education Building`（`osm_levels_hint: 6`，信心：高） |
| `way/367681559` | 人文大樓 | 7 | <https://ga.ntou.edu.tw/p/412-1015-7381.php?Lang=zh-tw> | 海大總務處「人文大樓(地下一層、地上七層)」；飲水機表列 1、3～7 樓佐證（信心：高） |
| `way/367681561` | 綜合研究中心 | 4 | <https://ga.ntou.edu.tw/p/412-1015-7381.php?Lang=zh-tw> | 海大總務處「綜合研究中心(地下一層、地上四層)」；宗邁建築師事務所 B1～4F 佐證（信心：高） |
| `way/367681564` | 行政大樓 | 4 | <https://ga.ntou.edu.tw/var/file/15/1015/img/482215815.pdf> | 總務處 114R-02 契約書 p.1 房屋表建號 491-18 樓層數欄為 4（鋼筋混凝土），與總務處飲水機表 1～4 樓及 4 樓副校長室交叉相符。信心高 |
| `way/367681566` | 育樂館 | 3 | <https://www.jjpan.com/project/education/gymnasium-and-assembly-building-for-NTOU> | **非 `ntou.edu.tw`（設計建築師潘冀事務所官方作品頁）**：「地下一層、地上三層」（1987.05 完工）（信心：高） |
| `way/367681571` | 航管大樓 | 7 | <https://ga.ntou.edu.tw/p/412-1015-7381.php?Lang=zh-tw> | 海大總務處「航管系館(地上七層)」；潘冀事務所「地下一層、地上七層」佐證（信心：高） |
| `way/367681572` | 海空大樓 | 10 | <https://www106.nou.edu.tw/~cent01/Environment.htm> | **非 `ntou.edu.tw`（合建與 8～10F 專用單位國立空中大學基隆中心官網）**：「樓分十層……一至七樓與海大合用，八至十樓為本中心專用」；海大飲水機表（至 10F）與 `gpop.ntou.edu.tw` 10F 1002 室佐證（信心：高） |
| `way/367681574` | 男二舍 | 10 | <https://stu.ntou.edu.tw/p/404-1023-44302.php?Lang=zh-tw> | 海大學務處（現稱第三宿舍）「十層樓之男生宿舍」；`oia.ntou.edu.tw` 指南 p.38、潘冀事務所及 `osm_levels_hint: 10` 佐證（信心：高） |
| `way/367681576` | 男三女二舍 | 10 | <https://www.jjpan.com/project/residential/mens-student-dormitory-no-3-for-NTOU> | **非 `ntou.edu.tw`（設計建築師潘冀事務所官方作品頁）**：1994 竣工男三舍（現第四宿舍），地下層餐廳、1F 交誼、2～10F 寢室共 844 床；`oia.ntou.edu.tw` p.41、飲水機表 1～10F 及 `osm_levels_hint: 10` 佐證（信心：高） |
| `way/367681579` | 男一舍 | 5 | <https://stu.ntou.edu.tw/p/404-1023-44301.php?Lang=zh-tw> | 海大學務處（現稱第二宿舍）「地面一到五層樓的獨棟建築物」；`oia.ntou.edu.tw` p.34 與飲水機表 1～5F 佐證（信心：高） |
| `way/367832838` | 海洋環境化學與生態研究所 | 2 | <https://ga.ntou.edu.tw/p/412-1015-7381.php?Lang=zh-tw> | 海大總務處「環境化學與生態研究所(地上二層)」；飲水機表「海洋系館 1、2F」佐證（信心：高） |
| `way/367832843` | 生命科學院館 | 6 | <https://www.yuanshuo.com.tw/clsntou/> | **非 `ntou.edu.tw`（承造商遠碩／新碩建設官網）**：「地上6層/地下1層」；總務處清潔表項次 34「生科館新建大樓(一至六樓及地下室)」佐證（信心：高） |
| `way/367832845` | 陸生動物實驗中心 | 2 | <https://fs.ntou.edu.tw/p/405-1073-14383,c3531.php?Lang=zh-tw> | 海大食科系官網「分為上下兩層」（信心：高） |
| `way/367832847` | 水生動物實驗中心 | 2 | <https://cls.ntou.edu.tw/p/412-1038-6179-1.php?Lang=zh-tw> | 海大生科院官網「室內分為上下兩層」（信心：高） |
| `way/375214244` | 女一舍 | 5 | <https://stu.ntou.edu.tw/p/404-1023-45214.php?Lang=zh-tw> | 海大學務處（現稱第一宿舍）「地面一到五層樓的獨棟建築物」（6 樓為樓頂曬衣場）；`mprp.ntou.edu.tw` 新聞「樓高五層」與 `oia.ntou.edu.tw` p.29 佐證（信心：高） |
| `way/367681570` | 沛華大樓 | 6 | <https://dstm.ntou.edu.tw/p/412-1071-2006.php?Lang=en> | 航管系明載「Ivy Wang Hall is composed of six floors」，清潔範圍只列到五樓。信心高 |
| `way/367832852` | 河工二館 | 5 | <https://ga.ntou.edu.tw/var/file/15/1015/img/482215815.pdf> | 總務處房屋表建號 2265-2 的樓層數欄為 5。信心高 |

> 另校外**第五宿舍（國際學生宿舍）**（基隆市中正區祥豐街 277 號及 279 號，官方學務處頁 <https://stu.ntou.edu.tw/p/404-1023-45219.php?Lang=zh-tw> 明載地上 5 層，英文名 `Dormitory 5`）目前 OSM 僅有門牌節點（`node/12309892859`、`node/12309892863`）而無建物多邊形，故收錄於獨立點位檔 `data/campus-facilities.geojson`，不計入 `campus-buildings.geojson` 64 棟。

依 [PR #17](https://github.com/linjinhsien/ntou-3dcampus-guide/pull/17) 的線索核對上述兩筆校方來源，並補齊同份總務處 114R-02 契約書 p.1 房屋表建號 491-18 行政大樓（4 層）。該表另列建號 `491-39` 河工一館為 6 層，但目前 OSM 校區建物尚無具名「河工一館」多邊形（`way/367832850` 工學院與 `way/367832851` 海洋工程綜合試驗館之間有未命名 `way/1495010199`），故先記為線索不填入 `levels`。房屋表另列建號 491-55 體育館為 3 層，仍需核對合建高低棟與 OSM 圖形的對應。體育館、學生活動中心與電機二館保留人工複核，空蝕水槽實驗室的三層與四層紀錄尚未釐清。

### 重大衝突與異常（保守維持 `levels: null`）

- **延平技術大樓（`way/367681569`）**：清潔範圍表列「一至十樓及地下室」，共同教育中心公告卻載「11樓1102」，待確認 10 或 11 層。
- **大型空蝕水槽實驗室（`way/367832853`）**：延平水下科技中心官網寫「地面四層」，清潔範圍表寫「地上三層」，兩頁同屬 `ntou.edu.tw` 卻矛盾。
- **體育館（`way/367900184`）與學生活動中心（`way/367903052`）**：合建資料稱「地上 7 層」，清潔範圍表分別列「一至三樓」與「一至七樓及地下室」，且 OSM hint（4 vs 3）疑與高低棟錯置。
- **電機二館（`way/367832849`）**：OSM 歷史紀錄確認 `NoHead001` 曾將 `building:levels` 依序改為 `6→7→100→20`（20 層已知錯誤），查無官方總樓層數。
- **其餘 32 棟待查建物**（合計 **37/56 棟**）：含座標、地圖連結、hint 與部分樓層線索，完整清單見 [building-levels-todo.md](building-levels-todo.md)。

## 建物數量差異（2026-12-31 已結案，信心：高）

- **結論**：原盤點 56 棟與初版匯出 55 棟之差異為 **`relation/20275576`（圖書館）**。`scripts/init-buildings.mjs` 僅查詢 `way["building"]`，未涵蓋 `relation["building"]`。
- 經 OSM API 0.6 確認，`way/367681558` 原為封閉建物 way，2026-03-01（`changeset/179212045`）由 `NoHead001` 改建為 multipolygon `relation/20275576`（並拆出 `way/1484287823` 五南文化廣場（海洋書坊））。
- `relation/5473923` 自 v1 至 v11 始終僅含 2 個 outer ways（`way/220816325`、`way/197748876`）；`way/704093649` 為碼頭非建物；中心落於邊界外但重疊的建物為 0 棟。
- 處置：已將 `relation/20275576` 補入 `data/campus-buildings.geojson`，現為 **56 棟**；詳細證據與已排除假設見 [`data/buildings-exclusions.md`](../../data/buildings-exclusions.md)。

