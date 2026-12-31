# Proposal

## Why

舊站把馬祖做成另一個頁面 index2.html，載入第二套 390 MB 的 Unity（Build2），比基隆還大。馬祖校區實際位於連江縣北竿鄉坂里村 59 號（約 26.21554, 119.97453），不是南竿；2026-12-31 實查 OSM `way/237174204` 內已有 7 棟 `building=yes` 多邊形（原盤點誤記 0 棟，其中 3 棟為 2025-11-08 新增），但皆未標註名稱與樓層。index2.html 中文版還有 `pos=60`（應為 `p60`）的錯誤（背景見 `openspec/ROADMAP.md` §1.1、§1.7、§1.8）。

分期：W4。對應 Neon 條件 C4（馬祖更正座標、同站輕量切換）。

## What Changes

- 同一個網站內切換「基隆 / 馬祖」，不重新載入頁面，不載入任何 Unity 或 Build2 資源。
- 馬祖視圖顯示 3D 建物（將 `way/237174204` 內 7 棟 OSM 建物併入 `campus-buildings.geojson` 並以 `campus` 欄位區分；已查證樓層者拉伸、未查證者繪平面輪廓，不捏造高度），中心在北竿校址，顯示 8 個馬祖景點，可進入全景（沿用 change 3）。
- 切換狀態反映在網址（`?campus=matsu`），可分享、可從舊 index2.html 導入。
- 建立舊 index2.html 與新站的對應表（含 `pos=60` → `p60` 的修正），供 change 5 轉址使用。
- **BREAKING（對舊站使用者）**：index2.html 與 Build2 將被廢棄，由新站馬祖視圖取代。

## Capabilities

### New Capabilities

- `campus-switch`：校區切換、馬祖 3D 視圖與建物篩選、校區網址狀態與舊 index2.html 對應。

### Modified Capabilities

（無。`campus-map` 由 change 2 新增，尚未封存為主 spec；本 change 只在其之上加入切換，不改變其需求。若 change 2 先封存，本 change 封存前需重新檢查是否要改為 MODIFIED。）

## Impact

- 前端：地圖頁加入校區切換控制；馬祖視圖沿用 `campus-buildings` 圖層並依 `campus` 欄位篩選顯示。
- 資料：使用 change 1 的馬祖 8 點與 `campus-boundaries.geojson` 的北竿多邊形；`data/campus-buildings.geojson` 新增馬祖 7 棟建物（`campus: "matsu"`）；change 3 的馬祖 links。
- 產出 `docs/legacy-mapping.md`（舊 URL → 新 URL），change 5 據此設定轉址。
- 依賴 change 1、2、3。

## Acceptance Criteria

- AC1：8/8 馬祖景點座標落在北竿校區多邊形內，0 個落在南竿。
- AC2：從基隆切到馬祖不重新載入頁面；切換時新增傳輸量 ≤ 1 MB（不含使用者後續平移縮放的底圖），且 0 個請求指向 Build2 或任何 Unity 檔案。
- AC3：馬祖視圖顯示 8/8 個標記，每個都可開景點卡並進入全景；同時顯示 `campus-buildings.geojson` 中 `campus: "matsu"` 的建物（已查證樓層者拉伸 3D、未查證者繪平面輪廓）。
- AC4：`?campus=matsu` 直接開啟馬祖視圖；切換後語言設定不變（中英各測一次）。
- AC5：`docs/legacy-mapping.md` 涵蓋舊站 index.html、index2.html 的所有可公開進入點，100% 有對應的新 URL，且包含 `pos=60` → `p60`。
- AC6：馬祖視圖顯示的校區地址與座標有官方來源紀錄（F-11，信心等級「高」）。

## Out of Scope

- 不憑空自建 OSM 未收錄的馬祖建物幾何（如官方地圖⑧海洋實驗室於 OSM 尚無多邊形）。
- 馬祖交通資訊、船班、航班。
- 實際設定轉址（change 5）。
