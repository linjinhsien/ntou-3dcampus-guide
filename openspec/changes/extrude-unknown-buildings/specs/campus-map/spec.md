# Spec Delta

## Purpose

定義未查證樓層的建物在 3D 地圖上的呈現方式。

## ADDED Requirements

### Requirement: 未查證樓層以預設高度呈現並標明
建物（非碼頭）的 `levels` 為空且沒有有效 `levels_min` 時，系統 SHALL 以預設 3 層（10.5 公尺）擠出 3D，並使用與已查證、至少 N 層、碼頭都不同的顏色。圖例 MUST 將此類標為未查證、以預設高度示意。預設高度 MUST NOT 寫回建物資料的 `levels`。

#### Scenario: 缺樓層建物
- **WHEN** 某建物 `levels` 為空且無 `levels_min`
- **THEN** 以 10.5 公尺、紫色呈現，圖例有「樓層未查證（以預設高度示意，非實際）」，資料檔 `levels` 仍為空

#### Scenario: 碼頭不受影響
- **WHEN** 某項目 `kind` 為 `pier`
- **THEN** 仍以高度 0 的平面呈現
