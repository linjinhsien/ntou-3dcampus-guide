# 外部事實查證紀錄：`add-map-landing-view`

依 `openspec/ROADMAP.md` §5。查核日期：2026-12-30。本次未使用 Felo search（此環境直接讀官方頁面並以 web search 備援）。

## F-08：MapLibre `fill-extrusion` 高度（信心：高）

- `fill-extrusion-height` 為 paint 屬性，單位公尺，支援 data-driven styling（GL JS 0.27.0 起）。
- 實作版本：maplibre-gl 5.24.2。量測 6.23.1 首屏 JS 約 407 KB (gzip)，超過 350 KB 預算；5.24.2 約 280 KB。
- 來源：<https://maplibre.org/maplibre-style-spec/layers/>、<https://github.com/maplibre/maplibre-gl-js/blob/main/docs/guides/v5-to-v6-migration-guide.md>

## F-09：免金鑰向量底圖（信心：高，僅查證 OpenFreeMap）

- OpenFreeMap 公共服務免費、免註冊、免金鑰、允許商用；必須署名。OpenMapTiles 與 OpenStreetMap 署名為必要，OpenFreeMap 署名選填。
- 服務以現狀提供、無 SLA，可能隨時中止；整合網站者須年滿 18 歲並有權代表組織接受條款。
- 條款：<https://openfreemap.org/tos/>；署名：<https://openfreemap.org/>
- 未查證的候選：Protomaps 自行託管、MapTiler。是否接受 OpenFreeMap 條款屬 G0-7，待負責人決定。

## F-13：ODbL 義務（信心：高）

本專案需履行：

1. 標示 OpenStreetMap 並說明資料以 ODbL 提供。
2. 公開散布衍生資料庫時沿用 ODbL，附授權全文或 URI，保留聲明（§4.2、§4.4）。
3. 提供機器可讀的完整衍生資料庫或修改檔（§4.6）。
4. 不得加上限制授權權利的技術措施（§4.7）。

來源：<https://www.openstreetmap.org/copyright>、<https://opendatacommons.org/licenses/odbl/1-0/>

## F-10：建物樓層（未完成）

以 web search 查詢校舍樓層一覽、電機二館、圖書館與行政大樓、宿舍、電資暨綜合教學大樓，**沒有找到任何記載樓層數的官方頁面**。因此 `levels` 全部為 `null`。OSM 原值只放在 `osm_levels_hint` 供查證參考，不用於顯示。

需要：向總務處索取校舍清冊，或現場觀察後填入 `levels`、`levels_source`、`levels_checked_on`。

## 建物數量差異

2026-12-30 匯出 relation/5473923 範圍內 `building=*` 得 55 棟，盤點記載 56 棟。原因未確認。
