# campus-buildings.geojson 授權與資料說明

`campus-buildings.geojson` 是 OpenStreetMap 資料的衍生資料庫，依 Open Database License (ODbL) v1.0 發布。

- 授權全文：<https://opendatacommons.org/licenses/odbl/1-0/>
- 來源：© OpenStreetMap contributors，<https://www.openstreetmap.org/copyright>

Contains information from OpenStreetMap, which is made available here under the Open Database License (ODbL).

## 修改方式（ODbL §4.6）

網站提供完整的衍生資料庫（`data/campus-buildings.geojson`，涵蓋基隆 57 棟（含 `relation/5473923` 內 56 棟及校外 `way/1495014006`）與馬祖 `way/237174204` 7 棟，共 64 棟 OSM 建物；另附校外門牌點位 `data/campus-facilities.geojson`）供下載。產生方式為 `scripts/init-buildings.mjs`，之後以 Git 追蹤人工修正：名稱勘誤、移除惡搞名稱、補樓層與來源。

## 分享要求

- 再散布本檔案或其衍生資料庫，須沿用 ODbL（或相容授權），並保留本聲明。
- 本檔案不得混入與 ODbL 不相容的校方資料。校方資料另存檔案，各自標示授權。
- 景點資料（`spots.*.geojson`）與全景圖為獨立資料，不屬本授權範圍。注意：其中以 OSM 產生的 candidate 座標，其授權義務尚待確認（G0-8）。
