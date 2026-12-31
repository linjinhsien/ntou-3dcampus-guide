# Proposal

## Why

使用者質疑工學院一帶的紫色（樓層未查證）建物數量。逐棟複核 `data/campus-buildings.geojson` 與 OSM 後，紫色多邊形中有 5 個不是建物量體：4 間廁所（`amenity=toilets`，14–21 m²）與 `way/1520837769`（名稱 Amungus 的惡搞物件，疊到官方地圖落在 #57 壘球場內）。它們被擠出 10.5 公尺，讓圖上多出幾棟並不存在的「建物」。證據見 `docs/fact-check/flatten-minor-polygons.md`。

## What Changes

- `data/campus-buildings.geojson` 新增 `kind: "minor"`（附屬設施／非建物），套用到 5 個 OSM way。
- 渲染：`minor` 高度 0，與碼頭一起走平面 `fill` 圖層，使用中性灰；圖例新增一列。
- `validate-buildings` 接受 `minor`，`summarizeLevels` 單獨計數，release 不要求 `levels`。
- 不改 `levels`、名稱與座標，不刪任何多邊形。

## Capabilities

### New Capabilities

（無）

### Modified Capabilities

- `campus-map`：新增「附屬設施與非建物以平面呈現」需求。

## Impact

- `data/campus-buildings.geojson`（5 筆加欄位）、`web/src/building-model.js`、`web/src/map.js`、`web/index.html`、`web/src/i18n.js`、`web/src/style.css`、`scripts/validate-buildings.mjs`。
- 測試：`tests/building-model.test.mjs`、`tests/levels-min.test.mjs`。
