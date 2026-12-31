# 部署與回復

> 狀態：**尚未選定 design D1 的 A/B/C 選項**（需 G0-4、G0-5、G0-6 結論，目前均為 `pending`）。Gate 0 通過前，**不可**執行 production 部署或 DNS／舊站轉址切換。

## 建置產出

```bash
npm ci
npm run build:release            # 需 Gate 0 相關資料全數 release 通過；日常檢查用 npm run build
node scripts/gen-deploy-files.mjs dist   # 產生 _redirects、_headers、.htaccess、404.html
node scripts/scan-mixed-content.mjs dist # 掃描 http:// 子資源
node scripts/check-gate0.mjs --target=cloudflare   # 或 --target=on-campus
```

`dist/` 為純靜態檔案，Cloudflare Pages 與一般 Apache 皆可直接使用。轉址與標頭只來自 [`data/legacy-mapping.json`](../data/legacy-mapping.json) 與 [`deploy/headers.json`](../deploy/headers.json)，兩種格式由同一個腳本產生。

## Pages 離線預覽包

執行 `npm run build:pages:preview`。只有命令成功時才使用 `.cache/pages-preview/` 的內容。此命令驗證草稿資料、建物、全景清單與連結，產生 Pages 轉址與標頭，再掃描混合內容。即使設定 `PANO_PREVIEW=1`，全景索引仍為空。輸出不含 Apache 的 `.htaccess`，也不覆寫 `dist/`。

此命令供本機與 GitHub CI 驗收，會拒絕在 Cloudflare Pages 建置環境執行。離線檢查無法確認線上 Access、301 或安全標頭。預覽須先啟用存取控制，正式部署仍須通過 Gate 0。

## 閘門

| 目標 | G0-4 | 其餘（G0-1~3、5~8） |
|---|---|---|
| `cloudflare` | `passed` | `passed` |
| `on-campus` | `passed` 或 `fallback_on_campus` | `passed` |

任一為 `pending` 或缺漏，`check-gate0.mjs` 以非 0 結束並列出項目。

## 回復

- **Cloudflare Pages**：Dashboard → 專案 → Deployments → 選前一個成功部署 → Rollback（F-03，待 `docs/fact-check` 確認）。
- **校內 Apache**：每次部署放入新目錄 `releases/<時間>`，以符號連結 `current` 切換；回復即 `ln -sfn releases/<前一版> current`。

演練紀錄（需 ≤ 5 分鐘）：_待 Gate 0 通過、取得 preview 環境後填寫_。

## 本機 HTTPS Apache 驗證

需要 Docker、OpenSSL、curl 與 Playwright Chromium。在專案根目錄執行：

```bash
npm ci
npx playwright install chromium
npm run test:apache
```

指令先執行一般建置與 `deploy:gen`，再以唯讀方式掛載到 `httpd:2.4`。容器只綁定 127.0.0.1 的臨時連接埠。每次產生一天有效的本機憑證，Chromium 只對該公鑰放行，測試結束時清除容器、憑證與測試副本。可設定 `CHROMIUM_PATH` 使用已安裝的 Chromium。請勿啟用全景預覽。

- `npm run test:apache -- apache.spec.mjs` 僅跑 HTTPS 部署測試。完整指令還會跑地圖、校區與全景測試。`npm run test:e2e` 仍供 Vite 本機開發使用。
- 根路徑必須直接回應 200。測試逐條檢查對應表、三個舊資源目錄、三個隨機舊路徑及 `pos=60` 的 HTTP 301、Location、最終回應和瀏覽器網址。另核對實際回應的 CSP、HSTS 等標頭。
- 首頁、基隆及馬祖使用實際底圖。77 個景點逐一開啟景點卡與全景，逐點測試改用固定底圖與合成 WebP，檢查 Chromium 混合內容事件、主控台與 HTTP 請求。此測試不代表正式環境已驗收。

## 未知路徑

Apache 用 `mod_rewrite` 將不存在的舊路徑直接 301 到首頁並丟棄舊查詢參數。已知入口保留查詢參數。現有檔案和目錄不套用此備援，`/assets/`、`/data/`、`/pano/`、`/.well-known/` 下缺少的檔案仍回應 404。

Cloudflare Pages 仍保留 `404.html` 的 meta refresh 備援，已移除 CSP 禁止的行內腳本。此備援無法保證初始回應不是 404，需在受控 preview 另行驗收及調整，不能沿用 Apache 的測試結果。
