# Design

## Context

馬祖現況見 `openspec/ROADMAP.md` §1.1（Build2 390 MB）、§1.7（北竿校址、OSM 0 棟）、§1.8（BUG-4 `pos=60`）。地圖骨架來自 change 2，全景與 links 來自 change 3。

## Goals / Non-Goals

**Goals:**
- 一個網站、一份程式，兩個校區只是不同的資料視圖。
- 舊 index2.html 使用者有明確的落點。

**Non-Goals:**
- 不為馬祖補 OSM 建物或自建 3D 模型。
- 不做兩校區同畫面顯示（距離約 200 公里，同畫面無意義）。

## Decisions

### D1：校區是資料視圖，不是獨立頁面

`campus` 狀態決定：地圖中心與範圍（由該區景點 bbox 加邊距計算）、是否顯示 `campus-buildings` 圖層、顯示哪些景點標記。以 `history.replaceState` 更新網址，不換頁。

替代方案：維持兩個頁面（`/` 與 `/matsu/`）。不採用，因為會重複載入地圖函式庫，也讓語言與搜尋狀態難以共用。

### D2：馬祖 2D 呈現

馬祖視圖將 pitch 設為 0、關閉建物圖層，保留同一底圖。若底圖採自行託管 PMTiles（change 2 D2），裁切範圍必須包含北竿；北竿範圍另存一個檔案，只在切換到馬祖時下載，使基隆首屏不受影響。

### D3：搜尋跨校區

搜尋涵蓋全部 77 點。選中另一校區的景點時自動切換校區（對應 spec 中「以景點為準」的規則）。

### D4：舊站對應表

`docs/legacy-mapping.md` 與機器可讀的 `data/legacy-mapping.json`：

| 舊網址 | 新網址 | 備註 |
|---|---|---|
| `/index.html` | `/?campus=keelung` | |
| `/index2.html` | `/?campus=matsu` | |
| `/`（舊首頁） | `/` | |
| 帶 `pos=60` 的舊參數或資料 | `/?spot=p60` | 修正 BUG-4 |

盤點時需確認舊站是否還有其他可直接進入的網址（例如帶參數的全景頁、`TemplateData/`、`Build/`、`Build2/` 被外部引用的情況），以 Felo search / web search 搜尋外部連結作輔助。`Build/`、`Build2/` 不做頁面對應，交由 change 5 決定回應 410 或轉到首頁。

## Risks / Trade-offs

- [北竿底圖細節少] → 以景點標記與全景為主；景點卡提供校區地址（來源見 F-11）。
- [外部網站深層連結到舊站未知網址] → change 5 對未列入的舊網址一律轉到新首頁，不回 404。
