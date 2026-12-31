# campus-buildings 排除紀錄

匯出日期：2026-12-30（2026-12-31 複核更新）。納入條件：建物中心落在 OSM `relation/5473923`（outer ways：`way/220816325`、`way/197748876`）內，且排除海大附中（`way/220821517`）範圍，最終結果 **56 棟**（55 個 `way["building"]` + 1 個 `relation["building"]`）。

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
  - 本次工作包禁止修改 `scripts/**`，建議後續 PR 更新 `scripts/init-buildings.mjs` 的 Overpass 查詢，一併納入 `relation["building"]` 以免重跑遺漏圖書館。

### 其他範圍外與異常備註

- `way/1488866466`（`機械與工程學系系館`，`building=yes`）：中心 `[121.773226, 25.151390]` 位於北寧路北側、`relation/5473923` 邊界外，**未納入**。
- `way/367832849`（`電機二館`）：OSM 歷史紀錄顯示 `NoHead001` 於 2026-04-01（`changeset/180714229`）至 2026-05-22（`changeset/183017461`）將 `building:levels` 依序改為 `6 → 7 → 100 → 20`，明顯不可信，已在 `data/campus-buildings.geojson` 維持 `levels: null` 與 `osm_levels_hint: null`。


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
