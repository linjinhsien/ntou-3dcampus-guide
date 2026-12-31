# 線上 Pages 唯讀 smoke 測試紀錄

- 測試日期：2026-12-31（UTC，實測時間約 07:35）
- 目標網址：<https://ntou-3dcampus-guide.pages.dev/>
- **這是正式 pages.dev 網址，不是受存取控制（Access）的 preview。** 任何人可直接連線。
- 方法：`npx playwright test -c playwright.live.config.mjs`，只送 GET，`maxRedirects: 0`，每次執行 25 個請求（上限 59）。未部署、未操作 Cloudflare 或任何帳號。
- 信心等級：高（直接取自線上回應；回應內容可能隨後續部署改變）。

## 結果（預設模式）

| # | 檢查 | 結果 |
|---|---|---|
| 1 | `/` 回 200，CSP、HSTS、X-Content-Type-Options、Referrer-Policy 與 `deploy/headers.json` 一致 | 通過 |
| 2 | `/pano/index.json` 為 `{}`；`/pano/p12-2k.webp` 為 404 | 通過 |
| 3 | `legacy-mapping.json` 的 4 條入口（`index.html`、`index2.html`、`index_zh.html`、`index_en.html`）與 `Build`、`Build2`、`TemplateData`（各含目錄與子檔）皆 301，Location 正確 | 通過 |
| 4 | `/?campus=matsu&spot=m02` 載入後網址保持（外部底圖請求已攔截） | 通過 |
| 5 | 記錄 `web720/*` 與 `/index_style.css` 目前行為 | 記錄，不判定 |

### 已記錄的當前行為（新增規則尚未部署）

```
[live] /index_style.css 目前：404（待部署，未判定）
[live] web720 目前行為：[{"path":"/web720/map.js","status":404,"location":null},{"path":"/web720/Panorama_Figures/school/p01.jpg","status":404,"location":null},{"path":"/web720","status":404,"location":null}]
[live] 總請求數：25（上限 59）
5 passed (2.6s)
```

### 嚴格模式（`EXPECT_LEGACY_FIX=1`），部署前的預期失敗

```
✘ 對應表中的舊入口皆 301 且 Location 正確   （/index_style.css Received: 404）
✘ 未知舊路徑 web720/* 必須 301 到首頁（嚴格模式）（Received: 404）
2 failed, 3 passed
```

這證明嚴格模式能偵測問題。待含本 PR 的版本部署後，以 `EXPECT_LEGACY_FIX=1` 重跑，應全數通過。

### 補充 curl 唯讀確認（同日）

```
/                  200  strict-transport-security: max-age=31536000，content-security-policy 存在
/pano/index.json   200  內容 {}
/pano/p12-2k.webp  404
/index.html        301  location: /?campus=keelung
/index_zh.html     301  location: /?lang=zh
/web720/map.js     404
/index_style.css   404
```

## 舊站結構來源

唯讀 GET `https://3dcampusguide.ntou.edu.tw/` 的 `index.html`、`index_en.html`、`index2.html`（均 200）與 `index_zh.html`（先前讀取），引用的本站相對資源為：`Build/UnityLoader.js`、`Build/web_keelung_v3_0.json`、`TemplateData/*`、`index_style.css`、`web720/{getUrlParam,information,main,map_data,map,menu}.js`、`web720/style.css`、`web720/Panorama_Figures/school/*`。`docs/fact-check/add-matsu-campus-switch.md` 查無外部網站引用 `web720/`，但建議預防性轉址（信心：中）。

## Gate 0 與 `docs/deploy.md` 的事實對照

- `gate0.json` 的 G0-1 至 G0-8 全部為 `pending`，`evidence` 與 `date` 皆為 null。
- `docs/deploy.md` 寫明「Gate 0 通過前，不可執行 production 部署或 DNS／舊站轉址切換」。
- 上述正式 pages.dev 網址目前可公開連線，並回應首頁與 301 轉址。

## 未跑的驗證

- `scripts/test-apache.sh`：本沙箱沒有 Docker（`docker: podman is not available in this session`），未執行。改以 `node scripts/gen-deploy-files.mjs /tmp/gen` 檢查產出，Apache 含 `^web720(/.*)?$` 與 `^index_style\.css$` 規則，並由 `tests/deploy.test.mjs` 驗證與 Pages 規則一致。
- Pages 上隨機的未知舊路徑（如 `/old/x.php`）無法用 `_redirects` 涵蓋，仍會是 404 加 meta refresh。

## 2026-12-31 複測（PR #22、#30 合併後）

- 嚴格模式 `EXPECT_LEGACY_FIX=1 npm run test:live`：**5 passed (3.6s)**，總請求數 26（上限 59）。
  - `/` 回 `200`，四項安全標頭與 `deploy/headers.json` 一致。
  - `/pano/index.json` 為 `{}`、`/pano/p12-2k.webp` 為 `404`。
  - `/index_style.css`、`/web720`、`/web720/map.js`、`/web720/Panorama_Figures/school/p01.jpg` 皆回 `301` 且 `Location: /`。
  - `/?campus=matsu&spot=m02` 載入後網址保持。
- 雙環境安全標頭 `curl -sI` 比對（本地 Apache `httpd:2.4` HTTPS 容器 vs <https://ntou-3dcampus-guide.pages.dev/>，並同步抽檢 PR #30 preview <https://8733f4d2.ntou-3dcampus-guide.pages.dev/> 首頁與 `/data/campus-facilities.geojson`）：
  - `content-security-policy`、`strict-transport-security`、`x-content-type-options`、`referrer-policy` 四項數值 **完全一致（`IDENTICAL`）**（僅 HTTP/2 回應標頭名稱為小寫）。
  - 說明：`pages.dev` 仍非 Access 受控 preview（W5 task 5.1 尚未設定），隨機未知舊路徑在 Pages 仍為 404＋meta refresh，故 3.2／3.3 暫維持未勾選。

