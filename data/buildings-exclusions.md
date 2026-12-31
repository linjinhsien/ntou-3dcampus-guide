# campus-buildings 排除紀錄

匯出日期：2026-12-30（2026-12-31 複核更新）。納入條件：建物中心落在 OSM `relation/5473923`（outer ways：`way/220816325`、`way/197748876`）內，且排除海大附中（`way/220821517`）範圍，最終結果 **56 棟**（55 個 `way["building"]` + 1 個 `relation["building"]`）；另顯式納入位於邊界外但列於海大官方主校區地圖 #54 的木蘭海洋海事教育大樓（`way/1495014006`），基隆合計 **57 棟**，加馬祖校區 7 棟共 **64 棟**。

## 盤點 56 棟與初版匯出 55 棟之差異複核（2026-12-31）

**結論（信心：高）**：初版 `scripts/init-buildings.mjs` 僅查詢 `way["building"]`，漏掉 1 筆 `relation["building"]`：**`relation/20275576`（圖書館，`ref: "LIB"`、`short_name: "LIB"`、`building: "yes"`、`type: "multipolygon"`）**。補回後合計 **55 + 1 = 56 棟**，與盤點數相符。

### 關鍵證據

- **OSM API 0.6 直接驗證**（因本環境對 `overpass-api.de` 連線被拒，改呼叫 `https://www.openstreetmap.org/api/0.6/` 取得完整資料與歷史）：
  - `relation/5473923`（國立臺灣海洋大學）自 v1（2015-08-30）至 v11（2025-12-02，`changeset/175391944`）**始終只有 2 個 outer way**：`way/220816325`（主校區，88 節點）與 `way/197748876`（國立臺灣海洋大學，16 節點），無第三個 outer way。
  - `way/367681558` 歷史紀錄：2015-08-26（v1、`changeset/33602541`）至 2015-08-27（v2、`changeset/33624084`）原為獨立封閉 `way["building"]`（`name: "圖書館"`、`amenity: "library"`）；**2026-03-01**（v3、`changeset/179212045`，使用者 `NoHead001`）移除標籤並拆為 multipolygon `relation/20275576`（由 3 條無標籤 outer ways `way/367681558`、`way/1484287272`、`way/1484287273` 組成，無 inner way），同時新增 `way/1484287823`（`五南文化広場（海洋書坊）`，`changeset/179212161`）。
  - `map.json?bbox=121.771,25.146,121.784,25.153` 範圍內共 106 個 `way["building"]` 與 1 個 `relation["building"]`（`relation/20275576`）。以相同 `isPointInRing` 規則篩選後：海大校內 55 個 way + 1 個 relation（`relation/20275576`，中心 `[121.775414, 25.150295]` 落在 `way/220816325` 內、不在附中範圍內）＝ **56 棟**。
- **已排除假設**：
  1. 第三個 outer way（如 `way/704093649`）：`way/704093649` 標籤為 `area=yes`、`man_made=pier`、`name=海洋大學小艇碼頭`，非 `relation/5473923` 成員，亦非建物。
  2. 建物中心落於邊界外但輪廓重疊：驗證結果為 **0 棟**。
  3. 近期刪除或合併造成 `way["building"]` 少 1 棟：現行 OSM 仍為 **55 棟** `way["building"]`，與既有 GeoJSON 集合完全相同（差集皆為空）。
  4. 海大附中排除數量異常：驗證結果為 **14 棟**，與下方排除表完全一致。
- **處置與後續建議**：
  - 已依 `scripts/init-buildings.mjs` 欄位格式將 `relation/20275576`（3 條 outer ways 接合為單一封閉 GeoJSON Polygon，共 10 個座標點，CCW 逆時針）補入 `data/campus-buildings.geojson`（保留既有全部人工修正，未使用 `--force` 覆寫）。
  - **2026-12-31 已修補**：`scripts/init-buildings.mjs` 現已一併查詢 `relation["building"]`（並整合 outer segments、正規化為逆時針 CCW 外環），同時納入馬祖校區 `way/237174204` 與 `campus` 欄位（`keelung` / `matsu`），保留 `--force` 防誤覆寫保護。

