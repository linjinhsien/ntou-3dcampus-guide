# WP-A：景點定位輔助工具（本機）

- 目的：解除目前最大的阻擋點。W1 的 77 點座標 0/77 verified，W2 的 69 標記、W3 的熱點與校準都在等它。現有只有 CLI（`npm run spots:review`），逐點查全景再輸入經緯度很慢。
- 與其他工作包的關係：完全獨立，只新增 `tools/locator/`。
- 需要人：工具完成後，由人實際定位與複核。**本工作包不負責定位本身。**

## 範圍

做一個**只在本機執行**的定位頁面：左側顯示景點全景（讀本機 `pano/derived/<pos>-2k.webp`，不存在就顯示舊站原圖連結），右側顯示地圖（沿用 `web/src/map.js` 的底圖與 `data/campus-boundaries.geojson`、`data/campus-buildings.geojson`）。操作者在地圖上點一下，工具把座標、定位者、依據寫進 `data/spots.geojson`，複核流程同樣可用。

必須做到：
- 逐校區列出景點與狀態（missing / candidate / placed / verified），可跳到下一個未完成的點。
- 寫入與驗證**重用 `scripts/review-spots.mjs` 與 `scripts/validate-data.mjs` 的邏輯**（匯入函式，不要複製規則；已匯出 `runReview(path, args)` 與 `validateProjectSpots(geojson, mode)`）：定位者 ≠ 複核者、點必須落在校區邊界（含 30 公尺緩衝）、馬祖必須在北竿。
- 複核時顯示原定位者與依據，要求複核者輸入自己的代號；同一人不可複核自己的點。
- 伺服器只綁 `127.0.0.1`，不接受外部連線；寫入前先備份 `data/spots.geojson` 到 `.cache/`。
- 地圖上顯示 OSM candidate 座標作為參考，但**不得**一鍵標為 verified。

## 任務（OpenSpec）

先在 `openspec/changes/add-spot-data-layer/tasks.md` 第 5 組最前面新增一行（這是你唯一可以改的 tasks 檔，且只能新增這一行，不要動其他行）：

`- [ ] 5.0 本機定位輔助工具 \`tools/locator\`，重用 spots:review 與 validate-data 的規則，驗證：單元測試涵蓋「同人複核被拒」「校區外座標被拒」「南竿座標被拒」，且 \`npm test\` 通過`

完成後勾選它。另在 `openspec/changes/add-spot-data-layer/design.md` 的 D3 末尾補一小段說明工具用法（只加段落，不改既有內容）。

## 可修改的檔案

- `tools/locator/**`（新增）
- `tests/locator*.test.mjs`（新增）
- `package.json`：只新增一個 script（`"locator": "node tools/locator/server.mjs"`）與必要的 devDependencies，不改其他行
- `README.md`：只在檔尾新增「定位工具」小節
- 上述 `add-spot-data-layer` 的 tasks.md 與 design.md（限定範圍如上）

## 禁止修改

`web/**`、`scripts/**`（除非只是把函式加上 `export`，且不改行為，並在 PR 說明）、`data/**`（工具自己寫入座標屬於執行結果，不要在這個 PR 提交任何座標變更）、`e2e/**`、`.github/**`、`gate0.json`。

## 驗收標準

- AC1：`npm run locator` 啟動後，用瀏覽器開啟可定位一個點並複核另一個點（附螢幕截圖；中文空白可接受）。
- AC2：單元測試涵蓋上述三種被拒情境，`npm test` 全部通過。
- AC3：PR 內**沒有**任何 `data/spots.geojson` 的座標變更。
- AC4：伺服器確認只綁 127.0.0.1（測試或說明中證明）。
- AC5：CI 通過。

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
