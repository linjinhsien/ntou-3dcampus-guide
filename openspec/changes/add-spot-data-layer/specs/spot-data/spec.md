# Spec Delta

## Purpose

定義海大校園導覽 77 個景點的單一資料來源：格式、穩定 ID、座標品質、文案審閱狀態與驗證規則，供地圖、全景與校區切換共用。

## ADDED Requirements

### Requirement: 景點以 pos 作為穩定 ID
系統 SHALL 以舊站 spots.json 的 `pos` 值（例如 `p60`、`g01`）作為每個景點的唯一且不變的 ID。ID MUST 在整份資料中唯一，且發布後不得更改或重用。

#### Scenario: ID 重複
- **WHEN** 資料中有兩個景點的 `pos` 相同
- **THEN** 資料驗證失敗，並列出重複的 `pos`

#### Scenario: 與來源一一對應
- **WHEN** 執行資料驗證
- **THEN** `spots.geojson` 的 `pos` 集合與 `data/source/spots.json` 的 `pos` 集合完全相同，否則列出遺失或多出的 `pos` 並失敗

### Requirement: 景點資料為 GeoJSON 格式
系統 SHALL 以符合 RFC 7946 的 GeoJSON FeatureCollection 發布景點，每個景點是一個 Point Feature，座標順序為 [經度, 緯度]，WGS84，小數至少 6 位。

#### Scenario: 座標順序錯誤
- **WHEN** 某景點的第一個座標值落在緯度範圍（約 20-27）而第二個落在經度範圍（約 118-123）
- **THEN** 資料驗證失敗，提示該景點座標可能經緯顛倒

### Requirement: 景點必要欄位
每個景點 MUST 具備：`pos`、`campus`（`xiangfeng`、`beining`、`binhai`、`matsu` 之一）、`name_zh`、`name_en`、全景來源（原始 URL 與檔案識別）、`coord_status`、`desc_status`。名稱欄位 MUST 非空且去除前後空白。

#### Scenario: 缺少英文名稱
- **WHEN** 某景點 `name_en` 為空字串
- **THEN** 資料驗證失敗，並指出該 `pos` 與缺少的欄位

#### Scenario: 未知校區
- **WHEN** 某景點 `campus` 不在四個允許值內
- **THEN** 資料驗證失敗

### Requirement: 各校區筆數符合盤點
發布的資料 SHALL 包含 77 個景點：祥豐 26、北寧 31、濱海 12、馬祖 8。筆數變動 MUST 透過新的 change 修改此需求，不得靜默增減。

#### Scenario: 筆數不符
- **WHEN** 某校區的景點數與上述數字不同
- **THEN** 資料驗證失敗，並顯示各校區的實際筆數與預期筆數

### Requirement: 舊站差異點納入
資料 SHALL 包含 `p68`（祥豐網球場）與 `g01`（濱海校門），即使它們在舊站 Npc 中未列出或被註解。舊站 map_data.js 多出的 `p08` MUST 被明確記錄為已檢視，並註明納入或排除的理由。

#### Scenario: p68 與 g01 存在
- **WHEN** 執行資料驗證
- **THEN** `p68` 與 `g01` 都存在，且有座標與全景來源

#### Scenario: p08 處置有紀錄
- **WHEN** 查看資料盤點紀錄
- **THEN** 可看到 `p08` 的處置結論與理由

### Requirement: 座標經人工定位並複核
每個景點的座標 SHALL 代表全景的拍攝位置，而非建物質心。座標 MUST 經人工定位，並由另一人複核，複核通過後 `coord_status` 才可為 `verified`。發布版本 MUST 只包含 `verified` 的座標。

#### Scenario: 未複核不得發布
- **WHEN** 發布建置時有景點的 `coord_status` 不是 `verified`
- **THEN** 建置失敗，並列出未複核的 `pos`

#### Scenario: 定位與複核為同一人
- **WHEN** 某景點的定位者與複核者紀錄相同
- **THEN** 資料驗證失敗

#### Scenario: 自動候選不能直接採用
- **WHEN** 座標來源標記為自動比對候選（例如 Overpass）且未經人工確認
- **THEN** 該座標的 `coord_status` 不得為 `verified`

### Requirement: 座標落在校區範圍
每個景點座標 MUST 落在其 `campus` 對應的校區邊界多邊形內（多邊形可加 30 公尺緩衝）。馬祖校區邊界 MUST 以北竿鄉坂里村校址（約 26.21554, 119.97453）為準。

#### Scenario: 座標落在校外
- **WHEN** 某基隆景點座標落在任何基隆校區多邊形之外
- **THEN** 資料驗證失敗，並顯示該點與最近校區邊界的距離

#### Scenario: 馬祖點誤標到南竿
- **WHEN** 某馬祖景點座標落在南竿而非北竿校區範圍
- **THEN** 資料驗證失敗

### Requirement: 介紹文案需重寫並審閱
舊站 `info_zh` / `info_en` SHALL 只保留為搜尋別名，不得作為介紹文案。介紹文案 `desc_zh` / `desc_en` MUST 為新撰寫內容，且只有 `desc_status` 為 `approved` 的文案會出現在發布版本中。

#### Scenario: 沿用舊 info
- **WHEN** 某景點 `desc_zh` 或 `desc_en` 與其舊 `info_zh` / `info_en` 完全相同
- **THEN** 資料驗證失敗

#### Scenario: 未審閱文案
- **WHEN** 某景點 `desc_status` 為 `draft`
- **THEN** 發布版本中該景點只顯示名稱，不顯示介紹文案

### Requirement: 文案事實必須附來源
核准的介紹文案中，每項可查證的事實（年份、用途、所屬單位）MUST 有對應的來源 URL 與查核日期紀錄。沒有來源紀錄的文案不得標為 `approved`。

#### Scenario: 核准無來源文案
- **WHEN** 某景點 `desc_status` 為 `approved`，但查證紀錄中沒有該 `pos` 的來源
- **THEN** 資料驗證失敗

### Requirement: 資料中的 URL 必須為 https
資料中所有 URL MUST 使用 `https://` 或站內相對路徑。

#### Scenario: http URL
- **WHEN** 任何欄位含有 `http://` 開頭的 URL
- **THEN** 資料驗證失敗，並列出欄位與 `pos`

### Requirement: 資料驗證在 CI 中強制執行
資料驗證 SHALL 可用單一指令在本地執行，並在每個 pull request 的 CI 中執行。任一驗證失敗 MUST 讓 CI 失敗，輸出 MUST 指出 `pos`、欄位與原因。

#### Scenario: PR 帶入錯誤資料
- **WHEN** pull request 修改 `spots.geojson` 並造成驗證失敗
- **THEN** CI 狀態為失敗，日誌中可看到失敗的 `pos` 與原因