## 馬祖校區建物納入與鄰近排除紀錄（2026-12-31）

納入條件：建物中心落在 OSM `way/237174204`（連江縣北竿鄉坂里村 59 號）內，結果 **7 棟**（全數為 `way["building"]`，無 `relation["building"]`），均已併入 `data/campus-buildings.geojson`（`campus: "matsu"`，外環統一為逆時針 CCW）：

- 納入（7 棟）：`way/1448325164`（未命名附屬建物，44 m²）、`way/1448325165`（教學大樓，924 m²）、`way/1448325166`（餐廳及自習室，217 m²）、`way/238452369`（行政辦公室，181 m²）、`way/238452370`（王光祥暨海大校友國際學舍，716 m²）、`way/238452371`（教職員宿舍，324 m²）、`way/238452373`（學生活動大樓，420 m²）。
- 缺輪廓備註：海大馬祖校區官方地圖「⑧ 海洋實驗室」於 OSM `way/237174204` 內尚無繪製多邊形，依規格不自行憑空建模。

### 排除的馬祖校區鄰近非校區建物

| OSM ID | 名稱 | 中心座標（`lat, lng`） | 理由 |
|---|---|---|---|
| `way/238452372` | （未命名） | `26.215388, 119.974083` | 中心位於 `way/237174204` 邊界外（西南側鄰近民房／設施，283 m²） |
| `way/238452365` | 北竿遊客中心 | `26.216036, 119.974774` | 中心位於 `way/237174204` 邊界外（馬祖國家風景區管理處設施，1,513 m²） |
| `way/237174216` | 坂里大宅古厝 | `26.216118, 119.974131` | 中心位於 `way/237174204` 邊界外（北竿大道對側古蹟景點，583 m²） |

### 其他範圍外、校外納入與異常備註

- **校外納入 `way/1495014006`（木蘭海洋海事教育大樓／Mulan Maritime Education Building）**：中心位於 `relation/5473923` 邊界外（中正路 613 巷與 621 巷之間，`lat=[25.151338, 25.151794], lng=[121.771439, 121.771927]`，1,269 m²），但列於海大官方基隆主校區地圖 #54；學務處官網明載「地下 1 層、地上 7 層」（<https://stu.ntou.edu.tw/p/404-1023-97417.php?Lang=zh-tw>），已顯式納入 `data/campus-buildings.geojson`（基隆第 57 棟，總計 **64 棟**；`osm_levels_hint: 6`、`levels: 7`）。
- **校外設施點位 `node/12309892859`／`node/12309892863`（第五宿舍／國際學生宿舍）**：基隆市中正區祥豐街 277 號及 279 號（`25.144343, 121.766475` / `25.144398, 121.766471`），學務處官網明載「地面一到五層樓的獨棟建築物」（<https://stu.ntou.edu.tw/p/404-1023-45219.php?Lang=zh-tw>）。因目前 OSM 尚無該棟 `way["building"]` 多邊形，依規範不捏造假多邊形，改以獨立的純 OSM ODbL 門牌點位檔 `data/campus-facilities.geojson` 呈現，待日後 OSM 補繪多邊形後再移入 `campus-buildings.geojson`。
  - **更新（2026-12-31）**：應使用者要求，已在 `campus-buildings.geojson` 以 `osm_id: estimate/keelung-dorm5` 新增**估計外形**（`footprint_source: estimated`，約 14×11 m 矩形，以兩個門牌點中點為中心，非實測、非 OSM 多邊形）擠出 5 層。原門牌點檔保留，但同名時不再另畫點與標籤。OSM 補繪後應改用該 way 並刪除估計 Feature。
- `way/1488866466`（`機械與工程學系系館`，`building=yes`）：中心 `[121.773226, 25.151390]` 位於北寧路北側、`relation/5473923` 邊界外，**未納入**。
- `way/367832849`（`電機二館`）：OSM 歷史紀錄顯示 `NoHead001` 於 2026-04-01（`changeset/180714229`）至 2026-05-22（`changeset/183017461`）將 `building:levels` 依序改為 `6 → 7 → 100 → 20`，明顯不可信，已在 `data/campus-buildings.geojson` 維持 `levels: null` 與 `osm_levels_hint: null`。


