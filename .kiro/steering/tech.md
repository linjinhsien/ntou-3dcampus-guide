---
inclusion: always
---

# 技術

## 技術棧

- Node.js 22 以上，ESM（`"type": "module"`）。
- 前端：Vite 8、MapLibre GL 5（3D `fill-extrusion`）、Photo Sphere Viewer 5（全景）。沒有前端框架，直接操作 DOM。
- 底圖 style：`https://tiles.openfreemap.org/styles/liberty`。
- 資料驗證：ajv + ajv-formats；圖片處理：sharp。
- 測試：`node:test` 單元測試（`tests/*.test.mjs`）、Playwright E2E（`e2e/`）。
- 規格：OpenSpec 2.5.0（`openspec/`，schema spec-driven，文件用 zh-TW，SHALL/MUST 保留英文）。
- 託管：Cloudflare Pages，可退回校內 Apache 靜態主機（`deploy/`）。

## 常用指令

```sh
npm ci
npm test                     # 單元測試
npm run validate:data        # 景點資料（--draft）
npm run validate:buildings   # 建物資料
npm run validate:panoramas
npm run openspec:validate    # OpenSpec strict
npm run check:licenses
npm run patches:check        # 修補檔有效且已套用
npm run build                # 預覽建置，含 candidate 座標，不可公開部署
npm run build:release        # 發布建置，資料未完成時必定失敗
npm run test:e2e             # 固定 port 4173，需先 npx playwright install chromium
```

提交前，CONTRIBUTING.md「提交前檢查清單」的指令都要通過。CI（`.github/workflows/ci.yml`）另跑 HTTPS Apache E2E、Lighthouse、`deploy:gen` + `scan:mixed`、`build:pages:preview`。

## TDD

- 先寫會失敗的測試（紅），確認失敗原因正確，再實作到通過（綠）。PR 描述貼紅與綠的輸出摘要。
- 每條規則至少一個會失敗的反例。
- 不得為了通過而放寬門檻、刪測試或改測試預期。改 UI 文字（例如 `web/src/i18n.js`）時，要同步更新 `e2e/` 裡的文字斷言。
- `web/src/main.js` 與 `map.js` 會 import CSS 或 maplibre，`node:test` 無法直接載入。要單元測試的邏輯，抽成不碰 DOM、不 import maplibre 的純函式模組（範例：`web/src/building-model.js`）。

## 程式慣例

- 程式碼與識別字用英文；註解、文件、commit 訊息用繁體中文。
- commit 格式 `type(scope): 摘要`，type 為 `feat`、`fix`、`docs`、`test`、`chore`、`refactor`。
- 前端初始化的請求要平行發出；選用資料（`pano/index.json`、`data/links.json`）任何失敗都要回預設值，不可擋住首屏。必要資料失敗要顯示可見錯誤與重試。
- 依賴有變動時執行 `node scripts/license-check.mjs --write` 並提交 `docs/compliance/THIRD_PARTY_LICENSES.md`。

## 此沙箱環境的限制

- `gh pr create` 與其他 `gh pr`、`gh issue` 子命令會失敗（GraphQL）。用 `gh api repos/linjinhsien/ntou-3dcampus-guide/...` REST。
- 沙箱通常沒有 Playwright 瀏覽器，E2E 交給 CI；回報時說明 E2E 未在本機執行。
- `/tmp` 不會在指令之間保留，worktree 與暫存檔放在 workspace 內。
