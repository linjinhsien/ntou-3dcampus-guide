# Design

## Context

舊站主機為校內 Apache，http 已 301 到 https 並送 HSTS（ROADMAP §1.1）。混合內容與外連問題見 §1.8 BUG-2、BUG-5。託管合規、網域、轉址權限屬 Gate 0 的 G0-4~G0-6。Cloudflare Pages 限制已查證（F-01~F-03、F-15、F-16）。

## Goals / Non-Goals

**Goals:**
- 一份建置產出，兩種託管都能用；切換託管不改程式碼。
- 舊網址 0 個 404。

**Non-Goals:**
- 不使用 Pages Functions 或任何伺服器端程式（保持可攜，也避免 `_redirects` 不套用到 Functions 的問題，F-15）。
- 不在舊站主機上修舊站 bug。

## Decisions

### D1：網域與轉址拓撲

需要 G0-5、G0-6 決定，三個選項：

| 選項 | 做法 | 優點 | 缺點 |
|---|---|---|---|
| A（建議） | `3dcampusguide.ntou.edu.tw` 以 CNAME 指向 Pages 自訂網域（F-17 待查證） | 舊網址自然落到新站，轉址由 `_redirects` 處理 | 需 DNS 管理者配合；舊 Apache 下線 |
| B | 新站用新子網域；舊 Apache 加 301 到新子網域 | 不動舊網域 DNS | 需舊站管理者改 Apache；兩個網域並存 |
| C | 新站直接放校內 Apache | 合規風險最低 | 失去 CDN 與 preview 流程 |

C 同時是 G0-4 不通過時的退場方案。三個選項的轉址規則都來自 `data/legacy-mapping.json`。

### D2：轉址與標頭來源單一化

`data/legacy-mapping.json` 與 `deploy/headers.json` 為唯一來源，建置時產生：
- Cloudflare：`_redirects`（每條明寫 `301`，因為預設是 302，F-15）、`_headers`。
- Apache：`.htaccess`（`Redirect 301` / `RewriteRule` 與 `Header set`）。

已查證的限制與對策：
- `_redirects` 不支援依 query 參數比對（F-15），所以 `pos=60` 這類參數修正在前端處理（change 4 的對應表供前端讀取），不寫進 `_redirects`。
- `_redirects` 不能回 410（F-15），所以 `Build/*`、`Build2/*`、`TemplateData/*` 改為 301 到 `/`。
- 找不到的路徑會退回根 `index.html`（F-16）。前端收到未知路徑時，以 `history.replaceState` 改回 `/`，達成「未知舊網址導到首頁」；Apache 端用 `ErrorDocument`/`FallbackResource` 做等效行為。
- 規則數遠低於 2,000 條上限（F-02）。

### D3：CSP

```
default-src 'self';
img-src 'self' data: blob: <底圖圖磚來源>;
connect-src 'self' <底圖與樣式來源>;
worker-src 'self' blob:;
style-src 'self' 'unsafe-inline';
script-src 'self';
upgrade-insecure-requests
```

地圖函式庫使用 Web Worker 與 blob URL，需 `worker-src blob:`；`style-src 'unsafe-inline'` 是否必要需實測後再收緊。底圖來源依 change 2 D2 的結果填入。HSTS：`max-age=31536000`（與舊站一致）。

### D4：混合內容修正

- 舊站兩張 http 地圖圖片：新站不使用（地圖由 change 2 提供），因此不需要轉成 https。若校方要保留平面圖作為下載，需 G0-3 授權後改用站內 https 副本（F-19）。
- 自動檢查兩層：建置產出靜態掃描 `http://`（排除外連 `<a href>`，外連另有清單）；E2E 瀏覽器開啟全部頁面並收集主控台 mixed content 警告。
- 外連：約 30 個系所網址逐一以 https 測試（F-18），結果寫入 `data/external-links.json`（URL、https 可用、檢查日期）。CI 每月排程重測。

### D5：部署流程

- PR：CI 跑全部檢查；Cloudflare 產生 preview，以 Cloudflare Access 限制（F-14 待查證設定方式）。若 Access 不可用，改為關閉自動 preview，只用本地預覽。
- `main`：CI 檢查 + 部署閘門依目標託管檢查 `gate0.json`（G0-1~G0-3、G0-5~G0-8 皆 `passed`；Cloudflare 目標要求 G0-4 為 `passed`，校內 Apache 目標允許 G0-4 為 `passed` 或 `fallback_on_campus`，禁止 `pending`）後才部署 production。
- 回復：使用 Pages 的 rollback（F-03）；校內主機保留前一版目錄，以符號連結切換。
- `docs/runbook-fallback.md`：DNS TTL 事先降到 300 秒、校內主機部署指令、驗證清單、預估時間。

## Risks / Trade-offs

- [G0-4 不通過] → 選項 C，建置產出不變。
- [DNS 管理者不同意 CNAME] → 選項 B。
- [Preview 存取控制無法設定] → 關閉公開 preview，僅本地預覽。
- [舊外部連結指向 Unity data 被大量請求] → 301 到首頁，不再傳送大型檔案。

## Migration Plan

1. Gate 0 通過，確定選項 A/B/C。
2. 在 preview（受控）完成 AC2-AC4 檢查。
3. 校內 Apache 測試環境完成 AC5 演練。
4. 使用者確認後部署 production，再進行 DNS 或舊站轉址切換。
5. 觀察 7 天；若有問題，依 rollback 或 runbook 回到前一狀態（舊站檔案在此期間保留不刪）。

## Open Questions

- 舊站主機在切換後保留多久再下線（不影響 spec 與 tasks，由校方決定）。
