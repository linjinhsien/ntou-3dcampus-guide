# 舊站景點原始資料快照說明（`data/source/spots.json`）

本目錄保存自舊版海大 3D 校園導覽站（`https://3dcampusguide.ntou.edu.tw/`，檔案 `Last-Modified` 皆為 `2020-03-25`）擷取重建之原始景點快照，作為**唯讀追溯基準**。所有名稱勘誤、座標定位與新撰介紹文案一律寫入上層 [`data/spots.geojson`](../spots.geojson)，**不得直接手動修改 `spots.json`**。

- **快照建立日期**：2026-12-30
- **擷取來源檔案**：
  - 全景選單（中／英）：`index_zh.html`、`index_en.html`
  - 全景圖檔對應與介紹字串：`web720/map_data.js`、`web720/information.js`、`web720/map.js`
  - Unity WebGL 頁面 `Npc(Tlabel, language)` 對應：`index.html`（基隆首頁）、`index2.html`（馬祖頁）
- **快照筆數**：共 **77 筆**（`pos` 全部唯一），分區筆數為：
  - 祥豐校區（`xiangfeng` / 舊 `Xiangfeng_school`）：26 筆
  - 北寧校區（`beining` / 舊 `sea_school`）：31 筆
  - 濱海校區（`binhai` / 舊 `engineering_school`）：12 筆
  - 馬祖校區（`matsu` / 舊 `mazu_school`）：8 筆

## 77 / 76 / 75 筆數差異來源

舊站不同程式碼檔案的景點數並不一致：

1. **77 筆（全景選單與格網 `map.js` 實際使用集合）**：`index_zh.html` 與 `index_en.html` 選單共列出 77 個不重複 `pos`，且 77 點皆存在於 `web720/map_data.js`、`web720/information.js`、`web720/map.js` 中，並各有可載入的全景原圖。
2. **76 筆（`index.html` 之 `Npc()` 含被註解項目去重）**：`index.html` 的 `Npc(Tlabel, language)` 共 77 個啟用 `case`（其中 `p01` 重複出現於 `case 28` 與 `case 32`，`p48` 重複出現於 `case 63` 與 `case 64`），去重後為 75 個 `pos`；若計入被 `/* ... */` 區塊註解停用的 `case 0`（`g01`），去重後為 **76 筆**。
3. **75 筆（`index.html` 之 `Npc()` 啟用中去重）**：扣除被註解的 `g01` 以及從未寫入 `Npc()` 的 `p68` 後，從基隆 Unity 場景 NPC 可觸發的不重複景點為 **75 筆**。

**新站基準結論**：以全景選單完整涵蓋的 **77 筆**為唯一基準。

## 差異景點處置結論與理由

| `pos` | 舊站名稱 | 差異現象 | 處置結論 | 理由 |
|---|---|---|---|---|
| `p68` | 網球場（祥豐校區） | 存在於 `index_zh.html` / `index_en.html` 選單、`map_data.js`、`information.js` 與 `map.js`，也有全景原圖（`web720/Panorama_Figures/school/p68.jpg`），但未列入 `index.html` / `index2.html` 的 `Npc()`（`npc_tlabel = null`）。 | **納入（保留於 77 筆內）** | 屬於實際存在且有完整全景圖的祥豐校區景點，舊站僅漏接 Unity NPC 觸發點，使用者仍可從全景選單進入。 |
| `g01` | 濱海校門（北寧校區） | 在 `index.html` 的 `Npc()` 中 `case 0` 被以 `/* ... */` 註解停用（`index2.html` 中則未註解），但在 `index_zh.html` / `index_en.html` 選單、`map_data.js`、`information.js` 與 `map.js` 皆正常啟用，亦有全景原圖（`web720/Panorama_Figures/school/g01.jpg`）。快照中依 `index.html` 啟用狀態記為 `npc_tlabel = null`。 | **納入（保留於 77 筆內）** | 濱海校門為北寧校區主要出入口與跨校區動線節點，全景圖與選單皆完整可用，應納入新站地圖與全景導覽。 |
| `p08` | 綜合一館（祥豐校區） | `web720/map_data.js`（共 103 行 `date.set`，扣除 25 行註解後啟用 78 筆）與 `web720/information.js` 中多出一筆啟用的 `p08`（文字與 `p09` 同為「綜合一館 / General Purpose Building 1」），但 `p08` **不在** `index_zh.html` / `index_en.html` 選單、**不在** `index.html` / `index2.html` 的 `Npc()`、也**不在** `web720/map.js` 導覽格網中。 | **排除（不納入 77 筆）** | `p08` 在舊站沒有任何前端入口（選單、Unity NPC、全景移動格網皆無法到達），且與已納入的 `p09`（綜合一館）重複；排除後可維持與舊站實際可達 77 景點一一對應。 |

## 補充紀錄：舊站其他已知異常（供下游 Change 追溯）

- `index2.html` 中文 `Npc()` 的 `case 44` 將 `pos=p60` 誤寫為 `pos=60`（見 `ROADMAP.md` BUG-4，於 W4 `legacy-mapping` 轉址對應表處理）。
- `index.html` 英文 `Npc()` 的 `case 72`（`p65` 海事廣場）誤傳入 `lan=zh`（見 `ROADMAP.md` BUG-3）。
- `web720/map_data.js` 馬祖區段共有 32 行 `date.set`（`m01`–`m32`），其中僅 8 筆（`m02`、`m03`、`m08`、`m09`、`m10`、`m13`、`m14`、`m26`）啟用，其餘 24 筆為註解停用狀態。
