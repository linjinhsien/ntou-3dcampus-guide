# Design

## Decisions

### D1：預設層數 3，只在渲染層套用

`DEFAULT_UNKNOWN_LEVELS = 3`，高度為 3 × `METERS_PER_LEVEL`（10.5 m）。校內已查證建物多為 3 層以上，取 3 層避免高估而造成誤導。值只寫在 `renderHeightMeters`，資料檔的 `levels` 維持 `null`，因此 `validate:buildings` 與查證紀錄不受影響。

替代方案：把預設值寫進資料。否決，會讓未查證的數字看起來像查證結果。

### D2：獨立分類與顏色

`classifyBuilding` 對缺資料者回傳 `unknown-default`（原 `flat`），顏色 `#c58fd6`，與已查證藍、下限琥珀、碼頭淺藍皆不同。若資料帶 `height_m`，仍以 `height_m` 為準（既有行為）。碼頭仍為高度 0。

### D3：標籤不變

標籤文字不加註，未查證狀態由顏色與圖例表達，避免動到標籤去重邏輯。