## 納入小艇碼頭 `way/704093649`（2026-12-31，目前唯一的 `kind: "pier"`）

**結論（信心：高）**：把 OSM `way/704093649`「海洋大學小艇碼頭」新增為 `data/campus-buildings.geojson` 的第 58 個基隆 Feature（全檔 65 個），屬性 `kind: "pier"`，渲染為平面外形、不拉伸（規則見 `LEVELS-MIN-FORMAT`）。

- **為什麼納入**：它不是 `building=*`（標籤只有 `area=yes`、`man_made=pier`、`name=海洋大學小艇碼頭`），所以上方的盤點與 `scripts/init-buildings.mjs` 都不會匯出它，上一節也把它列為「非建物」。但它是景點 **p52「小艇碼頭」**（`data/spots.geojson`，別名「海洋大學小艇碼頭」）實際所在的水上平台，地圖上沒有外形與文字，景點就像漂在海上。納入它只是為了畫出外形與標籤。
- **例外範圍**：這是建物檔中唯一不是建物的 Feature。它沒有樓層概念，`levels`、`height_m`、`levels_source`、`levels_checked_on`、`levels_source_url`、`osm_levels_hint` 全部為 `null`，也沒有 `levels_min*`；不得補樓層。
- **幾何來源**：`https://www.openstreetmap.org/api/0.6/way/704093649/full.json`（查核 2026-12-31，way v2，changeset 113831425，2021-11-16）。8 個節點、閉合外環（9 個座標，首尾相同），座標原樣照錄、未簡化，OSM 順序已是逆時針。
- **校區**：`campus: "keelung"`（建物檔只有 `keelung` 與 `matsu`）。`data/campus-boundaries.geojson` 的北寧校區多邊形本來就把這個碼頭納入來源（`way/704093649`），測試以北寧或祥豐邊界加 30 m 緩衝檢查。
- **不改動其他資料**：只新增一個 Feature，插在最後一個基隆 Feature 之後，其餘位元組不變（`git diff` 為純新增、0 行刪除）。
- **驗證器**：`npm run validate:buildings`（draft）仍通過。驗證器目前不認得 `kind`，所以 `--release` 會因這個 Feature 的 `levels` 為 null 而回報 `missing-levels`；格式文件規定 `kind: "pier"` 免除此項，需待驗證器更新（不在本工作包範圍）。
- **既有測試**：`tests/buildings.test.mjs` 斷言全檔 64 棟、基隆 57 棟，納入碼頭後須改為 65 與 58（該檔不在本工作包的可修改範圍，已在 PR 說明提出）。

## 排除的海大附中建物

relation 本身不含下列建物，仍列出以免日後誤收。

| OSM ID | 名稱 | 理由 |
|---|---|---|
| way/679172722 | 技藝大樓 | 位於海大附中範圍（way/220821517） |
| way/679172724 | 資訊大樓 | 位於海大附中範圍（way/220821517） |
| way/679172726 | 風雨操場 | 位於海大附中範圍（way/220821517） |
| way/679172729 | 勤學樓 | 位於海大附中範圍（way/220821517） |
| way/679172732 | 敦品樓 | 位於海大附中範圍（way/220821517） |
| way/679172734 | 電腦大樓 | 位於海大附中範圍（way/220821517） |
| way/679172737 | 學生活動中心 | 位於海大附中範圍（way/220821517） |
| way/679172739 | 航輪大樓 | 位於海大附中範圍（way/220821517） |
| way/679172740 | 育賢樓 | 位於海大附中範圍（way/220821517） |
| way/679172744 | 行政大樓 | 位於海大附中範圍（way/220821517） |
| way/679172745 | （未命名） | 位於海大附中範圍（way/220821517） |
| way/679172747 | 志學樓 | 位於海大附中範圍（way/220821517） |
| way/679172749 | 食品大樓 | 位於海大附中範圍（way/220821517） |
| way/679172750 | 旱船大樓 | 位於海大附中範圍（way/220821517） |
