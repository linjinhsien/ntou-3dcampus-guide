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

## 驗證（校內 Apache 容器）

```bash
npm run build && node scripts/gen-deploy-files.mjs dist
./scripts/test-apache.sh        # 需 Docker；檢查 301、404 導回首頁、CSP/HSTS 標頭
```

## 與設計的差異

未知舊路徑採用 `404.html`（meta refresh + `location.replace('/')`）導回首頁，而非僅靠前端 `replaceState`：站台使用相對資源路徑，若在深層路徑回退到 `index.html` 會讓 `./assets/*` 解析失敗。Cloudflare Pages 與 Apache（`ErrorDocument 404`）行為一致。
