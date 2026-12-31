---
inclusion: fileMatch
fileMatchPattern: ["data/**", "scripts/validate-*.mjs", "scripts/apply-patches.mjs", "web/src/building-model.js", "docs/fact-check/**"]
---

# 資料規則（景點與建物）

完整規則見 `docs/patches.md` 與 CONTRIBUTING.md；這裡列出最常出錯的部分。

## 修改流程

- 不直接改 `data/spots.geojson` 與 `data/campus-buildings.geojson`。產出 `data/patches/buildings/<group>.json` 或 `data/patches/spots/<group>.json`，用 `npm run patches:apply` 合併，`npm run patches:check` 在 CI 檢查。
- 修補條目的 `evidence` 每筆為 `{ url, quote, checked_on }`，`quote` 不超過 30 字且必須逐字出現在來源頁。
- `confidence: low` 一律略過，不寫入。

## 景點座標

- `coord_status`：`missing` → `candidate` → `placed` → `verified`。
- OSM／Overpass 自動帶入的只能是 `candidate`，不是定位結果。
- 座標只能人工定位（`npm run locator` 或 `spots:review -- place`），定位者與複核者必須是不同的人。
- agent 不得把座標標為 `verified`，也不得代填 `coord_by`、`coord_checked_by`。

## 建物樓層

- `levels`：1–15 的整數或 `null`。`levels_source` 為 `osm`、`official`、`survey`。修補檔寫入 `levels` 時只接受 `official`，網址主機必須是 `ntou.edu.tw`（含子網域）或 `.gov.tw`。
- 只能證明「至少 N 層」時用 `levels_min*` 五個欄位（`levels_min`、`_basis`、`_source`、`_source_url`、`_checked_on`），且 `levels` 必須是 `null`。
- `osm_levels_hint` 只是線索，不得單獨當樓層來源。
- 來源互相矛盾時維持 `null`，在 fact-check 記錄衝突；只有找到能解釋差異的證據（例如統計口徑不同）並寫明時才可結案。
- 不得覆蓋已有的 `levels`，值不同視為衝突。
- 名稱：`BANNED_NAMES`（例如 `Amungus`、`綜合2管`）不得出現；只能替 `name_zh` 為 `null` 的建物命名，需附 `name_evidence`。

## 3D 呈現（`web/src/building-model.js`）

- 高度 = `height_m`（若有）否則 `levels × 3.5 m`；下限建物用 `levels_min × 3.5 m`。
- 缺樓層的建物以預設 3 層（10.5 m）擠出、圖例標「未查證」。預設值只供顯示，不得寫回 `levels`。
- `kind: "pier"`（碼頭）與 `kind: "minor"`（廁所、誤標的非建物）畫平面，高度 0，release 驗證免樓層。
- 有 `underground_levels` 的建物（例：大型空蝕水槽實驗室）地上照常擠出，只換深藍色與亮青水紋邊框。
- 大跨距廠房、露天場地等不適用「層數 × 3.5 m」，應改用實測高度 `height_m`（例如國土測繪 LOD1）或改為平面，並附來源。
