# 退場 runbook：切換到校內 Apache

> 演練尚未進行。預估總時間 ≤ 1 小時（驗收門檻）。

## 事前（平時）

1. DNS TTL 降到 300 秒（G0-5 取得 DNS 權限後執行）。
2. 確認 G0-4 狀態：`fallback_on_campus`（校方核准）才可對外切換。
3. 校內主機需啟用 `mod_rewrite`、`mod_headers`、`mod_alias`，且該目錄 `AllowOverride All`（或將 `.htaccess` 內容併入 vhost）。

## 切換步驟

| # | 步驟 | 指令／動作 | 預估 |
|---|---|---|---|
| 1 | 閘門檢查 | `node scripts/check-gate0.mjs --target=on-campus` | 1 分 |
| 2 | 建置 | `npm ci && npm run build:release && node scripts/gen-deploy-files.mjs dist` | 5 分 |
| 3 | 混合內容掃描 | `node scripts/scan-mixed-content.mjs dist` | 1 分 |
| 4 | 上傳 | `rsync -a dist/ <host>:releases/<時間>/` | 10 分 |
| 5 | 切換 | `ln -sfn releases/<時間> current` | 1 分 |
| 6 | DNS | 將 `3dcampusguide.ntou.edu.tw` 指回校內主機 | 5 分＋TTL |

## 驗證清單

- [ ] `/index.html`、`/index2.html`、`/index_zh.html`、`/index_en.html` 皆 301 到對應新網址
- [ ] `/Build/*`、`/Build2/*`、`/TemplateData/*` 皆 301 到 `/`
- [ ] 任意未知路徑最終停在 `/`
- [ ] 回應標頭含 CSP（含 `upgrade-insecure-requests`）與 HSTS
- [ ] 首頁、兩校區、景點、全景正常，主控台無混合內容警告

執行 `npm run test:apache` 可在本機 HTTPS 容器預演。詳見 [Apache 驗證](deploy.md#本機-https-apache-驗證)。

## 回到前一狀態

`ln -sfn releases/<前一版> current`，DNS 回指舊位置。舊站檔案在切換後 7 天內保留不刪。

## 演練紀錄

_待填：日期、操作者、各步驟實際耗時、AC3／AC4 結果。_
