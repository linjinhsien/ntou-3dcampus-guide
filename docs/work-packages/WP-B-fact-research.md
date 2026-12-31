# WP-B：外部事實查證（建物樓層、底圖條款、舊站外部引用）

- 目的：補上 W2、W4 裡卡住的**查證類**任務。純研究與資料整理，不寫前端程式。
- 與其他工作包的關係：完全獨立，只動建物資料與 `docs/fact-check/`。
- 需要人：查不到官方來源的樓層，需要有人到現場觀察；本工作包要把這些建物清單列出來，不要編造數字。

## 範圍與任務（OpenSpec）

1. **`add-map-landing-view` 1.2**：查證 F-09 的其餘候選底圖（Protomaps 自行託管 PMTiles、MapTiler），補進 `docs/fact-check/add-map-landing-view.md`。每個服務記錄：條款 URL、是否免金鑰、可否商用、署名文字、流量或請求限制、查核日期、信心等級。OpenFreeMap 已查證，不用重做。結尾加一張比較表，並給出建議，但**決定屬於 G0-7，由人負責**，不要自行改 `web/src/map.js`。
2. **`add-map-landing-view` 2.1**：複核建物數量。盤點記載 relation/5473923 內 56 棟，`npm run buildings:init` 目前匯出 55 棟。找出差 1 棟的原因（OSM 目前資料？relation 成員與 bbox 的差異？判斷邊界？）：用 Overpass 或 OSM API 逐項比對，把結論與證據寫入 `data/buildings-exclusions.md`。若找到漏掉的建物，可以用 `scripts/init-buildings.mjs` 的邏輯補進 `data/campus-buildings.geojson`（保留既有人工修正，不要用 `--force` 覆寫整檔）。
3. **`add-map-landing-view` 2.5**：查證 F-10。為 `data/campus-buildings.geojson` 的建物補 `levels`、`levels_source`（`official`/`survey`/`osm`）、`levels_checked_on`、`levels_source_url`。上次用 web search 找不到官方樓層頁面，建議改查：總務處或營繕組的校舍資料、各系所/學院地址頁（常寫「X 館 N 樓」）、圖書館樓層導覽、校園平面圖 PDF、學生宿舍介紹頁、新建工程公告與標案資料、NTOU 英文版頁面。每筆必須有來源 URL 與查核日期。**查不到的保持 `null`**，並產出 `docs/fact-check/building-levels-todo.md`，列出建物名稱、OSM ID、地圖連結與已知線索，供人現場觀察。OSM 的 `osm_levels_hint` 只是線索，不可直接當成已查證。已知錯誤：電機二館 20 層是錯的，必須查出正確值或保持 `null`。
4. **`add-matsu-campus-switch` 1.2**：搜尋外部網站對舊站 `index2.html` 與其他深層網址（`web720/`、`Build/`、`Build2/`、`TemplateData/`、帶參數的全景頁）的引用，記錄於 `docs/fact-check/add-matsu-campus-switch.md`：搜尋關鍵字、來源 URL、查核日期，並列出需要加進 `data/legacy-mapping.json` 的新網址（**只列出建議，不要自己改該檔**，由 WP-C 或後續處理）。

## 可修改的檔案

- `data/campus-buildings.geojson`、`data/buildings-exclusions.md`
- `docs/fact-check/**`
- `openspec/changes/add-map-landing-view/tasks.md`（只動 1.2、2.1、2.5）
- `openspec/changes/add-matsu-campus-switch/tasks.md`（只動 1.2）
- `openspec/ROADMAP.md` §5 查證表的狀態欄（F-09、F-10 兩列）

## 禁止修改

`web/**`、`scripts/**`、`e2e/**`、`tests/**`（除非為建物資料新增測試，檔名用 `tests/buildings-data*.test.mjs`）、`data/spots.geojson`、`data/legacy-mapping.json`、`.github/**`、`gate0.json`、`package.json`。

## 驗收標準

- AC1：F-09 的三個候選服務都有條款 URL、查核日期、信心等級，並有比較表。
- AC2：建物數量差異有明確結論與證據（或明說無法判定並列出已排除的假設）。
- AC3：`npm run validate:buildings` 通過；已填 `levels` 的建物 100% 有 `levels_source`、`levels_checked_on`、`levels_source_url`（來源為 `survey` 者可無 URL，但必須有日期）。
- AC4：報告已填與未填的建物數（例如「已查證 18/55，其餘 37 棟見 building-levels-todo.md」）。**不得為了湊數而填入無來源的樓層。**
- AC5：外部引用查證有至少 5 組關鍵字與結果（含「查無」也要記錄）。
- AC6：CI 通過。

## 共通規則（必讀）

1. **只做本文件「範圍」內的事**；「禁止修改」清單內的檔案一律不要動，其他工作包的 agent 正在同時處理，動到會造成衝突。
2. 這是 OpenSpec 專案（`openspec/ROADMAP.md` 有背景、Gate 0 與 W0-W5 分期）。完成任務後，只勾選**本文件列出的任務編號**，並在該行末尾以全形括號補上實際結果與證據；做不到的不要勾，寫明阻擋原因。
3. **不得部署**，不得把全景圖（`pano/`、`*.webp`、`*.jpg`）提交進 Git：repo 是公開的，G0-1、G0-2 授權尚未通過（`gate0.json` 全部 `pending`）。
4. **外部事實不得憑印象**：以 Felo search 優先，失敗再用其他 web search 或直接讀官方頁面；每項事實記錄「結論、來源 URL、查核日期、信心等級」（`openspec/ROADMAP.md` §5）。信心「低」的事實不得當成依據。
5. 不改 `data/spots.geojson` 的 `coord_*` 與 `desc_*` 欄位，除非本文件明確授權。座標只能由人工定位並由**另一人**複核，agent 不得自行標 `verified`。
6. 分支：直接在本 PR 的分支上推 commit，不要直推 `main`。完成後把 PR 從 draft 改為 ready，並在 PR 描述貼上驗收證據。
7. 開工前執行 `npm ci && npm test && npm run validate:data && npm run validate:buildings && npm run validate:panoramas && npm run openspec:validate`，全部要通過；收工前再跑一次，並跑 `npm run test:e2e`（需要 `npx playwright install chromium`）。
8. 環境提醒：沙箱沒有中文字型，截圖中的中文會變成空白，這不是 bug；CI 環境正常。
9. 遇到需要人決定的事（授權、負責人、校方資料）就停下來，在 PR 留言列出問題，不要自行假設。
