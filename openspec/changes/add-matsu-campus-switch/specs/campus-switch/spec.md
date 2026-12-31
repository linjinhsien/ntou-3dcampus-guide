# Spec Delta

## Purpose

定義在同一個網站中切換基隆與馬祖校區的行為，包括馬祖 3D 建物視圖、校區網址狀態，以及舊 index2.html 進入點的對應規則。

## ADDED Requirements

### Requirement: 同站校區切換
系統 SHALL 提供「基隆 / 馬祖」切換控制。切換 MUST 在同一頁面中完成，不重新載入頁面，且 MUST NOT 載入任何 Unity 或舊站 Build2 資源。

#### Scenario: 切換到馬祖
- **WHEN** 使用者在基隆視圖點擊「馬祖」
- **THEN** 地圖移到馬祖校區，頁面未重新載入，網路紀錄中沒有 Build2 或 Unity 檔案請求

#### Scenario: 切回基隆
- **WHEN** 使用者在馬祖視圖點擊「基隆」
- **THEN** 地圖回到基隆校區並顯示 3D 建物

### Requirement: 馬祖視圖顯示 3D 建物並定位在北竿
馬祖視圖 SHALL 顯示 `campus-buildings.geojson` 內 `campus: "matsu"` 的建物圖層，允許傾斜視角（預設 `pitch` 為 45、最大 60）。已查證地上總樓層數的建物 MUST 依樓層換算高度拉伸為 3D，尚未查證樓層者 MUST 繪製為平面輪廓（高度 0，不得捏造樓層）。地圖中心 MUST 在北竿鄉坂里村校址（約 26.21554, 119.97453）附近，初始範圍涵蓋全部 8 個馬祖景點。

#### Scenario: 初始範圍
- **WHEN** 使用者切換到馬祖
- **THEN** 8 個馬祖景點都在畫面內，地圖位於北竿而非南竿，並顯示馬祖校區建物圖層

#### Scenario: 已查證與未查證建物並列
- **WHEN** 馬祖視圖載入 `campus-buildings.geojson`
- **THEN** 有樓層與來源的建物（如王光祥暨海大校友國際學舍、教學大樓）以 3D 拉伸顯示，尚未查證樓層的舊校舍以平面輪廓顯示且不誤混入基隆建物

### Requirement: 馬祖景點可完整使用
馬祖視圖 SHALL 顯示 8 個馬祖景點標記，每個標記 MUST 可開啟景點卡並進入全景，全景熱點只在馬祖景點之間互連。

#### Scenario: 進入馬祖全景
- **WHEN** 使用者點擊任一馬祖標記並進入全景
- **THEN** 顯示該景點全景，熱點只指向其他馬祖景點

### Requirement: 校區狀態反映在網址
目前校區 SHALL 反映在網址參數 `campus`（`keelung` 或 `matsu`）。直接開啟含該參數的網址 MUST 顯示對應校區。切換校區 MUST 保留目前語言設定。未指定或無效的值 MUST 顯示基隆。

#### Scenario: 直接開啟馬祖
- **WHEN** 使用者開啟 `?campus=matsu`
- **THEN** 直接顯示馬祖視圖

#### Scenario: 切換保留語言
- **WHEN** 使用者在英文模式下切換到馬祖
- **THEN** 馬祖視圖與景點名稱為英文

#### Scenario: 無效校區值
- **WHEN** 使用者開啟 `?campus=nangan`
- **THEN** 顯示基隆視圖

#### Scenario: 景點與校區不一致
- **WHEN** 網址同時指定 `campus=keelung` 與一個馬祖景點的 `spot`
- **THEN** 以景點為準，顯示馬祖視圖並開啟該景點

### Requirement: 舊站進入點對應表
系統 SHALL 維護舊站可公開進入點到新網址的對應表，涵蓋 index.html 與 index2.html。對應 MUST 修正舊站錯誤的景點代碼（`pos=60` 對應 `p60`）。對應表中的每個新網址 MUST 指向存在的校區或景點。

#### Scenario: index2.html 對應
- **WHEN** 查詢舊網址 `index2.html` 的對應
- **THEN** 對應到新站的 `?campus=matsu`

#### Scenario: 錯誤代碼修正
- **WHEN** 舊網址或舊資料使用 `pos=60`
- **THEN** 對應到景點 `p60`

#### Scenario: 對應目標不存在
- **WHEN** 對應表中的新網址指向不存在的 `pos`
- **THEN** 對應表驗證失敗
