# Tasks

## 1. Gate 0 前置確認與事實查證

- [ ] 1.1 確認 G0-7（底圖條款）與 G0-8（ODbL 聲明）有負責人，驗證：ROADMAP.md §3 對應列已填負責人（阻擋：G0-7、G0-8 尚未指派負責人）
- [x] 1.2 以 Felo search 優先、其他 web search 備援，查證 F-09（免金鑰向量底圖服務的條款與署名文字），記錄於 `docs/fact-check/add-map-landing-view.md`，驗證：每個候選服務都有條款 URL、查核日期、信心等級（2026-12-31 補齊 Protomaps 自託管 PMTiles 與 MapTiler，加上既有 OpenFreeMap 共三者含條款 URL、署名、限額、F-01 25 MiB 關聯與比較表；選擇屬 G0-7 由人決定）
- [x] 1.3 讀 MapLibre 官方 style spec 查證 F-08（`fill-extrusion` 屬性驅動高度），驗證：查證紀錄含官方文件 URL 與版本號
- [x] 1.4 讀 OSM copyright 頁與 ODbL 全文查證 F-13（衍生資料庫的署名與分享義務），驗證：查證紀錄列出本專案需履行的義務清單
- [ ] 1.5 確認 change 1 的 `spots.geojson` 已通過 `--release` 驗證，驗證：附上指令輸出（阻擋：`--release` 失敗，W1 人工定位 0/77 verified）

## 2. campus-buildings.geojson

- [x] 2.1 以 Overpass 匯出 relation/5473923 內 56 棟建物並保留 OSM ID，驗證：輸出 56 個 Feature（2026-12-31 透過 OSM API 0.6 確認差異為 `relation/20275576` 圖書館於 2026-03-01 自 `way/367681558` 轉為 multipolygon 而遭僅查 `way["building"]` 之腳本遺漏；已補入 `data/campus-buildings.geojson`，現為 56 個 Feature，證據見 `data/buildings-exclusions.md`）
- [x] 2.2 實作建物資料驗證（樓層必填、來源必填、禁用名稱清單、樓層上限、附中範圍排除），每條規則有失敗測試，驗證：測試全部通過
- [x] 2.3 排除海大附中建物並記錄於 `data/buildings-exclusions.md`，驗證：每個排除項有 OSM ID 與理由
- [x] 2.4 修正已知錯誤（電機二館樓層、「綜合2管」、「Amungus」），驗證：建物驗證無禁用名稱錯誤
- [ ] 2.5 以 Felo search / web search 查證 F-10，為 44 棟缺樓層建物補值，並人工確認 12 棟既有值；查不到官方來源的以現場觀察補上並註明日期，驗證：建物驗證 56/56（或扣除排除數）有樓層與來源（進度：2026-12-31 已查證並填入 16/56；2026-12-31 Felo 再套用 6 棟，現 22/56 有地上樓層；尚餘 34/56 維持 `null`。詳見 `docs/fact-check/building-levels-todo.md`，須校舍清冊或現場觀察）
- [x] 2.6 撰寫 `data/LICENSE-ODbL.md` 與資料說明，驗證：內容涵蓋 1.4 查到的全部義務

## 3. 地圖首屏

- [x] 3.1 建立前端專案骨架（純靜態輸出），驗證：建置後產出目錄只含靜態檔案，可用任意靜態伺服器開啟
- [ ] 3.2 顯示底圖與 3D 建物，驗證：截圖顯示三校區建物有高度差異（底圖與建物圖層完成；缺樓層資料，建物尚無高度差異）
- [ ] 3.3 顯示 69 個基隆景點標記與 cluster，驗證：自動測試計數地圖上的景點為 69（程式完成；目前只有 47/69 個基隆景點有 candidate 座標）
- [x] 3.4 景點卡（名稱、核准文案、全景入口）與 `?spot=<pos>` 分享網址，驗證：E2E 測試開啟 3 個 pos 與 1 個無效 pos，行為符合 spec
- [x] 3.5 地圖署名（含行動版），驗證：375px 截圖可見署名
- [x] 3.6 無 WebGL 備援清單，驗證：在停用 WebGL 的瀏覽器 E2E 測試中出現清單

## 4. 搜尋與語言

- [x] 4.1 實作搜尋（中英名、別名、NFKC 正規化），驗證：AC4 的 30 筆測試案例全部通過
- [x] 4.2 實作語言切換與記憶，並補 BUG-1、BUG-3 回歸測試，驗證：E2E 測試切換兩種語言後檢查 77 個景點名稱都是所選語言

## 5. 效能預算

- [x] 5.1 在 CI 加入 Lighthouse CI，設定 AC2 預算，驗證：CI 報告顯示總傳輸量、JS 大小、LCP 實測值且全部在預算內
- [x] 5.2 驗證首屏無全景請求，驗證：E2E 測試攔截網路請求，首頁載入時全景圖請求數為 0
- [x] 5.3 在 `docs/performance.md` 記錄實測值與舊站 320 MB 對比，驗證：文件含實測數字與量測日期

## 6. 整合驗收

- [ ] 6.1 AC1-AC7 逐條勾選並附證據（指令輸出、截圖、Lighthouse 報告），驗證：PR 描述含 7 項證據（待上述項目完成）
