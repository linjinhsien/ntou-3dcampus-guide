---
inclusion: always
---

# 專案結構

| 路徑 | 內容 |
|---|---|
| `web/src/` | 前端。`main.js` 啟動與 UI 狀態，`map.js` MapLibre 圖層，`building-model.js` 建物分類與高度（純函式），`pano.js` 全景，`search.js`、`campus.js`、`bearing.js`、`i18n.js` |
| `data/spots.geojson` | 77 景點（主檔，不直接改，見下） |
| `data/campus-buildings.geojson` | 基隆＋馬祖建物（主檔，不直接改） |
| `data/patches/{buildings,spots}/` | 修補檔，由 `scripts/apply-patches.mjs` 檢查並合併 |
| `data/schema/` | JSON Schema（`spot.schema.json`） |
| `data/source/` | 舊站快照（`spots.json`）與勘誤 |
| `data/buildings-exclusions.md` | 排除或特殊處理的建物與原因 |
| `scripts/` | 驗證、轉換、建置、部署檔產生（`validate-*.mjs`、`apply-patches.mjs`、`prepare-web-data.mjs`） |
| `tools/locator/` | 本機人工座標定位工具（只綁 127.0.0.1） |
| `tests/` | `node:test` 單元測試 |
| `e2e/` | Playwright 測試 |
| `openspec/ROADMAP.md` | 背景、Gate 0、分期、查證規則（最高依據） |
| `openspec/changes/<change>/` | `proposal.md`、`design.md`、`tasks.md`、`specs/` |
| `docs/fact-check/` | 外部事實查證紀錄，每個 change 一個檔 |
| `docs/compliance/` | 授權與素材盤點、第三方授權清單 |
| `deploy/` | Apache 設定、`headers.json` |
| `artifacts/` | PR 附帶的截圖與診斷紀錄 |
| `gate0.json` | Gate 0 狀態（不得修改） |

## 新增 change 的位置

- 新功能或行為變更：在 `openspec/changes/<kebab-case 名稱>/` 建 proposal、tasks、spec delta，跑 `npm run openspec:validate`。
- proposal 必須含 W 分期、量化驗收標準與 Out of Scope；tasks 第一組必須是 Gate 0 前置確認，每個任務寫驗證方式（`openspec/config.yaml`）。
- 外部事實寫在 `docs/fact-check/<change>.md`。

## 不得提交

`pano/`、`web/public/pano/`、`.cache/`、`*.webp`、`*.jpg` 全景檔、`pr-body.md`、`node_modules`。逐檔 `git add <檔案>`，提交前跑 `git diff --cached --stat` 確認。
