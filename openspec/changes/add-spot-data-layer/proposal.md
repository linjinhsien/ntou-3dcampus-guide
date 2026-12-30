# Proposal

## Why

新站的地圖、全景、馬祖切換都依賴同一份景點資料，但目前的 spots.json 沒有座標，介紹文案平均只有 4.94 字（p37 還有錯字），不能直接上線（背景見 `openspec/ROADMAP.md` §1.2、§1.4）。這個 change 先把 77 個景點整理成有座標、有驗證、文案經審閱的單一資料來源，其他 change 才有穩定輸入。

分期：W1。對應 Neon 條件 C2（77 點人工定位、文案重寫）。

## What Changes

- 把使用者本地的 spots.json 原樣收進 repo 作為唯讀來源，並轉成 GeoJSON（`spots.geojson`）。
- 定義 GeoJSON schema：`pos` 為穩定 ID，含中英名、校區、全景來源、座標來源、文案審閱狀態。
- 建立 77 點人工定位流程：Overpass 候選（43/69）只作參考，全部 77 點都由人在地圖上標到「拍攝點」，再由第二人複核。
- 建立文案重寫流程：舊 info 只保留為搜尋別名，新的 `desc_zh` / `desc_en` 由人撰寫、經審閱後才可發布。
- 建立資料驗證：筆數（26/31/12/8）、ID 唯一、欄位齊全、座標落在校區範圍內、URL 全為 https。
- 記錄 77 vs 76 的差異（p68、g01）與 map_data.js 多出的 p08，並明確以 77 筆為準。

## Capabilities

### New Capabilities

- `spot-data`：景點資料的格式、完整性、座標品質、文案狀態與驗證規則。

### Modified Capabilities

（無）

## Impact

- 新增 `data/source/spots.json`（舊資料快照，唯讀）、`data/spots.geojson`、`data/schema/spot.schema.json`、資料驗證指令與 CI 檢查。
- 下游：change 2（標記與搜尋）、change 3（全景與 links.json）、change 4（馬祖 8 點）都讀取 `spots.geojson`。
- 人力：人工定位約 5-6 小時，文案撰寫與審閱另計（需校方或指定撰稿人）。

## Acceptance Criteria

- AC1：`spots.geojson` 有 77 個 Feature，`pos` 全部唯一，與 spots.json 的 77 個 `pos` 一一對應（0 筆遺失、0 筆多出）。
- AC2：各校區筆數為祥豐 26、北寧 31、濱海 12、馬祖 8。
- AC3：77/77 有 `name_zh`、`name_en`、全景來源；77/77 有座標，且 `coord_status` 為 `verified`（定位者與複核者不同人）。
- AC4：77/77 座標落在所屬校區的邊界多邊形內。
- AC5：資料中 0 個 `http://` URL。
- AC6：發布版本中 `desc_status` 非 `approved` 的景點不輸出介紹文案；舊 info 文字 0 筆出現在 `desc_zh` / `desc_en`。
- AC7：資料驗證指令在 CI 中執行，任一條失敗則 CI 失敗。

## Out of Scope

- 全景圖轉檔與熱點連結（change 3）。
- 地圖呈現（change 2、4）。
- 撰寫 77 篇介紹文案本身（本 change 只定義流程與欄位，文案可分批進資料）。
