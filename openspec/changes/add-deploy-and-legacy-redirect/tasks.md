# Tasks

## 1. Gate 0 前置確認與事實查證

- [ ] 1.1 取得 G0-4（託管合規）、G0-5（網域與 DNS）、G0-6（舊站轉址權限）結論，並據此選定 design D1 的選項 A/B/C，驗證：ROADMAP.md §3 與 `gate0.json` 記錄結論與證據，`docs/deploy.md` 寫明選定選項
- [x] 1.2 讀 Cloudflare 官方文件查證 F-14（preview 存取控制）與 F-17（外部 DNS 子網域綁定），記錄於 `docs/fact-check/add-deploy-and-legacy-redirect.md`，驗證：紀錄含官方 URL、查核日期、信心等級
- [x] 1.3 逐一以 https 測試約 30 個系所外連與兩張舊地圖圖片（F-18、F-19），必要時以 Felo search / web search 找系所新網址，驗證：`data/external-links.json` 100% 有結果與檢查日期

## 2. 建置與部署閘門

- [x] 2.1 建立 `gate0.json` 與依目標託管（`cloudflare` / `on-campus`）讀取它的部署閘門，驗證：任一項為 `pending` 時兩種目標皆失敗並列出項目；G0-4 為 `fallback_on_campus` 且其餘為 `passed` 時，`cloudflare` 失敗而 `on-campus` 通過
- [x] 2.2 在 CI 串接部署前檢查（資料、建物、全景素材、連結、效能、混合內容），驗證：刻意讓其中一項失敗時部署步驟不執行（2026-12-31 於 `main` 手動觸發 `.github/workflows/deploy-check.yml`，Actions run https://github.com/linjinhsien/ntou-3dcampus-guide/actions/runs/52895828386 以 `target=cloudflare` 於 `Check Gate 0` 失敗並列出 G0-1～G0-8 `pending`，後續所有 release 驗證、建置、掃描與 Lighthouse 步驟皆為 `skipped`；部署 workflow 本體待 W5 1.1 決定後新增）
- [x] 2.3 確認建置產出可在一般 Apache 靜態主機運作，驗證：在本地 Apache 容器中 E2E 測試全部通過（`npm run test:apache` 在本機 httpd:2.4 HTTPS 容器通過 22/22 項 Playwright 測試）

## 3. 轉址

- [x] 3.1 由 `data/legacy-mapping.json` 產生 `_redirects`（全部 301）與 `.htaccess`，驗證：單元測試比對兩種產出的規則數與內容一致（`node --test tests/deploy.test.mjs` 通過，Apache 容器已實測 `/` 不迴圈且 `?pos=60` 保留）
- [ ] 3.2 `Build/*`、`Build2/*`、`TemplateData/*` 轉到首頁，未知路徑由前端改回 `/`，驗證：E2E 測試請求這些路徑與 3 個隨機舊網址，最終都在首頁（Apache HTTPS 已驗證 301 與最終網址；Pages 仍待受控 preview 驗證初始狀態碼）（2026-12-31 PR #22：已補 `web720/*` 與 `/index_style.css` 轉址並以單元測試證明不與新站資源衝突；線上 `EXPECT_LEGACY_FIX=1 npm run test:live` 已實測 `web720/*` 與 `/index_style.css` 皆 301 → `/`〔5/5 通過〕，見 `docs/fact-check/live-pages-smoke.md`。未涵蓋的任意舊路徑在 Pages 仍為 404＋meta refresh，與 spec「MUST NOT 回傳 404」有落差，需人決定接受或改用其他方案）
- [ ] 3.3 撰寫轉址自動測試（逐條檢查 301 與最終網址），驗證：在 preview 與 Apache 測試環境都通過（`e2e/apache.spec.mjs` 已在 Apache 逐條驗證 301、Location、最終 200 和瀏覽器網址；線上 `pages.dev` 已通過 `EXPECT_LEGACY_FIX=1 npm run test:live` 5/5，仍待 5.1 受控 preview 環境驗收）

## 4. 混合內容與安全標頭

- [x] 4.1 實作建置產出 `http://` 靜態掃描（排除已登錄的外連），驗證：加入一張 http 圖片的測試分支讓 CI 失敗（2026-12-31 測試 PR #15 在 `web/public/mixed-test.html` 刻意加入 `http://example.com/mixed-test.jpg`，CI run https://github.com/linjinhsien/ntou-3dcampus-guide/actions/runs/52893966620 於 `Generate deploy files and scan mixed content` 步驟精準失敗並報 `dist/mixed-test.html:1  http://example.com/mixed-test.jpg`，Apache E2E 與 Lighthouse CI 皆通過，PR #15 已關閉未合併）
- [x] 4.2 E2E 收集主控台混合內容警告（首頁、2 校區、77 景點、全景），驗證：警告數 0（本機 HTTPS Apache 驗證 77/77 景點及合成全景，主控台、CDP 混合內容事件與 HTTP 請求皆為 0。正式環境 AC3 尚未驗收）
- [x] 4.3 由 `deploy/headers.json` 產生 `_headers` 與 Apache `Header set`（CSP、HSTS），驗證：以 curl 檢查兩種環境的回應標頭相同（2026-12-31 以 `curl -sI` 實測本地 Apache `httpd:2.4` HTTPS 容器與 `https://ntou-3dcampus-guide.pages.dev/`〔另抽檢 PR #30 preview `8733f4d2.ntou-3dcampus-guide.pages.dev`〕，CSP、HSTS、`X-Content-Type-Options`、`Referrer-Policy` 四項完全一致 `IDENTICAL`，紀錄見 `docs/fact-check/live-pages-smoke.md`）
- [ ] 4.4 外連改用 https（可用者），其餘標註，並加每月排程重測，驗證：排程工作執行一次並產出報告（同一工作已由 PR 試跑並上傳報告，本機 31/35、GitHub 29/35 通過，兩張圖憑證結果不一致。待首次月排程驗收）（2026-12-31 PR #25：6 筆無 https 的外連已查證 4 筆新官網、2 張舊地圖維持不納入並記錄憑證原因；其中 ios 與 files/11-1000-97 對應的是繼承單位或總覽頁，需人確認原意）

## 5. 部署流程、回復與退場

- [ ] 5.1 設定 Cloudflare Pages 專案（Git 整合、`main` 為 production、preview 存取控制），不執行 production 部署，驗證：開一個測試 PR，未登入開啟 preview 時看到存取控制頁
- [ ] 5.2 撰寫 `docs/deploy.md`（部署、回復步驟），並在 preview 環境演練回復，驗證：演練紀錄時間 ≤ 5 分鐘（`docs/deploy.md` 已撰寫，待 D1 選定與 preview 演練）
- [ ] 5.3 撰寫 `docs/runbook-fallback.md` 並在校內 Apache 測試環境演練切換，驗證：演練紀錄總時間 ≤ 1 小時，AC3、AC4 檢查通過（`docs/runbook-fallback.md` 已撰寫，待校內測試環境演練）

## 6. 整合驗收

- [ ] 6.1 AC1-AC7 逐條勾選並附證據，驗證：PR 描述含 7 項證據

## Workflow follow-up

- 使用者確認且 Gate 0 全部通過後，才執行 production 部署與 DNS / 舊站轉址切換。
- 切換後觀察 7 天，再決定舊站主機下線時間。
