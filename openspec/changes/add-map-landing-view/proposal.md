# Proposal

## Why

舊站首屏要先下載 320 MB（基隆）的 Unity data，載入 1-5 分鐘，且語言切換有 bug（`if(la=0)`、英文 case 72 傳 `lan=zh`）。新站首屏改為輕量 3D 地圖，幾秒內就能看到校園與所有景點。但 OSM 建物不能直接拉伸：56 棟中只有 12 棟有樓層、0 棟有高度，還有錯高、錯字與惡搞標籤（背景見 `openspec/ROADMAP.md` §1.1、§1.6、§1.8）。

分期：W2。對應 Neon 條件 C1（校內白模清錯補層高）。

## What Changes

- 新增獨立的 `campus-buildings.geojson`：從 OSM 基隆校區 relation/5473923 抽出 56 棟建物，清除錯誤標籤，補齊 44 棟樓層，以 ODbL 授權發布，與校方資料分開存放。
- 新增首屏地圖：基隆校區 3D 建物（依樓層拉伸）、77 個景點標記（基隆 69 點於本 change，馬祖 8 點由 change 4 接上）、點擊標記開啟景點卡。
- 新增景點搜尋：中英名稱與別名（含舊 info 文字）皆可搜尋。
- 新增中英語言切換，修正舊站 BUG-1、BUG-3。
- 訂定首屏效能預算並在 CI 量測。

## Capabilities

### New Capabilities

- `campus-buildings`：校內建物資料集（幾何、樓層、名稱、來源與授權）的品質規則。
- `campus-map`：首屏地圖、景點標記、景點卡、搜尋、語言切換與首屏效能預算。

### Modified Capabilities

（無）

## Impact

- 新增 `data/campus-buildings.geojson`、`data/LICENSE-ODbL.md`、前端地圖頁。
- 新增外部依賴：地圖函式庫（MapLibre GL JS）、向量底圖服務（G0-7 確認條款）。
- 人力：建物清錯與補樓層約 1-1.5 人天，樓層需查證來源（ROADMAP §5，F-10）。
- 依賴 change 1 的 `spots.geojson`（座標必須 `verified`）。

## Acceptance Criteria

- AC1：`campus-buildings.geojson` 56/56 棟有樓層數，且每棟有樓層來源紀錄；0 棟含已知錯誤（電機二館 20F、「綜合2管」、「Amungus」、海大附中建物）。
- AC2：首屏（地圖可互動、標記出現）在 Lighthouse 行動版預設節流下，總傳輸量 ≤ 2.5 MB（不到舊站 320 MB 的 1%），JS ≤ 350 KB（gzip），LCP ≤ 4 秒，首屏不下載任何全景圖。
- AC3：基隆 69/69 個景點標記顯示在地圖上，且每個都可點擊開啟景點卡。
- AC4：搜尋中文名、英文名、別名各抽 10 筆，30/30 回傳正確景點。
- AC5：語言切換後，地圖標籤、景點卡、搜尋結果 100% 為所選語言（自動測試涵蓋全部 77 點）。
- AC6：地圖顯示 OSM 與底圖提供者的署名。
- AC7：瀏覽器不支援 WebGL 時，顯示可用的景點清單（可搜尋、可進入全景），不出現空白頁。

## Out of Scope

- 馬祖校區地圖（change 4）。
- 全景檢視（change 3）。
- 建物室內、精細 3D 模型、屋頂形狀。
- 路線導航。
