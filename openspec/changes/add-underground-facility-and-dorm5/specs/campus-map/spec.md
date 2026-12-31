# Spec Delta

## ADDED Requirements

### Requirement: 地下設施以專屬樣式呈現
`underground_levels` 為正整數且 `levels` 有值的建物 SHALL 以深藍半透明擠出（高度為地上層數 × 3.5 m）並加亮青邊框與水紋線呈現，圖例 MUST 列出此類，且資料檔 `levels` MUST 只記地上層數。

#### Scenario: 大型空蝕水槽實驗室
- **WHEN** `way/367832853` 的 `levels` 為 4、`underground_levels` 為 2
- **THEN** `render_kind` 為 `underground`，`render_height_m` 為 14，圖例顯示「地下設施：空蝕水槽（地下2層，地上4層）」

### Requirement: 無 OSM 多邊形的建物可用估計外形
估計外形 SHALL 標 `footprint_source: "estimated"` 並附說明，且 `osm_id` MUST NOT 使用 `way/` 或 `relation/` 前綴。

#### Scenario: 第五宿舍
- **WHEN** 載入基隆校區
- **THEN** 第五宿舍以 5 層（17.5 m）3D 呈現，且只有一個標籤
