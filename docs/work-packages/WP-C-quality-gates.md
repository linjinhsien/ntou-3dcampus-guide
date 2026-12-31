# WP-C：測試與 CI 品質關卡（馬祖 E2E、全景效能、部署前檢查）

- 目的：補完 W3、W4、W5 中**不需要人決定**的測試與 CI 任務。
- 與其他工作包的關係：完全獨立，只動 `e2e/`、`tests/`、`.github/` 與效能文件。
- 需要人：Cloudflare、DNS、校內主機相關任務（W5 1.1、5.1～5.3）不在本包，需要帳號與校方決定。

## 範圍與任務（OpenSpec）

1. **`add-matsu-campus-switch` 2.3**：馬祖 2D 視圖 E2E：切換到馬祖後 pitch 為 0、不顯示建物圖層、8 個標記都在可視範圍、地圖中心距北竿校址（26.21554, 119.97453）< 2 公里。需要在 `web/src/map.js` 暴露測試用的讀值時，只加 `data-*` 屬性或唯讀 getter，不改行為，並在 PR 說明。
2. **`add-matsu-campus-switch` 3.1**：逐一點擊 8 個馬祖標記，開景點卡，並用 `e2e/pano-fixture.mjs` 的合成圖片進入全景（不得使用真實全景）。
3. **`add-matsu-campus-switch` 3.2**：用連結驗證確認馬祖與基隆之間跨區邊數為 0（`scripts/lib/links.mjs` 已有 `cross-region` 規則，補一個以真實 `data/links.json` 與 `data/spots.geojson` 執行的測試，並附證據）。
4. **`add-panorama-viewer` 3.5**：量測從景點卡進入全景到 2k 圖可見的時間，行動版節流，目標 ≤ 3 秒，記錄於 `docs/performance.md`（含量測日期、工具版本、方法、實測值）。方法可用 Playwright 搭配合成 2k 圖（大小請貼近真實：`data/panorama-manifest.json` 記錄 2k 約 100～140 KB），或在本機用 `npm run pano:build -- p12 m02` 產生真圖後以 `PANO_PREVIEW=1 npm run build` 量測。**真圖不得提交。**
5. **`add-deploy-and-legacy-redirect` 4.1**：開一個**刻意加入 `http://` 圖片**的測試 PR 或測試分支，證明 CI 的 `scan:mixed` 步驟會失敗；確認後關閉該測試 PR（不合併），並勾選 4.1，註記測試 PR 編號。不要刪除其他分支。
6. **`add-deploy-and-legacy-redirect` 2.2**：新增 `.github/workflows/deploy-check.yml`，以 `workflow_dispatch` 觸發，依序執行：`npm run check:gate0`（已存在，檢查 `gate0.json`）、資料/建物/全景/連結驗證（`--release` 模式）、`npm run build`、`npm run scan:mixed`、Lighthouse。**不得包含任何實際部署步驟、不得使用任何 secrets。** 驗證：在 `gate0.json` 為 pending 的狀態下手動觸發，流程在 gate 檢查失敗（預期失敗並列出項目），後面的步驟不執行。勾選 2.2 時註明「部署 workflow 本體待 W5 1.1 決定後新增」。

## 可修改的檔案

- `e2e/**`、`tests/**`
- `.github/workflows/deploy-check.yml`（新增）；`.github/workflows/ci.yml` 只在需要時新增步驟，不改既有步驟的順序
- `docs/performance.md`
- `lighthouserc.json`、`playwright.config.mjs`
- `web/src/map.js`、`web/src/main.js`：僅限新增測試用 `data-*` 屬性或唯讀 getter（見任務 1）
- `openspec/changes/add-matsu-campus-switch/tasks.md`（只動 2.3、3.1、3.2）
- `openspec/changes/add-panorama-viewer/tasks.md`（只動 3.5）
- `openspec/changes/add-deploy-and-legacy-redirect/tasks.md`（只動 2.2、4.1）

## 禁止修改

`data/**`、`gate0.json`、`docs/fact-check/**`、`scripts/**`（除非為了測試新增 `export`，不改行為並說明）、`tools/**`、`docs/deploy.md`、`docs/runbook-fallback.md`、`deploy/**`。

## 驗收標準

- AC1：馬祖 E2E 涵蓋 8/8 標記與 2D 視圖三項檢查，全部通過。
- AC2：全景載入時間有實測值與方法說明；若超過 3 秒，如實記錄並分析原因，**不要放寬門檻**。
- AC3：測試 PR 證明 `http://` 圖片會讓 CI 失敗，附連結。
- AC4：`deploy-check.yml` 在 gate 未通過時失敗且不執行後續步驟，附 Actions 連結；檔案內沒有 secrets 與部署指令。
- AC5：既有 E2E 與單元測試仍全部通過，CI 通過。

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
