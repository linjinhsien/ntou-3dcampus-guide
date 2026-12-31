# Tasks

## 1. Gate 0 前置確認與事實查證

- [x] 1.1 確認 change 1 的 F-11（北竿校址與座標）查證結果為「高」信心，驗證：`docs/fact-check/add-spot-data-layer.md` 中 F-11 有至少兩個來源（含 `ntou.edu.tw`）
- [x] 1.2 以 Felo search 優先、其他 web search 備援，搜尋外部網站對舊站 `index2.html` 與其他深層網址的引用，記錄於 `docs/fact-check/add-matsu-campus-switch.md`，驗證：紀錄列出搜尋關鍵字、來源 URL、查核日期（2026-12-31 執行 16 組關鍵字：深層路徑皆查無公開索引結果，另找到 `cnce.ntou.edu.tw`、`dcard.tw` 引用 `/` 及 YouTube `DvBzmszDKqM` 引用 `/index.html`，均已涵蓋於 `data/legacy-mapping.json`，並列出預防性新增建議）
- [x] 1.3 確認底圖在北竿範圍有可用的道路與海岸線資料，驗證：馬祖範圍截圖附在查證紀錄

## 2. 校區切換

單元測試見 `tests/campus.test.mjs`，同頁切換、語言與跨校區搜尋見 `e2e/campus.spec.mjs`。測試使用固定底圖。馬祖 8 點目前均無座標，暫以北竿校區邊界設定初始範圍。

- [x] 2.1 實作 `campus` 狀態（網址參數、預設基隆、無效值退回基隆、景點優先規則），驗證：單元測試涵蓋 spec 的 4 個網址情境
- [x] 2.2 實作切換控制與不換頁切換，驗證：E2E 測試確認切換前後 `performance.navigation` 未重新載入，且無 Build2 / Unity 請求
- [x] 2.3 馬祖 3D 建物視圖（pitch 45、顯示 `campus: "matsu"` 建物、範圍涵蓋 8 點），驗證：E2E 測試確認 8 個標記都在可視範圍，地圖中心距北竿校址 < 2 公里（2026-12-31 `e2e/matsu.spec.mjs` 通過：真實資料切至馬祖確認 `pitch === 45`、`buildingsVisible === true`、`buildingsFilter` 為 `['==', ['get', 'campus'], 'matsu']`、中心距北竿校址 < 2 公里；目前真實 `data/spots.geojson` 馬祖 8 點缺座標，另以攔截 `spots.public.geojson` 注入北竿多邊形內 4×2 測試座標確認 `data-markers="8"`、8/8 標記皆在可視範圍內，且於 `test:e2e` 與 `test:apache` 真實 CSP 下皆通過）
- [x] 2.4 切換時新增傳輸量量測，驗證：E2E 記錄切換後新增傳輸量 ≤ 1 MB
- [x] 2.5 切換保留語言與跨校區搜尋，驗證：E2E 測試中英文各切換一次，並從基隆搜尋一個馬祖景點後自動切換
- [ ] 2.6 補查馬祖 `way/237174204` 其餘 5/7 棟建物地上總樓層數（詳見 `docs/fact-check/building-levels-todo.md`），驗證：`validate:buildings --release` 馬祖 7/7 通過（阻擋：目前 2/7 已查證：王光祥暨海大校友國際學舍 3F、教學大樓 2F；其餘 5 棟舊校舍／附屬建物尚無官方地上總樓層數來源，維持 `levels: null`）

## 3. 馬祖景點與全景

- [x] 3.1 馬祖 8 點標記、景點卡、全景入口，驗證：E2E 測試逐一點擊 8 個標記並進入全景（2026-12-31 `e2e/matsu.spec.mjs` 通過：目前真實 `data/spots.geojson` 馬祖 8 點缺座標，E2E 對 8 點注入北竿多邊形內測試座標並搭配 `e2e/pano-fixture.mjs` 合成全景，逐一點擊 8 個標記確認景點卡標題與全景開啟／2019 標註／返回，真實資料亦確認切至馬祖時 pitch 45、顯示馬祖建物圖層、距校址 < 2 km；`test:e2e` 與 `test:apache` 皆通過）
- [x] 3.2 確認馬祖全景熱點只指向馬祖景點，驗證：連結驗證中跨區邊數為 0（2026-12-31 `tests/matsu-links.test.mjs` 通過：目前真實 `data/links.json` 為 0 條邊、跨區邊數為 0，負向測試注入 `['p01', 'm02']` 確認 `validateLinks` 回報 `cross-region` 錯誤 `m02~p01`，待 W3 4.2/4.3 補邊後自動把關）

## 4. 舊站對應表

- [x] 4.1 撰寫 `docs/legacy-mapping.md` 與 `data/legacy-mapping.json`（含 `pos=60` → `p60`），驗證：對應表驗證確認所有新網址指向存在的校區或 `pos`
- [x] 4.2 為 BUG-4 加回歸測試，驗證：以 `pos=60` 查詢對應表得到 `p60`

## 5. 整合驗收

- [ ] 5.1 AC1-AC6 逐條勾選並附證據，驗證：PR 描述含 6 項證據
