# Proposal

## Why

新站需要可重複、可回復的部署方式，舊站的使用者與外部連結也要被導到新站。舊站地圖圖片用 `http://` 載入，在 https 頁面形成混合內容，另有約 30 個系所外連用 http（背景見 `openspec/ROADMAP.md` §1.1、§1.8）。部署前也必須確認校外託管是否符合校方規範（G0-4），不合規時要能退回校內靜態主機，避免被託管商鎖死。

分期：W5。對應 Neon 條件 C5（Gate 0 授權與託管合規、Cloudflare 不合規退回校內靜態主機）。

## What Changes

- 部署流程：首選 Cloudflare Pages（Git 整合，`main` 對應 production，PR 產生 preview）；preview 必須加存取控制。
- 部署閘門：Gate 0 未通過時不得公開部署；部署前自動執行資料、素材、效能、混合內容檢查。
- 退場方案：同一份建置產出可原樣部署到校內靜態主機（Apache），轉址與標頭設定由同一份來源同時產生 Cloudflare 與 Apache 兩種格式。
- 舊站導流：依 change 4 的對應表，舊 `index.html`、`index2.html`、`Build/`、`Build2/` 等網址以 301 導到新站，未知舊網址導到首頁。
- 混合內容修正：所有子資源只用 https，以 CSP 強制；舊站 http 地圖圖片不再使用（新站地圖由 change 2 提供）；外連逐一改為 https 或標註。
- 本 change 只寫 spec 與流程；實際部署在使用者確認且 Gate 0 通過後才進行。

## Capabilities

### New Capabilities

- `site-deployment`：建置產出、部署閘門、preview 存取控制、回復與託管退場。
- `legacy-redirect`：舊站網址到新站的轉址規則。
- `transport-security`：https 子資源、混合內容防護、安全標頭與外連檢查。

### Modified Capabilities

（無）

## Impact

- 新增 CI 工作流程、`public/_headers`、`public/_redirects`、`deploy/apache/.htaccess`（由同一份設定產生）、`docs/deploy.md`、`docs/runbook-fallback.md`。
- 外部依賴：Cloudflare 帳號與 Pages 專案、`ntou.edu.tw` DNS 管理者（G0-5）、舊站 Apache 管理者（G0-6）。
- 依賴 change 1-4 全部完成與 Gate 0 的 G0-4~G0-7。

## Acceptance Criteria

- AC1：公開部署前，CI 依目標託管環境確認 `gate0.json`：G0-1~G0-3 與 G0-5~G0-8 皆為 `passed`，且目標為 Cloudflare Pages 時 G0-4 為 `passed`、目標為校內靜態主機（選項 C）時 G0-4 為 `passed` 或 `fallback_on_campus`（不得為 `pending`），否則 production 部署步驟失敗。
- AC2：preview 網址在未登入時回應為存取控制頁，不顯示站台內容（抽查 3 個 preview）。
- AC3：production 頁面載入時瀏覽器主控台 0 個混合內容警告、0 個 `http://` 子資源請求（全 77 景點頁與 2 個校區頁自動檢查）。
- AC4：`docs/legacy-mapping.md` 中 100% 的舊網址回應 301，並落在對應的新網址；未列入的舊網址 100% 導到首頁，0 個 404。
- AC5：同一份建置產出部署到校內 Apache 測試環境後，AC3、AC4 的自動檢查全部通過；演練從 Cloudflare 切到校內主機的總時間 ≤ 1 小時。
- AC6：production 可回復到上一個版本，演練時間 ≤ 5 分鐘。
- AC7：外連清單 100% 已檢查，能用 https 的全部改為 https，其餘有標註與檢查日期。

## Out of Scope

- 實際執行 production 部署與 DNS 切換（需使用者確認與 Gate 0 通過）。
- 修改舊站原始檔修 bug（舊站整體被取代，不在舊站上修）。
- 流量分析與追蹤（若需要，另提案並處理個資）。
