# 舊站格網孤島重現（WP-E）

- 查核日期：2026-12-31
- 來源：https://3dcampusguide.ntou.edu.tw/web720/map.js（HTTP 200，4412 bytes）
- 原檔 SHA-256：`d4178634820d8e77ada7a2bd250d2a6ba4571893c74b9b39db8d2e8c28c8ddd8`
- 原檔**未提交**（G0-3 未確認）。repo 只有衍生鄰接資料：`data/source/legacy-grid.json`。重現：`node scripts/build-legacy-grid.mjs [本機 map.js]`。

## 判讀依據

1. `map.js` 內有 4 個物件 `floor_Xiangfeng_school`、`floor_sea_school`、`floor_engineering_school`、`floor_mazu_school`，各有 `width`、`height`、`map`（二維陣列）。
2. `map[y][x]` 是 pos 字串，空字串代表沒有全景。證據：`background_teleport` 用 `Floor.map[j][i] == name` 找 pos，找到後 `position_x = i; position_y = j`；`background_set` 用 `floor_texture[position_y][position_x]` 取全景。即列 = y、欄 = x。解析時 `width`/`height` 與實際列數、欄數逐一比對，全部吻合。
3. 格網對校區：Xiangfeng→xiangfeng、sea→beining、engineering→binhai、mazu→matsu。證據：各格網的 pos 集合與 `data/spots.geojson` 同校區 pos 集合比對（見下表），除 g02 外完全一致。
4. 相鄰 = 上下左右 4 鄰。**這是假設，未直接證實。** `map.js` 只有「傳送與載入」函式，沒有方向鍵移動的程式碼（`background_exist(y,x)` 檢查目標格是否有圖，暗示以格子座標移動，但呼叫端不在 `map.js`）。移動邏輯所在的舊站 `index.html`/`index2.html` 目前回 404、`/web720/` 回 403，無法複核。
5. 敏感度：若改為 8 鄰（含斜向），binhai 變 2 元件、matsu 仍 2 元件（皆來自 `legacy-grid.json` 的 `diagonalSensitivity`）。所以 matsu 的結論不依賴 4/8 鄰假設，binhai 的元件數依賴。

### 不確定處

- 4 鄰 vs 8 鄰（見上）。
- `g02` 同時出現在 Xiangfeng 格網（x=0, y=4）與 sea 格網（(7,0)）。`spots.geojson` 把 g02 歸 xiangfeng。我把 sea 格網的 g02 視為跨校區入口格並排除，記在 `exclusions`。排除前後 beining 都是 1 個元件，結論不變。
- 格網是否完全反映舊站實際可走動線，未驗證。

## 實測結果

| 校區 | 節點 | 邊 | 元件數 |
|---|---|---|---|
| xiangfeng | 26 | 38 | 1 |
| beining | 31 | 37 | 1 |
| binhai | 12 | 9 | **3** |
| matsu | 8 | 7 | **2** |

binhai 元件：
1. p39 p43 p44 p45 p46 p47 p48
2. p40 p41
3. p42 p61 p62

matsu 元件：
1. m02 m03 m08 m09 m10 m13 m14
2. m26

xiangfeng、beining 各 1 個元件，包含該校區全部節點（清單見 `legacy-grid.json`）。

### 與 `spots.geojson` 的 pos 集合差異

排除 sea 格網的 g02 後，4 個校區的節點集合與 spots 完全相同（缺少 0、多出 0）。不含 p08（`data/source/README.md` 已說明它不在格網內、不屬 77 點）。

### validateLinks（release 模式）

以空 nodes、衍生邊呼叫（過濾 `disconnected` 規則；`uncalibrated` 等錯誤與本題無關）：

- 分校區呼叫：binhai 3 個元件、matsu 2 個元件、xiangfeng 與 beining 無 disconnected。
- 整個基隆區（`validateLinks` 的 region 把 xiangfeng/beining/binhai 合為 keelung）：回報 5 個元件（1+1+3），因為格網沒有任何跨校區邊。馬祖：2 個元件。

## 與盤點（ROADMAP §1.5「濱海 3、馬祖 2」）的差異

數字一致：濱海 3、馬祖 2。差別在口徑：
- 盤點的「濱海 3」是校區內元件數。若直接用 `validateLinks` 對整個基隆區，會看到 5（因為缺跨校區邊），不是 3。
- 此結論在 4 鄰假設下成立；8 鄰下濱海為 2。盤點沒有記載其假設，所以無法判斷它用的是哪一種。

## 候選連線

`data/source/legacy-grid-candidate-edges.json`，每筆 `status: "reference-only"`。方法：同校區內，每一對不同元件各取格距（曼哈頓距離）最短的 pos 配對。

- binhai：p40–p47（距 2）、p41–p61（距 3）、p42–p43（距 2）
- matsu：m14–m26（距 2）
- xiangfeng、beining：無（已連通）

「孤島以外的區域」我解讀為「連接孤島之間」所需的連線。若原意是別的範圍，請指出。這些只是給 task 4.2 的人參考的格距猜測，**不是真實路網**，格距近不代表實際可通行。`data/links.json` 未修改。

## 限制

- 只解析一份檔案；舊站移動邏輯無法取得。
- 格網是舊站的簡化示意，與實際地理位置無關。
- 格網只有 pos，沒有方位，無法推 yaw。
