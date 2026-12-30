# Tasks

## 1. Gate 0 前置確認與事實查證

- [ ] 1.1 取得 G0-4（託管合規）、G0-5（網域與 DNS）、G0-6（舊站轉址權限）結論，並據此選定 design D1 的選項 A/B/C，驗證：ROADMAP.md §3 與 `gate0.json` 記錄結論與證據，`docs/deploy.md` 寫明選定選項
- [ ] 1.2 讀 Cloudflare 官方文件查證 F-14（preview 存取控制）與 F-17（外部 DNS 子網域綁定），記錄於 `docs/fact-check/add-deploy-and-legacy-redirect.md`，驗證：紀錄含官方 URL、查核日期、信心等級
- [ ] 1.3 逐一以 https 測試約 30 個系所外連與兩張舊地圖圖片（F-18、F-19），必要時以 Felo search / web search 找系所新網址，驗證：`data/external-links.json` 100% 有結果與檢查日期

## 2. 建置與部署閘門

- [ ] 2.1 建立 `gate0.json` 與依目標託管（`cloudflare` / `on-campus`）讀取它的部署閘門，驗證：任一項為 `pending` 時兩種目標皆失敗並列出項目；G0-4 為 `fallback_on_campus` 且其餘為 `passed` 時，`cloudflare` 失敗而 `on-campus` 通過
- [ ] 2.2 在 CI 串接部署前檢查（資料、建物、全景素材、連結、效能、混合內容），驗證：刻意讓其中一項失敗時部署步驟不執行
- [ ] 2.3 確認建置產出可在一般 Apache 靜態主機運作，驗證：在本地 Apache 容器中 E2E 測試全部通過

## 3. 轉址

- [ ] 3.1 由 `data/legacy-mapping.json` 產生 `_redirects`（全部 301）與 `.htaccess`，驗證：單元測試比對兩種產出的規則數與內容一致
- [ ] 3.2 `Build/*`、`Build2/*`、`TemplateData/*` 轉到首頁，未知路徑由前端改回 `/`，驗證：E2E 測試請求這些路徑與 3 個隨機舊網址，最終都在首頁
- [ ] 3.3 撰寫轉址自動測試（逐條檢查 301 與最終網址），驗證：在 preview 與 Apache 測試環境都通過

## 4. 混合內容與安全標頭

- [ ] 4.1 實作建置產出 `http://` 靜態掃描（排除已登錄的外連），驗證：加入一張 http 圖片的測試分支讓 CI 失敗
- [ ] 4.2 E2E 收集主控台混合內容警告（首頁、2 校區、77 景點、全景），驗證：警告數 0
- [ ] 4.3 由 `deploy/headers.json` 產生 `_headers` 與 Apache `Header set`（CSP、HSTS），驗證：以 curl 檢查兩種環境的回應標頭相同
- [ ] 4.4 外連改用 https（可用者），其餘標註，並加每月排程重測，驗證：排程工作執行一次並產出報告

## 5. 部署流程、回復與退場

- [ ] 5.1 設定 Cloudflare Pages 專案（Git 整合、`main` 為 production、preview 存取控制），不執行 production 部署，驗證：開一個測試 PR，未登入開啟 preview 時看到存取控制頁
- [ ] 5.2 撰寫 `docs/deploy.md`（部署、回復步驟），並在 preview 環境演練回復，驗證：演練紀錄時間 ≤ 5 分鐘
- [ ] 5.3 撰寫 `docs/runbook-fallback.md` 並在校內 Apache 測試環境演練切換，驗證：演練紀錄總時間 ≤ 1 小時，AC3、AC4 檢查通過

## 6. 整合驗收

- [ ] 6.1 AC1-AC7 逐條勾選並附證據，驗證：PR 描述含 7 項證據

## Workflow follow-up

- 使用者確認且 Gate 0 全部通過後，才執行 production 部署與 DNS / 舊站轉址切換。
- 切換後觀察 7 天，再決定舊站主機下線時間。
