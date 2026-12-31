# Proposal

## Why

基隆與馬祖共 65 筆建物中，只有 25 棟有已查證的 `levels`，14 棟只有下限 `levels_min`，另有 25 棟沒有任何樓層資料而被畫成平面輪廓，1 筆是碼頭。平面輪廓讓三分之一以上的校園在 3D 地圖上看起來像空地。這個 change 讓缺樓層的建物也以預設高度長出體積，同時用獨立顏色與圖例標明那不是查證過的高度。

## What Changes

- 缺 `levels` 且無有效 `levels_min` 的建物（非碼頭）以預設 3 層（10.5 公尺）擠出 3D。
- 新增 `unknown-default` 渲染分類與紫色，取代原本的灰色平面 `flat`。
- 圖例區分已查證、至少 N 層、未查證預設高度、碼頭四類，未查證項目明寫「以預設高度示意，非實際」。
- 預設高度只存在於渲染層（`render_height_m`），不得寫回 `data/campus-buildings.geojson` 的 `levels`。

## Capabilities

### New Capabilities

（無）

### Modified Capabilities

- `campus-map`：新增「未查證樓層以預設高度呈現並標明」需求。

## Impact

- `web/src/building-model.js`、`web/src/map.js`、`web/index.html`、`web/src/i18n.js`、`web/src/style.css`。
- 測試：`tests/building-model.test.mjs`、`e2e/labels.spec.mjs`。
- 資料檔不變。
