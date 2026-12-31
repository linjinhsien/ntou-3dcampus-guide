# Spec Delta

## ADDED Requirements

### Requirement: 附屬設施與非建物以平面呈現
`kind` 為 `minor` 的多邊形 SHALL 以高度 0 的平面呈現，使用與已查證、至少 N 層、未查證、碼頭都不同的顏色，且 MUST NOT 以預設高度擠出。圖例 MUST 列出此類。

#### Scenario: 廁所多邊形
- **WHEN** 某多邊形 `kind` 為 `minor`
- **THEN** 以灰色平面呈現，`render_height_m` 為 0，資料檔 `levels` 仍為空

#### Scenario: 一般缺樓層建物不受影響
- **WHEN** 某建物 `levels` 為空、無 `levels_min` 且 `kind` 不是 `minor`
- **THEN** 仍以 10.5 公尺紫色呈現
